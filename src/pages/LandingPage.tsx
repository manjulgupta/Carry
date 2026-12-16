import {
  ArrowDown,
  Check,
  Folder,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  TrendingUp,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import CommonFooter from '../components/CommonFooter';
import { useCarry } from '../context/CarryContext';
import { useTheme } from '../context/ThemeContext';

const slideBase =
  'relative isolate h-[100dvh] w-full snap-start snap-always flex flex-col overflow-hidden px-5';

function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 shrink-0">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.8-5.5 3.8-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3 14.7 2 12 2 6.5 2 2 6.5 2 12s4.5 10 10 10c5.8 0 9.6-4.1 9.6-9.8 0-.7-.1-1.2-.2-1.7H12z"
      />
      <path
        fill="#34A853"
        d="M3.2 7.3l3.2 2.4C7.3 7.4 9.5 5.9 12 5.9c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3 14.7 2 12 2 8.1 2 4.8 4.2 3.2 7.3z"
      />
      <path
        fill="#FBBC05"
        d="M12 22c2.6 0 4.8-.9 6.4-2.4l-3-2.4c-.8.6-1.9 1-3.4 1-3.8 0-5.2-2.5-5.5-3.8l-3.2 2.5C4.9 19.9 8.2 22 12 22z"
      />
      <path
        fill="#4285F4"
        d="M21.6 12.2c0-.7-.1-1.2-.2-1.7H12v3.9h5.5c-.3 1.1-1 2.1-2.1 2.8l3 2.4c1.8-1.6 3.2-4.1 3.2-7.4z"
      />
    </svg>
  );
}

const whyCards = [
  {
    badge: '9:00 AM',
    badgeStyle:
      'bg-amber-500/15 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300',
    title: 'Skip the morning brain fog',
    body: 'Decide tomorrow’s exact first step tonight, while today’s context is still fresh.',
  },
  {
    badge: 'REVIEWS',
    badgeStyle:
      'bg-indigo-500/15 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300',
    title: 'Never blank on appraisal day',
    body: 'Capture quiet wins and last-minute fixes daily before you forget they happened.',
  },
  {
    badge: 'CLARITY',
    badgeStyle:
      'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300',
    title: 'See where your weeks really go',
    body: 'Build steady momentum with calm daily streaks and a clear trail across projects.',
  },
];

