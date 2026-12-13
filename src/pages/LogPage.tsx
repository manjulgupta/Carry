import { ArrowLeft, Check, ClipboardList, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import BottomSheet from '../components/BottomSheet';
import CommonFooter from '../components/CommonFooter';
import { taskPath, useCarry } from '../context/CarryContext';
import type { LogEntry, PlanEntry } from '../types';
import { addDays, isValidDateKey, parseLocalDateKey, toLocalDateKey } from '../utils/dateUtils';

function formatDate(dateKey: string) {
  const date = parseLocalDateKey(dateKey)!;
  return new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', weekday: 'short' }).format(date).replace(',', '');
}

type SelectorProps = { selected: string; onSelect: (id: string) => void };

function TaskSelector({ selected, onSelect }: SelectorProps) {
  const { activeTasks, data } = useCarry();
  const [query, setQuery] = useState('');
  const choices = activeTasks.filter((task) => `${task.name} ${taskPath(data.nodes, task.id)}`.toLowerCase().includes(query.toLowerCase()));
  return <div>
    <label className="text-sm font-medium">Task</label>
    <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search active tasks" className="mt-2 min-h-[44px] w-full rounded-xl border border-[#E6E4DD] bg-transparent px-3 text-base dark:border-zinc-800" />
    <div className="mt-2 max-h-44 space-y-1 overflow-y-auto rounded-xl border border-[#E6E4DD] p-1 dark:border-zinc-800">
      {choices.length ? choices.map((task) => <button key={task.id} onClick={() => onSelect(task.id)} className={`min-h-[44px] w-full rounded-lg px-3 text-left hover:bg-[#F1EFEA] dark:hover:bg-[#1C1F26] ${selected === task.id ? 'bg-emerald-500/15' : ''}`}><span className="block truncate text-sm font-medium">{task.name}</span><span className="block truncate text-xs text-[#6B6A65] dark:text-[#8A8F98]">{taskPath(data.nodes, task.id).split(' > ').slice(0, -1).join(' → ') || 'Root task'}</span></button>) : <p className="px-3 py-4 text-sm text-[#6B6A65] dark:text-[#8A8F98]">No active tasks found.</p>}
    </div>
  </div>;
}

export default function LogPage() {
  const { date: rawDate } = useParams();
  const date = rawDate && isValidDateKey(rawDate) ? rawDate : toLocalDateKey();
  const nextDate = addDays(date, 1);
  const navigate = useNavigate();
  const { data, setHoliday, savePlanLog, addLog, updateLog, deleteLog, addPlan, updatePlan, deletePlan } = useCarry();
  const day = data.days[date];
  const nextDay = data.days[nextDate];
  const [planSheet, setPlanSheet] = useState<PlanEntry | null>(null);
  const [logSheet, setLogSheet] = useState<LogEntry | null>(null);
  const [planEdit, setPlanEdit] = useState<PlanEntry | null>(null);
  const [addingLog, setAddingLog] = useState(false);
  const [addingPlan, setAddingPlan] = useState(false);
  const [selectedTask, setSelectedTask] = useState('');
  const [note, setNote] = useState('');
  const [actual, setActual] = useState('');
  const plans = day?.plans ?? [];
  const logs = day?.logs ?? [];
  const isHoliday = Boolean(day?.isHoliday);
  const openNew = (kind: 'log' | 'plan') => { setSelectedTask(''); setNote(''); kind === 'log' ? setAddingLog(true) : setAddingPlan(true); };
  const linkedLog = planSheet ? logs.find((entry) => entry.fromPlanId === planSheet.id) : undefined;
  const sheetPath = (entry: PlanEntry | LogEntry) => entry.taskPath.split(' > ').join(' → ');
  const entryCard = (entry: PlanEntry | LogEntry, onClick: () => void, linked = false) => <button key={entry.id} onClick={onClick} className="min-h-[54px] w-full rounded-xl border border-[#E6E4DD] bg-white p-3 text-left shadow-sm hover:bg-[#F1EFEA] dark:border-zinc-800 dark:bg-[#13151A] dark:hover:bg-[#1C1F26]"><div className="flex items-center gap-2"><span className="truncate text-sm font-semibold">{entry.taskPath.split(' > ').slice(-1)[0]}</span>{linked && <span className="ml-auto shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs text-emerald-600 dark:text-emerald-400">Logged <Check className="inline" size={12} /></span>}</div><p className="mt-1 line-clamp-1 text-sm text-[#6B6A65] dark:text-[#8A8F98]">{entry.note || 'No note'}</p></button>;

  return <main className="min-h-[100dvh] overflow-y-auto pb-6">
    <header className="sticky top-0 z-20 flex min-h-14 items-center gap-2 border-b border-[#E6E4DD] bg-[#FAF9F6]/95 px-4 backdrop-blur dark:border-zinc-800 dark:bg-[#0B0C0E]/95"><button onClick={() => navigate('/app')} className="flex min-h-[40px] items-center gap-1 text-sm font-medium"><ArrowLeft size={16} /> Home</button><h1 className="truncate text-sm font-semibold">Logs of {formatDate(date)}</h1></header>
    <div className="space-y-7 px-4 pt-4">
      <section className="flex min-h-[52px] items-center justify-between gap-3 rounded-2xl border border-[#E6E4DD] bg-white p-3 dark:border-zinc-800 dark:bg-[#13151A]"><span className="text-sm font-medium">Mark day as Holiday 🏖️</span><button aria-pressed={isHoliday} onClick={() => setHoliday(date, !isHoliday)} className={`min-h-[32px] w-12 rounded-full p-1 transition ${isHoliday ? 'bg-amber-500' : 'bg-[#D6D3CA] dark:bg-zinc-700'}`}><span className={`block h-6 w-6 rounded-full bg-white transition ${isHoliday ? 'translate-x-4' : ''}`} /></button></section>
      {isHoliday ? <div className="rounded-2xl bg-amber-500/15 p-4 text-sm leading-6 text-amber-700 dark:text-amber-400">Marked as Holiday — your streak is protected. You can still plan tomorrow below.</div> : <>
        <section><h2 className="mb-3 text-lg font-semibold">From Plans</h2><div className="space-y-2">{plans.length ? plans.map((plan) => entryCard(plan, () => { setPlanSheet(plan); setActual(logs.find((entry) => entry.fromPlanId === plan.id)?.note ?? ''); }, Boolean(logs.find((entry) => entry.fromPlanId === plan.id)))) : <p className="rounded-xl border border-dashed border-[#E6E4DD] p-4 text-sm text-[#6B6A65] dark:border-zinc-800 dark:text-[#8A8F98]">No plans were set for this day.</p>}</div></section>
        <section><div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-semibold">Logged</h2><button onClick={() => openNew('log')} className="flex min-h-[40px] items-center gap-1 rounded-xl px-2 text-sm font-medium hover:bg-[#F1EFEA] dark:hover:bg-[#1C1F26]"><Plus size={16} /> Add New Log</button></div><div className="space-y-2">{logs.length ? logs.map((log) => entryCard(log, () => { setLogSheet(log); setNote(log.note); })) : <p className="text-sm text-[#6B6A65] dark:text-[#8A8F98]">Nothing logged yet.</p>}</div></section>
      </>}
      <section><div className="mb-3 flex items-center justify-between gap-2"><h2 className="text-lg font-semibold">Plan for {formatDate(nextDate)}</h2><button onClick={() => openNew('plan')} className="flex min-h-[40px] items-center gap-1 rounded-xl px-2 text-sm font-medium hover:bg-[#F1EFEA] dark:hover:bg-[#1C1F26]"><Plus size={16} /> Add Plan</button></div><div className="space-y-2">{(nextDay?.plans ?? []).length ? nextDay!.plans.map((plan) => entryCard(plan, () => { setPlanEdit(plan); setNote(plan.note); })) : <p className="text-sm text-[#6B6A65] dark:text-[#8A8F98]">No next-day plan yet.</p>}</div></section>
      <CommonFooter />
    </div>
    <BottomSheet open={Boolean(planSheet)} onClose={() => setPlanSheet(null)} title="Log planned work">{planSheet && <div className="space-y-4"><p className="text-sm font-semibold">{sheetPath(planSheet)}</p><div className="rounded-xl bg-[#F1EFEA] p-3 text-sm dark:bg-[#1C1F26]">{planSheet.note || 'No planned note'}</div><label className="block text-sm font-medium">Actual Log<textarea value={actual} onChange={(e) => setActual(e.target.value)} placeholder="Leave empty if same as planned note" className="mt-2 min-h-28 w-full rounded-xl border border-[#E6E4DD] bg-transparent p-3 text-base dark:border-zinc-800" /></label><div className="grid grid-cols-2 gap-2"><button onClick={() => setPlanSheet(null)} className="min-h-[44px] rounded-xl border border-[#E6E4DD] text-sm dark:border-zinc-800">Cancel</button><button onClick={() => { savePlanLog(date, planSheet.id, actual); setPlanSheet(null); }} className="min-h-[44px] rounded-xl bg-[#191918] text-sm text-[#FAF9F6] dark:bg-[#F3F4F6] dark:text-[#0B0C0E]">Save</button></div></div>}</BottomSheet>
    <BottomSheet open={addingLog} onClose={() => setAddingLog(false)} title="Add new log"><div className="space-y-4"><TaskSelector selected={selectedTask} onSelect={setSelectedTask} /><button onClick={() => navigate(`/tracks?returnTo=/log/${date}`)} className="min-h-[40px] text-sm font-medium">+ New Track / Task</button><label className="block text-sm font-medium">Work log note<textarea value={note} onChange={(e) => setNote(e.target.value)} className="mt-2 min-h-28 w-full rounded-xl border border-[#E6E4DD] bg-transparent p-3 text-base dark:border-zinc-800" /></label><div className="grid grid-cols-2 gap-2"><button onClick={() => setAddingLog(false)} className="min-h-[44px] rounded-xl border border-[#E6E4DD] dark:border-zinc-800">Cancel</button><button disabled={!selectedTask} onClick={() => { addLog(date, selectedTask, note); setAddingLog(false); }} className="min-h-[44px] rounded-xl bg-[#191918] text-sm text-[#FAF9F6] disabled:opacity-40 dark:bg-[#F3F4F6] dark:text-[#0B0C0E]">Save</button></div></div></BottomSheet>
    <BottomSheet open={Boolean(logSheet)} onClose={() => setLogSheet(null)} title="Edit log">{logSheet && <div className="space-y-4"><p className="text-sm font-semibold">{sheetPath(logSheet)}</p><textarea value={note} onChange={(e) => setNote(e.target.value)} className="min-h-28 w-full rounded-xl border border-[#E6E4DD] bg-transparent p-3 text-base dark:border-zinc-800" /><button onClick={() => { deleteLog(date, logSheet.id); setLogSheet(null); }} className="min-h-[44px] w-full rounded-xl bg-rose-500/15 text-sm text-rose-600 dark:text-rose-400">Delete log</button><button onClick={() => { updateLog(date, logSheet.id, note); setLogSheet(null); }} className="min-h-[44px] w-full rounded-xl bg-[#191918] text-sm text-[#FAF9F6] dark:bg-[#F3F4F6] dark:text-[#0B0C0E]">Save</button></div>}</BottomSheet>
    <BottomSheet open={addingPlan} onClose={() => setAddingPlan(false)} title="Plan next day"><div className="space-y-4"><TaskSelector selected={selectedTask} onSelect={setSelectedTask} /><button onClick={() => navigate(`/tracks?returnTo=/log/${date}`)} className="min-h-[40px] text-sm font-medium">+ New Track / Task</button><label className="block text-sm font-medium">Where to start<textarea value={note} onChange={(e) => setNote(e.target.value)} className="mt-2 min-h-28 w-full rounded-xl border border-[#E6E4DD] bg-transparent p-3 text-base dark:border-zinc-800" /></label><button disabled={!selectedTask} onClick={() => { addPlan(nextDate, selectedTask, note); setAddingPlan(false); }} className="min-h-[44px] w-full rounded-xl bg-[#191918] text-sm text-[#FAF9F6] disabled:opacity-40 dark:bg-[#F3F4F6] dark:text-[#0B0C0E]">Save plan</button></div></BottomSheet>
    <BottomSheet open={Boolean(planEdit)} onClose={() => setPlanEdit(null)} title="Edit next-day plan">{planEdit && <div className="space-y-4"><p className="text-sm font-semibold">{sheetPath(planEdit)}</p><textarea value={note} onChange={(e) => setNote(e.target.value)} className="min-h-28 w-full rounded-xl border border-[#E6E4DD] bg-transparent p-3 text-base dark:border-zinc-800" /><button onClick={() => { deletePlan(nextDate, planEdit.id); setPlanEdit(null); }} className="min-h-[44px] w-full rounded-xl bg-rose-500/15 text-sm text-rose-600 dark:text-rose-400">Delete plan</button><button onClick={() => { updatePlan(nextDate, planEdit.id, note); setPlanEdit(null); }} className="min-h-[44px] w-full rounded-xl bg-[#191918] text-sm text-[#FAF9F6] dark:bg-[#F3F4F6] dark:text-[#0B0C0E]">Save</button></div>}</BottomSheet>
  </main>;
}
