import {
  Calendar,
  Check,
  Download,
  FileJson,
  FileText,
  Folder,
  Layers,
  ListTodo,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import CommonFooter from '../components/CommonFooter';
import PageHeader from '../components/PageHeader';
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
    const byDate: Record<
      string,
      Array<{ taskPath: string; note: string; createdAt: string }>
    > = {};
    items.forEach((item) => {
      (byDate[item.date] ??= []).push({
        taskPath: item.taskPath,
        note: item.note,
        createdAt: item.createdAt,
      });
    });
    return { grouping: 'By Date', history: byDate };
  }
  const byTrack: Record<
    string,
    Record<string, Array<{ date: string; note: string; createdAt: string }>>
  > = {};
  items.forEach((item) => {
    const parts = item.taskPath.split(' > ');
    const track = parts[0] || 'Uncategorized';
    const task = parts.slice(1).join(' > ') || track;
    ((byTrack[track] ??= {})[task] ??= []).push({
      date: item.date,
      note: item.note,
      createdAt: item.createdAt,
    });
  });
  return { grouping: 'By Track', history: byTrack };
}

function historyText(items: HistoryItem[], grouping: Grouping) {
  if (!items.length) return 'Carry History\n\nNo matching logs.';
  if (grouping === 'date') {
    const dates = new Map<string, HistoryItem[]>();
    items.forEach((item) =>
      dates.set(item.date, [...(dates.get(item.date) ?? []), item])
    );
    return [
      'Carry History — By Date',
      ...[...dates.entries()].flatMap(([date, logs]) => [
        '',
        date,
        ...logs.flatMap((log) => [
          `  ${log.taskPath}`,
          `    ${log.note || 'No note'}`,
        ]),
      ]),
    ].join('\n');
  }
  const tracks = new Map<string, HistoryItem[]>();
  items.forEach((item) => {
    const root = item.taskPath.split(' > ')[0] || 'Uncategorized';
    tracks.set(root, [...(tracks.get(root) ?? []), item]);
  });
  return [
    'Carry History — By Track',
    ...[...tracks.entries()].flatMap(([track, logs]) => [
      '',
      track,
      ...logs.flatMap((log) => [
        `  ${log.taskPath.split(' > ').slice(1).join(' > ') || track} — ${log.date}`,
        `    ${log.note || 'No note'}`,
      ]),
    ]),
  ].join('\n');
}

