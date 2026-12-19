import { useEffect, useRef, useState } from 'react';

type DriveToastStatus = 'saved' | 'failed';

export default function DriveToast() {
  const [status, setStatus] = useState<DriveToastStatus | null>(null);
  const [isLeaving, setIsLeaving] = useState(false);
  const [animationKey, setAnimationKey] = useState(0);
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    const onDriveToast = (event: Event) => {
      const detail = (event as CustomEvent<{ status?: DriveToastStatus }>).detail;
      if (detail?.status !== 'saved' && detail?.status !== 'failed') return;

      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
      setIsLeaving(false);
      setStatus(detail.status);
      setAnimationKey((current) => current + 1);
      timeoutRef.current = window.setTimeout(() => {
        setIsLeaving(true);
        timeoutRef.current = window.setTimeout(() => {
          setStatus(null);
          setIsLeaving(false);
          timeoutRef.current = null;
        }, 260);
      }, 2200);
    };

    window.addEventListener('carry-drive-toast', onDriveToast);
    return () => {
      window.removeEventListener('carry-drive-toast', onDriveToast);
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    };
  }, []);

  if (!status) return null;

  return (
    <div
      key={animationKey}
      role="status"
      aria-live="polite"
      className={`fixed left-1/2 top-4 z-[100] -translate-x-1/2 rounded-full border border-[#E7E2D8] bg-white px-4 py-2 text-sm font-semibold text-[#191918] shadow-[0_8px_24px_rgba(25,25,24,0.16)] dark:border-[#30323A] dark:bg-[#181A1F] dark:text-[#F3F4F6] ${isLeaving ? 'drive-toast-leave' : 'drive-toast-enter'}`}
    >
      {status === 'saved' ? '✅ Saved' : '❌ Failed'}
    </div>
  );
}
