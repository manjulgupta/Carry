import { Bell, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import BottomSheet from './BottomSheet';
import {
  DEFAULT_PREFERENCES, disableReminders, enableReminders, notificationSettingsEvent,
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
  const [choices, setChoices] = useState<ReminderPreferences>(DEFAULT_PREFERENCES);
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const configured = notificationsConfigured();
  const supported = notificationsSupported();
  const permission = 'Notification' in window ? Notification.permission : 'denied';

  useEffect(() => {
    if (configured) void resumeReminders().catch(() => {});
  }, [configured]);

  useEffect(() => {
    const show = () => {
      setChoices(readReminderPreferences().choices);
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
      setOpen(false);
      setDismissed(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update reminders.');
    } finally { setBusy(false); }
  }

  const showToast = configured && supported && !saved.enabled && !dismissed && permission !== 'denied';
  const primary = 'min-h-[44px] rounded-xl bg-[#191918] px-4 text-sm font-semibold text-white disabled:opacity-50 dark:bg-white dark:text-black';

  return <>
    {showToast && <aside className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-[398px] -translate-x-1/2 items-center gap-2 rounded-2xl border border-[#E6E1D6] bg-white p-3 text-[#191918] shadow-xl dark:border-white/10 dark:bg-[#171A23] dark:text-white" aria-label="Notification invitation">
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
          saved.enabled ? updateReminderChoices(choices) : enableReminders(choices)
        )}>{saved.enabled ? 'Save preferences' : 'Allow notifications'}</button>}
        {saved.enabled && <button className="min-h-[44px] px-3 text-sm font-semibold text-rose-600 dark:text-rose-400" disabled={busy} onClick={() => void perform(() => disableReminders(choices))}>Turn off reminders</button>}
        <p className="text-xs text-[#63615C] dark:text-[#9CA3AF]">Carry uses OneSignal to deliver push notifications. Your planner entries are never included.</p>
        {error && <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
      </div>
    </BottomSheet>
  </>;
}
