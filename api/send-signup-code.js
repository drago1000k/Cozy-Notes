/* global process, Buffer */
// Vercel Serverless Function (ESM) — stateless 6-digit signup OTP sender.
// Primary: Gmail SMTP via nodemailer. Fallback: Resend HTTP API.
// Never expose GMAIL_APP_PASSWORD, OTP_SIGNING_SECRET, or TURNSTILE_SECRET_KEY to client code.
import crypto from 'node:crypto';
import nodemailer from 'nodemailer';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const CODE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const RESEND_MIN_WAIT_MS = 55 * 1000; // 55s server-side minimum wait
const MAX_RESENDS = 3;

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

function base64UrlEncode(input) {
  return Buffer.from(input, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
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

function createSignedToken(payload, secret) {
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const sig = hmacSign(encodedPayload, secret);
  return `${encodedPayload}.${sig}`;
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

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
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

async function verifyTurnstile(token, remoteip) {
  const secret = sanitizeEnv(process.env.TURNSTILE_SECRET_KEY);
  if (!secret) {
    return { ok: false, status: 500, error: 'Human verification service is not configured yet.' };
  }
  if (!token) {
    return { ok: false, status: 400, error: 'Please complete the human verification check.' };
  }

  const params = new URLSearchParams({ secret, response: token });
  if (remoteip) params.set('remoteip', remoteip);

  try {
    const res = await fetch(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    });
    if (!res.ok) {
      return { ok: false, status: 400, error: 'Verification failed. Please try again.' };
    }
    const data = await res.json();
    if (!data?.success) {
      return { ok: false, status: 400, error: 'Verification failed. Please try again.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, status: 400, error: 'Verification failed. Please try again.' };
  }
}

async function sendOtpEmail({ to, username, code }) {
  const safeUsername = escapeHtml(username || 'there');
  const safeCode = escapeHtml(code);
  const subject = `${code} is your Cozy Notes verification code`;
  const html = `
    <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#faf5ee;border:1px solid #e5ddd2;border-radius:14px;color:#2d221e;">
      <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#9a4306;">
        Cozy Notes
      </p>
      <h2 style="margin:0 0 10px;font-size:20px;line-height:1.3;color:#2d221e;">
        Verify your email address
      </h2>
      <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#524338;">
        Hi ${safeUsername}, enter this 6-digit confirmation code to finish creating your Cozy Notes account:
      </p>
      <div style="margin:0 0 18px;padding:16px 20px;background:#fffdf9;border:1.5px solid #d6c7b2;border-radius:12px;text-align:center;">
        <span style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:32px;font-weight:700;letter-spacing:0.28em;color:#2d221e;">
          ${safeCode}
        </span>
      </div>
      <p style="margin:0;font-size:13px;line-height:1.5;color:#6b5849;">
        This code expires in 10 minutes. If you didn&apos;t request this, you can safely ignore this email.
      </p>
    </div>
  `;

  const gmailUser = sanitizeEnv(process.env.GMAIL_USER);
  const gmailPass = sanitizeEnv(process.env.GMAIL_APP_PASSWORD).replace(/\s+/g, '');
  if (gmailUser && gmailPass) {
    const isLocalDev = !process.env.VERCEL;
    const tlsOptions = { rejectUnauthorized: !isLocalDev };
    const mailOptions = {
      from: `"Cozy Notes" <${gmailUser}>`,
      to,
      subject,
      html,
    };

    try {
      const transporter = nodemailer.createTransport({
        host: 'smtp.gmail.com',
        port: 465,
        secure: true,
        auth: { user: gmailUser, pass: gmailPass },
        tls: tlsOptions,
      });
      await transporter.sendMail(mailOptions);
      return { ok: true };
    } catch (primaryErr) {
      const isAuthErr =
        primaryErr?.code === 'EAUTH' ||
        primaryErr?.responseCode === 535 ||
        String(primaryErr?.message || '').includes('535');
      if (isAuthErr) {
        console.error('[send-signup-code]', 'gmail:465', primaryErr?.message || primaryErr);
        const wrapped = new Error(
          'Gmail SMTP authentication failed. Check GMAIL_USER and 16-char GMAIL_APP_PASSWORD.'
        );
        wrapped.status = 500;
        throw wrapped;
      }

      try {
        const fallbackTransporter = nodemailer.createTransport({
          host: 'smtp.gmail.com',
          port: 587,
          secure: false,
          auth: { user: gmailUser, pass: gmailPass },
          tls: tlsOptions,
        });
        await fallbackTransporter.sendMail(mailOptions);
        return { ok: true };
      } catch (err) {
        console.error('[send-signup-code]', 'gmail:587', err?.message || err);
        const isAuthError =
          err?.code === 'EAUTH' ||
          err?.responseCode === 535 ||
          String(err?.message || '').includes('535');
        const wrapped = new Error(
          isAuthError
            ? 'Gmail SMTP authentication failed. Check GMAIL_USER and 16-char GMAIL_APP_PASSWORD.'
            : 'Could not send verification email via Gmail SMTP. Please try again.'
        );
        wrapped.status = isAuthError ? 500 : 400;
        throw wrapped;
      }
    }
  }

  const resendKey = sanitizeEnv(process.env.RESEND_API_KEY);
  const fromEmail = sanitizeEnv(process.env.REPORT_FROM_EMAIL) || 'Cozy Notes <onboarding@resend.dev>';
  if (resendKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [to],
          subject,
          html,
        }),
      });
      if (!res.ok) {
        let errText = '';
        try {
          errText = await res.text();
        } catch {
          errText = '';
        }
        console.error('[send-signup-code]', 'resend', `HTTP ${res.status}: ${errText}`);
        const lower = errText.toLowerCase();
        const isSandboxError =
          res.status === 403 ||
          lower.includes('validation_error') ||
          lower.includes('testing emails');
        const wrapped = new Error(
          isSandboxError
            ? 'Gmail SMTP is required to send signup codes to external emails. Please configure GMAIL_USER and GMAIL_APP_PASSWORD.'
            : 'Could not send verification email. Please double-check your email address and try again.'
        );
        wrapped.status = isSandboxError ? 500 : 400;
        throw wrapped;
      }
      return { ok: true };
    } catch (err) {
      if (err?.status) throw err;
      console.error('[send-signup-code]', 'resend', err?.message || err);
      const wrapped = new Error('Could not send verification email right now. Please try again.');
      wrapped.status = 400;
      throw wrapped;
    }
  }

  const err = new Error('Email verification service is not configured on the server.');
  err.status = 500;
  throw err;
}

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
  const username = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : '';
  const turnstileToken = typeof body?.turnstileToken === 'string' ? body.turnstileToken.trim() : '';
  const resendToken = typeof body?.resendToken === 'string' ? body.resendToken.trim() : '';

  if (!email || !EMAIL_RE.test(email)) {
    return res.status(400).json({ ok: false, error: 'Please enter a valid email address.' });
  }
  if (username && !USERNAME_RE.test(username)) {
    return res.status(400).json({ ok: false, error: 'Invalid username format.' });
  }

  const now = Date.now();
  let resendCount = 0;

  if (resendToken) {
    const parsedResend = verifySignedToken(resendToken, signingSecret);
    if (!parsedResend || parsedResend.email !== email) {
      return res.status(400).json({
        ok: false,
        error: 'Resend session expired. Please return to Step 1 and try again.',
      });
    }
    if (parsedResend.count >= MAX_RESENDS) {
      return res.status(429).json({
        ok: false,
        error: 'Maximum resend limit reached. Please try again later.',
      });
    }
    if (now - Number(parsedResend.lastSentAt || 0) < RESEND_MIN_WAIT_MS) {
      return res.status(429).json({
        ok: false,
        error: 'Please wait a moment before requesting another code.',
      });
    }
    resendCount = Number(parsedResend.count || 0) + 1;
  } else {
    const forwarded = req.headers?.['x-forwarded-for'];
    const remoteip =
      typeof forwarded === 'string' && forwarded.trim()
        ? forwarded.split(',')[0].trim()
        : undefined;
    const tv = await verifyTurnstile(turnstileToken, remoteip);
    if (!tv.ok) {
      return res.status(tv.status || 400).json({ ok: false, error: tv.error });
    }
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const expiresAt = now + CODE_TTL_MS;
  const codeHash = hashCode(email, code, signingSecret);

  const challengeToken = createSignedToken({ email, expiresAt, codeHash }, signingSecret);
  const nextResendToken = createSignedToken(
    { email, lastSentAt: now, count: resendCount },
    signingSecret
  );

  try {
    await sendOtpEmail({ to: email, username, code });
  } catch (err) {
    const status = err?.status === 500 ? 500 : 400;
    return res.status(status).json({
      ok: false,
      error:
        err?.message ||
        (status === 500
          ? 'Email verification service is not configured on the server.'
          : 'Could not send verification email. Please double-check your email address and try again.'),
    });
  }

  return res.status(200).json({
    ok: true,
    challengeToken,
    resendToken: nextResendToken,
    expiresAt,
  });
}
