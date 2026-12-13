import { GOOGLE_CLIENT_ID } from '../config';
import type { CarryDatabase, SyncStatus } from '../types';

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file openid profile email';
const DRIVE_FILE_NAME = 'carry_data.json';
let accessToken = '';
let tokenClient: GoogleTokenClient | null = null;

interface GoogleTokenResponse { access_token?: string; error?: string; error_description?: string; }
interface GoogleTokenError { type?: string; message?: string; }
interface GoogleTokenClient { requestAccessToken: (options: { prompt: string }) => void; }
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

declare global { interface Window { google?: { accounts?: GoogleAccounts }; } }

export interface DriveLoginResult {
  data: CarryDatabase;
  fileId: string;
  syncStatus: Extract<SyncStatus, 'synced'>;
}

export function isGoogleDriveConfigured(): boolean {
  return Boolean(GOOGLE_CLIENT_ID);
}

export function hasDriveAccessToken(): boolean {
  return Boolean(accessToken);
}

export function clearDriveAccessToken(): void {
  if (accessToken && window.google?.accounts?.oauth2?.revoke) {
    try { window.google.accounts.oauth2.revoke(accessToken, () => {}); } catch { /* ignore revoke errors */ }
  }
  accessToken = '';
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
  } catch { /* ignore non-JSON error bodies */ }
  const message = detail
    ? `Google Drive request failed (${response.status}): ${detail}`
    : `Google Drive request failed (${response.status})`;
  const error = new Error(message) as Error & { status?: number };
  error.status = response.status;
  return error;
}

async function googleFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const response = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${accessToken}`, ...(init.headers || {}) },
  });
  if (!response.ok) throw await createApiError(response);
  return response;
}

function requestToken(prompt: string): Promise<string> {
  if (!GOOGLE_CLIENT_ID) return Promise.reject(new Error('Google Drive is not configured'));
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    return Promise.reject(new Error('Google Identity Services is still loading. Please try again.'));
  }
  return new Promise((resolve, reject) => {
    tokenClient = oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: DRIVE_SCOPE,
      callback: (response) => {
        if (response.error || !response.access_token) {
          reject(new Error(response.error_description || response.error || 'Google authorization did not return a token'));
          return;
        }
        accessToken = response.access_token;
        resolve(accessToken);
      },
      error_callback: (err) => {
        reject(new Error(err.message || err.type || 'Google sign-in popup was closed or blocked'));
      },
    });
    tokenClient.requestAccessToken({ prompt });
  });
}

async function findCarryFile(): Promise<{ id: string } | null> {
  const query = encodeURIComponent(`name='${DRIVE_FILE_NAME}' and trashed=false`);
  const response = await googleFetch(`https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name,modifiedTime)`);
  const payload = (await response.json()) as { files?: Array<{ id: string }> };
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

export async function uploadDriveData(fileId: string, data: CarryDatabase): Promise<void> {
  await googleFetch(`https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data, null, 2),
  });
}

export async function signInWithGoogle(initialData: CarryDatabase): Promise<DriveLoginResult> {
  await requestToken('consent');
  const profileResponse = await googleFetch('https://www.googleapis.com/oauth2/v3/userinfo');
  const profile = (await profileResponse.json()) as { name?: string; email?: string };
  const now = new Date().toISOString();
  const file = await findCarryFile();
  let data: CarryDatabase;
  let fileId: string;

  if (file) {
    const download = await googleFetch(`https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`);
    data = (await download.json()) as CarryDatabase;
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

export async function reconnectGoogleDrive(): Promise<void> {
  try {
    await requestToken('');
  } catch (error) {
    const message = error instanceof Error ? error.message.toLowerCase() : '';
    if (message.includes('interaction_required') || message.includes('consent_required') || message.includes('login_required')) {
      await requestToken('consent');
      return;
    }
    throw error;
  }
}

export function isTokenExpired(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'status' in error && (error as { status?: number }).status === 401;
}
