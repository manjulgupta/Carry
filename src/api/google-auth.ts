interface ApiRequest {
  method?: string;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  setHeader: (name: string, value: string | string[]) => void;
  json: (payload: unknown) => void;
}

interface GoogleTokenPayload {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

const COOKIE_NAME = 'carry_rt';
const COOKIE_MAX_AGE = 34560000; // 400 days (browser maximum, renewed on every refresh)

function getEnv(key: string): string {
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  return proc?.env?.[key] || '';
}

function headerValue(headers: ApiRequest['headers'], key: string): string {
  const raw = headers[key] ?? headers[key.toLowerCase()];
  return Array.isArray(raw) ? raw[0] || '' : raw || '';
}

function readCookie(cookieHeader: string, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

function buildCookie(value: string, maxAge: number, isSecure: boolean): string {
  const attrs = [
    `${COOKIE_NAME}=${encodeURIComponent(value)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/api/google-auth',
    `Max-Age=${maxAge}`,
  ];
  if (isSecure) attrs.push('Secure');
  return attrs.join('; ');
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');

  const clientId = getEnv('GOOGLE_CLIENT_ID') || getEnv('VITE_GOOGLE_CLIENT_ID');
  const clientSecret = getEnv('GOOGLE_CLIENT_SECRET');
  const cookieHeader = headerValue(req.headers, 'cookie');
  const existingRefreshToken = readCookie(cookieHeader, COOKIE_NAME);

  const proto = headerValue(req.headers, 'x-forwarded-proto');
  const host = headerValue(req.headers, 'host');
  const isSecure = proto === 'https' || (!host.startsWith('localhost') && !host.startsWith('127.0.0.1'));

  if (req.method === 'GET') {
    res.status(200).json({
      configured: Boolean(clientId && clientSecret),
      hasSession: Boolean(existingRefreshToken),
    });
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  let body: { action?: string; code?: string } = {};
  try {
    body = typeof req.body === 'string'
      ? (JSON.parse(req.body || '{}') as { action?: string; code?: string })
      : ((req.body || {}) as { action?: string; code?: string });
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
        // Ignore network errors during token revocation
      }
    }
    res.setHeader('Set-Cookie', buildCookie('', 0, isSecure));
    res.status(200).json({ ok: true });
    return;
  }

  if (!clientId || !clientSecret) {
    res.status(500).json({ error: 'Missing GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET on server' });
    return;
  }

  if (body.action === 'exchange') {
    if (!body.code) {
      res.status(400).json({ error: 'Missing authorization code' });
      return;
    }

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: body.code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: 'postmessage',
        grant_type: 'authorization_code',
      }).toString(),
    });

    const tokenData = (await tokenRes.json()) as GoogleTokenPayload;
    if (!tokenRes.ok || !tokenData.access_token) {
      res.status(tokenRes.status || 400).json({
        error: tokenData.error_description || tokenData.error || 'Failed to exchange authorization code',
      });
      return;
    }

    const refreshTokenToStore = tokenData.refresh_token || existingRefreshToken;
    if (refreshTokenToStore) {
      res.setHeader('Set-Cookie', buildCookie(refreshTokenToStore, COOKIE_MAX_AGE, isSecure));
    }

    res.status(200).json({
      access_token: tokenData.access_token,
      expires_in: tokenData.expires_in || 3599,
    });
    return;
  }

  if (body.action === 'refresh') {
    if (!existingRefreshToken) {
      res.status(401).json({ error: 'No saved refresh session' });
      return;
    }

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

    const tokenData = (await tokenRes.json()) as GoogleTokenPayload;
    if (!tokenRes.ok || !tokenData.access_token) {
      if (tokenRes.status === 400 || tokenRes.status === 401) {
        res.setHeader('Set-Cookie', buildCookie('', 0, isSecure));
      }
      res.status(401).json({
        error: tokenData.error_description || tokenData.error || 'Refresh token expired or revoked',
      });
      return;
    }

    const nextRefreshToken = tokenData.refresh_token || existingRefreshToken;
    res.setHeader('Set-Cookie', buildCookie(nextRefreshToken, COOKIE_MAX_AGE, isSecure));

    res.status(200).json({
      access_token: tokenData.access_token,
      expires_in: tokenData.expires_in || 3599,
    });
    return;
  }

  res.status(400).json({ error: 'Unknown action' });
}
