import { GOOGLE_CLIENT_ID } from '../config';
import type { CarryDatabase, SyncStatus } from '../types';
import { normalizeDatabase } from '../utils/database';

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file openid profile email';
const DRIVE_FILE_NAME = 'carry_data.json';
const TOKEN_STORAGE_KEY = 'carry_drive_token';
const OAUTH_SIGNAL_KEY = 'carry_oauth_signal';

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

interface OAuthPopupPayload extends GoogleTokenResponse {
  ok?: boolean;
  type?: string;
}

interface GoogleTokenError {
  type?: string;
  message?: string;
}

interface GoogleTokenClient {
  requestAccessToken: (options: { prompt: string; login_hint?: string }) => void;
}

interface GoogleAccounts {
  oauth2: {
    initTokenClient: (options: {
      client_id: string;
      scope: string;
      callback: (response: GoogleTokenResponse) => void;
      error_callback?: (error: GoogleTokenError) => void;
    }) => GoogleTokenClient;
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
    const res = await fetch('/api/google-auth', {
      method: 'GET',
      cache: 'no-store',
      credentials: 'same-origin',
    });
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
  localStorage.removeItem(OAUTH_SIGNAL_KEY);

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

async function attemptServerRefresh(): Promise<'ok' | 'unauthorized' | 'transient'> {
  try {
    const res = await fetch('/api/google-auth', {
      method: 'POST',
      cache: 'no-store',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'refresh' }),
    });
    const contentType = res.headers.get('content-type') || '';
    if (res.status === 401 || !contentType.includes('application/json')) {
      return 'unauthorized';
    }
    if (!res.ok) {
      return 'transient';
    }

    const payload = (await res.json()) as GoogleTokenResponse;
    if (!payload.access_token) return 'unauthorized';

    serverAuthAvailable = true;
    saveStoredToken(payload.access_token, payload.expires_in || 3599);
    return 'ok';
  } catch {
    return 'transient';
  }
}

async function silentRefreshAccessToken(): Promise<boolean> {
  if (inflightRefresh) return inflightRefresh;

  inflightRefresh = (async () => {
    try {
      const first = await attemptServerRefresh();
      if (first === 'ok') return true;
      if (first === 'unauthorized') return false;

      // Retry once after 1.2s in case mobile Wi-Fi/cellular is waking from sleep
      await new Promise((r) => window.setTimeout(r, 1200));
      const second = await attemptServerRefresh();
      return second === 'ok';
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
  const method = (init.method || 'GET').toUpperCase();
  const isDriveWrite = method !== 'GET' && (
    url.includes('drive/v3/files') ||
    url.includes('upload/drive/v3/files')
  );
  const notifyDriveWrite = (status: 'saved' | 'failed') => {
    if (isDriveWrite) {
      window.dispatchEvent(new CustomEvent('carry-drive-toast', { detail: { status } }));
    }
  };

  if (!hasDriveAccessToken()) {
    await silentRefreshAccessToken();
  }

  try {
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
    notifyDriveWrite('saved');
    return response;
  } catch (error) {
    notifyDriveWrite('failed');
    throw error;
  }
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

function requestServerOAuthPopup(loginHint?: string): Promise<string> {
  return new Promise((resolve, reject) => {
    localStorage.removeItem(OAUTH_SIGNAL_KEY);
    const params = new URLSearchParams({ action: 'login' });
    if (loginHint) params.set('login_hint', loginHint);
    const url = `/api/google-auth?${params.toString()}`;

    const width = 500;
    const height = 650;
    const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
    const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));
    const popup = window.open(
      url,
      'carry_google_oauth',
      `width=${width},height=${height},left=${left},top=${top},menubar=no,toolbar=no,status=no`
    );

    if (!popup) {
      reject(new Error('Sign-in popup was blocked by the browser. Please allow popups and try again.'));
      return;
    }

    let settled = false;
    let channel: BroadcastChannel | null = null;

    const cleanup = () => {
      window.removeEventListener('message', onMessage);
      window.removeEventListener('storage', onStorage);
      window.clearInterval(pollTimer);
      if (channel) {
        channel.close();
        channel = null;
      }
    };

    const handlePayload = (payload: OAuthPopupPayload) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (payload.ok && payload.access_token) {
        serverAuthAvailable = true;
        saveStoredToken(payload.access_token, payload.expires_in || 3599);
        resolve(accessToken);
      } else {
        reject(new Error(payload.error_description || payload.error || 'Google sign-in could not complete'));
      }
    };

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data as OAuthPopupPayload | null;
      if (data?.type === 'carry_google_oauth') {
        handlePayload(data);
      }
    };

    const onStorage = (event: StorageEvent) => {
      if (event.key !== OAUTH_SIGNAL_KEY || !event.newValue) return;
      try {
        handlePayload(JSON.parse(event.newValue) as OAuthPopupPayload);
      } catch {
        // Ignore malformed storage values
      }
    };

    window.addEventListener('message', onMessage);
    window.addEventListener('storage', onStorage);

    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel('carry_google_oauth');
      channel.onmessage = (event) => {
        if (event.data) handlePayload(event.data as OAuthPopupPayload);
      };
    }

    const pollTimer = window.setInterval(() => {
      if (popup.closed && !settled) {
        window.setTimeout(() => {
          if (settled) return;
          if (restoreStoredToken()) {
            settled = true;
            cleanup();
            resolve(accessToken);
            return;
          }
          settled = true;
          cleanup();
          reject(new Error('Google sign-in popup was closed'));
        }, 400);
      }
    }, 500);
  });
}

function authorizeInteractive(fallbackPrompt: string, loginHint?: string): Promise<string> {
  const isLocalhost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  if (serverAuthAvailable === true || (serverAuthAvailable === null && !isLocalhost)) {
    return requestServerOAuthPopup(loginHint);
  }
  return requestImplicitToken(fallbackPrompt, loginHint);
}

export async function findCarryFile(): Promise<{ id: string; modifiedTime?: string } | null> {
  const query = encodeURIComponent(`name='${DRIVE_FILE_NAME}' and trashed=false`);
  const response = await googleFetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&orderBy=modifiedTime%20desc&fields=files(id,name,modifiedTime)`
  );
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
    const downloaded = normalizeDatabase(await downloadDriveData(file.id));
    if (!downloaded) throw new Error('Your carry_data.json has an unsupported format.');
    data = downloaded;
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
  await authorizeInteractive('consent', loginHint);
}

export function isTokenExpired(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'status' in error && (error as { status?: number }).status === 401;
}
