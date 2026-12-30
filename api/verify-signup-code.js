/* global process, Buffer */
// Vercel Serverless Function (ESM) — stateless 6-digit signup OTP verifier.
import crypto from 'node:crypto';

function sanitizeEnv(value) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/^["']|["']$/g, '').trim();
}

function getSigningSecret() {
  return (
    sanitizeEnv(process.env.OTP_SIGNING_SECRET) ||
    sanitizeEnv(process.env.TURNSTILE_SECRET_KEY)
  );
}

function base64UrlDecode(input) {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
  return Buffer.from(padded, 'base64').toString('utf8');
}

function hmacSign(data, secret) {
  return crypto
    .createHmac('sha256', secret)
    .update(data)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function verifySignedToken(token, secret) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, sig] = parts;
  const expectedSig = hmacSign(encodedPayload, secret);
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    return JSON.parse(base64UrlDecode(encodedPayload));
  } catch {
    return null;
  }
}

function hashCode(email, code, secret) {
  return crypto
    .createHmac('sha256', secret)
    .update(`${email}:${code}`)
    .digest('hex');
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

const INVALID_MSG = 'Invalid or expired verification code. Please try again.';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed.' });
  }

  const signingSecret = getSigningSecret();
  if (!signingSecret) {
    return res.status(500).json({
      ok: false,
      error: 'Verification signing service is not configured yet.',
    });
  }

  const body = parseBody(req);
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const code = typeof body?.code === 'string' ? body.code.trim() : '';
  const challengeToken = typeof body?.challengeToken === 'string' ? body.challengeToken.trim() : '';

  if (!email || !/^\d{6}$/.test(code) || !challengeToken) {
    return res.status(400).json({ ok: false, error: INVALID_MSG });
  }

  const payload = verifySignedToken(challengeToken, signingSecret);
  if (!payload) {
    return res.status(400).json({ ok: false, error: INVALID_MSG });
  }

  if (payload.email !== email) {
    return res.status(400).json({ ok: false, error: INVALID_MSG });
  }

  if (typeof payload.expiresAt !== 'number' || Date.now() > payload.expiresAt) {
    return res.status(400).json({ ok: false, error: INVALID_MSG });
  }

  const expectedHash = hashCode(email, code, signingSecret);
  const actualBuf = Buffer.from(String(payload.codeHash || ''), 'utf8');
  const expectedBuf = Buffer.from(expectedHash, 'utf8');

  if (actualBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(actualBuf, expectedBuf)) {
    return res.status(400).json({ ok: false, error: INVALID_MSG });
  }

  return res.status(200).json({ ok: true });
}
