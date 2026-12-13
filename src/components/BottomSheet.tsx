import { X } from 'lucide-react';
import { type ReactNode, useEffect } from 'react';
import { createPortal } from 'react-dom';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}

export default function BottomSheet({ open, onClose, title, children }: BottomSheetProps) {
  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <button className="absolute inset-0 cursor-default bg-black/45" aria-label="Close sheet" onClick={onClose} />
      <section className="relative mt-auto max-h-[82dvh] w-full max-w-[430px] overflow-y-auto rounded-t-3xl border border-[#E6E4DD] bg-white px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 shadow-2xl dark:border-zinc-800 dark:bg-[#13151A]">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#D6D3CA] dark:bg-zinc-700" />
        <header className="mb-4 flex items-center justify-between gap-3">
          <h2 className="truncate text-base font-semibold">{title}</h2>
          <button className="grid min-h-[40px] min-w-[40px] place-items-center rounded-xl hover:bg-[#F1EFEA] dark:hover:bg-[#1C1F26]" aria-label="Close" onClick={onClose}><X size={18} /></button>
        </header>
        {children}
      </section>
    </div>,
    document.body,
  );
}
