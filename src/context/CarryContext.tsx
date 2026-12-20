import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { GOOGLE_CLIENT_ID } from '../config';
import {
  clearDriveAccessToken,
  downloadDriveData,
  ensureDriveAccessToken,
  findCarryFile,
  isTokenExpired,
  reconnectGoogleDrive,
  signInWithGoogle,
  uploadDriveData,
} from '../services/driveService';
import type { CarryDatabase, DayRecord, NodeStatus, NodeType, StreakStats, SyncStatus, TreeNode, Workspace } from '../types';
import { calculateStreaks, emptyDay } from '../utils/dateUtils';
import { createWorkspace, normalizeDatabase } from '../utils/database';

const CACHE_KEY = 'carry_data_cache';
const SESSION_KEY = 'carry_session';
const DRIVE_FILE_ID_KEY = 'carry_drive_file_id';
const DEMO_NOTICE_KEY = 'carry_demo_notice_dismissed';
const DIRTY_KEY = 'carry_drive_dirty';
const now = () => new Date().toISOString();
const makeId = () => crypto.randomUUID();

export function createInitialDatabase(userName = '', userEmail = '', userInitials = ''): CarryDatabase {
  const timestamp = now();
  const workspace = createWorkspace('Personal');
  return {
    schemaVersion: 2,
    meta: { appName: 'Carry', userName, userEmail, userInitials, createdAt: timestamp, lastLoginAt: timestamp, updatedAt: timestamp },
    activeWorkspaceId: workspace.id,
    workspaces: { [workspace.id]: workspace },
  };
}

