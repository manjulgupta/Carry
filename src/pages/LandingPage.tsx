import { ArrowDown, Moon, ShieldCheck, Sparkles, Sun } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import CommonFooter from '../components/CommonFooter';
import { useCarry } from '../context/CarryContext';
import { useTheme } from '../context/ThemeContext';

const slides = 'h-[100dvh] w-full snap-start snap-always flex flex-col overflow-hidden px-5';

export default function LandingPage() {
  const { signIn } = useCarry();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const login = async () => {
    if (loading) return;
    setLoading(true);
    setError('');
    try {
      await signIn();
      navigate('/app');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in with Google Drive.');
    } finally {
      setLoading(false);
    }
  };

  const errorBanner = error ? (
    <div role="alert" className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-xs leading-5 text-rose-700 dark:text-rose-300">
      <p className="line-clamp-4 break-words">{error}</p>
    </div>
  ) : null;

  return <main className="h-[100dvh] snap-y snap-mandatory overflow-y-auto scroll-smooth">
    <section className={slides}>
      <header className="flex h-16 shrink-0 items-center justify-between"><span className="font-semibold tracking-tight">Carry</span><button onClick={toggleTheme} aria-label="Toggle theme" className="grid min-h-[40px] min-w-[40px] place-items-center rounded-xl hover:bg-[#F1EFEA] dark:hover:bg-[#1C1F26]">{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button></header>
      <div className="flex flex-1 flex-col justify-center"><p className="mb-3 text-xs font-semibold tracking-[0.18em] text-[#6B6A65] dark:text-[#8A8F98]">YOUR WORK, IN CONTEXT</p><h1 className="text-6xl font-semibold tracking-[-0.08em]">Carry</h1><p className="mt-5 max-w-sm text-lg leading-7 text-[#6B6A65] dark:text-[#8A8F98]">Carry the thread from today to tomorrow. Advanced daily work log and next-day planner.</p><div className="mt-8 grid gap-2 sm:grid-cols-2"><button disabled={loading} onClick={() => void login()} className="min-h-[48px] rounded-xl bg-[#191918] px-4 font-medium text-[#FAF9F6] disabled:opacity-60 dark:bg-[#F3F4F6] dark:text-[#0B0C0E]">{loading ? 'Connecting…' : 'Log in'}</button><button disabled={loading} onClick={() => void login()} className="min-h-[48px] rounded-xl border border-[#E6E4DD] px-4 font-medium hover:bg-[#F1EFEA] disabled:opacity-60 dark:border-zinc-800 dark:hover:bg-[#1C1F26]">Sign up</button></div>{errorBanner}</div>
      <p className="mb-7 flex items-center justify-center gap-2 text-xs text-[#6B6A65] dark:text-[#8A8F98]">Swipe to explore <ArrowDown size={14} /></p>
    </section>
    <section className={`${slides} justify-center`}><p className="text-xs font-semibold tracking-[0.18em] text-[#6B6A65] dark:text-[#8A8F98]">WHY CARRY</p><h2 className="mt-3 text-3xl font-semibold tracking-tight">Work starts warmer.</h2><div className="mt-7 space-y-3">{['Kill the 9 AM cold start — Set tomorrow’s exact starting point tonight.', 'End performance-review amnesia — Log wins before they vanish.', 'See how you actually work — Spot streaks across every track.'].map((item) => <article key={item} className="rounded-2xl border border-[#E6E4DD] bg-white p-4 text-sm font-medium leading-6 dark:border-zinc-800 dark:bg-[#13151A]">{item}</article>)}</div></section>
    <section className={`${slides} justify-center`}><p className="text-xs font-semibold tracking-[0.18em] text-[#6B6A65] dark:text-[#8A8F98]">BUILT FOR AI</p><h2 className="mt-3 text-3xl font-semibold tracking-tight">Turn daily logs into instant self-reviews.</h2><p className="mt-4 leading-6 text-[#6B6A65] dark:text-[#8A8F98]">One-tap JSON and TXT exports plug into Gemini, Claude, or ChatGPT for reviews, resume bullets, 1:1 updates, and work-pattern audits.</p><div className="mt-7 rounded-2xl border border-[#E6E4DD] bg-white p-5 text-center text-sm dark:border-zinc-800 dark:bg-[#13151A]"><code>carry_export.json</code><span className="mx-2 text-[#6B6A65]">→</span><span>Your AI</span><span className="mx-2 text-[#6B6A65]">→</span><span>Resume / Q4 Review / Insights</span></div></section>
    <section className={`${slides} justify-center`}><ShieldCheck className="text-emerald-600 dark:text-emerald-400" size={28} /><p className="mt-5 text-xs font-semibold tracking-[0.18em] text-[#6B6A65] dark:text-[#8A8F98]">YOUR DATA, YOUR DRIVE</p><h2 className="mt-3 text-3xl font-semibold tracking-tight">Zero lock-in. Stored on your Google Drive.</h2><p className="mt-4 leading-6 text-[#6B6A65] dark:text-[#8A8F98]">Carry writes a clean, human-readable JSON file directly to your own Drive—never to our servers. Offline or years from now, your history remains understandable and yours.</p></section>
    <section className={`${slides} justify-center`}><div className="mb-9 text-center"><Sparkles className="mx-auto mb-4" size={24} /><h2 className="text-3xl font-semibold tracking-tight">Ready to start warm tomorrow?</h2><button disabled={loading} onClick={() => void login()} className="mt-6 min-h-[48px] w-full rounded-xl bg-[#191918] px-4 font-medium text-[#FAF9F6] disabled:opacity-60 dark:bg-[#F3F4F6] dark:text-[#0B0C0E]">{loading ? 'Connecting…' : 'Continue with Google'}</button>{errorBanner}</div><CommonFooter /></section>
  </main>;
}
