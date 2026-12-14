import { CalendarDays, Check, ChevronLeft, ChevronRight, Circle, FolderKanban, History, LogOut, Moon, Plus, Sun, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import BottomSheet from '../components/BottomSheet';
import CommonFooter from '../components/CommonFooter';
import { useCarry } from '../context/CarryContext';
import { useTheme } from '../context/ThemeContext';
import type { PlanEntry } from '../types';
import { addDays, parseLocalDateKey, toLocalDateKey } from '../utils/dateUtils';

const slide = 'h-[100dvh] w-full snap-start snap-always flex flex-col overflow-hidden px-4 pb-6 pt-16';
const formatDay = (key: string) => new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', weekday: 'short' }).format(parseLocalDateKey(key)!);
const labelMonth = (date: Date) => new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(date);
const taskName = (path: string) => { const parts = path.split(' > '); return parts[parts.length - 1] || path; };
const rootName = (path: string) => path.split(' > ')[0] || path;

export default function MainPage() {
  const { data, streaks, syncStatus, reconnect, logout, showDemoNotice, dismissDemoNotice } = useCarry();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const today = toLocalDateKey();
  const todayDone = Boolean(data.days[today]?.logs.length) || Boolean(data.days[today]?.isHoliday);
  const target = todayDone ? addDays(today, 1) : today;
  const [brandReady, setBrandReady] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<PlanEntry | null>(null);
  const [plansOpen, setPlansOpen] = useState(false);
  const [backfillOpen, setBackfillOpen] = useState(false);
  const [backfillDate, setBackfillDate] = useState(addDays(today, -1));
  const [month, setMonth] = useState(() => { const d = parseLocalDateKey(today)!; return new Date(d.getFullYear(), d.getMonth(), 1); });
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => { const id = window.setTimeout(() => setBrandReady(true), 5000); return () => window.clearTimeout(id); }, []);
  const plans = data.days[target]?.plans ?? [];
  const monthCells = useMemo(() => {
    const year = month.getFullYear(); const m = month.getMonth();
    const firstMondayOffset = (new Date(year, m, 1).getDay() + 6) % 7;
    const count = new Date(year, m + 1, 0).getDate();
    return Array.from({ length: firstMondayOffset + count }, (_, index) => index < firstMondayOffset ? null : new Date(year, m, index - firstMondayOffset + 1));
  }, [month]);
  const goToStreak = () => scroller.current?.children[3]?.scrollIntoView({ behavior: 'smooth' });
  const dayInfo = (key: string) => { const day = data.days[key]; return { holiday: Boolean(day?.isHoliday), logged: !day?.isHoliday && Boolean(day?.logs.length), planned: Boolean(day?.plans.length) }; };
  const planCard = (plan: PlanEntry, click = true) => <button key={plan.id} onClick={() => click && setSelectedPlan(plan)} className="min-h-[56px] w-full rounded-xl border border-[#E6E4DD] bg-white px-3 py-2 text-left hover:bg-[#F1EFEA] dark:border-zinc-800 dark:bg-[#13151A] dark:hover:bg-[#1C1F26]"><div className="flex items-center gap-2"><strong className="min-w-0 flex-1 truncate text-sm">{taskName(plan.taskPath)}</strong><span className="max-w-[34%] truncate rounded bg-[#F1EFEA] px-1.5 py-0.5 text-[10px] text-[#6B6A65] dark:bg-[#1C1F26] dark:text-[#8A8F98]">{rootName(plan.taskPath)}</span></div><p className="mt-1 line-clamp-1 text-xs text-[#6B6A65] dark:text-[#8A8F98]">{plan.note || 'No note yet'}</p></button>;
  return <main ref={scroller} className="h-[100dvh] snap-y snap-mandatory overflow-y-auto scroll-smooth">
    <header className="fixed top-0 z-30 flex h-14 w-full max-w-[430px] items-center justify-between border-b border-[#E6E4DD]/80 bg-[#FAF9F6]/90 px-4 backdrop-blur dark:border-zinc-800/80 dark:bg-[#0B0C0E]/90">
      <div className="relative"><button onClick={() => setMenuOpen((open) => !open)} className="grid min-h-[40px] min-w-[40px] place-items-center rounded-full bg-[#191918] text-xs font-semibold text-[#FAF9F6] dark:bg-[#F3F4F6] dark:text-[#0B0C0E]">{data.meta.userInitials || (syncStatus === 'local_demo' ? 'DB' : '?')}</button>{menuOpen && <div className="absolute left-0 top-12 w-52 rounded-2xl border border-[#E6E4DD] bg-white p-2 shadow-xl dark:border-zinc-800 dark:bg-[#13151A]"><button onClick={toggleTheme} className="flex min-h-[40px] w-full items-center justify-between rounded-xl px-2 text-sm hover:bg-[#F1EFEA] dark:hover:bg-[#1C1F26]">Theme: {theme === 'dark' ? 'Dark' : 'Light'} {theme === 'dark' ? <Moon size={16} /> : <Sun size={16} />}</button><button onClick={() => navigate('/history')} className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-2 text-sm hover:bg-[#F1EFEA] dark:hover:bg-[#1C1F26]"><History size={16} />See History</button><button onClick={() => { logout(); navigate('/'); }} className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-2 text-sm text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"><LogOut size={16} />Log Out</button></div>}</div>
      <div className="flex items-center gap-2"><span title={syncStatus} className={`h-2 w-2 rounded-full ${syncStatus === 'synced' ? 'bg-emerald-500' : syncStatus === 'token_expired' ? 'bg-rose-500' : 'bg-amber-500'}`} />{syncStatus === 'token_expired' && <button onClick={() => void reconnect()} className="min-h-[32px] rounded-full bg-rose-500/15 px-2 text-xs font-medium text-rose-600 dark:text-rose-400">Reconnect Drive</button>}<button onClick={goToStreak} className="min-h-[40px] min-w-[56px] text-right text-sm font-semibold">{brandReady && streaks.currentStreak > 0 ? `🔥 ${streaks.currentStreak}` : 'Carry'}</button></div>
    </header>
    <section className={slide}>{showDemoNotice && <div className="mb-3 flex gap-2 rounded-xl bg-amber-500/15 p-2 text-xs text-amber-700 dark:text-amber-400">Local Preview Mode — set VITE_GOOGLE_CLIENT_ID to sync your Drive.<button onClick={dismissDemoNotice} aria-label="Dismiss"><X size={14} /></button></div>}<div className="flex flex-1 flex-col justify-center"><p className="text-xs font-semibold tracking-[0.16em] text-[#6B6A65] dark:text-[#8A8F98]">{formatDay(target)}</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">{todayDone ? 'Planned Tomorrow' : 'Planned Today'}</h1><div className="mt-6 space-y-2">{plans.slice(0, 5).map((plan) => planCard(plan))}{plans.length === 0 && <div className="rounded-2xl border border-dashed border-[#D6D3CA] p-5 text-center dark:border-zinc-700"><p className="text-sm text-[#6B6A65] dark:text-[#8A8F98]">A clear first step makes tomorrow easier.</p><button className="mt-3 min-h-[40px] text-sm font-semibold underline underline-offset-4" onClick={() => navigate(`/log/${today}`)}>Plan Now →</button></div>}{plans.length > 5 && <button onClick={() => setPlansOpen(true)} className="min-h-[40px] w-full rounded-xl text-sm font-medium text-[#6B6A65] hover:bg-[#F1EFEA] dark:text-[#8A8F98] dark:hover:bg-[#1C1F26]">View all ({plans.length})</button>}</div><button
      onClick={() => navigate(`/log/${addDays(today, -1)}`)}
      className="mt-2 min-h-[44px] w-full rounded-xl border border-[#E6E4DD] text-sm font-medium dark:border-zinc-800"
    >
      Add a Log
    </button></div></section>
    <section className={slide}>
      <div className="flex flex-1 flex-col gap-4">
        <div className="flex flex-1 flex-col justify-center">
          <h2 className="text-3xl font-semibold tracking-tight">Keep the thread.</h2>
          <button
            onClick={() => navigate(`/log/${today}`)}
            className="mt-6 min-h-[52px] w-full rounded-xl bg-[#191918] px-4 font-medium text-[#FAF9F6] dark:bg-[#F3F4F6] dark:text-[#0B0C0E]"
          >
            {todayDone ? 'Modify Today’s Log' : 'Log Today'}
          </button>

          <button
            onClick={() => setBackfillOpen(true)}
            className="mt-2 min-h-[40px] w-full text-sm text-[#6B6A65] dark:text-[#8A8F98]"
          >
            Backfill a Past Day
          </button>
        </div>
        <div className="space-y-2">
          <button
            onClick={() => navigate('/tracks')}
            className="flex min-h-[56px] w-full items-center gap-3 rounded-2xl border border-[#E6E4DD] bg-white px-4 text-left dark:border-zinc-800 dark:bg-[#13151A]"
          >
            <FolderKanban size={19} />
            <span>
              <strong className="block text-sm">Manage Tracks & Tasks</strong>
              <small className="text-[#6B6A65] dark:text-[#8A8F98]">Keep your work map tidy</small>
            </span>
          </button>
          <button
            onClick={() => navigate('/history')}
            className="flex min-h-[56px] w-full items-center gap-3 rounded-2xl border border-[#E6E4DD] bg-white px-4 text-left dark:border-zinc-800 dark:bg-[#13151A]"
          >
            <History size={19} />
            <span>
              <strong className="block text-sm">History & Export</strong>
              <small className="text-[#6B6A65] dark:text-[#8A8F98]">Turn work into a record</small>
            </span>
          </button>
        </div>
      </div>
    </section>
    <section className={slide}>
      <div className="flex flex-1 flex-col gap-4">
        <div className="flex flex-1 flex-col justify-center">
          <div className="flex items-center justify-between">
            <button
              aria-label="Previous month"
              onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
              className="grid min-h-[40px] min-w-[40px] place-items-center"
            >
              <ChevronLeft />
            </button>
            <h2 className="text-xl font-semibold">{labelMonth(month)}</h2>
            <button
              aria-label="Next month"
              onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
              className="grid min-h-[40px] min-w-[40px] place-items-center"
            >
              <ChevronRight />
            </button>
          </div>
          <div className="mt-5 grid grid-cols-7 text-center text-xs font-bold text-[#6B6A65] dark:text-[#8A8F98]">
            {'MTWTFSS'.split('').map((day, index) => (
              <span key={`${day}-${index}`}>{day}</span>
            ))}
          </div>
          <div className="mt-2 grid grid-cols-7 gap-y-1">
            {monthCells.map((date, index) => {
              if (!date) return <span key={`gap-${index}`} />;
              const key = toLocalDateKey(date);
              const info = dayInfo(key);
              const future = key > today;
              return (
                <button
                  key={key}
                  onClick={() => navigate(`/log/${key}`)}
                  className={`mx-auto flex min-h-[40px] w-[40px] flex-col items-center justify-center rounded-full text-base font-bold ${info.logged
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : info.holiday
                      ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                      : !future
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'opacity-50'
                    }`}
                >
                  <span>{info.logged ? <Check size={18} strokeWidth={2.5} /> : info.holiday ? 'H' : date.getDate()}</span>
                  {future && info.planned && <Circle className="mt-0.5 fill-current" size={3} />}
                </button>
              );
            })}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-[#F1EFEA] p-3 dark:bg-[#1C1F26]">
            <small className="text-[#6B6A65] dark:text-[#8A8F98]">Current Streak</small>
            <strong className="mt-1 block text-sm">🔥 {streaks.currentStreak} days</strong>
          </div>
          <div className="rounded-2xl bg-[#F1EFEA] p-3 dark:bg-[#1C1F26]">
            <small className="text-[#6B6A65] dark:text-[#8A8F98]">Longest Streak</small>
            <strong className="mt-1 block text-sm">{streaks.longestStreak} days</strong>
          </div>
        </div>
      </div>
    </section>
    <section className={`${slide} items-center justify-center`}><CommonFooter /></section>
    <BottomSheet open={Boolean(selectedPlan)} onClose={() => setSelectedPlan(null)} title="Planned item">{selectedPlan && <div className="space-y-3"><p className="text-sm font-semibold">{selectedPlan.taskPath.split(' > ').join(' → ')}</p><p className="rounded-xl bg-[#F1EFEA] p-3 text-sm leading-6 dark:bg-[#1C1F26]">{selectedPlan.note || 'No note yet'}</p><button onClick={() => { setSelectedPlan(null); navigate(`/log/${target}`); }} className="min-h-[44px] w-full rounded-xl bg-[#191918] text-sm font-medium text-[#FAF9F6] dark:bg-[#F3F4F6] dark:text-[#0B0C0E]">Open day log</button></div>}</BottomSheet>
    <BottomSheet open={plansOpen} onClose={() => setPlansOpen(false)} title={`All plans (${plans.length})`}><div className="space-y-2">{plans.map((plan) => planCard(plan))}</div></BottomSheet>
    <BottomSheet open={backfillOpen} onClose={() => setBackfillOpen(false)} title="Backfill a past day"><label className="block text-sm font-medium">Choose a date<input type="date" max={addDays(today, -1)} value={backfillDate} onChange={(event) => setBackfillDate(event.target.value)} className="mt-2 min-h-[44px] w-full rounded-xl border border-[#E6E4DD] bg-transparent px-3 text-base dark:border-zinc-800" /></label><button onClick={() => navigate(`/log/${backfillDate}`)} className="mt-4 min-h-[44px] w-full rounded-xl bg-[#191918] text-sm font-medium text-[#FAF9F6] dark:bg-[#F3F4F6] dark:text-[#0B0C0E]">Open date</button></BottomSheet>
  </main>;
}