function readCache(): CarryDatabase {
  try {
    const parsed = normalizeDatabase(JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'));
    if (parsed) return parsed;
  } catch {
    // Start clean when an old cache cannot be parsed
  }
  return createInitialDatabase();
}

function readInitialAuthState(): {
  data: CarryDatabase;
  isAuthenticated: boolean;
  syncStatus: SyncStatus;
  fileId: string | null;
  showDemoNotice: boolean;
  cleanupKeys: string[];
} {
  const session = localStorage.getItem(SESSION_KEY);
  const fileId = localStorage.getItem(DRIVE_FILE_ID_KEY);
  const cached = readCache();

  if (session === 'local_demo') {
    if (!GOOGLE_CLIENT_ID) {
      const demoData = cached.meta.userName ? cached : createInitialDatabase('Demo Builder', '', 'DB');
      return {
        data: demoData,
        isAuthenticated: true,
        syncStatus: 'local_demo',
        fileId: null,
        showDemoNotice: !localStorage.getItem(DEMO_NOTICE_KEY),
        cleanupKeys: [],
      };
    }
    const isDemoCache = cached.meta.userEmail === '' && cached.meta.userName === 'Demo Builder';
    return {
      data: createInitialDatabase(),
      isAuthenticated: false,
      syncStatus: 'synced',
      fileId: null,
      showDemoNotice: false,
      cleanupKeys: isDemoCache ? [SESSION_KEY, DRIVE_FILE_ID_KEY, CACHE_KEY, DIRTY_KEY] : [SESSION_KEY, DRIVE_FILE_ID_KEY],
    };
  }

  if (session === 'google') {
    if (GOOGLE_CLIENT_ID && fileId && cached.meta.userName) {
      return {
        data: cached,
        isAuthenticated: true,
        syncStatus: 'syncing',
        fileId,
        showDemoNotice: false,
        cleanupKeys: [],
      };
    }
    return {
      data: createInitialDatabase(),
      isAuthenticated: false,
      syncStatus: 'synced',
      fileId: null,
      showDemoNotice: false,
      cleanupKeys: [SESSION_KEY, DRIVE_FILE_ID_KEY, DIRTY_KEY],
    };
  }

  const cleanupKeys = [
    ...(session !== null ? [SESSION_KEY] : []),
    ...(fileId !== null ? [DRIVE_FILE_ID_KEY] : []),
  ];
  return {
    data: GOOGLE_CLIENT_ID ? createInitialDatabase() : cached,
    isAuthenticated: false,
    syncStatus: 'synced',
    fileId: null,
    showDemoNotice: false,
    cleanupKeys,
  };
}

function getChildren(nodes: Record<string, TreeNode>, parentId: string): TreeNode[] {
  return Object.values(nodes).filter((node) => node.parentId === parentId);
}

function descendantIds(nodes: Record<string, TreeNode>, rootId: string): Set<string> {
  const ids = new Set<string>([rootId]);
  const queue = [rootId];
  while (queue.length) {
    const parentId = queue.shift()!;
    getChildren(nodes, parentId).forEach((child) => {
      ids.add(child.id);
      queue.push(child.id);
    });
  }
  return ids;
}

export function taskPath(nodes: Record<string, TreeNode>, taskId: string): string {
  const parts: string[] = [];
  const visited = new Set<string>();
  let cursor: TreeNode | undefined = nodes[taskId];
  while (cursor && !visited.has(cursor.id)) {
    visited.add(cursor.id);
    parts.unshift(cursor.name);
    cursor = cursor.parentId ? nodes[cursor.parentId] : undefined;
  }
  return parts.join(' > ');
}

function updateTaskPaths(data: Workspace, taskIds: Set<string>): Workspace {
  const days = Object.fromEntries(
    Object.entries(data.days).map(([date, day]) => [
      date,
      {
        ...day,
        plans: day.plans.map((entry) => (taskIds.has(entry.taskId) ? { ...entry, taskPath: taskPath(data.nodes, entry.taskId) } : entry)),
        logs: day.logs.map((entry) => (taskIds.has(entry.taskId) ? { ...entry, taskPath: taskPath(data.nodes, entry.taskId) } : entry)),
      },
    ])
  );
  return { ...data, days };
}

function withDay(data: Workspace, date: string, change: (day: DayRecord) => DayRecord): Workspace {
  const day = data.days[date] ?? emptyDay(date);
  return { ...data, days: { ...data.days, [date]: change(day) } };
}

function assertTask(data: Workspace, taskId: string): TreeNode {
  const task = data.nodes[taskId];
  if (!task || task.type !== 'task') throw new Error('Choose an existing task.');
  if (task.status !== 'open') throw new Error('Closed tasks cannot be added to new plans or logs.');
  return task;
}

interface CarryContextValue {
  data: Workspace;
  profile: CarryDatabase['meta'];
  workspaces: Workspace[];
  activeWorkspaceId: string;
  selectWorkspace: (workspaceId: string) => void;
  addWorkspace: (name: string) => string;
  renameWorkspace: (workspaceId: string, name: string) => void;
  deleteWorkspace: (workspaceId: string) => void;
  isAuthenticated: boolean;
  syncStatus: SyncStatus;
  showDemoNotice: boolean;
  dismissDemoNotice: () => void;
  signIn: () => Promise<void>;
  reconnect: () => Promise<void>;
  logout: () => void;
  streaks: StreakStats;
  activeTasks: TreeNode[];
  getAllowedChildTypes: (parentId: string) => NodeType[];
  addRootTrack: (name?: string) => string;
  addChild: (parentId: string, type: NodeType, name: string) => string;
  renameNode: (nodeId: string, name: string) => void;
  setNodeStatus: (nodeId: string, status: NodeStatus) => void;
  deleteNode: (nodeId: string) => void;
  setHoliday: (date: string, isHoliday: boolean) => void;
  addPlan: (date: string, taskId: string, note: string) => string;
  updatePlan: (date: string, planId: string, note: string) => void;
  deletePlan: (date: string, planId: string) => void;
  addLog: (date: string, taskId: string, note: string, fromPlanId?: string) => string;
  savePlanLog: (date: string, planId: string, note: string) => void;
  updateLog: (date: string, logId: string, note: string) => void;
  deleteLog: (date: string, logId: string) => void;
}

const CarryContext = createContext<CarryContextValue | null>(null);

export function CarryProvider({ children }: { children: ReactNode }) {
  const initialState = useMemo(readInitialAuthState, []);
  const [data, setData] = useState<CarryDatabase>(initialState.data);
  const [isAuthenticated, setIsAuthenticated] = useState(initialState.isAuthenticated);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(initialState.syncStatus);
  const [showDemoNotice, setShowDemoNotice] = useState(initialState.showDemoNotice);
  const dataRef = useRef(data);
  const fileIdRef = useRef<string | null>(initialState.fileId);
  const timeoutRef = useRef<number | null>(null);
  const syncInFlightRef = useRef(false);

  const activeData = useCallback(() => dataRef.current.workspaces[dataRef.current.activeWorkspaceId], []);

  const persist = useCallback((next: CarryDatabase) => localStorage.setItem(CACHE_KEY, JSON.stringify(next)), []);

  const flushDrive = useCallback(async () => {
    if (!fileIdRef.current || localStorage.getItem(SESSION_KEY) !== 'google') return;
    if (timeoutRef.current) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    setSyncStatus('syncing');
    const snapshot = dataRef.current;
    try {
      const ready = await ensureDriveAccessToken();
      if (!ready) {
        setSyncStatus(typeof navigator === 'undefined' || navigator.onLine ? 'token_expired' : 'synced');
        return;
      }
      await uploadDriveData(fileIdRef.current, snapshot);
      if (dataRef.current === snapshot) {
        localStorage.removeItem(DIRTY_KEY);
      }
      setSyncStatus('synced');
    } catch (err) {
      if (isTokenExpired(err)) {
        setSyncStatus('token_expired');
      } else {
        setSyncStatus('synced');
      }
    }
  }, []);

  const syncWithDrive = useCallback(async () => {
    if (localStorage.getItem(SESSION_KEY) !== 'google' || !fileIdRef.current) return;
    if (syncInFlightRef.current) return;
    syncInFlightRef.current = true;

    try {
      const ready = await ensureDriveAccessToken();
      if (!ready) {
        setSyncStatus(typeof navigator === 'undefined' || navigator.onLine ? 'token_expired' : 'synced');
        return;
      }

      if (localStorage.getItem(DIRTY_KEY) === '1') {
        await flushDrive();
        return;
      }

      setSyncStatus('syncing');
      const latestFile = await findCarryFile();
      if (latestFile && latestFile.id !== fileIdRef.current) {
        fileIdRef.current = latestFile.id;
        localStorage.setItem(DRIVE_FILE_ID_KEY, latestFile.id);
      }

      const remote = await downloadDriveData(fileIdRef.current);
      const normalizedRemote = normalizeDatabase(remote);
      if (localStorage.getItem(DIRTY_KEY) !== '1' && normalizedRemote) {
        const hasRemoteDiff =
          normalizedRemote.meta.updatedAt !== dataRef.current.meta.updatedAt ||
          JSON.stringify(normalizedRemote.workspaces) !== JSON.stringify(dataRef.current.workspaces);

        if (hasRemoteDiff) {
          dataRef.current = normalizedRemote;
          setData(normalizedRemote);
          persist(normalizedRemote);
        }
        // Upgrade legacy Drive files on the first safe read.
        if ((remote as { schemaVersion?: number }).schemaVersion === 1) {
          await uploadDriveData(fileIdRef.current, normalizedRemote);
        }
      }
      setSyncStatus('synced');
    } catch (err) {
      if (isTokenExpired(err)) {
        setSyncStatus('token_expired');
      } else {
        setSyncStatus('synced');
      }
    } finally {
      syncInFlightRef.current = false;
    }
  }, [flushDrive, persist]);

  const scheduleDriveSave = useCallback(() => {
    if (localStorage.getItem(SESSION_KEY) !== 'google') return;
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    timeoutRef.current = window.setTimeout(() => {
      timeoutRef.current = null;
      void flushDrive();
    }, 800);
  }, [flushDrive]);

  const commit = useCallback(
    (mutation: (previous: Workspace) => Workspace): Workspace => {
      const previous = dataRef.current;
      const current = previous.workspaces[previous.activeWorkspaceId];
      const nextWorkspace = { ...mutation(current), updatedAt: now() };
      const next: CarryDatabase = {
        ...previous,
        meta: { ...previous.meta, updatedAt: now() },
        workspaces: { ...previous.workspaces, [nextWorkspace.id]: nextWorkspace },
      };
      dataRef.current = next;
      setData(next);
      persist(next);
      if (localStorage.getItem(SESSION_KEY) === 'google') {
        localStorage.setItem(DIRTY_KEY, '1');
      }
      scheduleDriveSave();
      return nextWorkspace;
    },
    [persist, scheduleDriveSave]
  );

  useEffect(() => () => {
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
  }, []);

  useEffect(() => {
    initialState.cleanupKeys.forEach((key) => localStorage.removeItem(key));
  }, [initialState]);

  // Sync with Google Drive on mount, refresh, and whenever switching back to this tab/device
  useEffect(() => {
    if (!isAuthenticated || localStorage.getItem(SESSION_KEY) !== 'google' || !fileIdRef.current) return;
    void syncWithDrive();

    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        void syncWithDrive();
      }
    };
    document.addEventListener('visibilitychange', onFocusOrVisible);
    window.addEventListener('focus', onFocusOrVisible);
    return () => {
      document.removeEventListener('visibilitychange', onFocusOrVisible);
      window.removeEventListener('focus', onFocusOrVisible);
    };
  }, [isAuthenticated, syncWithDrive]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== SESSION_KEY && event.key !== DRIVE_FILE_ID_KEY && event.key !== CACHE_KEY) return;
      const next = readInitialAuthState();
      next.cleanupKeys.forEach((key) => localStorage.removeItem(key));
      dataRef.current = next.data;
      fileIdRef.current = next.fileId;
      setData(next.data);
      setIsAuthenticated(next.isAuthenticated);
      setSyncStatus(next.syncStatus);
      setShowDemoNotice(next.showDemoNotice);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const signIn = useCallback(async () => {
    if (!GOOGLE_CLIENT_ID) {
      const existing = dataRef.current;
      const demo = existing.meta.userName ? existing : createInitialDatabase('Demo Builder', '', 'DB');
      demo.meta.userName = 'Demo Builder';
      demo.meta.userEmail = '';
      demo.meta.userInitials = 'DB';
      demo.meta.lastLoginAt = now();
      dataRef.current = demo;
      setData(demo);
      persist(demo);
      localStorage.setItem(SESSION_KEY, 'local_demo');
      setIsAuthenticated(true);
      setSyncStatus('local_demo');
      setShowDemoNotice(!localStorage.getItem(DEMO_NOTICE_KEY));
      return;
    }
    const result = await signInWithGoogle(createInitialDatabase());
    localStorage.removeItem(DIRTY_KEY);
    dataRef.current = result.data;
    setData(result.data);
    persist(result.data);
    fileIdRef.current = result.fileId;
    localStorage.setItem(DRIVE_FILE_ID_KEY, result.fileId);
    localStorage.setItem(SESSION_KEY, 'google');
    setShowDemoNotice(false);
    setIsAuthenticated(true);
    setSyncStatus(result.syncStatus);
  }, [persist]);

  const reconnect = useCallback(async () => {
    if (!fileIdRef.current) return;
    setSyncStatus('syncing');
    try {
      await reconnectGoogleDrive(dataRef.current.meta.userEmail || undefined);
      await syncWithDrive();
    } catch {
      setSyncStatus('token_expired');
    }
  }, [syncWithDrive]);

  const logout = useCallback(() => {
    if (timeoutRef.current) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    const wasGoogle = localStorage.getItem(SESSION_KEY) === 'google';
    clearDriveAccessToken();
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(DRIVE_FILE_ID_KEY);
    localStorage.removeItem(DIRTY_KEY);
    fileIdRef.current = null;
    if (wasGoogle || GOOGLE_CLIENT_ID) {
      localStorage.removeItem(CACHE_KEY);
      const fresh = createInitialDatabase();
      dataRef.current = fresh;
      setData(fresh);
    }
    setShowDemoNotice(false);
    setIsAuthenticated(false);
    setSyncStatus('synced');
  }, []);

  const getAllowedChildTypes = useCallback((parentId: string): NodeType[] => {
    const parent = activeData().nodes[parentId];
    if (!parent || parent.type !== 'track') return [];

    // Tracks are flat containers: existing child tracks do not prevent tasks,
    // and existing tasks do not prevent child tracks. Only the depth limit changes options.
    return parent.depth <= 2 ? ['track', 'task'] : ['task'];
  }, []);

  const addRootTrack = useCallback(
    (name?: string) => {
      const rootNames = new Set(
        Object.values(activeData().nodes)
          .filter((node) => node.parentId === null)
          .map((node) => node.name)
      );
      let nextNumber = 1;
      while (rootNames.has(`Track ${nextNumber}`)) nextNumber += 1;
      const nextName = name?.trim() || `Track ${nextNumber}`;
      const id = makeId();
      commit((previous) => ({
        ...previous,
        nodes: {
          ...previous.nodes,
          [id]: { id, type: 'track', name: nextName, parentId: null, depth: 1, status: 'open', createdAt: now() },
        },
      }));
      return id;
    },
    [commit]
  );

  const addChild = useCallback(
    (parentId: string, type: NodeType, name: string) => {
      const cleanName = name.trim();
      if (!cleanName) throw new Error('A name is required.');
      const parent = activeData().nodes[parentId];
      if (!parent || parent.type !== 'track') throw new Error('Only tracks can contain children.');
      if (!getAllowedChildTypes(parentId).includes(type)) throw new Error('That child would break the track/task hierarchy.');
      const depth = (parent.depth + 1) as TreeNode['depth'];
      if ((type === 'track' && depth > 3) || (type === 'task' && depth > 4)) throw new Error('Carry supports at most four levels.');
      const id = makeId();
      commit((previous) => ({
        ...previous,
        nodes: {
          ...previous.nodes,
          [id]: { id, type, name: cleanName, parentId, depth, status: parent.status, createdAt: now() },
        },
      }));
      return id;
    },
    [commit, getAllowedChildTypes]
  );

  const renameNode = useCallback(
    (nodeId: string, name: string) => {
      const cleanName = name.trim();
      if (!cleanName) throw new Error('A name is required.');
      commit((previous) => {
        const node = previous.nodes[nodeId];
        if (!node) return previous;
        const nodes = { ...previous.nodes, [nodeId]: { ...node, name: cleanName } };
        const affected = [...descendantIds(nodes, nodeId)].filter((id) => nodes[id]?.type === 'task');
        return updateTaskPaths({ ...previous, nodes }, new Set(affected));
      });
    },
    [commit]
  );

  const setNodeStatus = useCallback(
    (nodeId: string, status: NodeStatus) =>
      commit((previous) => {
        const node = previous.nodes[nodeId];
        if (!node) return previous;
        const nodes = { ...previous.nodes };
        if (status === 'closed') {
          descendantIds(nodes, nodeId).forEach((id) => {
            nodes[id] = { ...nodes[id], status: 'closed' };
          });
        } else {
          let ancestor: TreeNode | undefined = node;
          while (ancestor) {
            nodes[ancestor.id] = { ...nodes[ancestor.id], status: 'open' };
            ancestor = ancestor.parentId ? nodes[ancestor.parentId] : undefined;
          }
          if (node.type === 'track') {
            descendantIds(nodes, nodeId).forEach((id) => {
              nodes[id] = { ...nodes[id], status: 'open' };
            });
          }
        }
        return { ...previous, nodes };
      }),
    [commit]
  );

  const deleteNode = useCallback(
    (nodeId: string) =>
      commit((previous) => {
        if (!previous.nodes[nodeId]) return previous;
        const deleted = descendantIds(previous.nodes, nodeId);
        const nodes = Object.fromEntries(Object.entries(previous.nodes).filter(([id]) => !deleted.has(id)));
        const days = Object.fromEntries(
          Object.entries(previous.days).map(([date, day]) => [
            date,
            {
              ...day,
              plans: day.plans.filter((item) => !deleted.has(item.taskId)),
              logs: day.logs.filter((item) => !deleted.has(item.taskId)),
            },
          ])
        );
        return { ...previous, nodes, days };
      }),
    [commit]
  );

  const setHoliday = useCallback(
    (date: string, isHoliday: boolean) => commit((previous) => withDay(previous, date, (day) => ({ ...day, isHoliday }))),
    [commit]
  );

  const addPlan = useCallback(
    (date: string, taskId: string, note: string) => {
      const task = assertTask(activeData(), taskId);
      const id = makeId();
      commit((previous) =>
        withDay(previous, date, (day) => ({
          ...day,
          plans: [...day.plans, { id, taskId, taskPath: taskPath(previous.nodes, task.id), note, createdAt: now() }],
        }))
      );
      return id;
    },
    [activeData, commit]
  );

  const updatePlan = useCallback(
    (date: string, planId: string, note: string) =>
      commit((previous) =>
        withDay(previous, date, (day) => ({
          ...day,
          plans: day.plans.map((entry) => (entry.id === planId ? { ...entry, note } : entry)),
        }))
      ),
    [commit]
  );

  const deletePlan = useCallback(
    (date: string, planId: string) =>
      commit((previous) =>
        withDay(previous, date, (day) => ({
          ...day,
          plans: day.plans.filter((entry) => entry.id !== planId),
        }))
      ),
    [commit]
  );

  const addLog = useCallback(
    (date: string, taskId: string, note: string, fromPlanId?: string) => {
      const task = assertTask(activeData(), taskId);
      const id = makeId();
      commit((previous) =>
        withDay(previous, date, (day) => ({
          ...day,
          logs: [...day.logs, { id, taskId, fromPlanId, taskPath: taskPath(previous.nodes, task.id), note, createdAt: now() }],
        }))
      );
      return id;
    },
    [activeData, commit]
  );

  const savePlanLog = useCallback(
    (date: string, planId: string, note: string) =>
      commit((previous) => {
        const plan = previous.days[date]?.plans.find((entry) => entry.id === planId);
        if (!plan) throw new Error('Plan not found.');
        return withDay(previous, date, (day) => {
          const existing = day.logs.find((entry) => entry.fromPlanId === planId);
          const actual = note.trim() || plan.note;
          if (existing) {
            return { ...day, logs: day.logs.map((entry) => (entry.id === existing.id ? { ...entry, note: actual } : entry)) };
          }
          return {
            ...day,
            logs: [...day.logs, { id: makeId(), taskId: plan.taskId, fromPlanId: planId, taskPath: plan.taskPath, note: actual, createdAt: now() }],
          };
        });
      }),
    [commit]
  );

  const updateLog = useCallback(
    (date: string, logId: string, note: string) =>
      commit((previous) =>
        withDay(previous, date, (day) => ({
          ...day,
          logs: day.logs.map((entry) => (entry.id === logId ? { ...entry, note } : entry)),
        }))
      ),
    [commit]
  );

  const deleteLog = useCallback(
    (date: string, logId: string) =>
      commit((previous) =>
        withDay(previous, date, (day) => ({
          ...day,
          logs: day.logs.filter((entry) => entry.id !== logId),
        }))
      ),
    [commit]
  );

  const commitDatabase = useCallback((next: CarryDatabase) => {
    next.meta.updatedAt = now();
    dataRef.current = next;
    setData(next);
    persist(next);
    if (localStorage.getItem(SESSION_KEY) === 'google') localStorage.setItem(DIRTY_KEY, '1');
    scheduleDriveSave();
  }, [persist, scheduleDriveSave]);

  const selectWorkspace = useCallback((workspaceId: string) => {
    if (!dataRef.current.workspaces[workspaceId] || workspaceId === dataRef.current.activeWorkspaceId) return;
    commitDatabase({ ...dataRef.current, activeWorkspaceId: workspaceId });
  }, [commitDatabase]);

  const addWorkspace = useCallback((name: string) => {
    const cleanName = name.trim();
    if (!cleanName) throw new Error('A workspace name is required.');
    const workspace = createWorkspace(cleanName);
    commitDatabase({
      ...dataRef.current,
      activeWorkspaceId: workspace.id,
      workspaces: { ...dataRef.current.workspaces, [workspace.id]: workspace },
    });
    return workspace.id;
  }, [commitDatabase]);

  const renameWorkspace = useCallback((workspaceId: string, name: string) => {
    const cleanName = name.trim();
    if (!cleanName) throw new Error('A workspace name is required.');
    const workspace = dataRef.current.workspaces[workspaceId];
    if (!workspace) return;
    commitDatabase({
      ...dataRef.current,
      workspaces: { ...dataRef.current.workspaces, [workspaceId]: { ...workspace, name: cleanName, updatedAt: now() } },
    });
  }, [commitDatabase]);

  const deleteWorkspace = useCallback((workspaceId: string) => {
    const current = dataRef.current;
    if (!current.workspaces[workspaceId]) return;
    if (Object.keys(current.workspaces).length <= 1) throw new Error('Keep at least one workspace.');
    const workspaces = { ...current.workspaces };
    delete workspaces[workspaceId];
    const activeWorkspaceId = current.activeWorkspaceId === workspaceId ? Object.keys(workspaces)[0] : current.activeWorkspaceId;
    commitDatabase({ ...current, activeWorkspaceId, workspaces });
  }, [commitDatabase]);

  const dismissDemoNotice = useCallback(() => {
    localStorage.setItem(DEMO_NOTICE_KEY, '1');
    setShowDemoNotice(false);
  }, []);

  const value = useMemo<CarryContextValue>(
    () => ({
      data: data.workspaces[data.activeWorkspaceId],
      profile: data.meta,
      workspaces: Object.values(data.workspaces).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      activeWorkspaceId: data.activeWorkspaceId,
      selectWorkspace,
      addWorkspace,
      renameWorkspace,
      deleteWorkspace,
      isAuthenticated,
      syncStatus,
      showDemoNotice,
      dismissDemoNotice,
      signIn,
      reconnect,
      logout,
      streaks: calculateStreaks(data.workspaces[data.activeWorkspaceId]),
      activeTasks: Object.values(data.workspaces[data.activeWorkspaceId].nodes)
        .filter((node) => node.type === 'task' && node.status === 'open')
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      getAllowedChildTypes,
      addRootTrack,
      addChild,
      renameNode,
      setNodeStatus,
      deleteNode,
      setHoliday,
      addPlan,
      updatePlan,
      deletePlan,
      addLog,
      savePlanLog,
      updateLog,
      deleteLog,
    }),
    [
      data,
      isAuthenticated,
      syncStatus,
      showDemoNotice,
      dismissDemoNotice,
      signIn,
      reconnect,
      logout,
      selectWorkspace,
      addWorkspace,
      renameWorkspace,
      deleteWorkspace,
      getAllowedChildTypes,
      addRootTrack,
      addChild,
      renameNode,
      setNodeStatus,
      deleteNode,
      setHoliday,
      addPlan,
      updatePlan,
      deletePlan,
      addLog,
      savePlanLog,
      updateLog,
      deleteLog,
    ]
  );

  return <CarryContext.Provider value={value}>{children}</CarryContext.Provider>;
}

export function useCarry(): CarryContextValue {
  const value = useContext(CarryContext);
  if (!value) throw new Error('useCarry must be used within CarryProvider');
  return value;
}
