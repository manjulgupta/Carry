import { GOOGLE_CLIENT_ID } from '../config';
import type { CarryDatabase, SyncStatus } from '../types';

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file openid profile email';
const DRIVE_FILE_NAME = 'carry_data.json';
const TOKEN_STORAGE_KEY = 'carry_drive_token';

interface StoredToken {
  accessToken: string;
  expiresAt: number;
}

interface GoogleTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface GoogleCodeResponse {
  code?: string;
  error?: string;
  error_description?: string;
}

interface GoogleTokenError {
  type?: string;
  message?: string;
}

interface GoogleTokenClient {
  requestAccessToken: (options: { prompt: string; login_hint?: string }) => void;
}

interface GoogleCodeClient {
  requestCode: () => void;
}

interface GoogleAccounts {
  oauth2: {
    initTokenClient: (options: {
      client_id: string;
      scope: string;
      callback: (response: GoogleTokenResponse) => void;
      error_callback?: (error: GoogleTokenError) => void;
    }) => GoogleTokenClient;
    initCodeClient?: (options: {
      client_id: string;
      scope: string;
      ux_mode?: 'popup' | 'redirect';
      prompt?: string;
      login_hint?: string;
      callback: (response: GoogleCodeResponse) => void;
      error_callback?: (error: GoogleTokenError) => void;
    }) => GoogleCodeClient;
    revoke?: (token: string, done: () => void) => void;
  };
}

declare global {
  interface Window {
    google?: { accounts?: GoogleAccounts };
  }
}

export interface DriveLoginResult {
  data: CarryDatabase;
  fileId: string;
  syncStatus: Extract<SyncStatus, 'synced'>;
}

let accessToken = '';
let tokenExpiresAt = 0;
let serverAuthAvailable: boolean | null = null;
let inflightRefresh: Promise<boolean> | null = null;

function restoreStoredToken(): boolean {
  try {
    const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as StoredToken;
    if (parsed.accessToken && Date.now() < parsed.expiresAt) {
      accessToken = parsed.accessToken;
      tokenExpiresAt = parsed.expiresAt;
      return true;
    }
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
  return false;
}

function saveStoredToken(token: string, expiresInSeconds = 3599): void {
  accessToken = token;
  // Refresh 2 minutes before Google's 60-minute cutoff
  tokenExpiresAt = Date.now() + Math.max(expiresInSeconds - 120, 60) * 1000;
  try {
    const payload: StoredToken = { accessToken, expiresAt: tokenExpiresAt };
    localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

async function probeServerAuth(): Promise<boolean> {
  if (serverAuthAvailable !== null) return serverAuthAvailable;
  try {
    const res = await fetch('/api/google-auth', { method: 'GET', credentials: 'same-origin' });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      serverAuthAvailable = false;
      return false;
    }
    const payload = (await res.json()) as { configured?: boolean };
    serverAuthAvailable = Boolean(payload.configured);
    return serverAuthAvailable;
  } catch {
    serverAuthAvailable = false;
    return false;
  }
}

// Hydrate token cache and probe /api/google-auth on load so login clicks stay synchronous for mobile Safari
restoreStoredToken();
if (GOOGLE_CLIENT_ID && typeof window !== 'undefined') {
  void probeServerAuth();
}

export function isGoogleDriveConfigured(): boolean {
  return Boolean(GOOGLE_CLIENT_ID);
}

export function hasDriveAccessToken(): boolean {
  if (accessToken && Date.now() < tokenExpiresAt) return true;
  return restoreStoredToken();
}

export function clearDriveAccessToken(): void {
  const tokenToRevoke = accessToken;
  accessToken = '';
  tokenExpiresAt = 0;
  localStorage.removeItem(TOKEN_STORAGE_KEY);

  if (serverAuthAvailable) {
    void fetch('/api/google-auth', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'logout' }),
    }).catch(() => {});
  } else if (tokenToRevoke && window.google?.accounts?.oauth2?.revoke) {
    try {
      window.google.accounts.oauth2.revoke(tokenToRevoke, () => {});
    } catch {
      // Ignore revoke errors
    }
  }
}

