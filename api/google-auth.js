import crypto from 'node:crypto';
import { runReminderSchedule } from '../server/reminder-schedule.js';

const COOKIE_NAME = 'carry_rt';
const STATE_COOKIE_NAME = 'carry_oauth_state';
const COOKIE_MAX_AGE = 34560000; // 400 days (browser maximum, renewed on every refresh)
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file openid profile email';

function headerValue(headers, key) {
  const raw = headers?.[key] ?? headers?.[key.toLowerCase()];
  const val = Array.isArray(raw) ? raw[0] || '' : raw || '';
  return (val.split(',')[0] || '').trim();
}

function readCookie(cookieHeader, name) {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

function buildCookie(name, value, maxAge, isSecure, path = '/') {
  const attrs = [
    `${name}=${encodeURIComponent(value)}`,
    'HttpOnly',
    'SameSite=Lax',
    `Path=${path}`,
    `Max-Age=${maxAge}`,
  ];
  if (isSecure) attrs.push('Secure');
  return attrs.join('; ');
}

function clearRefreshCookies(isSecure) {
  return [
    buildCookie(COOKIE_NAME, '', 0, isSecure, '/'),
    buildCookie(COOKIE_NAME, '', 0, isSecure, '/api/google-auth'),
  ];
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

function sendPopupCompletionHtml(res, payload, cookies = []) {
  if (cookies.length > 0) {
    res.setHeader('Set-Cookie', cookies);
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const html = `<!doctype html>
<html>
<head><meta charset="utf-8"><title>Carry Sign-In</title></head>
<body style="font-family:system-ui,sans-serif;padding:24px;background:#0B0C0E;color:#F3F4F6;text-align:center;">
  <p>${payload.ok ? 'Connected to Google Drive. Returning to Carry...' : 'Sign-in could not complete. Returning to Carry...'}</p>
  <script>
    (function() {
      var data = ${safeJson};
      try {
        if (data.ok && data.access_token) {
          var expiresAt = Date.now() + Math.max((data.expires_in || 3599) - 120, 60) * 1000;
          localStorage.setItem('carry_drive_token', JSON.stringify({
            accessToken: data.access_token,
            expiresAt: expiresAt
          }));
        }
        localStorage.setItem('carry_oauth_signal', JSON.stringify(Object.assign({ ts: Date.now() }, data)));
      } catch (e) {}
      try {
        if (typeof BroadcastChannel !== 'undefined') {
          var bc = new BroadcastChannel('carry_google_oauth');
          bc.postMessage(data);
          bc.close();
        }
      } catch (e) {}
      try {
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage(Object.assign({ type: 'carry_google_oauth' }, data), window.location.origin);
        }
      } catch (e) {}
      window.close();
      setTimeout(function() {
        window.location.replace(data.ok ? '/app' : '/');
      }, 300);
    })();
  </script>
</body>
</html>`;
  res.status(200).send ? res.status(200).send(html) : (res.statusCode = 200, res.end(html));
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  const clientId = process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || '';
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET || '';
  const cookieHeader = headerValue(req.headers, 'cookie');
  const existingRefreshToken = readCookie(cookieHeader, COOKIE_NAME);

  const host = headerValue(req.headers, 'x-forwarded-host') || headerValue(req.headers, 'host') || 'localhost:5173';
  const proto =
    headerValue(req.headers, 'x-forwarded-proto') ||
    (host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https');
  const isSecure = proto === 'https';
  const origin = `${proto}://${host}`;
  const redirectUri = `${origin}/api/google-auth`;
  const reqUrl = new URL(req.url || '/api/google-auth', origin);

  // Vercel invokes this endpoint once a day with CRON_SECRET.
  if (req.method === 'GET' && (headerValue(req.headers, 'x-vercel-cron-schedule') ||
      headerValue(req.headers, 'authorization').startsWith('Bearer '))) {
    const secret = process.env.CRON_SECRET;
    if (!secret || headerValue(req.headers, 'authorization') !== 'Bearer ' + secret) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    try {
      await runReminderSchedule();
      res.status(200).json({ ok: true });
    } catch {
      res.status(503).json({ error: 'Reminder scheduling failed' });
    }
    return;
  }

  if (req.method === 'GET') {
    const action = reqUrl.searchParams.get('action');

    // 1. Start OAuth 2.0 Web Server flow with explicit offline access + consent
    if (action === 'login') {
      if (!clientId || !clientSecret) {
        sendPopupCompletionHtml(res, {
          ok: false,
          error: 'Server is missing VITE_GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET in Vercel Environment Variables.',
        });
        return;
      }

      const state = crypto.randomUUID();
      const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      authUrl.searchParams.set('client_id', clientId);
      authUrl.searchParams.set('redirect_uri', redirectUri);
      authUrl.searchParams.set('response_type', 'code');
      authUrl.searchParams.set('scope', DRIVE_SCOPE);
      authUrl.searchParams.set('access_type', 'offline');
      authUrl.searchParams.set('prompt', 'consent');
      authUrl.searchParams.set('include_granted_scopes', 'true');
      authUrl.searchParams.set('state', state);

      const loginHint = reqUrl.searchParams.get('login_hint');
      if (loginHint) authUrl.searchParams.set('login_hint', loginHint);

      res.setHeader('Set-Cookie', buildCookie(STATE_COOKIE_NAME, state, 600, isSecure, '/'));
      res.setHeader('Location', authUrl.toString());
      res.statusCode = 302;
      res.end();
      return;
    }

    // 2. Handle Google OAuth callback (?code=...&state=...)
    if (reqUrl.searchParams.has('code') || reqUrl.searchParams.has('error')) {
      const clearStateCookie = buildCookie(STATE_COOKIE_NAME, '', 0, isSecure, '/');
      const oauthError = reqUrl.searchParams.get('error');
      if (oauthError) {
        sendPopupCompletionHtml(res, { ok: false, error: oauthError }, [clearStateCookie]);
        return;
      }

      const code = reqUrl.searchParams.get('code') || '';
      const returnedState = reqUrl.searchParams.get('state') || '';
      const expectedState = readCookie(cookieHeader, STATE_COOKIE_NAME);

      if (!code || !expectedState || returnedState !== expectedState) {
        sendPopupCompletionHtml(res, { ok: false, error: 'OAuth state check failed. Please try signing in again.' }, [clearStateCookie]);
        return;
      }

      try {
        const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            code,
            client_id: clientId,
            client_secret: clientSecret,
            redirect_uri: redirectUri,
            grant_type: 'authorization_code',
          }).toString(),
        });

        const tokenData = await tokenRes.json();
        if (!tokenRes.ok || !tokenData.access_token) {
          sendPopupCompletionHtml(
            res,
            { ok: false, error: tokenData.error_description || tokenData.error || 'Failed to exchange Google code.' },
            [clearStateCookie]
          );
          return;
        }

        const cookiesToSet = [clearStateCookie];
        const refreshTokenToStore = tokenData.refresh_token || existingRefreshToken;
        if (refreshTokenToStore) {
          cookiesToSet.push(buildCookie(COOKIE_NAME, refreshTokenToStore, COOKIE_MAX_AGE, isSecure, '/'));
        }

        sendPopupCompletionHtml(
          res,
          {
            ok: true,
            access_token: tokenData.access_token,
            expires_in: tokenData.expires_in || 3599,
            hasSession: Boolean(refreshTokenToStore),
          },
          cookiesToSet
        );
      } catch {
        sendPopupCompletionHtml(res, { ok: false, error: 'Network error while contacting Google.' }, [clearStateCookie]);
      }
      return;
    }

    // 3. Diagnostic health check when visiting /api/google-auth directly
    res.status(200).json({
      configured: Boolean(clientId && clientSecret),
      hasClientId: Boolean(clientId),
      hasClientSecret: Boolean(clientSecret),
      hasSession: Boolean(existingRefreshToken),
      redirectUri,
    });
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  let body = {};
  try {
    body = await readJsonBody(req);
  } catch {
    res.status(400).json({ error: 'Invalid JSON body' });
    return;
  }

  if (body.action === 'logout') {
    if (existingRefreshToken) {
      try {
        await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(existingRefreshToken)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        });
      } catch {
        // Ignore network errors on revoke
      }
    }
    res.setHeader('Set-Cookie', clearRefreshCookies(isSecure));
    res.status(200).json({ ok: true });
    return;
  }

  if (!clientId || !clientSecret) {
    res.status(500).json({ error: 'Missing VITE_GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET on server' });
    return;
  }

  if (body.action === 'refresh') {
    if (!existingRefreshToken) {
      res.status(401).json({ error: 'No saved refresh session' });
      return;
    }

    try {
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          refresh_token: existingRefreshToken,
          client_id: clientId,
          client_secret: clientSecret,
          grant_type: 'refresh_token',
        }).toString(),
      });

      const tokenData = await tokenRes.json();
      if (!tokenRes.ok || !tokenData.access_token) {
        if (tokenRes.status === 400 || tokenRes.status === 401) {
          res.setHeader('Set-Cookie', clearRefreshCookies(isSecure));
          res.status(401).json({ error: tokenData.error_description || tokenData.error || 'Refresh token revoked' });
          return;
        }
        // Keep cookie intact on temporary 5xx errors from Google
        res.status(503).json({ error: 'Temporary Google token refresh failure' });
        return;
      }

      const nextRefreshToken = tokenData.refresh_token || existingRefreshToken;
      res.setHeader('Set-Cookie', buildCookie(COOKIE_NAME, nextRefreshToken, COOKIE_MAX_AGE, isSecure, '/'));
      res.status(200).json({
        access_token: tokenData.access_token,
        expires_in: tokenData.expires_in || 3599,
      });
    } catch {
      res.status(503).json({ error: 'Network error refreshing token' });
    }
    return;
  }

  res.status(400).json({ error: 'Unknown action' });
}
