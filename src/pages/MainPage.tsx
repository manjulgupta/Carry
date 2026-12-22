import { ArrowRight, Bell, CalendarDays, Check, ChevronLeft, ChevronRight, Circle, FolderKanban, History, Info, ListTodo, LogOut, Moon, Pencil, Plus, Sparkles, Sun, Trophy, Trash2, X, } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import BottomSheet from '../components/BottomSheet';
import { openNotificationSettings } from '../services/notificationService';
import CommonFooter from '../components/CommonFooter';
import { useCarry } from '../context/CarryContext';
import { useTheme } from '../context/ThemeContext';
import type { PlanEntry } from '../types';
import { addDays, parseLocalDateKey, toLocalDateKey } from '../utils/dateUtils';

const slide =
  'relative isolate h-[100dvh] w-full snap-start snap-always flex flex-col overflow-hidden px-4 pb-5 pt-16';

const formatDay = (key: string) =>
  new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    weekday: 'short',
  }).format(parseLocalDateKey(key)!);

const labelMonth = (date: Date) =>
  new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(
    date
  );

const taskName = (path: string) => {
  const parts = path.split(' > ');
  return parts[parts.length - 1] || path;
};

const rootName = (path: string) => path.split(' > ')[0] || path;

// Tracks whether the auto-popup has already been shown during this SPA navigation session
let autoGuideShownSessionKey: string | null = null;

const guideSteps = [
  {
    step: '1',
    icon: FolderKanban,
    badgeStyle:
      'bg-amber-500/15 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300',
    title: 'Create your Tracks & Tasks first',
    body: 'Add your main areas or projects as Tracks, then add actionable Tasks inside them.',
  },
  {
    step: '2',
    icon: ListTodo,
    badgeStyle:
      'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300',
    title: 'Pick a task & log your day',
    body: 'Your active tasks automatically appear on the logging page so you can record daily work in seconds.',
  },
  {
    step: '3',
    icon: Sparkles,
    badgeStyle:
      'bg-indigo-500/15 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300',
    title: 'Set tomorrow’s starting point',
    body: 'Queue your next-day plan before wrapping up—it greets you right here tomorrow morning.',
  },
  {
    step: '4',
    icon: CalendarDays,
    badgeStyle:
      'bg-sky-500/15 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300',
    title: 'Add future plans',
    body: 'Add future plans by clicking a date in the calendar.',
  },
];