async function silentRefreshAccessToken(): Promise<boolean> {
  if (inflightRefresh) return inflightRefresh;

  inflightRefresh = (async () => {
    try {
      const res = await fetch('/api/google-auth', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'refresh' }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) return false;

      const payload = (await res.json()) as GoogleTokenResponse;
      if (!payload.access_token) return false;

      serverAuthAvailable = true;
      saveStoredToken(payload.access_token, payload.expires_in || 3599);
      return true;
    } catch {
      return false;
    } finally {
      inflightRefresh = null;
    }
  })();

  return inflightRefresh;
}

export async function ensureDriveAccessToken(): Promise<boolean> {
  if (hasDriveAccessToken()) return true;
  return silentRefreshAccessToken();
}

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length > 1) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (parts[0] || 'User').slice(0, 2).toUpperCase();
}

async function createApiError(response: Response): Promise<Error & { status?: number }> {
  let detail = '';
  try {
    const payload = (await response.json()) as { error?: { message?: string } | string; error_description?: string };
    if (typeof payload.error === 'string') detail = payload.error_description || payload.error;
    else if (payload.error?.message) detail = payload.error.message;
  } catch {
    // Ignore non-JSON error bodies
  }
  const message = detail
    ? `Google Drive request failed (${response.status}): ${detail}`
    : `Google Drive request failed (${response.status})`;
  const error = new Error(message) as Error & { status?: number };
  error.status = response.status;
  return error;
}

async function googleFetch(url: string, init: RequestInit = {}, allowRetry = true): Promise<Response> {
  if (!hasDriveAccessToken()) {
    await silentRefreshAccessToken();
  }

  const response = await fetch(url, {
    cache: 'no-store',
    ...init,
    headers: { Authorization: `Bearer ${accessToken}`, ...(init.headers || {}) },
  });

  if (response.status === 401 && allowRetry) {
    accessToken = '';
    tokenExpiresAt = 0;
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    const refreshed = await silentRefreshAccessToken();
    if (refreshed) {
      return googleFetch(url, init, false);
    }
  }

  if (!response.ok) throw await createApiError(response);
  return response;
}

function requestImplicitToken(prompt: string, loginHint?: string): Promise<string> {
  if (!GOOGLE_CLIENT_ID) return Promise.reject(new Error('Google Drive is not configured'));
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    return Promise.reject(new Error('Google Identity Services is still loading. Please try again.'));
  }

  return new Promise((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: DRIVE_SCOPE,
      callback: (response) => {
        if (response.error || !response.access_token) {
          reject(new Error(response.error_description || response.error || 'Google authorization did not return a token'));
          return;
        }
        saveStoredToken(response.access_token, response.expires_in || 3599);
        resolve(accessToken);
      },
      error_callback: (err) => {
        reject(new Error(err.message || err.type || 'Google sign-in popup was closed or blocked'));
      },
    });
    client.requestAccessToken(loginHint ? { prompt, login_hint: loginHint } : { prompt });
  });
}

function requestPermanentAuthCode(loginHint?: string): Promise<string> {
  if (!GOOGLE_CLIENT_ID) return Promise.reject(new Error('Google Drive is not configured'));
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2?.initCodeClient) {
    return Promise.reject(new Error('Google Identity Services is still loading. Please try again.'));
  }

  return new Promise((resolve, reject) => {
    const codeClient = oauth2.initCodeClient!({
      client_id: GOOGLE_CLIENT_ID,
      scope: DRIVE_SCOPE,
      ux_mode: 'popup',
      prompt: 'consent',
      ...(loginHint ? { login_hint: loginHint } : {}),
      callback: (response) => {
        if (response.error || !response.code) {
          reject(new Error(response.error_description || response.error || 'Google authorization did not return a code'));
          return;
        }
        void (async () => {
          try {
            const exchangeRes = await fetch('/api/google-auth', {
              method: 'POST',
              credentials: 'same-origin',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'exchange', code: response.code }),
            });
            const payload = (await exchangeRes.json()) as GoogleTokenResponse & { error?: string };
            if (!exchangeRes.ok || !payload.access_token) {
              reject(new Error(payload.error || 'Failed to complete Google sign-in'));
              return;
            }
            saveStoredToken(payload.access_token, payload.expires_in || 3599);
            resolve(accessToken);
          } catch (err) {
            reject(err instanceof Error ? err : new Error('Failed to complete Google sign-in'));
          }
        })();
      },
      error_callback: (err) => {
        reject(new Error(err.message || err.type || 'Google sign-in popup was closed or blocked'));
      },
    });
    codeClient.requestCode();
  });
}

