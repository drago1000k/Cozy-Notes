/* global process */
// Vercel Serverless Function (ESM) for server-side Cloudflare Turnstile verification.
// Never expose TURNSTILE_SECRET_KEY to client code.

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

function sanitizeEnv(value) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/^["']|["']$/g, '').trim();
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

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed.' });
  }

  const secret = sanitizeEnv(process.env.TURNSTILE_SECRET_KEY);
  if (!secret) {
    return res.status(500).json({
      ok: false,
      error: 'Human verification service is not configured yet.',
    });
  }

  const body = parseBody(req);
  const token = typeof body?.token === 'string' ? body.token.trim() : '';
  if (!token) {
    return res.status(400).json({
      ok: false,
      error: 'Please complete the verification check.',
    });
  }

  const forwarded = req.headers?.['x-forwarded-for'];
  const remoteip =
    typeof forwarded === 'string' && forwarded.trim()
      ? forwarded.split(',')[0].trim()
      : undefined;

  const params = new URLSearchParams({
    secret,
    response: token,
  });
  if (remoteip) {
    params.set('remoteip', remoteip);
  }

  try {
    const verifyRes = await fetch(VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    });

    if (!verifyRes.ok) {
      return res.status(400).json({
        ok: false,
        error: 'Verification failed. Please try again.',
      });
    }

    const data = await verifyRes.json();
    if (!data?.success) {
      return res.status(400).json({
        ok: false,
        error: 'Verification failed. Please try again.',
      });
    }

    return res.status(200).json({ ok: true });
  } catch {
    return res.status(400).json({
      ok: false,
      error: 'Verification failed. Please try again.',
    });
  }
}
