export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

export interface InstallState {
  installed: boolean;
  canPrompt: boolean;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installedThisSession = false;
let initialized = false;
let registeredWorker = false;
const listeners = new Set<(state: InstallState) => void>();

export function isStandaloneApp(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.matchMedia?.('(display-mode: minimal-ui)').matches ||
    window.matchMedia?.('(display-mode: window-controls-overlay)').matches ||
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

export function isIOSDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export function isIOSNonSafariBrowser(): boolean {
  if (!isIOSDevice()) return false;
  return /CriOS|FxiOS|EdgiOS|OPiOS/.test(navigator.userAgent || '');
}

export function isDesktopSafari(): boolean {
  if (typeof navigator === 'undefined' || isIOSDevice()) return false;
  const ua = navigator.userAgent || '';
  return /Safari/.test(ua) && !/Chrome|Chromium|Edg|OPR|Firefox|Android/.test(ua);
}

export function getInstallState(): InstallState {
  return {
    installed: installedThisSession || isStandaloneApp(),
    canPrompt: deferredPrompt !== null,
  };
}

function notify() {
  const state = getInstallState();
  listeners.forEach((listener) => listener(state));
}

export function initPwa() {
  if (typeof window === 'undefined' || initialized) return;
  initialized = true;

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    notify();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    installedThisSession = true;
    notify();
  });

  const media = window.matchMedia?.('(display-mode: standalone)');
  if (media) {
    const onChange = () => notify();
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', onChange);
    } else if (typeof media.addListener === 'function') {
      media.addListener(onChange);
    }
  }

  registerAppServiceWorker();
}

export function registerAppServiceWorker() {
  if (
    registeredWorker ||
    typeof window === 'undefined' ||
    !window.isSecureContext ||
    !('serviceWorker' in navigator)
  ) {
    return;
  }
  registeredWorker = true;
  navigator.serviceWorker
    .register('/OneSignalSDKWorker.js', { scope: '/' })
    .catch(() => {
      registeredWorker = false;
    });
}

export function subscribeInstallState(listener: (state: InstallState) => void): () => void {
  initPwa();
  listeners.add(listener);
  listener(getInstallState());
  return () => {
    listeners.delete(listener);
  };
}

export async function promptInstallApp(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferredPrompt) return 'unavailable';
  const promptEvent = deferredPrompt;
  deferredPrompt = null;
  notify();
  try {
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === 'accepted') installedThisSession = true;
    notify();
    return outcome;
  } catch {
    notify();
    return 'dismissed';
  }
}
