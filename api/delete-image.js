/* global process, Buffer */
// Vercel Serverless Function (ESM) for deleting Cloudinary note images.
// Server-side only — never expose CLOUDINARY_API_KEY or CLOUDINARY_API_SECRET to client code.
import crypto from 'node:crypto';

const MAX_PUBLIC_IDS = 20;
const PUBLIC_ID_RE = /^[a-zA-Z0-9/_-]+$/;
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts = null;
let cachedCertsExpiresAt = 0;

function sanitizeEnv(value) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/^["']|["']$/g, '').trim();
}

function logDevError(message) {
  if (process.env.NODE_ENV !== 'production') {
    console.error(`[api/delete-image] ${message}`);
  }
}

function parseBody(req) {
  if (!req.body) return null;
  if (typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return null;
    }
  }
  return null;
}

function isValidPublicId(id) {
  if (typeof id !== 'string') return false;
  const trimmed = id.trim();
  if (!trimmed || trimmed.length > 256) return false;
  if (trimmed.includes('..')) return false;
  if (!PUBLIC_ID_RE.test(trimmed)) return false;
  if (trimmed.includes('/') && !trimmed.startsWith('cozy-notes/')) return false;
  return true;
}

function base64UrlDecodeToString(segment) {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
  return Buffer.from(padded, 'base64').toString('utf8');
}

function base64UrlDecodeToBuffer(segment) {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
  return Buffer.from(padded, 'base64');
}

async function fetchGooglePublicCerts(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedCerts && now < cachedCertsExpiresAt) {
    return cachedCerts;
  }

  const res = await fetch(GOOGLE_CERTS_URL);
  if (!res.ok) {
    throw new Error(`Failed to fetch Google X.509 certs (status ${res.status})`);
  }
  const certs = await res.json();
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Math.max(60, parseInt(maxAgeMatch[1], 10)) : 3600;

  cachedCerts = certs;
  cachedCertsExpiresAt = now + maxAgeSec * 1000;
  return certs;
}

