export type ReminderPreferences = { morning: boolean; log: boolean; plan: boolean };
export type StoredReminderState = {
  enabled: boolean;
  choices: ReminderPreferences;
  explicitlyDisabled: boolean;
};
export const DEFAULT_PREFERENCES: ReminderPreferences = { morning: true, log: true, plan: true };
const STORAGE_KEY = 'carry_reminder_preferences';
const EVENT = 'carry-open-notification-settings';
const appId = import.meta.env.VITE_ONESIGNAL_APP_ID as string | undefined;

interface OneSignalSDK {
  init(options: object): Promise<void>;
  User: {
    addTags(tags: Record<string, string>): void | Promise<void>;
    PushSubscription: { optIn(): void | Promise<void>; optOut(): void | Promise<void>; optedIn: boolean };
  };
}
declare global {
  interface Window {
    OneSignalDeferred?: Array<(sdk: OneSignalSDK) => void>;
  }
}

export function notificationsConfigured() { return Boolean(appId); }
export function notificationsSupported() {
  return window.isSecureContext && 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;
}
export function getNotificationPermission(): NotificationPermission {
  return typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'denied';
}
export function readReminderPreferences(): StoredReminderState {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    return {
      enabled: saved?.enabled === true,
      choices: { ...DEFAULT_PREFERENCES, ...saved?.choices },
      explicitlyDisabled: saved?.explicitlyDisabled === true,
    };
  } catch {
    return { enabled: false, choices: { ...DEFAULT_PREFERENCES }, explicitlyDisabled: false };
  }
}
function savePreferences(enabled: boolean, choices: ReminderPreferences, explicitlyDisabled = false) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ enabled, choices, explicitlyDisabled }));
}

let sdkPromise: Promise<OneSignalSDK> | null = null;
function loadSDK(): Promise<OneSignalSDK> {
  if (sdkPromise) return sdkPromise;
  if (!appId) return Promise.reject(new Error('Notifications are not configured yet.'));
  sdkPromise = new Promise<OneSignalSDK>((resolve, reject) => {
    window.OneSignalDeferred ||= [];
    const timeout = window.setTimeout(() => reject(new Error('Notification service did not respond. Try again.')), 20000);
    window.OneSignalDeferred.push(async sdk => {
      try {
        await sdk.init({ appId, allowLocalhostAsSecureOrigin: true, notifyButton: { enable: false },
          promptOptions: { slidedown: { prompts: [] } } });
        window.clearTimeout(timeout);
        resolve(sdk);
      } catch (error) {
        window.clearTimeout(timeout);
        reject(error);
      }
    });
    if (!document.querySelector('script[data-carry-onesignal]')) {
      const script = document.createElement('script');
      script.src = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js';
      script.async = true;
      script.dataset.carryOnesignal = 'true';
      script.onerror = () => { window.clearTimeout(timeout); script.remove(); reject(new Error('Could not load notifications.')); };
      document.head.appendChild(script);
    }
  }).catch(error => { sdkPromise = null; throw error; });
  return sdkPromise;
}

function tags(choices: ReminderPreferences) {
  return Object.fromEntries(Object.entries(choices).map(([key, value]) => ['carry_' + key, value ? '1' : '0']));
}

export async function enableReminders(choices: ReminderPreferences) {
  if (!notificationsSupported()) throw new Error('This browser does not support web push. On iPhone, add Carry to your Home Screen first.');
  // Request directly from the user’s click for browsers that require a gesture.
  const permission = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
  if (permission !== 'granted') throw new Error('Notifications are blocked. You can allow them in your browser’s site settings.');
  const sdk = await loadSDK();
  // Create the subscription first so the tags attach to the push subscription.
  await sdk.User.PushSubscription.optIn();
  await sdk.User.addTags(tags(choices));
  savePreferences(true, choices);
}

export async function resumeReminders() {
  if (readReminderPreferences().enabled && notificationsSupported() && Notification.permission === 'granted') {
    await loadSDK();
  }
}

export type PushSubscriptionCheck = 'subscribed' | 'unsubscribed' | 'unknown';

export async function syncPushSubscriptionState(): Promise<PushSubscriptionCheck> {
  if (!appId || !notificationsSupported()) return 'unknown';
  if (Notification.permission !== 'granted') return 'unsubscribed';
  const current = readReminderPreferences();
  if (current.enabled) {
    try {
      await loadSDK();
    } catch {
      // Keep local enabled state intact if SDK fails transiently
    }
    return 'subscribed';
  }
  try {
    const sdk = await loadSDK();
    if (sdk.User.PushSubscription.optedIn) {
      savePreferences(true, current.choices, false);
      return 'subscribed';
    }
    return 'unsubscribed';
  } catch {
    return 'unknown';
  }
}

export async function updateReminderChoices(choices: ReminderPreferences) {
  const sdk = await loadSDK();
  await sdk.User.addTags(tags(choices));
  savePreferences(true, choices, false);
}

export async function disableReminders(choices: ReminderPreferences) {
  const sdk = await loadSDK();
  await sdk.User.PushSubscription.optOut();
  savePreferences(false, choices, true);
}

export function openNotificationSettings() {
  window.dispatchEvent(new Event(EVENT));
}
export const notificationSettingsEvent = EVENT;
export const notificationStorageKey = STORAGE_KEY;
