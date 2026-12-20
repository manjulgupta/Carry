import type { CarryDatabase, Workspace } from '../types';

const timestamp = () => new Date().toISOString();

type LegacyDatabase = {
  schemaVersion: 1;
  meta: CarryDatabase['meta'];
  nodes: Workspace['nodes'];
  days: Workspace['days'];
};

export function createWorkspace(name = 'Personal'): Workspace {
  const createdAt = timestamp();
  return { id: crypto.randomUUID(), name, createdAt, updatedAt: createdAt, nodes: {}, days: {} };
}

/** Converts the original single-workspace file without dropping any user data. */
export function normalizeDatabase(value: unknown): CarryDatabase | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Partial<CarryDatabase> & Partial<LegacyDatabase>;

  if (
    candidate.schemaVersion === 2 &&
    candidate.meta &&
    candidate.workspaces &&
    candidate.activeWorkspaceId &&
    candidate.workspaces[candidate.activeWorkspaceId]
  ) {
    return candidate as CarryDatabase;
  }

  if (candidate.schemaVersion === 1 && candidate.meta && candidate.nodes && candidate.days) {
    const workspace = createWorkspace('Personal');
    return {
      schemaVersion: 2,
      meta: candidate.meta,
      activeWorkspaceId: workspace.id,
      workspaces: {
        [workspace.id]: {
          ...workspace,
          // Preserve the original dictionaries verbatim, including historical task IDs.
          nodes: candidate.nodes,
          days: candidate.days,
        },
      },
    };
  }
  return null;
}
