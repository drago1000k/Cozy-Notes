/* global process */
// Vercel Serverless Function (ESM) for Cozy Notes Report & Feedback via Resend.
// Server-side only — never expose RESEND_API_KEY to client code.

const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const RATE_LIMIT_MAX_REQUESTS = 5;
const rateLimitStore = new Map();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function getClientIp(req) {
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  const realIp = req.headers?.['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function isRateLimited(ip) {
  const now = Date.now();
  // Prune expired buckets opportunistically
  for (const [key, entry] of rateLimitStore.entries()) {
    if (now >= entry.resetAt) {
      rateLimitStore.delete(key);
    }
  }

  const current = rateLimitStore.get(ip);
  if (!current || now >= current.resetAt) {
    rateLimitStore.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }

  if (current.count >= RATE_LIMIT_MAX_REQUESTS) {
    return true;
  }

  current.count += 1;
  return false;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function truncateText(value, maxLen) {
  if (typeof value !== 'string') return '';
  const cleaned = value.trim();
  return cleaned.length > maxLen ? cleaned.slice(0, maxLen) : cleaned;
}

function sanitizeDiagnostics(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const viewport = truncateText(raw.viewport, 60);
  const userAgent = truncateText(raw.userAgent, 300);
  const theme = truncateText(raw.theme, 40);
  const platform = truncateText(raw.platform, 80);

  if (!viewport && !userAgent && !theme && !platform) return null;
  return { viewport, userAgent, theme, platform };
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
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const clientIp = getClientIp(req);
  if (isRateLimited(clientIp)) {
    return res.status(429).json({
      error: 'Too many submissions. Please wait a few minutes before trying again.',
    });
  }

  const body = parseBody(req);
  if (!body || typeof body !== 'object') {
    return res.status(400).json({ error: 'Invalid request body.' });
  }

  // Silent honeypot drop for bots
  if (typeof body.honeypot === 'string' && body.honeypot.trim().length > 0) {
    return res.status(200).json({ ok: true });
  }

  const type = body.type;
  if (type !== 'feedback' && type !== 'bug') {
    return res.status(400).json({ error: 'Invalid report type.' });
  }

  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (message.length < 10 || message.length > 2000) {
    return res.status(400).json({
      error: 'Details must be between 10 and 2000 characters.',
    });
  }

  const title = truncateText(body.title, 120);
  const username = truncateText(body.username, 40);

  const rawReplyEmail = typeof body.replyEmail === 'string' ? body.replyEmail.trim() : '';
  let replyEmail = '';
  if (rawReplyEmail.length > 0) {
    if (rawReplyEmail.length > 200 || !EMAIL_RE.test(rawReplyEmail)) {
      return res.status(400).json({ error: 'Please enter a valid contact email address.' });
    }
    replyEmail = rawReplyEmail;
  }

  const diagnostics = type === 'bug' ? sanitizeDiagnostics(body.diagnostics) : null;

  const resendApiKey = process.env.RESEND_API_KEY;
  const toEmail = process.env.REPORT_TO_EMAIL;
  const fromEmail = process.env.REPORT_FROM_EMAIL || 'Cozy Notes <onboarding@resend.dev>';

  if (!resendApiKey || !toEmail) {
    return res.status(500).json({ error: 'Report service is not configured yet.' });
  }

  const typeLabel = type === 'bug' ? 'Bug Report' : 'Feedback';
  const snippet = (title || message.replace(/\s+/g, ' ')).slice(0, 60);
  const subject = `[Cozy Notes • ${typeLabel}] ${snippet}`;

  const safeTypeLabel = escapeHtml(typeLabel);
  const safeTitle = title ? escapeHtml(title) : '<em>(No summary provided)</em>';
  const safeMessage = escapeHtml(message).replace(/\r?\n/g, '<br />');
  const safeUsername = username ? escapeHtml(username) : '<em>Not provided</em>';
  const safeReplyEmail = replyEmail ? escapeHtml(replyEmail) : '<em>Not provided</em>';
  const safeTimestamp = escapeHtml(new Date().toISOString());

  let diagnosticsHtml = '';
  if (diagnostics) {
    const rows = [
      diagnostics.viewport ? `<li><strong>Viewport:</strong> ${escapeHtml(diagnostics.viewport)}</li>` : '',
      diagnostics.theme ? `<li><strong>Active theme:</strong> ${escapeHtml(diagnostics.theme)}</li>` : '',
      diagnostics.platform ? `<li><strong>Platform:</strong> ${escapeHtml(diagnostics.platform)}</li>` : '',
      diagnostics.userAgent ? `<li><strong>User agent:</strong> ${escapeHtml(diagnostics.userAgent)}</li>` : '',
    ].filter(Boolean);

    if (rows.length > 0) {
      diagnosticsHtml = `
        <hr style="border:none;border-top:1px solid #e5ddd2;margin:16px 0;" />
        <h3 style="margin:0 0 8px;font-size:14px;color:#4a3b2c;">Device info (opted in)</h3>
        <ul style="margin:0;padding-left:18px;font-size:13px;color:#5c544e;line-height:1.6;">
          ${rows.join('\n')}
        </ul>
      `;
    }
  }

  const html = `
    <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:600px;margin:0 auto;padding:20px;background:#faf5ee;border:1px solid #e5ddd2;border-radius:12px;color:#2b2118;">
      <p style="margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#7a5b3e;">
        Cozy Notes &bull; ${safeTypeLabel}
      </p>
      <h2 style="margin:0 0 14px;font-size:18px;line-height:1.35;color:#2b2118;">${safeTitle}</h2>
      <div style="font-size:14px;line-height:1.6;color:#2b2118;white-space:normal;">${safeMessage}</div>
      <hr style="border:none;border-top:1px solid #e5ddd2;margin:16px 0;" />
      <p style="margin:0 0 4px;font-size:13px;color:#5c544e;"><strong>Username:</strong> ${safeUsername}</p>
      <p style="margin:0 0 4px;font-size:13px;color:#5c544e;"><strong>Reply email:</strong> ${safeReplyEmail}</p>
      <p style="margin:0;font-size:12px;color:#6e655e;"><strong>Submitted:</strong> ${safeTimestamp}</p>
      ${diagnosticsHtml}
    </div>
  `;

  const payload = {
    from: fromEmail,
    to: [toEmail],
    subject,
    html,
  };
  if (replyEmail) {
    payload.reply_to = replyEmail;
  }

  try {
    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!resendRes.ok) {
      return res.status(502).json({
        error: 'Unable to send your message right now. Please try again later.',
      });
    }

    return res.status(200).json({ ok: true });
  } catch {
    return res.status(502).json({
      error: 'Unable to reach the email service right now. Please try again later.',
    });
  }
}
