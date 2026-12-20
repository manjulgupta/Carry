export type NodeType = 'track' | 'task';
export type NodeStatus = 'open' | 'closed';
export type SyncStatus = 'synced' | 'syncing' | 'token_expired' | 'local_demo';

export interface TreeNode {
  id: string;
  type: NodeType;
  name: string;
  parentId: string | null;
  depth: 1 | 2 | 3 | 4;
  status: NodeStatus;
  createdAt: string;
}

export interface PlanEntry {
  id: string;
  taskId: string;
  taskPath: string;
  note: string;
  createdAt: string;
}

export interface LogEntry {
  id: string;
  taskId: string;
  fromPlanId?: string;
  taskPath: string;
  note: string;
  createdAt: string;
}

export interface DayRecord {
  date: string;
  isHoliday: boolean;
  plans: PlanEntry[];
  logs: LogEntry[];
}

export interface CarryDatabase {
  schemaVersion: 2;
  meta: {
    appName: 'Carry';
    userName: string;
    userEmail: string;
    userInitials: string;
    createdAt: string;
    lastLoginAt: string;
    updatedAt: string;
  };
  activeWorkspaceId: string;
  workspaces: Record<string, Workspace>;
}

export interface Workspace {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  nodes: Record<string, TreeNode>;
  days: Record<string, DayRecord>;
}

export interface StreakStats {
  currentStreak: number;
  longestStreak: number;
}