function authorizeInteractive(fallbackPrompt: string, loginHint?: string): Promise<string> {
  const usePermanentCodeFlow =
    serverAuthAvailable === true ||
    (serverAuthAvailable === null &&
      typeof window !== 'undefined' &&
      window.location.hostname !== 'localhost' &&
      window.location.hostname !== '127.0.0.1');

  if (usePermanentCodeFlow && window.google?.accounts?.oauth2?.initCodeClient) {
    return requestPermanentAuthCode(loginHint);
  }
  return requestImplicitToken(fallbackPrompt, loginHint);
}

export async function findCarryFile(): Promise<{ id: string } | null> {
  const query = encodeURIComponent(`name='${DRIVE_FILE_NAME}' and trashed=false`);
  const response = await googleFetch(`https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name,modifiedTime)`);
  const payload = (await response.json()) as { files?: Array<{ id: string; modifiedTime?: string }> };
  return payload.files?.[0] ?? null;
}

async function createCarryFile(data: CarryDatabase): Promise<string> {
  const boundary = `carry-${crypto.randomUUID()}`;
  const body = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify({ name: DRIVE_FILE_NAME, mimeType: 'application/json' }),
    `--${boundary}`,
    'Content-Type: application/json',
    '',
    JSON.stringify(data, null, 2),
    `--${boundary}--`,
    '',
  ].join('\r\n');
  const response = await googleFetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body,
  });
  return ((await response.json()) as { id: string }).id;
}

export async function downloadDriveData(fileId: string): Promise<CarryDatabase> {
  const response = await googleFetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`);
  return (await response.json()) as CarryDatabase;
}

export async function uploadDriveData(fileId: string, data: CarryDatabase): Promise<void> {
  await googleFetch(`https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data, null, 2),
  });
}

export async function signInWithGoogle(initialData: CarryDatabase): Promise<DriveLoginResult> {
  await authorizeInteractive('consent');
  const profileResponse = await googleFetch('https://www.googleapis.com/oauth2/v3/userinfo');
  const profile = (await profileResponse.json()) as { name?: string; email?: string };
  const now = new Date().toISOString();
  const file = await findCarryFile();
  let data: CarryDatabase;
  let fileId: string;

  if (file) {
    data = await downloadDriveData(file.id);
    fileId = file.id;
    data.meta.userName = data.meta.userName || profile.name || 'Carry User';
    data.meta.userEmail = data.meta.userEmail || profile.email || '';
    data.meta.userInitials = data.meta.userInitials || initialsFor(data.meta.userName);
    data.meta.lastLoginAt = now;
    data.meta.updatedAt = now;
    await uploadDriveData(fileId, data);
  } else {
    data = {
      ...initialData,
      meta: {
        ...initialData.meta,
        userName: profile.name || 'Carry User',
        userEmail: profile.email || '',
        userInitials: initialsFor(profile.name || 'Carry User'),
        lastLoginAt: now,
        updatedAt: now,
      },
    };
    fileId = await createCarryFile(data);
  }
  return { data, fileId, syncStatus: 'synced' };
}

export async function reconnectGoogleDrive(loginHint?: string): Promise<void> {
  if (await ensureDriveAccessToken()) return;
  try {
    await authorizeInteractive('', loginHint);
  } catch (error) {
    const message = error instanceof Error ? error.message.toLowerCase() : '';
    if (message.includes('interaction_required') || message.includes('consent_required') || message.includes('login_required')) {
      await authorizeInteractive('consent', loginHint);
      return;
    }
    throw error;
  }
}

export function isTokenExpired(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'status' in error && (error as { status?: number }).status === 401;
}
