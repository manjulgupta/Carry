import {
  Bell,
  CheckCircle2,
  Loader2,
  Moon,
  PenLine,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import BottomSheet from './BottomSheet';
import { useCarry } from '../context/CarryContext';
import {
  DEFAULT_PREFERENCES,
  disableReminders,
  enableReminders,
  getNotificationPermission,
  notificationSettingsEvent,
  notificationStorageKey,
  notificationsConfigured,
  notificationsSupported,
  readReminderPreferences,
  resumeReminders,
  syncPushSubscriptionState,
  updateReminderChoices,
  type ReminderPreferences,
} from '../services/notificationService';

const options: Array<{
  key: keyof ReminderPreferences;
  label: string;
  nudgeLabel: string;
  time: string;
  icon: typeof Sun;
  badgeStyle: string;
}> = [
  {
    key: 'morning',
    label: 'Review today’s tasks',
    nudgeLabel: 'Glance at today’s tasks and start warm',
    time: '9:00 AM',
    icon: Sun,
    badgeStyle:
      'bg-amber-500/15 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300',
  },
  {
    key: 'log',
    label: 'Log today’s work',
    nudgeLabel: 'Capture what you did before the day wraps',
    time: '5:00 PM',
    icon: PenLine,
    badgeStyle:
      'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300',
  },
  {
    key: 'plan',
    label: 'Review tomorrow’s plans',
    nudgeLabel: 'Line up tomorrow’s first step',
    time: '9:00 PM',
    icon: Moon,
    badgeStyle:
      'bg-indigo-500/15 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300',
  },
];

function ReminderHeroGraphic({ success }: { success: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="relative flex flex-col items-center pb-1 pt-2"
    >
      {/* Bell centerpiece with soft pulsing rings */}
      <div className="relative flex h-20 w-20 items-center justify-center">
        {!success && (
          <>
            <span className="notif-ring-pulse absolute inset-1 rounded-full border border-amber-500/35 dark:border-indigo-400/40" />
            <span
              className="notif-ring-pulse absolute inset-1 rounded-full border border-amber-500/25 dark:border-indigo-400/25"
              style={{ animationDelay: '1.3s' }}
            />
          </>
        )}
        <div
          className={`relative grid h-16 w-16 place-items-center rounded-2xl shadow-lg transition-colors ${
            success
              ? 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-emerald-500/25'
              : 'bg-gradient-to-br from-amber-400 via-amber-500 to-orange-500 text-white shadow-amber-500/25 dark:from-indigo-400 dark:via-indigo-500 dark:to-violet-600 dark:shadow-indigo-500/30'
          }`}
        >
          {success ? (
            <CheckCircle2 size={32} strokeWidth={2.2} />
          ) : (
            <svg
              viewBox="0 0 36 36"
              fill="none"
              className="notif-bell-sway h-9 w-9"
            >
              {/* Subtle sound arcs */}
              <path
                d="M7.5 14.5C7.5 10.6 9.3 7.7 11.4 6.2"
                stroke="currentColor"
                strokeOpacity="0.55"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M28.5 14.5C28.5 10.6 26.7 7.7 24.6 6.2"
                stroke="currentColor"
                strokeOpacity="0.55"
                strokeWidth="2"
                strokeLinecap="round"
              />
              {/* Bell body */}
              <path
                d="M18 6.5a1.5 1.5 0 0 1 1.5 1.5v.4c4 .7 7 4.2 7 8.4v4.2l1.8 2.8a1 1 0 0 1-.84 1.54H8.54a1 1 0 0 1-.84-1.54L9.5 21v-4.2c0-4.2 3-7.7 7-8.4V8A1.5 1.5 0 0 1 18 6.5Z"
                fill="currentColor"
              />
              {/* Clapper */}
              <path
                d="M15.2 26.5a2.8 2.8 0 0 0 5.6 0"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
          )}
          {!success && (
            <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 ring-2 ring-[#FAF8F4] dark:ring-[#141720]">
              <span className="h-1.5 w-1.5 rounded-full bg-white" />
            </span>
          )}
        </div>
      </div>

      {/* Mini notification preview card */}
      {!success && (
        <div className="mt-3 flex w-full items-center gap-2.5 rounded-2xl border border-[#E6E1D6] bg-white/95 px-3 py-2 text-left shadow-[0_6px_18px_-8px_rgba(25,25,24,0.12)] dark:border-white/10 dark:bg-[#1A1E29] dark:shadow-none">
          <img
            src="/icons/web-app-manifest-192x192.png"
            alt=""
            className="h-8 w-8 shrink-0 rounded-lg object-cover ring-1 ring-black/5 dark:ring-white/10"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-[11px] font-semibold text-[#191918] dark:text-[#F3F4F6]">
                Carry · Log your work
              </span>
              <span className="shrink-0 text-[10px] text-[#6B6A65] dark:text-[#8A8F98]">
                now
              </span>
            </div>
            <p className="truncate text-[11px] text-[#63615C] dark:text-[#9CA3AF]">
              Take a moment to log today &amp; set tomorrow.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function NotificationSheet() {
  const { isAuthenticated } = useCarry();
  const { pathname } = useLocation();
  const configured = notificationsConfigured();
  const supported = notificationsSupported();

  const [saved, setSaved] = useState(readReminderPreferences);
  const [permission, setPermission] = useState<NotificationPermission>(
    getNotificationPermission
  );
  const [choices, setChoices] = useState<ReminderPreferences>(DEFAULT_PREFERENCES);
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [popupReady, setPopupReady] = useState(false);
  const [guideVisible, setGuideVisible] = useState(
    () =>
      typeof document !== 'undefined' &&
      document.body.dataset.carryGuideOpen === 'true'
  );
  const [checkingSubscription, setCheckingSubscription] = useState(
    () =>
      configured &&
      supported &&
      getNotificationPermission() === 'granted' &&
      !readReminderPreferences().enabled &&
      !readReminderPreferences().explicitlyDisabled
  );
  const [subscriptionStatus, setSubscriptionStatus] = useState<
    'idle' | 'subscribed' | 'unsubscribed' | 'unknown'
  >('idle');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [nudgeError, setNudgeError] = useState('');
  const [nudgeSuccess, setNudgeSuccess] = useState(false);
  const [keepPopupForResult, setKeepPopupForResult] = useState(false);

  const isPublicRoute = pathname === '/' || pathname === '/privacy-policy';
  const isEnabled = saved.enabled && permission === 'granted';

  // Keep OneSignal active for enabled users, and verify real opt-in state when permission is already granted
  useEffect(() => {
    if (!configured || !supported) return;
    let cancelled = false;
    const current = readReminderPreferences();
    const currentPerm = getNotificationPermission();

    if (current.enabled && currentPerm === 'granted') {
      void resumeReminders().catch(() => {});
      setSubscriptionStatus('subscribed');
      setCheckingSubscription(false);
      return;
    }

    if (currentPerm === 'granted' && !current.explicitlyDisabled) {
      setCheckingSubscription(true);
      void syncPushSubscriptionState().then((status) => {
        if (cancelled) return;
        setSubscriptionStatus(status);
        setSaved(readReminderPreferences());
        setPermission(getNotificationPermission());
        setCheckingSubscription(false);
      });
      return () => {
        cancelled = true;
      };
    }

    setCheckingSubscription(false);
    return undefined;
  }, [configured, supported, isAuthenticated, permission]);

  // Keep state synced across browser focus, visibility, permission changes, and other tabs
  useEffect(() => {
    const syncState = () => {
      setSaved(readReminderPreferences());
      setPermission(getNotificationPermission());
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') syncState();
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === notificationStorageKey || event.key === null) {
        syncState();
      }
    };
    const onGuideVisibility = () => {
      setGuideVisible(document.body.dataset.carryGuideOpen === 'true');
    };

    window.addEventListener('focus', syncState);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('storage', onStorage);
    window.addEventListener('carry-guide-visibility', onGuideVisibility);

    let permissionStatus: PermissionStatus | null = null;
    if (
      'permissions' in navigator &&
      typeof navigator.permissions.query === 'function'
    ) {
      navigator.permissions
        .query({ name: 'notifications' as PermissionName })
        .then((status) => {
          permissionStatus = status;
          status.onchange = syncState;
        })
        .catch(() => {});
    }

    return () => {
      window.removeEventListener('focus', syncState);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('carry-guide-visibility', onGuideVisibility);
      if (permissionStatus) permissionStatus.onchange = null;
    };
  }, []);

  // Open settings BottomSheet when requested from the header menu
  useEffect(() => {
    const show = () => {
      const current = readReminderPreferences();
      setSaved(current);
      setPermission(getNotificationPermission());
      setChoices(current.choices);
      setError('');
      setOpen(true);
    };
    window.addEventListener(notificationSettingsEvent, show);
    return () => window.removeEventListener(notificationSettingsEvent, show);
  }, []);

  // Auto-dismiss after showing the brief success confirmation inside the popup
  useEffect(() => {
    if (!nudgeSuccess) return;
    const id = window.setTimeout(() => {
      setDismissed(true);
      setKeepPopupForResult(false);
      setNudgeSuccess(false);
    }, 1600);
    return () => window.clearTimeout(id);
  }, [nudgeSuccess]);

  const eligibleForNudge =
    isAuthenticated &&
    !isPublicRoute &&
    configured &&
    supported &&
    !isEnabled &&
    !saved.explicitlyDisabled &&
    !dismissed &&
    !open &&
    !guideVisible &&
    !checkingSubscription &&
    subscriptionStatus !== 'subscribed' &&
    subscriptionStatus !== 'unknown' &&
    permission !== 'denied';

  const shouldShowPopup =
    (eligibleForNudge && popupReady) || (keepPopupForResult && !dismissed && !open);

  // Short calm delay before presenting the popup so page layout paints first
  useEffect(() => {
    if (!eligibleForNudge) {
      setPopupReady(false);
      return;
    }
    const id = window.setTimeout(() => setPopupReady(true), 550);
    return () => window.clearTimeout(id);
  }, [eligibleForNudge]);

  function closePopup() {
    setDismissed(true);
    setKeepPopupForResult(false);
    setNudgeSuccess(false);
    setNudgeError('');
  }

  async function enableFromPopup() {
    setBusy(true);
    setNudgeError('');
    try {
      const targetChoices = Object.values(saved.choices).some(Boolean)
        ? saved.choices
        : DEFAULT_PREFERENCES;
      await enableReminders(targetChoices);
      setSaved(readReminderPreferences());
      setPermission(getNotificationPermission());
      setSubscriptionStatus('subscribed');
      setKeepPopupForResult(true);
      setNudgeSuccess(true);
    } catch (cause) {
      const nextPermission = getNotificationPermission();
      setPermission(nextPermission);
      setKeepPopupForResult(true);
      setNudgeError(
        cause instanceof Error
          ? cause.message
          : 'Could not enable notifications.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function perform(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await action();
      const updated = readReminderPreferences();
      setSaved(updated);
      setPermission(getNotificationPermission());
      setSubscriptionStatus(updated.enabled ? 'subscribed' : 'unsubscribed');
      setOpen(false);
      if (updated.enabled || updated.explicitlyDisabled) {
        setDismissed(true);
        setKeepPopupForResult(false);
      }
    } catch (cause) {
      setPermission(getNotificationPermission());
      setError(
        cause instanceof Error ? cause.message : 'Could not update reminders.'
      );
    } finally {
      setBusy(false);
    }
  }

  const primary =
    'min-h-[44px] rounded-xl bg-[#191918] px-4 text-sm font-semibold text-white disabled:opacity-50 dark:bg-white dark:text-black';

  const popup =
    shouldShowPopup && typeof document !== 'undefined'
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="carry-notif-nudge-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          >
            <div className="notif-popup-enter relative max-h-[90dvh] w-full max-w-[385px] overflow-y-auto rounded-3xl border border-[#E6E1D6] bg-[#FAF8F4] p-5 shadow-2xl dark:border-white/15 dark:bg-[#141720]">
              {/* Warm ambient header glow matching MainPage guide modal */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-x-0 top-0 h-36 ${
                  nudgeSuccess
                    ? 'bg-[radial-gradient(ellipse_80%_75%_at_50%_0%,rgba(16,185,129,0.22),transparent)] dark:bg-[radial-gradient(ellipse_80%_75%_at_50%_0%,rgba(16,185,129,0.26),transparent)]'
                    : 'bg-[radial-gradient(ellipse_85%_75%_at_50%_0%,rgba(245,158,11,0.22),rgba(99,102,241,0.06),transparent)] dark:bg-[radial-gradient(ellipse_85%_75%_at_50%_0%,rgba(99,102,241,0.30),rgba(245,158,11,0.08),transparent)]'
                }`}
              />

              {/* Mandatory close cross */}
              <button
                type="button"
                onClick={closePopup}
                aria-label="Close notification prompt"
                className="absolute right-3.5 top-3.5 z-10 grid min-h-[40px] min-w-[40px] place-items-center rounded-full text-[#63615C] transition hover:bg-black/5 hover:text-[#191918] active:scale-95 dark:text-[#9CA3AF] dark:hover:bg-white/10 dark:hover:text-white"
              >
                <X size={18} />
              </button>

              <div className="relative">
                <ReminderHeroGraphic success={nudgeSuccess} />

                {nudgeSuccess ? (
                  <div className="mt-4 text-center">
                    <span className="inline-block rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">
                      Reminders On
                    </span>
                    <h2
                      id="carry-notif-nudge-title"
                      className="mt-2 text-xl font-semibold tracking-tight text-[#191918] dark:text-[#F3F4F6]"
                    >
                      You’re in the loop!
                    </h2>
                    <p className="mt-1.5 text-sm leading-5 text-[#63615C] dark:text-[#9CA3AF]">
                      Gentle daily reminders are active. Carry will nudge you at
                      your chosen times.
                    </p>
                    <button
                      type="button"
                      onClick={closePopup}
                      className="mt-5 flex min-h-[46px] w-full items-center justify-center rounded-2xl bg-[#191918] px-4 text-sm font-semibold text-[#FAF9F6] transition active:scale-[0.99] dark:bg-white dark:text-[#0B0D12]"
                    >
                      Done
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="mt-3 text-center">
                      <span className="inline-block rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:bg-amber-400/15 dark:text-amber-300">
                        Stay in the loop
                      </span>
                      <h2
                        id="carry-notif-nudge-title"
                        className="mt-2 text-xl font-semibold tracking-tight text-[#191918] dark:text-[#F3F4F6]"
                      >
                        Turn on daily reminders
                      </h2>
                      <p className="mt-1.5 text-xs leading-5 text-[#63615C] dark:text-[#9CA3AF]">
                        Enable notifications so you stay in the loop—we’ll send
                        calm reminders to log today’s work, plan tomorrow, and
                        protect your streak.
                      </p>
                    </div>

                    

                    {nudgeError && (
                      <p
                        role="alert"
                        className="mt-3 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs leading-5 text-rose-700 dark:text-rose-300"
                      >
                        {nudgeError}
                      </p>
                    )}

                    <div className="mt-4 space-y-2">
                      {permission === 'denied' ? (
                        <button
                          type="button"
                          onClick={closePopup}
                          className="flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-[#191918] px-4 text-sm font-semibold text-[#FAF9F6] transition active:scale-[0.99] dark:bg-white dark:text-[#0B0D12]"
                        >
                          Close
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void enableFromPopup()}
                            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#191918] px-4 text-sm font-semibold text-[#FAF9F6] shadow-sm transition hover:opacity-95 active:scale-[0.99] disabled:opacity-60 dark:bg-white dark:text-[#0B0D12]"
                          >
                            {busy ? (
                              <>
                                <Loader2 size={16} className="animate-spin" />
                                <span>Enabling…</span>
                              </>
                            ) : (
                              <>
                                <Bell size={16} />
                                <span>Enable notifications</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setChoices(saved.choices);
                              setError('');
                              setNudgeError('');
                              setKeepPopupForResult(false);
                              setOpen(true);
                            }}
                            className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl text-xs font-medium text-[#63615C] transition hover:bg-black/5 hover:text-[#191918] dark:text-[#9CA3AF] dark:hover:bg-white/5 dark:hover:text-white"
                          >
                            <SlidersHorizontal size={13} />
                            <span>Customize reminder times</span>
                          </button>
                        </>
                      )}
                    </div>

                    <p className="mt-2 text-center text-[10px] leading-4 text-[#6B6A65] dark:text-[#8A8F98]">
                      Change anytime in
                      your profile menu.
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      {popup}
      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title="Daily reminders"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#63615C] dark:text-[#9CA3AF]">
            Choose your reminders in your device’s local time. They can arrive
            while Carry is closed.
          </p>
          <div className="space-y-2">
            {options.map(({ key, label, time }) => (
              <label
                key={key}
                className="flex min-h-[48px] items-center gap-3 rounded-xl border border-[#E6E1D6] px-3 dark:border-white/10"
              >
                <input
                  type="checkbox"
                  checked={choices[key]}
                  onChange={(event) =>
                    setChoices({ ...choices, [key]: event.target.checked })
                  }
                  className="h-5 w-5 accent-amber-600"
                />
                <span className="flex-1 text-sm font-medium">{label}</span>
                <span className="text-sm opacity-70">{time}</span>
              </label>
            ))}
          </div>
          {!configured && (
            <p className="text-sm">
              Reminders are not configured on this deployment yet.
            </p>
          )}
          {configured && !supported && (
            <p className="text-sm">
              Web push is unavailable here. On iPhone, add Carry to your Home
              Screen and open it there.
            </p>
          )}
          {permission === 'denied' && supported && (
            <p className="text-sm">
              Allow notifications in your browser’s site settings to enable
              reminders.
            </p>
          )}
          {configured && supported && (
            <button
              className={primary}
              disabled={
                busy ||
                !Object.values(choices).some(Boolean) ||
                permission === 'denied'
              }
              onClick={() =>
                void perform(() =>
                  isEnabled
                    ? updateReminderChoices(choices)
                    : enableReminders(choices)
                )
              }
            >
              {isEnabled ? 'Save preferences' : 'Allow notifications'}
            </button>
          )}
          {isEnabled && (
            <button
              className="min-h-[44px] px-3 text-sm font-semibold text-rose-600 dark:text-rose-400"
              disabled={busy}
              onClick={() => void perform(() => disableReminders(choices))}
            >
              Turn off reminders
            </button>
          )}
          <p className="text-xs text-[#63615C] dark:text-[#9CA3AF]">
            Carry uses OneSignal to deliver push notifications. Your planner
            entries are never included.
          </p>
          {error && (
            <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}
        </div>
      </BottomSheet>
    </>
  );
}
