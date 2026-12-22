import { MoreVertical, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import BottomSheet from './BottomSheet';
import {
  getInstallState,
  isDesktopSafari,
  isIOSDevice,
  isIOSNonSafariBrowser,
  promptInstallApp,
  subscribeInstallState,
} from '../services/pwaService';

export default function InstallAppNudge() {
  const [installState, setInstallState] = useState(getInstallState);
  const [dismissed, setDismissed] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => subscribeInstallState(setInstallState), []);

  const isIOS = isIOSDevice();
  const isIOSOtherBrowser = isIOSNonSafariBrowser();
  const isMacSafari = isDesktopSafari();

  async function handleOpenInstall() {
    if (installState.canPrompt) {
      setBusy(true);
      try {
        const outcome = await promptInstallApp();
        if (outcome === 'accepted' || outcome === 'dismissed') {
          setDismissed(true);
        } else {
          setOpen(true);
        }
      } finally {
        setBusy(false);
      }
      return;
    }
    setOpen(true);
  }

  const showToast = !installState.installed && !dismissed;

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

  return (
    <>
      {showToast && (
        <aside
          className={`pointer-events-auto flex w-full items-center gap-2 rounded-2xl border border-[#E6E1D6] bg-white p-3 text-[#191918] shadow-xl transition-all duration-300 ease-out dark:border-white/10 dark:bg-[#171A23] dark:text-white ${leaving ? 'pointer-events-none -translate-y-2 scale-95 opacity-0' : 'translate-y-0 scale-100 opacity-100'}`}
          aria-label="Add Carry to Home Screen"
        >
          <Smartphone size={19} className="shrink-0" />
          <button
            className="min-h-[40px] flex-1 text-left disabled:opacity-60"
            disabled={busy}
            onClick={() => void handleOpenInstall()}
          >
            <span className="block text-sm font-semibold">Add Carry to Home Screen</span>
            <span className="block text-xs opacity-75">
              {installState.canPrompt
                ? 'Install Carry as an app in one tap.'
                : 'Quick full-screen access from your home screen.'}
            </span>
          </button>
          <button
            className="grid min-h-[40px] min-w-[40px] place-items-center"
            aria-label="Dismiss home screen invitation"
            onClick={() => setDismissed(true)}
          >
            <X size={17} />
          </button>
        </aside>
      )}

      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title="Add Carry to Home Screen"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#63615C] dark:text-[#9CA3AF]">
            Add Carry as an app icon so it opens straight into your planner in full screen.
          </p>

          {isIOS ? (
            <ol className="space-y-2.5 text-sm">
              {isIOSOtherBrowser && (
                <li className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                  Open this page in <strong>Safari</strong> if you don’t see the Home Screen option below.
                </li>
              )}
              <li className="flex items-center gap-3 rounded-xl border border-[#E6E1D6] p-3 dark:border-white/10">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#F3F0E8] dark:bg-white/10">
                  <Share size={17} />
                </span>
                <span>
                  Tap the <strong>Share</strong> button in your browser toolbar.
                </span>
              </li>
              <li className="flex items-center gap-3 rounded-xl border border-[#E6E1D6] p-3 dark:border-white/10">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#F3F0E8] dark:bg-white/10">
                  <PlusSquare size={17} />
                </span>
                <span>
                  Scroll down and tap <strong>Add to Home Screen</strong>.
                </span>
              </li>
              <li className="flex items-center gap-3 rounded-xl border border-[#E6E1D6] p-3 dark:border-white/10">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#F3F0E8] text-xs font-bold dark:bg-white/10">
                  Add
                </span>
                <span>
                  Tap <strong>Add</strong>. Open Carry from the new icon to use it like an app and enable daily reminders.
                </span>
              </li>
            </ol>
          ) : isMacSafari ? (
            <ol className="space-y-2.5 text-sm">
              <li className="flex items-center gap-3 rounded-xl border border-[#E6E1D6] p-3 dark:border-white/10">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#F3F0E8] dark:bg-white/10">
                  <Share size={17} />
                </span>
                <span>
                  Click <strong>Share</strong> in Safari’s toolbar (or open the <strong>File</strong> menu).
                </span>
              </li>
              <li className="flex items-center gap-3 rounded-xl border border-[#E6E1D6] p-3 dark:border-white/10">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#F3F0E8] dark:bg-white/10">
                  <PlusSquare size={17} />
                </span>
                <span>
                  Choose <strong>Add to Dock</strong> and confirm.
                </span>
              </li>
            </ol>
          ) : (
            <ol className="space-y-2.5 text-sm">
              <li className="flex items-center gap-3 rounded-xl border border-[#E6E1D6] p-3 dark:border-white/10">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#F3F0E8] dark:bg-white/10">
                  <MoreVertical size={17} />
                </span>
                <span>
                  Open your browser menu (<strong>⋮</strong> or <strong>⋯</strong>).
                </span>
              </li>
              <li className="flex items-center gap-3 rounded-xl border border-[#E6E1D6] p-3 dark:border-white/10">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#F3F0E8] dark:bg-white/10">
                  <PlusSquare size={17} />
                </span>
                <span>
                  Tap <strong>Install app</strong> or <strong>Add to Home screen</strong> and confirm.
                </span>
              </li>
            </ol>
          )}

          <button
            className="min-h-[44px] w-full rounded-xl bg-[#191918] px-4 text-sm font-semibold text-white dark:bg-white dark:text-black"
            onClick={() => setOpen(false)}
          >
            Got it
          </button>
        </div>
      </BottomSheet>
    </>
  );
}