async function verifyFirebaseIdToken(idToken) {
  if (typeof idToken !== 'string' || !idToken) {
    return { ok: false, reason: 'Missing Bearer token' };
  }

  const parts = idToken.split('.');
  if (parts.length !== 3) {
    return { ok: false, reason: 'Malformed JWT (expected 3 segments)' };
  }

  const [encodedHeader, encodedPayload, encodedSignature] = parts;
  let header;
  let payload;
  try {
    header = JSON.parse(base64UrlDecodeToString(encodedHeader));
    payload = JSON.parse(base64UrlDecodeToString(encodedPayload));
  } catch {
    return { ok: false, reason: 'Failed to decode JWT header/payload' };
  }

  if (header?.alg !== 'RS256') {
    return { ok: false, reason: `Unsupported JWT alg: ${header?.alg || 'none'}` };
  }
  if (typeof header?.kid !== 'string' || !header.kid) {
    return { ok: false, reason: 'Missing JWT kid header' };
  }

  const projectId =
    sanitizeEnv(process.env.FIREBASE_PROJECT_ID) ||
    sanitizeEnv(process.env.VITE_FIREBASE_PROJECT_ID) ||
    'todolist-alos';

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload?.aud !== projectId) {
    return { ok: false, reason: `Invalid aud claim (expected ${projectId})` };
  }
  if (payload?.iss !== `https://securetoken.google.com/${projectId}`) {
    return { ok: false, reason: `Invalid iss claim (expected https://securetoken.google.com/${projectId})` };
  }
  if (typeof payload?.sub !== 'string' || payload.sub.length === 0) {
    return { ok: false, reason: 'Missing or empty sub claim' };
  }
  if (typeof payload?.exp !== 'number' || payload.exp <= nowSec) {
    return { ok: false, reason: 'Token expired' };
  }
  if (typeof payload?.iat !== 'number' || payload.iat > nowSec + 300) {
    return { ok: false, reason: 'Token iat is in the future' };
  }

  let certs;
  try {
    certs = await fetchGooglePublicCerts(false);
  } catch (err) {
    return { ok: false, reason: err?.message || 'Could not load Google public certs' };
  }

  let certPem = certs?.[header.kid];
  if (!certPem) {
    try {
      certs = await fetchGooglePublicCerts(true);
      certPem = certs?.[header.kid];
    } catch (err) {
      return { ok: false, reason: err?.message || 'Could not refresh Google public certs' };
    }
  }

  if (!certPem) {
    return { ok: false, reason: 'Signing cert not found for JWT kid' };
  }

  try {
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${encodedHeader}.${encodedPayload}`);
    verifier.end();
    const signatureBuf = base64UrlDecodeToBuffer(encodedSignature);
    const isValid = verifier.verify(certPem, signatureBuf);
    if (!isValid) {
      return { ok: false, reason: 'Invalid RS256 signature' };
    }
  } catch {
    return { ok: false, reason: 'Error verifying RS256 signature' };
  }

  return { ok: true, uid: payload.sub };
}

function getAuthHeader(req) {
  const headers = req.headers || {};
  if (typeof headers.authorization === 'string') return headers.authorization;
  if (typeof headers.Authorization === 'string') return headers.Authorization;
  for (const key of Object.keys(headers)) {
    if (key.toLowerCase() === 'authorization' && typeof headers[key] === 'string') {
      return headers[key];
    }
  }
  return '';
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const authHeader = getAuthHeader(req);
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const idToken = match ? match[1].trim() : '';

  if (!idToken) {
    logDevError('401: Missing or malformed Authorization Bearer header.');
    return res.status(401).json({ error: 'Unauthorized.' });
  }

  const verification = await verifyFirebaseIdToken(idToken);
  if (!verification.ok) {
    logDevError(`401: ${verification.reason}`);
    return res.status(401).json({ error: 'Unauthorized.' });
  }

  const body = parseBody(req);
  const rawIds = body?.publicIds;
  if (!Array.isArray(rawIds) || rawIds.length === 0) {
    return res.status(400).json({ error: 'publicIds must be a non-empty array.' });
  }
  if (rawIds.length > MAX_PUBLIC_IDS) {
    return res.status(400).json({ error: `A maximum of ${MAX_PUBLIC_IDS} publicIds are allowed per request.` });
  }

  const publicIds = [];
  for (const raw of rawIds) {
    if (!isValidPublicId(raw)) {
      return res.status(400).json({ error: 'One or more publicIds are invalid.' });
    }
    publicIds.push(raw.trim());
  }

  const cloudName =
    sanitizeEnv(process.env.CLOUDINARY_CLOUD_NAME) ||
    sanitizeEnv(process.env.VITE_CLOUDINARY_CLOUD_NAME);
  const apiKey = sanitizeEnv(process.env.CLOUDINARY_API_KEY);
  const apiSecret = sanitizeEnv(process.env.CLOUDINARY_API_SECRET);

  if (!cloudName || !apiKey || !apiSecret) {
    logDevError(
      `500: Missing Cloudinary server env vars (cloudName=${Boolean(cloudName)}, apiKey=${Boolean(apiKey)}, apiSecret=${Boolean(apiSecret)}).`
    );
    return res.status(500).json({ error: 'Image cleanup service is not configured.' });
  }

  const destroyUrl = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/destroy`;
  const results = [];

  for (const publicId of publicIds) {
    const timestamp = Math.floor(Date.now() / 1000);
    const toSign = `invalidate=true&public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto.createHash('sha1').update(toSign).digest('hex');

    const params = new URLSearchParams({
      public_id: publicId,
      invalidate: 'true',
      timestamp: String(timestamp),
      api_key: apiKey,
      signature,
    });

    try {
      const destroyRes = await fetch(destroyUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString(),
      });
      const data = destroyRes.ok ? await destroyRes.json() : null;
      results.push({
        publicId,
        result: data?.result || (destroyRes.ok ? 'ok' : 'error'),
      });
    } catch {
      results.push({ publicId, result: 'error' });
    }
  }

  return res.status(200).json({ ok: true, results });
}