const aiPrompts = [
  {
    tag: 'Performance Review',
    tagStyle:
      'bg-violet-500/15 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300',
    prompt:
      '“From my last 6 months of logs, list my 5 highest-impact wins for my annual appraisal.”',
  },
  {
    tag: 'Resume & LinkedIn',
    tagStyle:
      'bg-amber-500/15 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300',
    prompt:
      '“Turn my ‘Client Launch’ track logs into 4 crisp, outcome-focused resume bullet points.”',
  },
  {
    tag: 'Personal Coaching',
    tagStyle:
      'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300',
    prompt:
      '“Find patterns in my logs—which tasks kept stalling, and which days was I sharpest?”',
  },
];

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
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to sign in with Google Drive.'
      );
    } finally {
      setLoading(false);
    }
  };

  const errorBanner = error ? (
    <div
      role="alert"
      className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs leading-5 text-rose-700 dark:text-rose-300"
    >
      <p className="line-clamp-3 break-words">{error}</p>
    </div>
  ) : null;

  return (
    <main className="h-[100dvh] snap-y snap-mandatory overflow-y-auto scroll-smooth bg-[#FAF8F4] text-[#191918] dark:bg-[#0B0D12] dark:text-[#F3F4F6]">
      {/* SLIDE 1: HERO */}
      <section className={slideBase}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-24 -z-10 h-80 bg-[radial-gradient(ellipse_85%_65%_at_50%_0%,rgba(245,158,11,0.20),rgba(99,102,241,0.12),transparent)] dark:bg-[radial-gradient(ellipse_85%_65%_at_50%_0%,rgba(99,102,241,0.26),rgba(245,158,11,0.10),transparent)]"
        />

        <header className="flex h-14 shrink-0 items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="inline-block h-2 w-2 rounded-full bg-amber-500 dark:bg-amber-400" />
            <span className="font-semibold tracking-tight">Carry</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              disabled={loading}
              onClick={() => void login()}
              className="min-h-[36px] rounded-lg px-3 text-xs font-medium text-[#6B6A65] hover:bg-black/5 hover:text-[#191918] disabled:opacity-60 dark:text-[#9CA3AF] dark:hover:bg-white/5 dark:hover:text-white"
            >
              Log in
            </button>
            <button
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="grid min-h-[38px] min-w-[38px] place-items-center rounded-xl border border-[#E8E4DA] bg-white/70 hover:bg-[#F1EFEA] dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10"
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </header>

        <div className="flex flex-1 flex-col justify-center">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-amber-500/25 bg-amber-500/10 px-3 py-1 text-[11px] font-semibold tracking-wide text-amber-800 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-300">
            End today clean · Start tomorrow warm
          </span>

          <h1 className="mt-3.5 text-[42px] font-semibold leading-[1.06] tracking-[-0.04em]">
            Never start your workday cold.
          </h1>

          <p className="mt-3 text-[15px] leading-6 text-[#63615C] dark:text-[#9CA3AF]">
            Jot what you finished today and queue tomorrow’s first move in two
            calm minutes—saved privately to your own Google Drive.
          </p>

          {/* Mini product preview so end users immediately feel the ritual */}
          <div className="mt-5 rounded-2xl border border-[#E6E1D6] bg-white/90 p-3.5 shadow-[0_8px_28px_-8px_rgba(25,25,24,0.08)] dark:border-white/10 dark:bg-gradient-to-b dark:from-[#171A23] dark:to-[#12141C] dark:shadow-none">
            <div className="flex items-center justify-between text-[11px] font-medium text-[#6B6A65] dark:text-[#8A8F98]">
              <span>Tonight · 6:30 PM</span>
              <span className="text-emerald-600 dark:text-emerald-400">
                Ready for 9 AM ✓
              </span>
            </div>
            <div className="mt-2.5 space-y-2 text-xs">
              <div className="flex items-center gap-2 rounded-xl bg-emerald-500/10 px-2.5 py-2 text-emerald-950 dark:bg-emerald-400/10 dark:text-emerald-200">
                <Check size={14} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span className="truncate">
                  <strong className="font-semibold">Done:</strong> Finalized
                  client pricing deck
                </span>
              </div>
              <div className="flex items-center gap-2 rounded-xl bg-amber-500/10 px-2.5 py-2 text-amber-950 dark:bg-amber-400/10 dark:text-amber-200">
                <Sparkles size={14} className="shrink-0 text-amber-600 dark:text-amber-400" />
                <span className="truncate">
                  <strong className="font-semibold">Tomorrow:</strong> Send
                  revised slides to Priya
                </span>
              </div>
            </div>
          </div>

          <div className="mt-5 space-y-2">
            <button
              disabled={loading}
              onClick={() => void login()}
              className="flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl bg-[#191918] px-4 text-sm font-semibold text-[#FAF9F6] shadow-sm transition active:scale-[0.99] disabled:opacity-60 dark:bg-white dark:text-[#0B0D12]"
            >
              <GoogleIcon />
              <span>
                {loading ? 'Connecting Drive…' : 'Start free with Google'}
              </span>
            </button>
            <p className="text-center text-[11px] text-[#6B6A65] dark:text-[#8A8F98]">
              100% private · Uses your personal Google Drive
            </p>
          </div>

          {errorBanner}
        </div>

        <p className="mb-5 flex shrink-0 items-center justify-center gap-1.5 text-xs text-[#6B6A65] dark:text-[#8A8F98]">
          Swipe to see how it works <ArrowDown size={13} />
        </p>
      </section>

      {/* SLIDE 2: WHY CARRY */}
      <section className={`${slideBase} justify-center`}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 top-1/4 -z-10 h-72 w-72 rounded-full bg-amber-400/15 blur-3xl dark:bg-indigo-500/15"
        />

        <p className="text-[11px] font-semibold tracking-[0.18em] text-amber-700 dark:text-amber-300">
          WHY CARRY
        </p>
        <h2 className="mt-2.5 text-[28px] font-semibold leading-tight tracking-tight">
          Ever lose your first 30 minutes figuring out where to start?
        </h2>
        <p className="mt-2 text-sm leading-6 text-[#63615C] dark:text-[#9CA3AF]">
          To-do lists pile up guilt. Carry hands tomorrow-you a calm, clear
          starting line.
        </p>

        <div className="mt-6 space-y-2.5">
          {whyCards.map((card) => (
            <article
              key={card.title}
              className="rounded-2xl border border-[#E6E1D6] bg-white/90 p-3.5 shadow-[0_4px_16px_-6px_rgba(25,25,24,0.06)] dark:border-white/10 dark:bg-gradient-to-b dark:from-[#171A23] dark:to-[#12141C] dark:shadow-none"
            >
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wider ${card.badgeStyle}`}
                >
                  {card.badge}
                </span>
                <h3 className="truncate text-sm font-semibold">{card.title}</h3>
              </div>
              <p className="mt-1.5 text-xs leading-5 text-[#63615C] dark:text-[#9CA3AF]">
                {card.body}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* SLIDE 3: HOW IT WORKS + NON-TECH VISUAL HIERARCHY */}
      <section className={`${slideBase} justify-center`}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-20 top-1/3 -z-10 h-72 w-72 rounded-full bg-emerald-400/15 blur-3xl dark:bg-emerald-500/12"
        />

        <p className="text-[11px] font-semibold tracking-[0.18em] text-emerald-700 dark:text-emerald-400">
          HOW IT WORKS
        </p>
        <h2 className="mt-2.5 text-[28px] font-semibold leading-tight tracking-tight">
          Big projects to daily notes, neatly connected.
        </h2>
        <p className="mt-2 text-sm leading-6 text-[#63615C] dark:text-[#9CA3AF]">
          Group your work into Tracks, break them into clear Tasks, and attach
          short daily notes so your progress stays organized automatically.
        </p>

        {/* Visual Track -> Sub-track -> Task -> Log diagram */}
        <div className="mt-5 rounded-2xl border border-[#E6E1D6] bg-white/95 p-4 shadow-[0_8px_24px_-8px_rgba(25,25,24,0.07)] dark:border-white/10 dark:bg-gradient-to-b dark:from-[#171A23] dark:to-[#12141C] dark:shadow-none">
          {/* Root Track 1 */}
          <div className="flex items-center justify-between">
            <div className="flex min-w-0 items-center gap-2">
              <Folder size={15} className="shrink-0 text-amber-600 dark:text-amber-400" />
              <span className="truncate text-xs font-semibold">
                Spring Brand Campaign
              </span>
            </div>
            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
              Track
            </span>
          </div>

          {/* Sub-track */}
          <div className="ml-2 mt-2.5 border-l-2 border-[#E6E1D6] pl-3 dark:border-white/10">
            <div className="flex items-center justify-between">
              <div className="flex min-w-0 items-center gap-2">
                <Folder size={14} className="shrink-0 text-indigo-600 dark:text-indigo-400" />
                <span className="truncate text-xs font-medium">
                  Launch Event & Press
                </span>
              </div>
              <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 dark:text-indigo-300">
                Sub-track
              </span>
            </div>

            {/* Task + attached daily log */}
            <div className="ml-1.5 mt-2.5 border-l-2 border-[#E6E1D6] pl-3 dark:border-white/10">
              <div className="flex items-center justify-between">
                <span className="truncate text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  • Finalize guest invite list
                </span>
                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                  Task
                </span>
              </div>

              <div className="mt-2 rounded-xl bg-[#F5F3EE] p-2.5 text-[11px] leading-4 text-[#4A4945] dark:bg-white/[0.04] dark:text-[#CBD5E1]">
                <p>
                  <strong className="text-[#191918] dark:text-white">
                    Today’s log:
                  </strong>{' '}
                  Confirmed 28 RSVPs and booked caterer.
                </p>
                <p className="mt-1 text-amber-800 dark:text-amber-300">
                  <strong>Tomorrow:</strong> Send venue map to confirmed guests.
                </p>
              </div>
            </div>
          </div>

          {/* Second Track collapsed preview */}
          <div className="mt-3 flex items-center justify-between border-t border-[#ECE8DF] pt-2.5 opacity-80 dark:border-white/10">
            <div className="flex min-w-0 items-center gap-2">
              <Folder size={14} className="shrink-0 text-[#6B6A65] dark:text-[#8A8F98]" />
              <span className="truncate text-xs font-medium">
                Hiring & Team · Shortlist 3 candidates
              </span>
            </div>
            <TrendingUp size={13} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
          </div>
        </div>
      </section>

      {/* SLIDE 4: BUILT FOR AI + REAL PROMPT EXAMPLES */}
      <section className={`${slideBase} justify-center`}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 top-1/4 -z-10 h-72 w-72 rounded-full bg-violet-400/15 blur-3xl dark:bg-violet-500/15"
        />

        <p className="text-[11px] font-semibold tracking-[0.18em] text-violet-700 dark:text-violet-300">
          BUILT FOR AI
        </p>
        <h2 className="mt-2.5 text-[28px] font-semibold leading-tight tracking-tight">
          Your self-reviews and resume now write themselves.
        </h2>
        <p className="mt-2 text-sm leading-6 text-[#63615C] dark:text-[#9CA3AF]">
          Export any date range or track in one tap, drop it into ChatGPT,
          Gemini, or Claude, and ask:
        </p>

        <div className="mt-5 space-y-2.5">
          {aiPrompts.map((item) => (
            <article
              key={item.tag}
              className="rounded-2xl border border-[#E6E1D6] bg-white/90 p-3.5 dark:border-white/10 dark:bg-gradient-to-b dark:from-[#171A23] dark:to-[#12141C]"
            >
              <span
                className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wide ${item.tagStyle}`}
              >
                {item.tag}
              </span>
              <p className="mt-1.5 text-xs font-medium italic leading-5 text-[#2C2B29] dark:text-[#E5E7EB]">
                {item.prompt}
              </p>
            </article>
          ))}
        </div>

        <p className="mt-4 text-center text-[11px] font-medium text-[#6B6A65] dark:text-[#8A8F98]">
          1-tap export in AI-ready format or plain readable text
        </p>
      </section>

      {/* SLIDE 5: YOUR DATA, YOUR DRIVE (LIFETIME OWNERSHIP WITHOUT ALARMISM) */}
      <section className={`${slideBase} justify-center`}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-12 -z-10 h-64 bg-[radial-gradient(ellipse_75%_60%_at_50%_100%,rgba(16,185,129,0.16),transparent)] dark:bg-[radial-gradient(ellipse_75%_60%_at_50%_100%,rgba(16,185,129,0.18),transparent)]"
        />

        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">
          <ShieldCheck size={24} />
        </div>

        <p className="mt-4 text-[11px] font-semibold tracking-[0.18em] text-emerald-700 dark:text-emerald-400">
          YOUR WORK, YOUR GOOGLE DRIVE
        </p>
        <h2 className="mt-2.5 text-[28px] font-semibold leading-tight tracking-tight">
          Saved in your Drive. Yours for your entire career.
        </h2>
        <p className="mt-3 text-sm leading-6 text-[#63615C] dark:text-[#9CA3AF]">
          Your notes live directly inside your personal Google Drive—never in a
          locked company database. Files outlive apps: five days or ten years
          from now, your entire work history sits safely with you, easy to open
          and read even without Carry.
        </p>

        <div className="mt-6 rounded-2xl border border-[#E6E1D6] bg-white/90 p-4 dark:border-white/10 dark:bg-gradient-to-b dark:from-[#171A23] dark:to-[#12141C]">
          <div className="flex items-center justify-between border-b border-[#ECE8DF] pb-3 dark:border-white/10">
            <span className="text-xs font-semibold">
              My Google Drive / carry_data.json
            </span>
            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
              Owned by you
            </span>
          </div>
          <ul className="mt-3 space-y-2 text-xs text-[#4A4945] dark:text-[#CBD5E1]">
            <li className="flex items-center gap-2">
              <Check size={14} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>Private by design — Carry only accesses its own file</span>
            </li>
            <li className="flex items-center gap-2">
              <Check size={14} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>Clean, human-readable format with zero vendor lock-in</span>
            </li>
            <li className="flex items-center gap-2">
              <Check size={14} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>No subscriptions holding your career notes hostage</span>
            </li>
          </ul>
        </div>
      </section>

      {/* SLIDE 6: CLOSING CTA + FOOTER */}
      <section className={`${slideBase} justify-between py-6`}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-64 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(245,158,11,0.16),transparent)] dark:bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(99,102,241,0.22),transparent)]"
        />

        <div className="my-auto rounded-3xl border border-[#E6E1D6] bg-white/90 p-6 text-center shadow-[0_10px_30px_-10px_rgba(25,25,24,0.08)] dark:border-white/10 dark:bg-gradient-to-b dark:from-[#171A23] dark:to-[#12141C] dark:shadow-none">
          <div className="mx-auto mb-3 grid h-10 w-10 place-items-center rounded-2xl bg-amber-500/15 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300">
            <Sparkles size={20} />
          </div>
          <h2 className="text-2xl font-semibold tracking-tight">
            Give tomorrow-you a 30-minute head start.
          </h2>
          <p className="mt-2 text-xs leading-5 text-[#63615C] dark:text-[#9CA3AF]">
            Takes 2 minutes tonight. Free forever on your Google Drive.
          </p>
          <button
            disabled={loading}
            onClick={() => void login()}
            className="mt-5 flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl bg-[#191918] px-4 text-sm font-semibold text-[#FAF9F6] transition active:scale-[0.99] disabled:opacity-60 dark:bg-white dark:text-[#0B0D12]"
          >
            <GoogleIcon />
            <span>
              {loading ? 'Connecting Drive…' : 'Continue with Google'}
            </span>
          </button>
          {errorBanner}
        </div>

        <CommonFooter />
      </section>
    </main>
  );
}