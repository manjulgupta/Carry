import {
  Check,
  ClipboardList,
  FolderKanban,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import BottomSheet from '../components/BottomSheet';
import CommonFooter from '../components/CommonFooter';
import PageHeader from '../components/PageHeader';
import { taskPath, useCarry } from '../context/CarryContext';
import type { LogEntry, PlanEntry } from '../types';
import {
  addDays,
  isValidDateKey,
  parseLocalDateKey,
  toLocalDateKey,
} from '../utils/dateUtils';

function formatDate(dateKey: string) {
  const date = parseLocalDateKey(dateKey)!;
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    weekday: 'short',
  })
    .format(date)
    .replace(',', '');
}

type SelectorProps = {
  selected: string;
  onSelect: (id: string) => void;
  onManageTracks: () => void;
};

function TaskSelector({ selected, onSelect, onManageTracks }: SelectorProps) {
  const { activeTasks, data } = useCarry();
  const [query, setQuery] = useState('');
  const choices = activeTasks.filter((task) =>
    `${task.name} ${taskPath(data.nodes, task.id)}`
      .toLowerCase()
      .includes(query.toLowerCase())
  );

  if (activeTasks.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[#D8D3C8] bg-[#F5F2EB]/60 p-4 text-center dark:border-white/15 dark:bg-white/[0.03]">
        <FolderKanban
          size={20}
          className="mx-auto mb-1.5 text-amber-600 dark:text-amber-400"
        />
        <p className="text-sm font-semibold">No active tasks yet</p>
        <p className="mt-1 text-xs leading-5 text-[#63615C] dark:text-[#9CA3AF]">
          Create a Track and add a Task first so you can attach logs and plans
          to it.
        </p>
        <button
          type="button"
          onClick={onManageTracks}
          className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#191918] px-3.5 text-xs font-semibold text-[#FAF9F6] dark:bg-white dark:text-[#0B0D12]"
        >
          <Plus size={14} />
          <span>Create Track & Task</span>
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <label className="text-sm font-semibold">Choose Task</label>
        <button
          type="button"
          onClick={onManageTracks}
          className="inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2 text-xs font-semibold text-amber-700 hover:bg-amber-500/10 dark:text-amber-300"
        >
          <Plus size={13} />
          <span>New Track / Task</span>
        </button>
      </div>

      <div className="relative mt-1.5">
        <Search
          size={15}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#6B6A65] dark:text-[#8A8F98]"
        />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search active tasks…"
          className="min-h-[44px] w-full rounded-xl border border-[#E6E1D6] bg-transparent pl-9 pr-3 text-base dark:border-white/15"
        />
      </div>

      <div className="mt-2 max-h-44 space-y-1 overflow-y-auto rounded-xl border border-[#E6E1D6] bg-white/60 p-1.5 dark:border-white/10 dark:bg-black/20">
        {choices.length ? (
          choices.map((task) => {
            const isSelected = selected === task.id;
            const ancestors =
              taskPath(data.nodes, task.id)
                .split(' > ')
                .slice(0, -1)
                .join(' → ') || 'Root track';
            return (
              <button
                type="button"
                key={task.id}
                onClick={() => onSelect(task.id)}
                className={`flex min-h-[46px] w-full items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-left transition ${
                  isSelected
                    ? 'bg-emerald-500/15 ring-1 ring-emerald-500/40'
                    : 'hover:bg-[#F3F0E8] dark:hover:bg-white/5'
                }`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    {task.name}
                  </span>
                  <span className="block truncate text-xs text-[#63615C] dark:text-[#9CA3AF]">
                    {ancestors}
                  </span>
                </span>
                {isSelected && (
                  <Check
                    size={16}
                    className="shrink-0 text-emerald-600 dark:text-emerald-400"
                  />
                )}
              </button>
            );
          })
        ) : (
          <p className="px-3 py-4 text-center text-xs text-[#63615C] dark:text-[#9CA3AF]">
            No matching active tasks.
          </p>
        )}
      </div>
    </div>
  );
}

export default function LogPage() {
  const { date: rawDate } = useParams();
  const date = rawDate && isValidDateKey(rawDate) ? rawDate : toLocalDateKey();
  const nextDate = addDays(date, 1);
  const navigate = useNavigate();
  const {
    data,
    setHoliday,
    savePlanLog,
    addLog,
    updateLog,
    deleteLog,
    addPlan,
    updatePlan,
    deletePlan,
  } = useCarry();

  const day = data.days[date];
  const nextDay = data.days[nextDate];

  const [planSheet, setPlanSheet] = useState<PlanEntry | null>(null);
  const [logSheet, setLogSheet] = useState<LogEntry | null>(null);
  const [planEdit, setPlanEdit] = useState<PlanEntry | null>(null);
  const [addingLog, setAddingLog] = useState(false);
  const [planTargetDate, setPlanTargetDate] = useState<string | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedTask, setSelectedTask] = useState('');
  const [note, setNote] = useState('');
  const [actual, setActual] = useState('');

  const plans = day?.plans ?? [];
  const logs = day?.logs ?? [];
  const nextPlans = nextDay?.plans ?? [];
  const isHoliday = Boolean(day?.isHoliday);

  // Home "Add Plan" links land here with ?addPlan=1 to open the plan sheet at once.
  useEffect(() => {
    if (searchParams.get('addPlan') !== '1') return;
    setSelectedTask('');
    setNote('');
    setPlanTargetDate(date);
    const next = new URLSearchParams(searchParams);
    next.delete('addPlan');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, date]);

  const openNew = (kind: 'log' | 'plan', targetDate = nextDate) => {
    setSelectedTask('');
    setNote('');
    if (kind === 'log') setAddingLog(true);
    else setPlanTargetDate(targetDate);
  };

  const sheetPath = (entry: PlanEntry | LogEntry) =>
    entry.taskPath.split(' > ').join(' → ');

  const goToTracks = () => navigate(`/tracks?returnTo=/log/${date}`);

  const entryCard = (
    entry: PlanEntry | LogEntry,
    onClick: () => void,
    options?: { linked?: boolean; isPlanToLog?: boolean }
  ) => {
    const parts = entry.taskPath.split(' > ');
    const title = parts[parts.length - 1] || entry.taskPath;
    const parentTrack = parts.slice(0, -1).join(' → ');

    return (
      <button
        key={entry.id}
        onClick={onClick}
        className="min-h-[58px] w-full rounded-2xl border border-[#E6E1D6] bg-white/95 p-3.5 text-left shadow-[0_4px_14px_-6px_rgba(25,25,24,0.06)] transition hover:bg-[#F5F2EB] active:scale-[0.99] dark:border-white/10 dark:bg-gradient-to-b dark:from-[#171A23] dark:to-[#12141C] dark:shadow-none"
      >
        <div className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">
            {title}
          </span>
          {options?.linked ? (
            <span className="shrink-0 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              Logged <Check className="inline" size={11} />
            </span>
          ) : options?.isPlanToLog ? (
            <span className="shrink-0 rounded-full bg-indigo-500/12 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300">
              Tap to log
            </span>
          ) : null}
        </div>
        {parentTrack && (
          <p className="mt-0.5 truncate text-[11px] font-medium text-[#6B6A65] dark:text-[#8A8F98]">
            {parentTrack}
          </p>
        )}
        <p className="mt-1 line-clamp-2 text-xs leading-5 text-[#4A4945] dark:text-[#CBD5E1]">
          {entry.note || 'No note added'}
        </p>
      </button>
    );
  };

  return (
    <main className="relative isolate min-h-[100dvh] overflow-y-auto bg-[#FAF8F4] pb-6 text-[#191918] dark:bg-[#0B0D12] dark:text-[#F3F4F6]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-64 bg-[radial-gradient(ellipse_85%_60%_at_50%_0%,rgba(245,158,11,0.14),transparent)] dark:bg-[radial-gradient(ellipse_85%_60%_at_50%_0%,rgba(99,102,241,0.18),transparent)]"
      />

      <PageHeader title={`Logs of ${formatDate(date)}`} />

      <div className="space-y-6 px-4 pt-4">
        {/* HOLIDAY TOGGLE CARD */}
        <section
          className={`flex min-h-[58px] items-center justify-between gap-3 rounded-2xl border p-3.5 transition ${
            isHoliday
              ? 'border-amber-500/35 bg-amber-500/12'
              : 'border-[#E6E1D6] bg-white/95 dark:border-white/10 dark:bg-[#141720]'
          }`}
        >
          <div>
            <span className="block text-sm font-semibold">
              Mark day as Holiday 🏖️
            </span>
            <span className="block text-xs text-[#63615C] dark:text-[#9CA3AF]">
              Protects your daily streak on days off
            </span>
          </div>
          <button
            aria-pressed={isHoliday}
            onClick={() => setHoliday(date, !isHoliday)}
            className={`min-h-[32px] w-12 shrink-0 rounded-full p-1 transition ${
              isHoliday ? 'bg-amber-500' : 'bg-[#D6D3CA] dark:bg-zinc-700'
            }`}
          >
            <span
              className={`block h-6 w-6 rounded-full bg-white shadow-xs transition ${
                isHoliday ? 'translate-x-4' : ''
              }`}
            />
          </button>
        </section>

        {isHoliday ? (
          <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4 text-sm leading-6 text-amber-800 dark:text-amber-300">
            Marked as Holiday — your streak is protected. You can still plan
            tomorrow below.
          </div>
        ) : (
          <>
            {/* SECTION 1: FROM PLANS */}
            <section>
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-indigo-500/15 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300">
                    <ClipboardList size={15} />
                  </span>
                  <h2 className="truncate text-base font-semibold">
                    From Plans
                  </h2>
                  {plans.length > 0 && (
                    <span
                      title="Logged from plans"
                      className="shrink-0 rounded-full bg-indigo-500/15 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300"
                    >
                      {
                        plans.filter((p) =>
                          logs.some((entry) => entry.fromPlanId === p.id)
                        ).length
                      }
                      /{plans.length}
                    </span>
                  )}
                </div>

                <button
                  onClick={() => openNew('plan', date)}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl border border-indigo-500/30 bg-indigo-500/12 px-3 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-500/20 dark:border-indigo-400/30 dark:bg-indigo-400/12 dark:text-indigo-300"
                >
                  <Plus size={14} />
                  <span>Add Plan</span>
                </button>
              </div>

              <div className="space-y-2">
                {plans.length ? (
                  plans.map((plan) => {
                    const isLinked = Boolean(
                      logs.find((entry) => entry.fromPlanId === plan.id)
                    );
                    return entryCard(
                      plan,
                      () => {
                        setPlanSheet(plan);
                        setActual(
                          logs.find((entry) => entry.fromPlanId === plan.id)
                            ?.note ?? ''
                        );
                      },
                      { linked: isLinked, isPlanToLog: true }
                    );
                  })
                ) : (
                  <p className="rounded-2xl border border-dashed border-[#D8D3C8] bg-white/50 p-4 text-xs leading-5 text-[#63615C] dark:border-white/10 dark:bg-white/[0.02] dark:text-[#9CA3AF]">
                    No plans were queued for this day. Tap{' '}
                    <strong>Add Plan</strong> above or add what you worked on
                    under <strong>Logged</strong> below.
                  </p>
                )}
              </div>
            </section>

            {/* SECTION 2: LOGGED TODAY */}
            <section>
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="grid h-7 w-7 place-items-center rounded-lg bg-emerald-500/15 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">
                    <Check size={15} />
                  </span>
                  <h2 className="text-base font-semibold">Logged</h2>
                  {logs.length > 0 && (
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      {logs.length}
                    </span>
                  )}
                </div>

                <button
                  onClick={() => openNew('log')}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#191918] px-3 text-xs font-semibold text-[#FAF9F6] transition active:scale-95 dark:bg-white dark:text-[#0B0D12]"
                >
                  <Plus size={14} />
                  <span>Add New Log</span>
                </button>
              </div>

              <div className="space-y-2">
                {logs.length ? (
                  logs.map((log) =>
                    entryCard(log, () => {
                      setLogSheet(log);
                      setNote(log.note);
                    })
                  )
                ) : (
                  <div className="rounded-2xl border border-dashed border-[#D8D3C8] bg-white/50 p-4 text-center dark:border-white/10 dark:bg-white/[0.02]">
                    <p className="text-xs text-[#63615C] dark:text-[#9CA3AF]">
                      Nothing logged for this day yet. Tap{' '}
                      <strong>Add New Log</strong> to record your progress.
                    </p>
                  </div>
                )}
              </div>
            </section>
          </>
        )}

        {/* SECTION 3: PLAN NEXT DAY */}
        <section className="rounded-3xl border border-[#E6E1D6] bg-white/70 p-4 dark:border-white/10 dark:bg-white/[0.02]">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-amber-500/15 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300">
                <Sparkles size={15} />
              </span>
              <h2 className="truncate text-base font-semibold">
                Plan for {formatDate(nextDate)}
              </h2>
            </div>

            <button
              onClick={() => openNew('plan', nextDate)}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-xl border border-amber-500/30 bg-amber-500/12 px-3 text-xs font-semibold text-amber-800 transition hover:bg-amber-500/20 dark:text-amber-300"
            >
              <Plus size={14} />
              <span>Add Plan</span>
            </button>
          </div>

          <div className="space-y-2">
            {nextPlans.length ? (
              nextPlans.map((plan) =>
                entryCard(plan, () => {
                  setPlanEdit(plan);
                  setNote(plan.note);
                })
              )
            ) : (
              <p className="py-2 text-xs leading-5 text-[#63615C] dark:text-[#9CA3AF]">
                No next-day plan yet. Queue tomorrow’s first move so you don’t
                start cold.
              </p>
            )}
          </div>
        </section>

        <CommonFooter />
      </div>

      {/* SHEET 1: LOG FROM PLANNED ITEM */}
      <BottomSheet
        open={Boolean(planSheet)}
        onClose={() => setPlanSheet(null)}
        title="Log planned work"
      >
        {planSheet && (
          <div className="space-y-4">
            <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
              {sheetPath(planSheet)}
            </p>
            <div className="rounded-xl bg-[#F3F0E8] p-3 text-xs leading-5 dark:bg-[#1C1F26]">
              <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#6B6A65] dark:text-[#8A8F98]">
                Planned Note
              </span>
              {planSheet.note || 'No planned note'}
            </div>
            <label className="block text-sm font-medium">
              Actual Log
              <textarea
                value={actual}
                onChange={(e) => setActual(e.target.value)}
                placeholder="Leave empty if same as planned note"
                className="mt-2 min-h-28 w-full rounded-xl border border-[#E6E1D6] bg-transparent p-3 text-base dark:border-white/15"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setPlanSheet(null)}
                className="min-h-[44px] rounded-xl border border-[#E6E1D6] text-sm font-medium dark:border-white/15"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  savePlanLog(date, planSheet.id, actual);
                  setPlanSheet(null);
                }}
                className="min-h-[44px] rounded-xl bg-[#191918] text-sm font-semibold text-[#FAF9F6] dark:bg-white dark:text-[#0B0D12]"
              >
                Save
              </button>
            </div>
          </div>
        )}
      </BottomSheet>

      {/* SHEET 2: ADD NEW LOG */}
      <BottomSheet
        open={addingLog}
        onClose={() => setAddingLog(false)}
        title="Add new log"
      >
        <div className="space-y-4">
          <TaskSelector
            selected={selectedTask}
            onSelect={setSelectedTask}
            onManageTracks={goToTracks}
          />
          <label className="block text-sm font-semibold">
            What did you get done?
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="E.g., Completed review deck and sent final numbers…"
              className="mt-2 min-h-28 w-full rounded-xl border border-[#E6E1D6] bg-transparent p-3 text-base font-normal dark:border-white/15"
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setAddingLog(false)}
              className="min-h-[44px] rounded-xl border border-[#E6E1D6] text-sm font-medium dark:border-white/15"
            >
              Cancel
            </button>
            <button
              disabled={!selectedTask}
              onClick={() => {
                addLog(date, selectedTask, note);
                setAddingLog(false);
              }}
              className="min-h-[44px] rounded-xl bg-[#191918] text-sm font-semibold text-[#FAF9F6] disabled:opacity-40 dark:bg-white dark:text-[#0B0D12]"
            >
              Save
            </button>
          </div>
        </div>
      </BottomSheet>

      {/* SHEET 3: EDIT EXISTING LOG */}
      <BottomSheet
        open={Boolean(logSheet)}
        onClose={() => setLogSheet(null)}
        title="Edit log"
      >
        {logSheet && (
          <div className="space-y-4">
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              {sheetPath(logSheet)}
            </p>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="min-h-28 w-full rounded-xl border border-[#E6E1D6] bg-transparent p-3 text-base dark:border-white/15"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  deleteLog(date, logSheet.id);
                  setLogSheet(null);
                }}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-rose-500/15 text-sm font-medium text-rose-600 dark:text-rose-400"
              >
                <Trash2 size={15} />
                <span>Delete</span>
              </button>
              <button
                onClick={() => {
                  updateLog(date, logSheet.id, note);
                  setLogSheet(null);
                }}
                className="min-h-[44px] rounded-xl bg-[#191918] text-sm font-semibold text-[#FAF9F6] dark:bg-white dark:text-[#0B0D12]"
              >
                Save
              </button>
            </div>
          </div>
        )}
      </BottomSheet>

      {/* SHEET 4: ADD PLAN (CURRENT OR NEXT DAY) */}
      <BottomSheet
        open={Boolean(planTargetDate)}
        onClose={() => setPlanTargetDate(null)}
        title={
          planTargetDate === date
            ? `Add plan for ${formatDate(date)}`
            : 'Plan next day'
        }
      >
        <div className="space-y-4">
          <TaskSelector
            selected={selectedTask}
            onSelect={setSelectedTask}
            onManageTracks={goToTracks}
          />
          <label className="block text-sm font-semibold">
            {planTargetDate === date
              ? 'What is planned for this day?'
              : 'Where should tomorrow begin?'}
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="E.g., Start with section 2 feedback before 11 AM sync…"
              className="mt-2 min-h-28 w-full rounded-xl border border-[#E6E1D6] bg-transparent p-3 text-base font-normal dark:border-white/15"
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setPlanTargetDate(null)}
              className="min-h-[44px] rounded-xl border border-[#E6E1D6] text-sm font-medium dark:border-white/15"
            >
              Cancel
            </button>
            <button
              disabled={!selectedTask || !planTargetDate}
              onClick={() => {
                if (!planTargetDate) return;
                addPlan(planTargetDate, selectedTask, note);
                setPlanTargetDate(null);
              }}
              className="min-h-[44px] rounded-xl bg-[#191918] text-sm font-semibold text-[#FAF9F6] disabled:opacity-40 dark:bg-white dark:text-[#0B0D12]"
            >
              Save plan
            </button>
          </div>
        </div>
      </BottomSheet>

      {/* SHEET 5: EDIT NEXT-DAY PLAN */}
      <BottomSheet
        open={Boolean(planEdit)}
        onClose={() => setPlanEdit(null)}
        title="Edit next-day plan"
      >
        {planEdit && (
          <div className="space-y-4">
            <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
              {sheetPath(planEdit)}
            </p>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="min-h-28 w-full rounded-xl border border-[#E6E1D6] bg-transparent p-3 text-base dark:border-white/15"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  deletePlan(nextDate, planEdit.id);
                  setPlanEdit(null);
                }}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-rose-500/15 text-sm font-medium text-rose-600 dark:text-rose-400"
              >
                <Trash2 size={15} />
                <span>Delete</span>
              </button>
              <button
                onClick={() => {
                  updatePlan(nextDate, planEdit.id, note);
                  setPlanEdit(null);
                }}
                className="min-h-[44px] rounded-xl bg-[#191918] text-sm font-semibold text-[#FAF9F6] dark:bg-white dark:text-[#0B0D12]"
              >
                Save
              </button>
            </div>
          </div>
        )}
      </BottomSheet>
    </main>
  );
}