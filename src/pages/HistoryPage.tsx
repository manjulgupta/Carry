import { ArrowLeft, Download, FileJson, FileText, Folder, ListTodo } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import CommonFooter from '../components/CommonFooter';
import { useCarry } from '../context/CarryContext';
import type { LogEntry, TreeNode } from '../types';
import { toLocalDateKey } from '../utils/dateUtils';

type Grouping = 'date' | 'track';
type HistoryItem = LogEntry & { date: string };

function downloadFile(filename: string, contents: string, type: string) {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

function displayPath(path: string) {
  return path.split(' > ').join(' → ');
}

function historyPayload(items: HistoryItem[], grouping: Grouping) {
  if (grouping === 'date') {
    const byDate: Record<string, Array<{ taskPath: string; note: string; createdAt: string }>> = {};
    items.forEach((item) => {
      (byDate[item.date] ??= []).push({ taskPath: item.taskPath, note: item.note, createdAt: item.createdAt });
    });
    return { grouping: 'By Date', history: byDate };
  }
  const byTrack: Record<string, Record<string, Array<{ date: string; note: string; createdAt: string }>>> = {};
  items.forEach((item) => {
    const parts = item.taskPath.split(' > ');
    const track = parts[0] || 'Uncategorized';
    const task = parts.slice(1).join(' > ') || track;
    ((byTrack[track] ??= {})[task] ??= []).push({ date: item.date, note: item.note, createdAt: item.createdAt });
  });
  return { grouping: 'By Track', history: byTrack };
}

function historyText(items: HistoryItem[], grouping: Grouping) {
  if (!items.length) return 'Carry History\n\nNo matching logs.';
  if (grouping === 'date') {
    const dates = new Map<string, HistoryItem[]>();
    items.forEach((item) => dates.set(item.date, [...(dates.get(item.date) ?? []), item]));
    return ['Carry History — By Date', ...[...dates.entries()].flatMap(([date, logs]) => [
      '', date,
      ...logs.flatMap((log) => [`  ${log.taskPath}`, `    ${log.note || 'No note'}`]),
    ])].join('\n');
  }
  const tracks = new Map<string, HistoryItem[]>();
  items.forEach((item) => {
    const root = item.taskPath.split(' > ')[0] || 'Uncategorized';
    tracks.set(root, [...(tracks.get(root) ?? []), item]);
  });
  return ['Carry History — By Track', ...[...tracks.entries()].flatMap(([track, logs]) => [
    '', track,
    ...logs.flatMap((log) => [`  ${log.taskPath.split(' > ').slice(1).join(' > ') || track} — ${log.date}`, `    ${log.note || 'No note'}`]),
  ])].join('\n');
}

function ChecklistNode({ node, nodes, selected, onToggle }: { node: TreeNode; nodes: Record<string, TreeNode>; selected: Set<string>; onToggle: (id: string) => void }) {
  const checkbox = useRef<HTMLInputElement>(null);
  const descendants = useMemo(() => {
    const ids = [node.id];
    const visit = (parentId: string) => Object.values(nodes).filter((child) => child.parentId === parentId).forEach((child) => { ids.push(child.id); visit(child.id); });
    visit(node.id);
    return ids;
  }, [node.id, nodes]);
  const checkedCount = descendants.filter((id) => selected.has(id)).length;
  const checked = checkedCount === descendants.length;
  const partial = checkedCount > 0 && !checked;
  useEffect(() => { if (checkbox.current) checkbox.current.indeterminate = partial; }, [partial]);
  const children = Object.values(nodes).filter((child) => child.parentId === node.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return <div className={node.depth > 1 ? 'ml-3 border-l border-[#E6E4DD] pl-3 dark:border-zinc-800' : ''}>
    <label className="flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg px-2 hover:bg-[#F1EFEA] dark:hover:bg-[#1C1F26]">
      <input ref={checkbox} type="checkbox" checked={checked} onChange={() => onToggle(node.id)} className="h-4 w-4 shrink-0" />
      {node.type === 'track' ? <Folder size={15} className="shrink-0 text-[#6B6A65] dark:text-[#8A8F98]" /> : <ListTodo size={15} className="shrink-0 text-[#6B6A65] dark:text-[#8A8F98]" />}
      <span className="truncate text-sm">{node.name}</span>
    </label>
    {children.map((child) => <ChecklistNode key={child.id} node={child} nodes={nodes} selected={selected} onToggle={onToggle} />)}
  </div>;
}

export default function HistoryPage() {
  const navigate = useNavigate();
  const { data } = useCarry();
  const nodes = data.nodes;
  const allIds = useMemo(() => Object.keys(nodes), [nodes]);
  const earliest = useMemo(() => Object.keys(data.days).sort()[0] || toLocalDateKey(), [data.days]);
  const [selected, setSelected] = useState<Set<string>>(() => new Set(allIds));
  const [from, setFrom] = useState(earliest);
  const [to, setTo] = useState(toLocalDateKey());
  const [grouping, setGrouping] = useState<Grouping>('date');
  const [fetched, setFetched] = useState<HistoryItem[] | null>(null);
  const [showExports, setShowExports] = useState(false);

  useEffect(() => {
    setSelected((previous) => {
      const valid = new Set(allIds.filter((id) => previous.has(id)));
      const isFresh = previous.size === 0 && allIds.length > 0;
      return isFresh ? new Set(allIds) : valid;
    });
  }, [allIds]);

  const roots = useMemo(() => Object.values(nodes).filter((node) => node.parentId === null).sort((a, b) => a.createdAt.localeCompare(b.createdAt)), [nodes]);
  const allChecked = allIds.length === 0 || allIds.every((id) => selected.has(id));
  const taskIds = useMemo(() => new Set(Object.values(nodes).filter((node) => node.type === 'task' && selected.has(node.id)).map((node) => node.id)), [nodes, selected]);
  const fetchHistory = () => {
    if (from > to) { setFetched([]); return; }
    const matches: HistoryItem[] = Object.entries(data.days)
      .filter(([date]) => date >= from && date <= to)
      .flatMap(([date, day]) => day.logs.filter((log) => taskIds.has(log.taskId)).map((log) => ({ ...log, date })))
      .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
    setFetched(matches);
  };
  const descendants = (id: string) => {
    const ids = [id];
    const visit = (parentId: string) => Object.values(nodes).filter((node) => node.parentId === parentId).forEach((node) => { ids.push(node.id); visit(node.id); });
    visit(id);
    return ids;
  };
  const toggleNode = (id: string) => setSelected((previous) => {
    const next = new Set(previous); const ids = descendants(id); const shouldSelect = !ids.every((item) => next.has(item));
    ids.forEach((item) => shouldSelect ? next.add(item) : next.delete(item));
    return next;
  });
  const exportFile = (format: 'json' | 'txt') => {
    const items = fetched ?? [];
    const stamp = toLocalDateKey();
    if (format === 'json') downloadFile(`carry_history_${stamp}.json`, JSON.stringify(historyPayload(items, grouping), null, 2), 'application/json');
    else downloadFile(`carry_history_${stamp}.txt`, historyText(items, grouping), 'text/plain;charset=utf-8');
  };

  const grouped = useMemo(() => {
    const items = fetched ?? [];
    if (grouping === 'date') return [...new Map(items.map((item) => [item.date, items.filter((other) => other.date === item.date)])).entries()];
    const map = new Map<string, HistoryItem[]>();
    items.forEach((item) => { const key = item.taskPath.split(' > ')[0] || 'Uncategorized'; map.set(key, [...(map.get(key) ?? []), item]); });
    return [...map.entries()];
  }, [fetched, grouping]);

  return <main className="min-h-[100dvh] overflow-y-auto pb-6">
    <header className="sticky top-0 z-20 flex min-h-14 items-center gap-2 border-b border-[#E6E4DD] bg-[#FAF9F6]/95 px-4 backdrop-blur dark:border-zinc-800 dark:bg-[#0B0C0E]/95"><button onClick={() => navigate('/app')} className="flex min-h-[40px] items-center gap-1 text-sm font-medium"><ArrowLeft size={16} /> Home</button><h1 className="truncate text-sm font-semibold">History & Export</h1></header>
    <div className="space-y-6 px-4 pt-4">
      <section><div className="mb-2 flex items-center justify-between"><h2 className="text-base font-semibold">Tracks & Tasks</h2><label className="flex min-h-[40px] items-center gap-2 text-sm font-medium"><input type="checkbox" checked={allChecked} onChange={() => setSelected(allChecked ? new Set() : new Set(allIds))} className="h-4 w-4" />Select All</label></div><div className="max-h-64 overflow-y-auto rounded-2xl border border-[#E6E4DD] bg-white p-2 dark:border-zinc-800 dark:bg-[#13151A]">{roots.length ? roots.map((node) => <ChecklistNode key={node.id} node={node} nodes={nodes} selected={selected} onToggle={toggleNode} />) : <p className="p-3 text-sm text-[#6B6A65] dark:text-[#8A8F98]">Create tracks and tasks to filter history.</p>}</div></section>
      <section><h2 className="mb-2 text-base font-semibold">Date range</h2><div className="grid grid-cols-2 gap-2"><label className="text-sm font-medium">From<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="mt-1 min-h-[44px] w-full rounded-xl border border-[#E6E4DD] bg-transparent px-3 text-base dark:border-zinc-800" /></label><label className="text-sm font-medium">To<input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="mt-1 min-h-[44px] w-full rounded-xl border border-[#E6E4DD] bg-transparent px-3 text-base dark:border-zinc-800" /></label></div>{from > to && <p className="mt-2 text-sm text-rose-600 dark:text-rose-400">From must be on or before To.</p>}</section>
      <section><h2 className="mb-2 text-base font-semibold">Group logs</h2><div className="grid grid-cols-2 gap-2"><button onClick={() => setGrouping('date')} className={`min-h-[56px] rounded-xl border p-2 text-left ${grouping === 'date' ? 'border-[#191918] bg-[#F1EFEA] dark:border-[#F3F4F6] dark:bg-[#1C1F26]' : 'border-[#E6E4DD] dark:border-zinc-800'}`}><strong className="block text-sm">By Date</strong><span className="block text-xs text-[#6B6A65] dark:text-[#8A8F98]">Day → Track → Task → Log</span></button><button onClick={() => setGrouping('track')} className={`min-h-[56px] rounded-xl border p-2 text-left ${grouping === 'track' ? 'border-[#191918] bg-[#F1EFEA] dark:border-[#F3F4F6] dark:bg-[#1C1F26]' : 'border-[#E6E4DD] dark:border-zinc-800'}`}><strong className="block text-sm">By Track</strong><span className="block text-xs text-[#6B6A65] dark:text-[#8A8F98]">Track → Task → Day → Log</span></button></div></section>
      <div className="grid grid-cols-2 gap-2"><button onClick={fetchHistory} className="min-h-[44px] rounded-xl bg-[#191918] text-sm font-medium text-[#FAF9F6] dark:bg-[#F3F4F6] dark:text-[#0B0C0E]">Fetch History</button><button onClick={() => { if (fetched === null) fetchHistory(); setShowExports((open) => !open); }} className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-[#E6E4DD] text-sm font-medium dark:border-zinc-800"><Download size={16} /> Export</button></div>
      {showExports && <div className="grid grid-cols-2 gap-2"><button onClick={() => exportFile('json')} className="min-h-[56px] rounded-xl border border-[#E6E4DD] p-2 text-left dark:border-zinc-800"><span className="flex items-center gap-1 text-sm font-medium"><FileJson size={15} />Export JSON</span><span className="mt-1 block text-xs text-[#6B6A65] dark:text-[#8A8F98]">Structured for LLMs</span></button><button onClick={() => exportFile('txt')} className="min-h-[56px] rounded-xl border border-[#E6E4DD] p-2 text-left dark:border-zinc-800"><span className="flex items-center gap-1 text-sm font-medium"><FileText size={15} />Export TXT</span><span className="mt-1 block text-xs text-[#6B6A65] dark:text-[#8A8F98]">Clean & human-readable</span></button></div>}
      {fetched !== null && <section><h2 className="mb-3 text-lg font-semibold">Matching logs</h2>{!fetched.length ? <p className="rounded-2xl border border-dashed border-[#E6E4DD] p-4 text-sm text-[#6B6A65] dark:border-zinc-800 dark:text-[#8A8F98]">No logs match these filters.</p> : <div className="space-y-4">{grouped.map(([heading, logs]) => <div key={heading} className="rounded-2xl border border-[#E6E4DD] bg-white p-3 dark:border-zinc-800 dark:bg-[#13151A]"><h3 className="mb-2 truncate text-sm font-semibold">{heading}</h3><div className="space-y-2">{logs.map((log) => <div key={log.id} className="rounded-xl bg-[#F1EFEA] p-3 dark:bg-[#1C1F26]"><p className="truncate text-sm font-medium">{grouping === 'date' ? displayPath(log.taskPath) : `${log.date} · ${displayPath(log.taskPath)}`}</p><p className="mt-1 line-clamp-2 text-sm text-[#6B6A65] dark:text-[#8A8F98]">{log.note || 'No note'}</p></div>)}</div></div>)}</div>}</section>}
      <CommonFooter />
    </div>
  </main>;
}