export default function MainPage() {
  const {
    data,
    profile,
    workspaces,
    activeWorkspaceId,
    selectWorkspace,
    addWorkspace,
    renameWorkspace,
    deleteWorkspace,
    activeTasks,
    streaks,
    syncStatus,
    reconnect,
    logout,
    showDemoNotice,
    dismissDemoNotice,
  } = useCarry();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const today = toLocalDateKey();
  const todayDone =
    Boolean(data.days[today]?.logs.length) ||
    Boolean(data.days[today]?.isHoliday);
  const target = todayDone ? addDays(today, 1) : today;

  const hasAnyLogs = useMemo(
    () => Object.values(data.days).some((day) => day.logs.length > 0),
    [data.days]
  );
  const sessionKey = `${profile.userEmail || 'demo'}_${profile.lastLoginAt || 'init'}`;

  const [brandReady, setBrandReady] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [workspacesOpen, setWorkspacesOpen] = useState(false);
  const [workspaceName, setWorkspaceName] = useState('');
  const [editingWorkspaceId, setEditingWorkspaceId] = useState<string | null>(null);
  const [deletingWorkspaceId, setDeletingWorkspaceId] = useState<string | null>(null);
  const [workspaceError, setWorkspaceError] = useState('');
  const [guideOpen, setGuideOpen] = useState(
    () => !hasAnyLogs && autoGuideShownSessionKey !== sessionKey
  );
  const [selectedPlan, setSelectedPlan] = useState<PlanEntry | null>(null);
  const [plansOpen, setPlansOpen] = useState(false);
  const [backfillOpen, setBackfillOpen] = useState(false);
  const [backfillDate, setBackfillDate] = useState(addDays(today, -1));
  const [month, setMonth] = useState(() => {
    const d = parseLocalDateKey(today)!;
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  const streakSlideRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const id = window.setTimeout(() => setBrandReady(true), 5000);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!hasAnyLogs && autoGuideShownSessionKey !== sessionKey) {
      autoGuideShownSessionKey = sessionKey;
      setGuideOpen(true);
    }
  }, [hasAnyLogs, sessionKey]);

  useEffect(() => {
    if (guideOpen) {
      document.body.dataset.carryGuideOpen = 'true';
    } else {
      delete document.body.dataset.carryGuideOpen;
    }
    window.dispatchEvent(new Event('carry-guide-visibility'));
    return () => {
      delete document.body.dataset.carryGuideOpen;
      window.dispatchEvent(new Event('carry-guide-visibility'));
    };
  }, [guideOpen]);

  useEffect(() => {
    if (!guideOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setGuideOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [guideOpen]);

  const plans = data.days[target]?.plans ?? [];

  const monthCells = useMemo(() => {
    const year = month.getFullYear();
    const m = month.getMonth();
    const firstMondayOffset = (new Date(year, m, 1).getDay() + 6) % 7;
    const count = new Date(year, m + 1, 0).getDate();
    return Array.from({ length: firstMondayOffset + count }, (_, index) =>
      index < firstMondayOffset
        ? null
        : new Date(year, m, index - firstMondayOffset + 1)
    );
  }, [month]);

  const goToStreak = () =>
    streakSlideRef.current?.scrollIntoView({ behavior: 'smooth' });

  const dayInfo = (key: string) => {
    const day = data.days[key];
    return {
      holiday: Boolean(day?.isHoliday),
      logged: !day?.isHoliday && Boolean(day?.logs.length),
      planned: Boolean(day?.plans.length),
    };
  };

  const planCard = (plan: PlanEntry, click = true) => (
    <button
      key={plan.id}
      onClick={() => click && setSelectedPlan(plan)}
      className="min-h-[54px] w-full rounded-2xl border border-[#E6E1D6] bg-white/95 px-3.5 py-2.5 text-left shadow-[0_4px_14px_-6px_rgba(25,25,24,0.06)] transition hover:bg-[#F5F2EB] active:scale-[0.99] dark:border-white/10 dark:bg-gradient-to-b dark:from-[#171A23] dark:to-[#12141C] dark:shadow-none dark:hover:from-[#1D212D]"
    >
      <div className="flex items-center gap-2">
        <strong className="min-w-0 flex-1 truncate text-sm font-semibold">
          {taskName(plan.taskPath)}
        </strong>
        <span className="max-w-[36%] truncate rounded-md bg-amber-500/12 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-400/12 dark:text-amber-300">
          {rootName(plan.taskPath)}
        </span>
      </div>
      <p className="mt-1 line-clamp-1 text-xs text-[#63615C] dark:text-[#9CA3AF]">
        {plan.note || 'No note yet'}
      </p>
    </button>
  );

  return (
    <main className="h-[100dvh] snap-y snap-mandatory overflow-y-auto scroll-smooth bg-[#FAF8F4] text-[#191918] dark:bg-[#0B0D12] dark:text-[#F3F4F6]">
      {/* Backdrop to close avatar menu cleanly when tapping outside */}
      {menuOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 z-20"
        />
      )}

      {/* FIXED TOP HEADER */}
      <header className="fixed top-0 z-30 flex h-14 w-full max-w-[430px] items-center justify-between border-b border-[#E6E1D6]/85 bg-[#FAF8F4]/90 px-4 backdrop-blur-md dark:border-white/10 dark:bg-[#0B0D12]/90">
        <div className="relative">
          <button
            onClick={() => setMenuOpen((open) => !open)}
            className="grid min-h-[38px] min-w-[38px] place-items-center rounded-full bg-[#191918] text-xs font-semibold text-[#FAF9F6] ring-2 ring-black/5 transition active:scale-95 dark:bg-white dark:text-[#0B0D12] dark:ring-white/15"
          >
            {profile.userInitials ||
              (syncStatus === 'local_demo' ? 'DB' : '?')}
          </button>

          {menuOpen && (
            <div className="absolute left-0 top-12 w-56 rounded-2xl border border-[#E6E1D6] bg-white p-1.5 shadow-xl dark:border-white/10 dark:bg-[#151821]">
              <button
                onClick={() => {
                  setWorkspaceName('');
                  setEditingWorkspaceId(null);
                  setDeletingWorkspaceId(null);
                  setWorkspaceError('');
                  setMenuOpen(false);
                  setWorkspacesOpen(true);
                }}
                className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 text-sm font-medium hover:bg-[#F3F0E8] dark:hover:bg-white/5"
              >
                <FolderKanban size={16} />
                <span>Workspaces</span>
              </button>
              <button
                onClick={() => { setMenuOpen(false); openNotificationSettings(); }}
                className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 text-sm font-medium hover:bg-[#F3F0E8] dark:hover:bg-white/5"
              >
                <Bell size={16} />
                <span>Daily reminders</span>
              </button>
              <button
                onClick={() => {
                  toggleTheme();
                  setMenuOpen(false);
                }}
                className="flex min-h-[40px] w-full items-center justify-between rounded-xl px-3 text-sm font-medium hover:bg-[#F3F0E8] dark:hover:bg-white/5"
              >
                <span>Theme: {theme === 'dark' ? 'Dark' : 'Light'}</span>
                {theme === 'dark' ? <Moon size={16} /> : <Sun size={16} />}
              </button>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  navigate('/history');
                }}
                className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 text-sm font-medium hover:bg-[#F3F0E8] dark:hover:bg-white/5"
              >
                <History size={16} />
                <span>See History</span>
              </button>
              <button
                onClick={() => {
                  autoGuideShownSessionKey = null;
                  setMenuOpen(false);
                  logout();
                  navigate('/');
                }}
                className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 text-sm font-medium text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
              >
                <LogOut size={16} />
                <span>Log Out</span>
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {/* Quick Guide "i" Button */}
          <button
            onClick={() => setGuideOpen(true)}
            aria-label="How Carry works"
            title="How Carry works"
            className="grid min-h-[36px] min-w-[36px] place-items-center rounded-full border border-[#E6E1D6] bg-white/80 text-[#63615C] transition hover:bg-[#F1EFEA] hover:text-[#191918] dark:border-white/10 dark:bg-white/5 dark:text-[#9CA3AF] dark:hover:bg-white/10 dark:hover:text-white"
          >
            <Info size={16} />
          </button>

          <span
            title={syncStatus}
            className={`ml-1 h-2 w-2 rounded-full ${syncStatus === 'synced'
              ? 'bg-emerald-500'
              : syncStatus === 'token_expired'
                ? 'bg-rose-500'
                : 'bg-amber-500'
              }`}
          />

          {syncStatus === 'token_expired' && (
            <button
              onClick={() => void reconnect()}
              className="min-h-[32px] rounded-full bg-rose-500/15 px-2.5 text-xs font-semibold text-rose-600 dark:text-rose-400"
            >
              Reconnect Drive
            </button>
          )}

          <button
            onClick={goToStreak}
            className="min-h-[38px] min-w-[54px] rounded-xl px-2 text-right text-sm font-semibold transition hover:bg-black/5 dark:hover:bg-white/5"
          >
            {brandReady && streaks.currentStreak > 0
              ? `🔥 ${streaks.currentStreak}`
              : 'Carry'}
          </button>
        </div>
      </header>

      <BottomSheet open={workspacesOpen} onClose={() => setWorkspacesOpen(false)} title="Workspaces">
        <div className="space-y-3">
          <p className="text-sm text-[#63615C] dark:text-[#9CA3AF]">Keep work and personal tracks, plans, logs, and streaks separate.</p>
          <div className="space-y-2">
            {workspaces.map((workspace) => {
              const isEditing = editingWorkspaceId === workspace.id;
              const isDeleting = deletingWorkspaceId === workspace.id;
              return <div key={workspace.id} className="rounded-xl border border-[#E6E4DD] p-3 dark:border-zinc-800">
                {isEditing ? <div className="flex gap-2"><input autoFocus value={workspaceName} onChange={(event) => setWorkspaceName(event.target.value)} className="min-h-[42px] min-w-0 flex-1 rounded-lg border border-[#E6E4DD] bg-transparent px-3 dark:border-zinc-800" /><button onClick={() => { try { renameWorkspace(workspace.id, workspaceName); setEditingWorkspaceId(null); setWorkspaceError(''); } catch (error) { setWorkspaceError(error instanceof Error ? error.message : 'Unable to rename workspace.'); } }} className="min-h-[42px] rounded-lg bg-[#191918] px-3 text-sm text-white dark:bg-white dark:text-black">Save</button></div> : <div className="flex items-center gap-2"><button onClick={() => { selectWorkspace(workspace.id); setWorkspacesOpen(false); }} className="min-h-[42px] min-w-0 flex-1 truncate text-left text-sm font-semibold">{workspace.name} {workspace.id === activeWorkspaceId && <span className="ml-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">Current</span>}</button><button aria-label={`Rename ${workspace.name}`} onClick={() => { setWorkspaceName(workspace.name); setEditingWorkspaceId(workspace.id); setWorkspaceError(''); }} className="grid min-h-[40px] min-w-[40px] place-items-center rounded-lg hover:bg-[#F1EFEA] dark:hover:bg-white/5"><Pencil size={15} /></button>{workspaces.length > 1 && <button aria-label={`Delete ${workspace.name}`} onClick={() => setDeletingWorkspaceId(workspace.id)} className="grid min-h-[40px] min-w-[40px] place-items-center rounded-lg text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"><Trash2 size={15} /></button>}</div>}
                {isDeleting && <div className="mt-3 space-y-2 border-t border-rose-500/20 pt-3"><p className="text-sm text-rose-600 dark:text-rose-400">Delete “{workspace.name}” and all of its tracks, plans, and logs? This cannot be undone.</p><div className="flex gap-2"><button onClick={() => setDeletingWorkspaceId(null)} className="min-h-[40px] rounded-lg border border-[#E6E4DD] px-3 text-sm dark:border-zinc-800">Cancel</button><button onClick={() => { try { deleteWorkspace(workspace.id); setDeletingWorkspaceId(null); } catch (error) { setWorkspaceError(error instanceof Error ? error.message : 'Unable to delete workspace.'); } }} className="min-h-[40px] rounded-lg bg-rose-600 px-3 text-sm text-white">Delete</button></div></div>}
              </div>;
            })}
          </div>
          <div className="border-t border-[#E6E4DD] pt-3 dark:border-zinc-800"><label className="text-sm font-medium">New workspace</label><div className="mt-2 flex gap-2"><input value={workspaceName} onChange={(event) => setWorkspaceName(event.target.value)} onFocus={() => setEditingWorkspaceId(null)} placeholder="e.g. Work" className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-[#E6E4DD] bg-transparent px-3 dark:border-zinc-800" /><button onClick={() => { try { addWorkspace(workspaceName); setWorkspaceName(''); setWorkspaceError(''); } catch (error) { setWorkspaceError(error instanceof Error ? error.message : 'A workspace name is required.'); } }} className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-[#191918] px-3 text-sm font-medium text-white dark:bg-white dark:text-black"><Plus size={15} /> Add</button></div></div>
          {workspaceError && <p className="text-sm text-rose-600 dark:text-rose-400">{workspaceError}</p>}
        </div>
      </BottomSheet>

      {/* SLIDE 1: PLANNED TODAY / PLANNED TOMORROW */}
      <section className={slide}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-20 -z-10 h-72 bg-[radial-gradient(ellipse_85%_60%_at_50%_0%,rgba(245,158,11,0.16),rgba(99,102,241,0.08),transparent)] dark:bg-[radial-gradient(ellipse_85%_60%_at_50%_0%,rgba(99,102,241,0.22),rgba(245,158,11,0.08),transparent)]"
        />

        {showDemoNotice && (
          <div className="mb-2.5 flex items-center justify-between gap-2 rounded-xl border border-amber-500/25 bg-amber-500/12 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
            <span>
              Local Preview Mode — set VITE_GOOGLE_CLIENT_ID to sync your Drive.
            </span>
            <button onClick={dismissDemoNotice} aria-label="Dismiss">
              <X size={14} />
            </button>
          </div>
        )}

        <div className="flex flex-1 flex-col justify-center">
          <div className="inline-flex w-fit items-center gap-1.5 rounded-full border border-amber-500/25 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-amber-800 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-300">
            <CalendarDays size={12} />
            <span>{formatDay(target)}</span>
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-3">
            <h1 className="min-w-0 truncate text-3xl font-semibold tracking-tight">
              {todayDone ? 'Planned Tomorrow' : 'Planned Today'}
            </h1>

            <button
              onClick={() => navigate(`/log/${target}?addPlan=1`)}
              aria-label={`Add plan for ${formatDay(target)}`}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl border border-amber-500/30 bg-amber-500/12 px-3.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-500/20 active:scale-[0.98] dark:border-amber-400/25 dark:text-amber-300 dark:hover:bg-amber-400/20"
            >
              <Plus size={14} />
              
            </button>
          </div>

          <div className="mt-5 space-y-2">
            {plans.slice(0, 5).map((plan) => planCard(plan))}

            {plans.length === 0 && (
              <div className="rounded-2xl border border-dashed border-[#D8D3C8] bg-white/60 p-5 text-center dark:border-white/15 dark:bg-white/[0.03]">
                <Sparkles
                  size={20}
                  className="mx-auto mb-2 text-amber-600 dark:text-amber-400"
                />
                <p className="text-sm font-medium">
                  A clear first step makes tomorrow easier.
                </p>
                <p className="mt-1 text-xs text-[#63615C] dark:text-[#9CA3AF]">
                  Queue what you want to tackle next so you start warm.
                </p>
                <button
                  className="mt-3.5 inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[#191918] px-3.5 text-xs font-semibold text-[#FAF9F6] dark:bg-white dark:text-[#0B0D12]"
                  onClick={() => navigate(`/log/${target}?addPlan=1`)}
                >
                  <span>Plan Now</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            )}

            {plans.length > 5 && (
              <button
                onClick={() => setPlansOpen(true)}
                className="min-h-[38px] w-full rounded-xl text-xs font-semibold text-[#63615C] hover:bg-black/5 dark:text-[#9CA3AF] dark:hover:bg-white/5"
              >
                View all ({plans.length})
              </button>
            )}
          </div>

          <button
            onClick={() => navigate(`/log/${today}`)}
            className="mt-3 flex min-h-[44px] w-full items-center justify-between rounded-xl border border-[#E6E1D6] bg-white/85 px-4 text-sm font-semibold text-[#2F302D] shadow-2xs transition hover:bg-[#F1EFEA] active:scale-[0.99] dark:border-white/10 dark:bg-white/[0.04] dark:text-[#F3F4F6] dark:hover:bg-white/[0.08]"
          >
            <span>{todayDone ? 'Modify Today’s Log' : 'Log Today'}</span>
            <ArrowRight size={16} />
          </button>

        </div>
        <div className="space-y-2.5">
          <button
            onClick={() => navigate('/tracks')}
            className="flex min-h-[60px] w-full items-center gap-3.5 rounded-2xl border border-[#E6E1D6] bg-white/95 px-4 py-3 text-left shadow-[0_4px_14px_-6px_rgba(25,25,24,0.06)] transition hover:bg-[#F5F2EB] active:scale-[0.99] dark:border-white/10 dark:bg-gradient-to-b dark:from-[#171A23] dark:to-[#12141C] dark:shadow-none"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-300">
              <FolderKanban size={19} />
            </span>
            <span className="min-w-0 flex-1">
              <strong className="block truncate text-sm font-semibold">
                Manage Tracks & Tasks
              </strong>
              <small className="block truncate text-xs text-[#63615C] dark:text-[#9CA3AF]">
                Organize your projects and active tasks
              </small>
            </span>
            <ChevronRight
              size={16}
              className="shrink-0 text-[#6B6A65] dark:text-[#8A8F98]"
            />
          </button>
        </div>
      </section>

      {/* SLIDE 2: STREAK & CALENDAR */}
      <section ref={streakSlideRef} className={slide}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-20 top-1/3 -z-10 h-72 w-72 rounded-full bg-amber-400/15 blur-3xl dark:bg-indigo-500/15"
        />

        <div className="flex flex-1 flex-col gap-3">
          <div className="my-auto rounded-3xl border border-[#E6E1D6] bg-white/95 p-4 shadow-[0_8px_24px_-8px_rgba(25,25,24,0.07)] dark:border-white/10 dark:bg-gradient-to-b dark:from-[#171A23] dark:to-[#12141C] dark:shadow-none">
            <p className="mb-3 text-center text-xs leading-5 text-[#6B6A65] dark:text-[#9CA3AF]">
              Tap a date to edit logs for that day or set plans for the next day
            </p>
            <div className="flex items-center justify-between">
              <button
                aria-label="Previous month"
                onClick={() =>
                  setMonth(
                    new Date(month.getFullYear(), month.getMonth() - 1, 1)
                  )
                }
                className="grid min-h-[38px] min-w-[38px] place-items-center rounded-xl hover:bg-[#F3F0E8] dark:hover:bg-white/5"
              >
                <ChevronLeft size={19} />
              </button>
              <h2 className="text-base font-semibold">{labelMonth(month)}</h2>
              <button
                aria-label="Next month"
                onClick={() =>
                  setMonth(
                    new Date(month.getFullYear(), month.getMonth() + 1, 1)
                  )
                }
                className="grid min-h-[38px] min-w-[38px] place-items-center rounded-xl hover:bg-[#F3F0E8] dark:hover:bg-white/5"
              >
                <ChevronRight size={19} />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-7 text-center text-[11px] font-bold text-[#6B6A65] dark:text-[#8A8F98]">
              {'MTWTFSS'.split('').map((day, index) => (
                <span key={`${day}-${index}`}>{day}</span>
              ))}
            </div>

            <div className="mt-2 grid grid-cols-7 gap-y-1.5">
              {monthCells.map((date, index) => {
                if (!date) return <span key={`gap-${index}`} />;
                const key = toLocalDateKey(date);
                const info = dayInfo(key);
                const future = key > today;
                const isToday = key === today;
                return (
                  <button
                    key={key}
                    onClick={() => navigate(`/log/${key}`)}
                    className={`mx-auto flex min-h-[38px] w-[38px] flex-col items-center justify-center rounded-full text-sm font-bold transition active:scale-95 ${info.logged
                      ? 'bg-emerald-500/15 text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-300'
                      : info.holiday
                        ? 'bg-amber-500/15 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300'
                        : !future
                          ? 'text-rose-600 hover:bg-rose-500/10 dark:text-rose-400'
                          : 'text-[#6B6A65] opacity-55 hover:opacity-100 dark:text-[#9CA3AF]'
                      } ${isToday ? 'ring-1.5 ring-[#191918] dark:ring-white/60' : ''}`}
                  >
                    <span>
                      {info.logged ? (
                        <Check size={16} strokeWidth={2.6} />
                      ) : info.holiday ? (
                        'H'
                      ) : (
                        date.getDate()
                      )}
                    </span>
                    {future && info.planned && (
                      <Circle className="mt-0.5 fill-current" size={3} />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex items-center justify-center gap-4 border-t border-[#ECE8DF] pt-3 text-[11px] text-[#63615C] dark:border-white/10 dark:text-[#9CA3AF]">
              <span className="flex items-center gap-1">
                <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
                Logged
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block h-2 w-2 rounded-full bg-amber-500" />
                Holiday (H)
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block h-2 w-2 rounded-full bg-rose-500" />
                Missed
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl border border-[#E6E1D6] bg-white/95 p-3.5 dark:border-white/10 dark:bg-gradient-to-b dark:from-[#171A23] dark:to-[#12141C]">
              <small className="block text-xs text-[#63615C] dark:text-[#9CA3AF]">
                Current Streak
              </small>
              <strong className="mt-1 block text-base font-semibold">
                🔥 {streaks.currentStreak}{' '}
                {streaks.currentStreak === 1 ? 'day' : 'days'}
              </strong>
            </div>
            <div className="rounded-2xl border border-[#E6E1D6] bg-white/95 p-3.5 dark:border-white/10 dark:bg-gradient-to-b dark:from-[#171A23] dark:to-[#12141C]">
              <small className="flex items-center gap-1 text-xs text-[#63615C] dark:text-[#9CA3AF]">
                <Trophy size={12} className="text-amber-500" />
                <span>Longest Streak</span>
              </small>
              <strong className="mt-1 block text-base font-semibold">
                {streaks.longestStreak}{' '}
                {streaks.longestStreak === 1 ? 'day' : 'days'}
              </strong>
            </div>
          </div>
        </div>
      </section>

      {/* SLIDE 3: LOGGING & WORKSPACE HUB */}
      <section className={slide}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 top-1/4 -z-10 h-72 w-72 rounded-full bg-emerald-400/12 blur-3xl dark:bg-emerald-500/12"
        />

        <div className="flex flex-1 min-h-0 flex-col gap-4">
          <div className="flex flex-1 min-h-0 flex-col justify-center">
            <div className="relative mx-auto mb-4 flex shrink-0 items-center justify-center">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute h-24 w-24 rounded-full bg-amber-400/25 blur-2xl dark:bg-amber-400/15"
              />
              <img
                src="/icons/transparent.png"
                alt=""
                aria-hidden="true"
                className="relative h-auto w-auto max-h-[min(24dvh,190px)] max-w-full object-contain drop-shadow-[0_12px_22px_rgba(245,158,11,0.22)] dark:drop-shadow-[0_12px_26px_rgba(99,102,241,0.32)]"
              />
            </div>
            <span className="text-[11px] font-semibold tracking-[0.18em] text-emerald-700 dark:text-emerald-400">
              DAILY RITUAL
            </span>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight">
              Carry the thread.
            </h2>
            <p className="mt-1.5 text-sm text-[#63615C] dark:text-[#9CA3AF]">
              Record today’s progress and line up tomorrow’s focus in two calm
              minutes.
            </p>

            <button
              onClick={() => navigate(`/log/${today}`)}
              className="mt-6 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#191918] px-4 text-sm font-semibold text-[#FAF9F6] shadow-sm transition active:scale-[0.99] dark:bg-white dark:text-[#0B0D12]"
            >
              <span>{todayDone ? 'Modify Today’s Log' : 'Log Today'}</span>
              <ArrowRight size={16} />
            </button>

            <button
              onClick={() => setBackfillOpen(true)}
              className="mt-2 min-h-[40px] w-full rounded-xl text-sm font-medium text-[#63615C] hover:bg-black/5 dark:text-[#9CA3AF] dark:hover:bg-white/5"
            >
              Backfill a Past Day
            </button>
          </div>

          <div className="space-y-2.5">
            <button
              onClick={() => navigate('/tracks')}
              className="flex min-h-[60px] w-full items-center gap-3.5 rounded-2xl border border-[#E6E1D6] bg-white/95 px-4 py-3 text-left shadow-[0_4px_14px_-6px_rgba(25,25,24,0.06)] transition hover:bg-[#F5F2EB] active:scale-[0.99] dark:border-white/10 dark:bg-gradient-to-b dark:from-[#171A23] dark:to-[#12141C] dark:shadow-none"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-500/15 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300">
                <FolderKanban size={19} />
              </span>
              <span className="min-w-0 flex-1">
                <strong className="block truncate text-sm font-semibold">
                  Manage Tracks & Tasks
                </strong>
                <small className="block truncate text-xs text-[#63615C] dark:text-[#9CA3AF]">
                  Organize your projects and active tasks
                </small>
              </span>
              <ChevronRight
                size={16}
                className="shrink-0 text-[#6B6A65] dark:text-[#8A8F98]"
              />
            </button>

            <button
              onClick={() => navigate('/history')}
              className="flex min-h-[60px] w-full items-center gap-3.5 rounded-2xl border border-[#E6E1D6] bg-white/95 px-4 py-3 text-left shadow-[0_4px_14px_-6px_rgba(25,25,24,0.06)] transition hover:bg-[#F5F2EB] active:scale-[0.99] dark:border-white/10 dark:bg-gradient-to-b dark:from-[#171A23] dark:to-[#12141C] dark:shadow-none"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-500/15 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300">
                <History size={19} />
              </span>
              <span className="min-w-0 flex-1">
                <strong className="block truncate text-sm font-semibold">
                  History & Export
                </strong>
                <small className="block truncate text-xs text-[#63615C] dark:text-[#9CA3AF]">
                  Review past logs or export for AI reviews
                </small>
              </span>
              <ChevronRight
                size={16}
                className="shrink-0 text-[#6B6A65] dark:text-[#8A8F98]"
              />
            </button>
          </div>
        </div>
      </section>


      {/* SLIDE 4: FOOTER */}
      <section className={`${slide} items-center justify-center`}>
        <CommonFooter />
      </section>

      {/* QUICK GUIDE POPUP MODAL ("i" button + auto-popup for new users) */}
      {guideOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="carry-guide-title"
          onClick={() => setGuideOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="relative max-h-[90dvh] w-full max-w-[385px] overflow-y-auto rounded-3xl border border-[#E6E1D6] bg-[#FAF8F4] p-5 shadow-2xl dark:border-white/15 dark:bg-[#141720]"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-[radial-gradient(ellipse_80%_70%_at_50%_0%,rgba(245,158,11,0.20),transparent)] dark:bg-[radial-gradient(ellipse_80%_70%_at_50%_0%,rgba(99,102,241,0.28),transparent)]"
            />

            <div className="relative flex items-start justify-between gap-3">
              <div>
                <span className="inline-block rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-amber-800 dark:bg-amber-400/15 dark:text-amber-300">
                  QUICK GUIDE
                </span>
                <h2
                  id="carry-guide-title"
                  className="mt-2 text-xl font-semibold tracking-tight"
                >
                  How to use Carry
                </h2>
                <p className="mt-1 text-xs leading-5 text-[#63615C] dark:text-[#9CA3AF]">
                  {!hasAnyLogs
                    ? 'Welcome! Here is the simple 4-step loop to get started:'
                    : 'Your calm daily loop for logging work and planning ahead:'}
                </p>
              </div>
              <button
                onClick={() => setGuideOpen(false)}
                aria-label="Close guide"
                className="grid min-h-[34px] min-w-[34px] shrink-0 place-items-center rounded-full hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X size={17} />
              </button>
            </div>

            <div className="relative mt-4 space-y-2.5">
              {guideSteps.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.step}
                    className="flex gap-3 rounded-2xl border border-[#E6E1D6] bg-white/95 p-3 dark:border-white/10 dark:bg-[#1A1E29]"
                  >
                    <div
                      className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${item.badgeStyle}`}
                    >
                      <Icon size={17} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xs font-semibold">
                        {item.step}. {item.title}
                      </h3>
                      <p className="mt-0.5 text-xs leading-4.5 text-[#63615C] dark:text-[#9CA3AF]">
                        {item.body}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="relative mt-5 space-y-2">
              {activeTasks.length === 0 ? (
                <>
                  <button
                    onClick={() => {
                      setGuideOpen(false);
                      navigate('/tracks');
                    }}
                    className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#191918] px-4 text-sm font-semibold text-[#FAF9F6] transition active:scale-[0.99] dark:bg-white dark:text-[#0B0D12]"
                  >
                    <span>Start Step 1: Add Tracks & Tasks</span>
                    <ArrowRight size={15} />
                  </button>
                  <button
                    onClick={() => setGuideOpen(false)}
                    className="min-h-[38px] w-full rounded-xl text-xs font-medium text-[#63615C] hover:bg-black/5 dark:text-[#9CA3AF] dark:hover:bg-white/5"
                  >
                    I’ll look around first
                  </button>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => {
                      setGuideOpen(false);
                      navigate('/tracks');
                    }}
                    className="min-h-[44px] rounded-xl border border-[#E6E1D6] bg-white/80 px-3 text-xs font-semibold hover:bg-[#F1EFEA] dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10"
                  >
                    Tracks & Tasks
                  </button>
                  <button
                    onClick={() => setGuideOpen(false)}
                    className="min-h-[44px] rounded-xl bg-[#191918] px-3 text-xs font-semibold text-[#FAF9F6] dark:bg-white dark:text-[#0B0D12]"
                  >
                    Got it
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM SHEETS */}
      <BottomSheet
        open={Boolean(selectedPlan)}
        onClose={() => setSelectedPlan(null)}
        title="Planned item"
      >
        {selectedPlan && (
          <div className="space-y-3">
            <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
              {selectedPlan.taskPath.split(' > ').join(' → ')}
            </p>
            <p className="rounded-xl bg-[#F3F0E8] p-3.5 text-sm leading-6 dark:bg-[#1C1F26]">
              {selectedPlan.note || 'No note yet'}
            </p>
            <button
              onClick={() => {
                setSelectedPlan(null);
                navigate(`/log/${target}`);
              }}
              className="min-h-[44px] w-full rounded-xl bg-[#191918] text-sm font-semibold text-[#FAF9F6] dark:bg-white dark:text-[#0B0D12]"
            >
              Open day log
            </button>
          </div>
        )}
      </BottomSheet>

      <BottomSheet
        open={plansOpen}
        onClose={() => setPlansOpen(false)}
        title={`All plans (${plans.length})`}
      >
        <div className="space-y-2">{plans.map((plan) => planCard(plan))}</div>
      </BottomSheet>

      <BottomSheet
        open={backfillOpen}
        onClose={() => setBackfillOpen(false)}
        title="Backfill a past day"
      >
        <label className="block text-sm font-medium">
          Choose a date
          <input
            type="date"
            max={addDays(today, -1)}
            value={backfillDate}
            onChange={(event) => setBackfillDate(event.target.value)}
            className="mt-2 min-h-[44px] w-full rounded-xl border border-[#E6E1D6] bg-transparent px-3 text-base dark:border-white/15"
          />
        </label>
        <button
          onClick={() => navigate(`/log/${backfillDate}`)}
          className="mt-4 min-h-[44px] w-full rounded-xl bg-[#191918] text-sm font-semibold text-[#FAF9F6] dark:bg-white dark:text-[#0B0D12]"
        >
          Open date
        </button>
      </BottomSheet>
    </main>
  );
}
