import crypto from 'node:crypto';
import { runReminderSchedule } from '../server/reminder-schedule.js';

function headerValue(headers, key) {
  const raw = headers?.[key] ?? headers?.[key.toLowerCase()];
  const val = Array.isArray(raw) ? raw[0] || '' : raw || '';
  return String(val).split(',')[0].trim();
}

function safeEqual(a, b) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

// Accepts:
// - Vercel Cron: Authorization: Bearer <CRON_SECRET> (Vercel adds it when CRON_SECRET is set)
// - External pinger: GET /api/send-reminder?secret=<CRON_SECRET>
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET' && req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }

  const secret = process.env.CRON_SECRET;
  if (!secret) {
    res.status(500).json({ ok: false, error: 'CRON_SECRET is not set on the server' });
    return;
  }

  const reqUrl = new URL(req.url || '/api/send-reminder', 'https://carry.local');
  const authorization = headerValue(req.headers, 'authorization');
  const bearer = authorization.toLowerCase().startsWith('bearer ') ? authorization.slice(7).trim() : '';
  const querySecret = reqUrl.searchParams.get('secret') || '';
  const candidate = bearer || querySecret;

  if (!candidate || !safeEqual(candidate, secret)) {
    res.status(401).json({ ok: false, error: 'Unauthorized' });
    return;
  }

  try {
    const results = await runReminderSchedule();
    res.status(200).json({ ok: true, results });
  } catch (error) {
    console.error('[send-reminder]', error);
    res.status(502).json({
      ok: false,
      error: error instanceof Error ? error.message : 'Reminder scheduling failed',
    });
  }
}