function ChecklistNode({
  node,
  nodes,
  selected,
  onToggle,
}: {
  node: TreeNode;
  nodes: Record<string, TreeNode>;
  selected: Set<string>;
  onToggle: (id: string) => void;
}) {
  const checkbox = useRef<HTMLInputElement>(null);
  const descendants = useMemo(() => {
    const ids = [node.id];
    const visit = (parentId: string) =>
      Object.values(nodes)
        .filter((child) => child.parentId === parentId)
        .forEach((child) => {
          ids.push(child.id);
          visit(child.id);
        });
    visit(node.id);
    return ids;
  }, [node.id, nodes]);

  const checkedCount = descendants.filter((id) => selected.has(id)).length;
  const checked = checkedCount === descendants.length;
  const partial = checkedCount > 0 && !checked;

  useEffect(() => {
    if (checkbox.current) checkbox.current.indeterminate = partial;
  }, [partial]);

  const children = Object.values(nodes)
    .filter((child) => child.parentId === node.id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  return (
    <div
      className={
        node.depth > 1
          ? 'ml-3 border-l border-[#E6E1D6] pl-2.5 dark:border-white/10'
          : ''
      }
    >
      <label className="flex min-h-[38px] cursor-pointer items-center gap-2.5 rounded-xl px-2 transition hover:bg-[#F3F0E8] dark:hover:bg-white/5">
        <input
          ref={checkbox}
          type="checkbox"
          checked={checked}
          onChange={() => onToggle(node.id)}
          className="h-4 w-4 shrink-0 accent-[#191918] dark:accent-indigo-400"
        />
        {node.type === 'track' ? (
          <Folder
            size={15}
            className="shrink-0 text-amber-600 dark:text-amber-400"
          />
        ) : (
          <ListTodo
            size={15}
            className="shrink-0 text-emerald-600 dark:text-emerald-400"
          />
        )}
        <span
          className={`truncate text-sm ${
            node.type === 'track' ? 'font-medium' : 'text-[#3A3936] dark:text-[#D1D5DB]'
          }`}
        >
          {node.name}
        </span>
      </label>
      {children.map((child) => (
        <ChecklistNode
          key={child.id}
          node={child}
          nodes={nodes}
          selected={selected}
          onToggle={onToggle}
        />
      ))}
    </div>
  );
}

export default function HistoryPage() {
  const { data } = useCarry();
  const nodes = data.nodes;
  const allIds = useMemo(() => Object.keys(nodes), [nodes]);
  const earliest = useMemo(
    () => Object.keys(data.days).sort()[0] || toLocalDateKey(),
    [data.days]
  );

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

  const roots = useMemo(
    () =>
      Object.values(nodes)
        .filter((node) => node.parentId === null)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [nodes]
  );

  const allChecked =
    allIds.length === 0 || allIds.every((id) => selected.has(id));

  const taskIds = useMemo(
    () =>
      new Set(
        Object.values(nodes)
          .filter((node) => node.type === 'task' && selected.has(node.id))
          .map((node) => node.id)
      ),
    [nodes, selected]
  );

  const fetchHistory = () => {
    if (from > to) {
      setFetched([]);
      return;
    }
    const matches: HistoryItem[] = Object.entries(data.days)
      .filter(([date]) => date >= from && date <= to)
      .flatMap(([date, day]) =>
        day.logs
          .filter((log) => taskIds.has(log.taskId))
          .map((log) => ({ ...log, date }))
      )
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt)
      );
    setFetched(matches);
  };

  const descendants = (id: string) => {
    const ids = [id];
    const visit = (parentId: string) =>
      Object.values(nodes)
        .filter((node) => node.parentId === parentId)
        .forEach((node) => {
          ids.push(node.id);
          visit(node.id);
        });
    visit(id);
    return ids;
  };

  const toggleNode = (id: string) =>
    setSelected((previous) => {
      const next = new Set(previous);
      const ids = descendants(id);
      const shouldSelect = !ids.every((item) => next.has(item));
      ids.forEach((item) => (shouldSelect ? next.add(item) : next.delete(item)));
      return next;
    });

  const exportFile = (format: 'json' | 'txt') => {
    const items = fetched ?? [];
    const stamp = toLocalDateKey();
    if (format === 'json')
      downloadFile(
        `carry_history_${stamp}.json`,
        JSON.stringify(historyPayload(items, grouping), null, 2),
        'application/json'
      );
    else
      downloadFile(
        `carry_history_${stamp}.txt`,
        historyText(items, grouping),
        'text/plain;charset=utf-8'
      );
  };

  const grouped = useMemo(() => {
    const items = fetched ?? [];
    if (grouping === 'date')
      return [
        ...new Map(
          items.map((item) => [
            item.date,
            items.filter((other) => other.date === item.date),
          ])
        ).entries(),
      ];
    const map = new Map<string, HistoryItem[]>();
    items.forEach((item) => {
      const key = item.taskPath.split(' > ')[0] || 'Uncategorized';
      map.set(key, [...(map.get(key) ?? []), item]);
    });
    return [...map.entries()];
  }, [fetched, grouping]);

  return (
    <main className="relative isolate min-h-[100dvh] overflow-y-auto bg-[#FAF8F4] pb-6 text-[#191918] dark:bg-[#0B0D12] dark:text-[#F3F4F6]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-64 bg-[radial-gradient(ellipse_85%_60%_at_50%_0%,rgba(139,92,246,0.14),transparent)] dark:bg-[radial-gradient(ellipse_85%_60%_at_50%_0%,rgba(139,92,246,0.20),transparent)]"
      />

      <PageHeader title="History & Export" />

      <div className="space-y-5 px-4 pt-4">
        {/* FILTER 1: TRACKS & TASKS */}
        <section className="rounded-3xl border border-[#E6E1D6] bg-white/95 p-4 shadow-[0_6px_20px_-8px_rgba(25,25,24,0.06)] dark:border-white/10 dark:bg-gradient-to-b dark:from-[#171A23] dark:to-[#12141C] dark:shadow-none">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold">Tracks & Tasks</h2>
              <p className="text-[11px] text-[#63615C] dark:text-[#9CA3AF]">
                {taskIds.size} {taskIds.size === 1 ? 'task' : 'tasks'} included
              </p>
            </div>
            <label className="flex min-h-[36px] cursor-pointer items-center gap-2 rounded-xl bg-[#F3F0E8] px-3 text-xs font-semibold dark:bg-white/5">
              <input
                type="checkbox"
                checked={allChecked}
                onChange={() =>
                  setSelected(allChecked ? new Set() : new Set(allIds))
                }
                className="h-3.5 w-3.5 accent-[#191918] dark:accent-indigo-400"
              />
              <span>Select All</span>
            </label>
          </div>

          <div className="max-h-60 overflow-y-auto rounded-2xl border border-[#ECE8DF] bg-[#FAF8F4]/70 p-2 dark:border-white/10 dark:bg-black/20">
            {roots.length ? (
              roots.map((node) => (
                <ChecklistNode
                  key={node.id}
                  node={node}
                  nodes={nodes}
                  selected={selected}
                  onToggle={toggleNode}
                />
              ))
            ) : (
              <p className="p-3 text-xs text-[#63615C] dark:text-[#9CA3AF]">
                Create tracks and tasks first to filter your work history.
              </p>
            )}
          </div>
        </section>

        {/* FILTER 2: DATE RANGE */}
        <section className="rounded-3xl border border-[#E6E1D6] bg-white/95 p-4 shadow-[0_6px_20px_-8px_rgba(25,25,24,0.06)] dark:border-white/10 dark:bg-gradient-to-b dark:from-[#171A23] dark:to-[#12141C] dark:shadow-none">
          <div className="mb-2.5 flex items-center gap-2">
            <Calendar
              size={15}
              className="text-amber-600 dark:text-amber-400"
            />
            <h2 className="text-sm font-semibold">Date Range</h2>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="text-xs font-medium text-[#63615C] dark:text-[#9CA3AF]">
              From
              <input
                type="date"
                value={from}
                onChange={(event) => setFrom(event.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[#E6E1D6] bg-transparent px-2.5 text-base font-normal text-[#191918] dark:border-white/15 dark:text-[#F3F4F6]"
              />
            </label>
            <label className="text-xs font-medium text-[#63615C] dark:text-[#9CA3AF]">
              To
              <input
                type="date"
                value={to}
                onChange={(event) => setTo(event.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[#E6E1D6] bg-transparent px-2.5 text-base font-normal text-[#191918] dark:border-white/15 dark:text-[#F3F4F6]"
              />
            </label>
          </div>
          {from > to && (
            <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400">
              “From” date must be on or before “To” date.
            </p>
          )}
        </section>

        {/* FILTER 3: GROUPING */}
        <section>
          <div className="mb-2 flex items-center gap-1.5 px-1">
            <Layers
              size={14}
              className="text-indigo-600 dark:text-indigo-400"
            />
            <h2 className="text-sm font-semibold">Group Logs</h2>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={() => setGrouping('date')}
              className={`relative min-h-[62px] rounded-2xl border p-3 text-left transition ${
                grouping === 'date'
                  ? 'border-[#191918] bg-white shadow-xs dark:border-white/70 dark:bg-[#1A1E29]'
                  : 'border-[#E6E1D6] bg-white/60 dark:border-white/10 dark:bg-[#13151C]'
              }`}
            >
              <div className="flex items-center justify-between">
                <strong className="text-sm font-semibold">By Date</strong>
                {grouping === 'date' && <Check size={14} />}
              </div>
              <span className="mt-1 block text-[11px] text-[#63615C] dark:text-[#9CA3AF]">
                Day → Track → Task
              </span>
            </button>

            <button
              onClick={() => setGrouping('track')}
              className={`relative min-h-[62px] rounded-2xl border p-3 text-left transition ${
                grouping === 'track'
                  ? 'border-[#191918] bg-white shadow-xs dark:border-white/70 dark:bg-[#1A1E29]'
                  : 'border-[#E6E1D6] bg-white/60 dark:border-white/10 dark:bg-[#13151C]'
              }`}
            >
              <div className="flex items-center justify-between">
                <strong className="text-sm font-semibold">By Track</strong>
                {grouping === 'track' && <Check size={14} />}
              </div>
              <span className="mt-1 block text-[11px] text-[#63615C] dark:text-[#9CA3AF]">
                Track → Task → Day
              </span>
            </button>
          </div>
        </section>

        {/* PRIMARY ACTIONS */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={fetchHistory}
            className="min-h-[46px] rounded-xl bg-[#191918] text-sm font-semibold text-[#FAF9F6] shadow-xs transition active:scale-[0.99] dark:bg-white dark:text-[#0B0D12]"
          >
            Fetch History
          </button>
          <button
            onClick={() => {
              if (fetched === null) fetchHistory();
              setShowExports((open) => !open);
            }}
            className={`flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border text-sm font-semibold transition ${
              showExports
                ? 'border-violet-500/40 bg-violet-500/12 text-violet-800 dark:text-violet-300'
                : 'border-[#E6E1D6] bg-white/90 dark:border-white/15 dark:bg-white/5'
            }`}
          >
            <Download size={16} />
            <span>Export</span>
          </button>
        </div>

        {/* EXPANDABLE EXPORT OPTIONS */}
        {showExports && (
          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={() => exportFile('json')}
              className="min-h-[64px] rounded-2xl border border-violet-500/25 bg-violet-500/10 p-3 text-left transition hover:bg-violet-500/15"
            >
              <span className="flex items-center gap-1.5 text-sm font-semibold text-violet-900 dark:text-violet-200">
                <FileJson size={16} />
                <span>Export JSON</span>
              </span>
              <span className="mt-1 block text-[11px] text-violet-800/80 dark:text-violet-300/80">
                Best for ChatGPT, Gemini & Claude
              </span>
            </button>

            <button
              onClick={() => exportFile('txt')}
              className="min-h-[64px] rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-left transition hover:bg-emerald-500/15"
            >
              <span className="flex items-center gap-1.5 text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                <FileText size={16} />
                <span>Export TXT</span>
              </span>
              <span className="mt-1 block text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
                Clean & human-readable
              </span>
            </button>
          </div>
        )}

        {/* RESULTS */}
        {fetched !== null && (
          <section className="pt-1">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold">Matching Logs</h2>
              <span className="rounded-full bg-[#EFECE4] px-2.5 py-0.5 text-xs font-semibold text-[#4A4945] dark:bg-white/10 dark:text-[#CBD5E1]">
                {fetched.length} {fetched.length === 1 ? 'entry' : 'entries'}
              </span>
            </div>

            {!fetched.length ? (
              <p className="rounded-2xl border border-dashed border-[#D8D3C8] bg-white/60 p-5 text-center text-xs text-[#63615C] dark:border-white/10 dark:bg-white/[0.02] dark:text-[#9CA3AF]">
                No logs match your selected tracks and date range.
              </p>
            ) : (
              <div className="space-y-3.5">
                {grouped.map(([heading, logs]) => (
                  <div
                    key={heading}
                    className="rounded-2xl border border-[#E6E1D6] bg-white/95 p-3.5 shadow-[0_4px_14px_-6px_rgba(25,25,24,0.05)] dark:border-white/10 dark:bg-gradient-to-b dark:from-[#171A23] dark:to-[#12141C] dark:shadow-none"
                  >
                    <h3 className="mb-2.5 truncate text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                      {heading}
                    </h3>
                    <div className="space-y-2">
                      {logs.map((log) => (
                        <div
                          key={log.id}
                          className="rounded-xl bg-[#F4F1EA] p-3 dark:bg-white/[0.04]"
                        >
                          <p className="truncate text-xs font-semibold">
                            {grouping === 'date'
                              ? displayPath(log.taskPath)
                              : `${log.date} · ${displayPath(log.taskPath)}`}
                          </p>
                          <p className="mt-1 line-clamp-3 text-xs leading-5 text-[#4A4945] dark:text-[#CBD5E1]">
                            {log.note || 'No note'}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        <CommonFooter />
      </div>
    </main>
  );
}