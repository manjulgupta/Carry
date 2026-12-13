import { Check, Copy, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FEEDBACK_FORM_URL } from '../config';

const inviteText = 'Stopped losing 30 mins every morning figuring out where I left off. Using Carry — a minimalist daily work log + next-day planner that saves straight to your own Google Drive: ';

export default function CommonFooter() {
  const [copied, setCopied] = useState(false);
  const message = `${inviteText}${window.location.origin}`;
  const copyLink = async () => {
    await navigator.clipboard?.writeText(message);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };
  return <footer className="w-full space-y-5 text-center">
    <a className="inline-flex min-h-[40px] items-center text-sm text-[#6B6A65] underline decoration-[#BDB9AF] underline-offset-4 dark:text-[#8A8F98]" href={FEEDBACK_FORM_URL} target="_blank" rel="noreferrer">Have an idea? Drop a suggestion →</a>
    <div className="rounded-2xl border border-[#E6E4DD] bg-white p-4 text-left dark:border-zinc-800 dark:bg-[#13151A]">
      <h2 className="mb-3 text-base font-semibold">Spread the word</h2>
      <div className="grid grid-cols-2 gap-2.5">
        <a className="flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-[#191918] px-2 text-sm font-medium text-[#FAF9F6] dark:bg-[#F3F4F6] dark:text-[#0B0C0E]" href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer"><MessageCircle size={16} />WhatsApp</a>
        <button className="flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-[#E6E4DD] px-2 text-sm font-medium hover:bg-[#F1EFEA] dark:border-zinc-800 dark:hover:bg-[#1C1F26]" onClick={() => void copyLink()}>{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? 'Copied ✓' : 'Copy Link'}</button>
      </div>
    </div>
    <p className="mx-auto max-w-xs text-xs leading-5 text-[#6B6A65] dark:text-[#8A8F98]">Built for builders who hate starting cold. Zero trackers — your Drive, your thread.</p>
    <Link className="inline-flex min-h-[40px] items-center text-xs text-[#6B6A65] underline decoration-[#BDB9AF] underline-offset-4 dark:text-[#8A8F98]" to="/privacy-policy">Privacy Policy</Link>
  </footer>;
}
