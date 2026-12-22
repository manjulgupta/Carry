import { Bell, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import BottomSheet from './BottomSheet';
import {
  DEFAULT_PREFERENCES, disableReminders, enableReminders, getNotificationPermission, notificationSettingsEvent,
  notificationsConfigured, notificationsSupported, readReminderPreferences, resumeReminders, updateReminderChoices,
  type ReminderPreferences,
} from '../services/notificationService';

const options: Array<{ key: keyof ReminderPreferences; label: string; time: string }> = [
  { key: 'morning', label: 'Review today’s tasks', time: '9 AM' },
  { key: 'log', label: 'Log today’s work', time: '5 PM' },
  { key: 'plan', label: 'Review tomorrow’s plans', time: '9 PM' },
];

export default function NotificationSheet() {
  const [saved, setSaved] = useState(readReminderPreferences);
  const [permission, setPermission] = useState<NotificationPermission>(getNotificationPermission);
  const [choices, setChoices] = useState<ReminderPreferences>(DEFAULT_PREFERENCES);
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const configured = notificationsConfigured();
  const supported = notificationsSupported();
  const isEnabled = saved.enabled && permission === 'granted';

  useEffect(() => {
    if (configured) void resumeReminders().catch(() => {});
  }, [configured]);

  useEffect(() => {
    const syncState = () => {
      setSaved(readReminderPreferences());
      setPermission(getNotificationPermission());
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') syncState();
    };
    window.addEventListener('focus', syncState);
    document.addEventListener('visibilitychange', onVisibilityChange);

    let permissionStatus: PermissionStatus | null = null;
    if ('permissions' in navigator && typeof navigator.permissions.query === 'function') {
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
      if (permissionStatus) permissionStatus.onchange = null;
    };
  }, []);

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

  async function perform(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await action();
      setSaved(readReminderPreferences());
      setPermission(getNotificationPermission());
      setOpen(false);
      setDismissed(true);
    } catch (cause) {
      setPermission(getNotificationPermission());
      setError(cause instanceof Error ? cause.message : 'Could not update reminders.');
    } finally { setBusy(false); }
  }

  const showToast = configured && supported && !isEnabled && !dismissed && permission !== 'denied';

  useEffect(() => {
    if (!showToast) return;
    setLeaving(false);
    const fadeId = window.setTimeout(() => setLeaving(true), 5000);
    const hideId = window.setTimeout(() => setDismissed(true), 5300);
    return () => {
      window.clearTimeout(fadeId);
      window.clearTimeout(hideId);
    };
  }, [showToast]);
  const primary = 'min-h-[44px] rounded-xl bg-[#191918] px-4 text-sm font-semibold text-white disabled:opacity-50 dark:bg-white dark:text-black';

  return <>
    {showToast && <aside className={`pointer-events-auto flex w-full items-center gap-2 rounded-2xl border border-[#E6E1D6] bg-white p-3 text-[#191918] shadow-xl transition-all duration-300 ease-out dark:border-white/10 dark:bg-[#171A23] dark:text-white ${leaving ? 'pointer-events-none -translate-y-2 scale-95 opacity-0' : 'translate-y-0 scale-100 opacity-100'}`} aria-label="Notification invitation">
      <Bell size={19} className="shrink-0" />
      <button className="min-h-[40px] flex-1 text-left" onClick={() => {
        setChoices(saved.choices); setError(''); setOpen(true);
      }}><span className="block text-sm font-semibold">Allow daily reminders</span><span className="block text-xs opacity-75">Choose when Carry nudges you.</span></button>
      <button className="grid min-h-[40px] min-w-[40px] place-items-center" aria-label="Dismiss reminder invitation" onClick={() => setDismissed(true)}><X size={17} /></button>
    </aside>}
    <BottomSheet open={open} onClose={() => setOpen(false)} title="Daily reminders">
      <div className="space-y-4">
        <p className="text-sm text-[#63615C] dark:text-[#9CA3AF]">Choose your reminders in your device’s local time. They can arrive while Carry is closed.</p>
        <div className="space-y-2">
          {options.map(({ key, label, time }) => <label key={key} className="flex min-h-[48px] items-center gap-3 rounded-xl border border-[#E6E1D6] px-3 dark:border-white/10">
            <input type="checkbox" checked={choices[key]} onChange={event => setChoices({ ...choices, [key]: event.target.checked })} className="h-5 w-5 accent-amber-600" />
            <span className="flex-1 text-sm font-medium">{label}</span><span className="text-sm opacity-70">{time}</span>
          </label>)}
        </div>
        {!configured && <p className="text-sm">Reminders are not configured on this deployment yet.</p>}
        {configured && !supported && <p className="text-sm">Web push is unavailable here. On iPhone, add Carry to your Home Screen and open it there.</p>}
        {permission === 'denied' && supported && <p className="text-sm">Allow notifications in your browser’s site settings to enable reminders.</p>}
        {configured && supported && <button className={primary} disabled={busy || !Object.values(choices).some(Boolean) || permission === 'denied'} onClick={() => void perform(() =>
          isEnabled ? updateReminderChoices(choices) : enableReminders(choices)
        )}>{isEnabled ? 'Save preferences' : 'Allow notifications'}</button>}
        {isEnabled && <button className="min-h-[44px] px-3 text-sm font-semibold text-rose-600 dark:text-rose-400" disabled={busy} onClick={() => void perform(() => disableReminders(choices))}>Turn off reminders</button>}
        <p className="text-xs text-[#63615C] dark:text-[#9CA3AF]">Carry uses OneSignal to deliver push notifications. Your planner entries are never included.</p>
        {error && <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
      </div>
    </BottomSheet>
  </>;
}
