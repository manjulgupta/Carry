import { Folder, ListTodo } from 'lucide-react';
import { useMemo } from 'react';
import { taskPath } from '../context/CarryContext';
import type { DayRecord, LogEntry, TreeNode } from '../types';
import { addDays, toLocalDateKey } from '../utils/dateUtils';
import BottomSheet from './BottomSheet';

interface NodeLogsSheetProps {
  node: TreeNode | null;
  nodes: Record<string, TreeNode>;
  days: Record<string, DayRecord>;
  onClose: () => void;
}

type TaskGroup = { id: string; name: string; logs: LogEntry[] };
type BranchGroup = { id: string; name: string; type: TreeNode['type']; tasks: TaskGroup[]; count: number };
type DayGroup = { date: string; branches: BranchGroup[]; count: number };

function dayLabel(date: string) {
  const today = toLocalDateKey();
  if (date === today) return 'Today';
  if (date === addDays(today, -1)) return 'Yesterday';
  const [year, month, day] = date.split('-').map(Number);
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: year === new Date().getFullYear() ? undefined : 'numeric',
  }).format(new Date(year, month - 1, day));
}

/**
 * Logs of one node. Days come first, newest first. Inside a day, child tracks
 * (or direct tasks) hold the tasks, and each task holds its logs.
 */
export default function NodeLogsSheet({ node, nodes, days, onClose }: NodeLogsSheetProps) {
  const dayGroups = useMemo<DayGroup[]>(() => {
    if (!node) return [];
    const descendants = new Set<string>([node.id]);
    const stack = [node.id];
    while (stack.length) {
      const parentId = stack.pop()!;
      Object.values(nodes)
        .filter((child) => child.parentId === parentId)
        .forEach((child) => {
          descendants.add(child.id);
          stack.push(child.id);
        });
    }

    const ordered = (parentId: string | null) =>
      Object.values(nodes)
        .filter((child) => child.parentId === parentId)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

    const branches = new Map<string, BranchGroup>();
    (node.type === 'task' ? [node] : ordered(node.id)).forEach((branch) =>
      branches.set(branch.id, { id: branch.id, name: branch.name, type: branch.type, tasks: [], count: 0 })
    );

    const nearestChild = (taskId: string) => {
      if (node.type === 'task') return node;
      let cursor: TreeNode | undefined = nodes[taskId];
      while (cursor && cursor.parentId !== node.id) {
        cursor = cursor.parentId ? nodes[cursor.parentId] : undefined;
      }
      return cursor ?? null;
    };

    const byDate = new Map<string, DayGroup>();
    Object.keys(days)
      .sort()
      .forEach((date) => {
        days[date].logs.forEach((log) => {
          if (!descendants.has(log.taskId)) return;
          const branch = nearestChild(log.taskId);
          if (!branch) return;

          let dayGroup = byDate.get(date);
          if (!dayGroup) {
            dayGroup = { date, branches: [], count: 0 };
            byDate.set(date, dayGroup);
          }
          let branchGroup = dayGroup.branches.find((item) => item.id === branch.id);
          if (!branchGroup) {
            const template = branches.get(branch.id);
            if (!template) return;
            branchGroup = { ...template, tasks: [] };
            dayGroup.branches.push(branchGroup);
          }
          let taskGroup = branchGroup.tasks.find((item) => item.id === log.taskId);
          if (!taskGroup) {
            taskGroup = { id: log.taskId, name: nodes[log.taskId]?.name ?? log.taskPath.split(' > ').pop() ?? branch.name, logs: [] };
            branchGroup.tasks.push(taskGroup);
          }
          taskGroup.logs.push(log);
          branchGroup.count += 1;
          dayGroup.count += 1;
        });
      });

    const taskOrder = new Map<string, number>();
    Object.values(nodes)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .forEach((item, index) => taskOrder.set(item.id, index));
    const branchOrder = new Map<string, number>();
    [...branches.keys()].forEach((id, index) => branchOrder.set(id, index));

    return [...byDate.values()]
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((dayGroup) => ({
        ...dayGroup,
        branches: dayGroup.branches
          .sort((a, b) => (branchOrder.get(a.id) ?? 0) - (branchOrder.get(b.id) ?? 0))
          .map((branchGroup) => ({
            ...branchGroup,
            tasks: branchGroup.tasks
              .sort((a, b) => (taskOrder.get(a.id) ?? 0) - (taskOrder.get(b.id) ?? 0))
              .map((taskGroup) => ({
                ...taskGroup,
                logs: taskGroup.logs.sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
              })),
          })),
      }));
  }, [node, nodes, days]);

  const total = dayGroups.reduce((sum, group) => sum + group.count, 0);

  return (
    <BottomSheet open={Boolean(node)} onClose={onClose} title={node?.type === 'track' ? 'Logs under this track' : 'Logs of this task'}>
      {node && (
        <div className="space-y-4">
          <p className="text-sm text-[#6B6A65] dark:text-[#8A8F98]">
            <span className="font-medium text-[#191918] dark:text-[#F3F4F6]">{node.type === 'task' ? taskPath(nodes, node.id).split(' > ').join(' → ') : node.name}</span>
            {' · '}
            {total} {total === 1 ? 'log' : 'logs'}
          </p>

          {!dayGroups.length ? (
            <p className="rounded-2xl border border-dashed border-[#D6D3CA] p-4 text-sm leading-6 text-[#6B6A65] dark:border-zinc-800 dark:text-[#8A8F98]">
              No logs yet under this {node.type === 'track' ? 'track' : 'task'}.
            </p>
          ) : (
            <div className="space-y-4">
              {dayGroups.map((dayGroup) => (
                <div key={dayGroup.date} className="space-y-2">
                  <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6B6A65] dark:text-[#8A8F98]">
                    <span>{dayLabel(dayGroup.date)}</span>
                    <span className="rounded-full bg-[#F1EFEA] px-2 py-0.5 text-[11px] font-medium normal-case tracking-normal dark:bg-[#1C1F26]">{dayGroup.count}</span>
                  </h3>

                  {dayGroup.branches.map((branch) => (
                    <section key={branch.id} className="rounded-2xl border border-[#E6E4DD] p-3 dark:border-zinc-800">
                      <h4 className="flex items-center gap-1.5 text-sm font-semibold">
                        {branch.type === 'track' ? <Folder size={15} /> : <ListTodo size={15} />}
                        <span className="min-w-0 truncate">{branch.name}</span>
                      </h4>
                      <div className="mt-2 space-y-2">
                        {branch.tasks.map((taskGroup) => (
                          <div key={taskGroup.id}>
                            {branch.type === 'track' && (
                              <p className="truncate text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">{taskGroup.name}</p>
                            )}
                            <div className="mt-1 space-y-1.5">
                              {taskGroup.logs.map((log) => (
                                <div key={log.id} className="rounded-xl bg-[#F4F2EC] p-2.5 dark:bg-white/[0.05]">
                                  <p className="text-xs leading-5 text-[#3A3936] dark:text-[#CBD5E1]">{log.note || 'No note added'}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </BottomSheet>
  );
}
