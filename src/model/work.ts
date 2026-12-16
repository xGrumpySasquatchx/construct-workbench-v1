import type { PepLot } from './process';

/** People who pick up registered panels. The names match the v1 estimator. */
export const TEAM = [
  { id: 'c-olsen', name: 'C. Olsen' },
  { id: 'a-chen', name: 'A. Chen' },
  { id: 'm-patel', name: 'M. Patel' },
] as const;

export type WorkerId = (typeof TEAM)[number]['id'];

export type WorkStatus = 'assigned' | 'paused' | 'done';

export interface PanelWork {
  requestId: string;
  panelId: string;
  name: string;
  assigneeId: string;
  status: WorkStatus;
  /** Molecules on the panel when it was picked up. */
  wells: number;
  /** Process-matrix stage. Storage (15) means the work is finished. */
  stageId: number;
  pickedUpAt: string;
  updatedAt: string;
}

export interface WorkRequest {
  id: string;
  name: string;
  panelId: string | null;
  drafts: { id: string }[];
}

/** Map a stored expression registration onto the same pick-up shape as a Luma panel. */
export function registrationWorkRequest(record: {
  id: string;
  inserts: string[];
  vectorIds: string[];
}): WorkRequest {
  return {
    id: record.id,
    name: record.inserts.filter(Boolean).join(' + ') || record.id,
    panelId: record.id,
    drafts: record.vectorIds.map((id) => ({ id })),
  };
}

/** Map a catalog receptor or scaffold onto the same pick-up shape as a Luma panel. */
export function proteinWorkRequest(protein: { id: string; name: string }): WorkRequest {
  return {
    id: protein.id,
    name: protein.name,
    panelId: protein.id,
    drafts: [{ id: protein.id }],
  };
}

const WORK_STATUS: WorkStatus[] = ['assigned', 'paused', 'done'];

export function isWorkerId(id: string): id is WorkerId {
  return TEAM.some((person) => person.id === id);
}

export function workerName(id: string): string {
  return TEAM.find((person) => person.id === id)?.name ?? id;
}

export function workStatusLabel(status: WorkStatus): string {
  if (status === 'assigned') return 'Assigned';
  if (status === 'paused') return 'Paused';
  return 'Done';
}

/**
 * Claim a registered panel for the person working now.
 * Work already assigned to someone else stays with them.
 * Paused work can be picked up, including by a different person.
 */
export function pickUp(work: PanelWork[], request: WorkRequest, assigneeId: string, now = new Date()): PanelWork[] {
  const stamp = now.toISOString();
  const day = stamp.slice(0, 10);
  const existing = work.find((item) => item.requestId === request.id);
  if (!existing) {
    return [
      {
        requestId: request.id,
        panelId: request.panelId ?? '',
        name: request.name,
        assigneeId,
        status: 'assigned',
        wells: request.drafts.length,
        stageId: 1,
        pickedUpAt: day,
        updatedAt: stamp,
      },
      ...work,
    ];
  }
  if (existing.status === 'done') return work;
  if (existing.status === 'assigned' && existing.assigneeId !== assigneeId) return work;
  return work.map((item) =>
    item.requestId === request.id
      ? { ...item, assigneeId, status: 'assigned', name: request.name, wells: request.drafts.length, updatedAt: stamp }
      : item,
  );
}

/** Only the person who holds the work can pause it. */
export function pauseWork(work: PanelWork[], requestId: string, assigneeId: string, now = new Date()): PanelWork[] {
  return work.map((item) =>
    item.requestId === requestId && item.assigneeId === assigneeId && item.status === 'assigned'
      ? { ...item, status: 'paused', updatedAt: now.toISOString() }
      : item,
  );
}

/** Finishing work parks it at storage. Only the assignee can do that. */
export function completeWork(work: PanelWork[], requestId: string, assigneeId: string, now = new Date()): PanelWork[] {
  return work.map((item) =>
    item.requestId === requestId && item.assigneeId === assigneeId && item.status !== 'done'
      ? { ...item, status: 'done', stageId: 15, updatedAt: now.toISOString() }
      : item,
  );
}

/** Move assigned or paused work along the process. Done work stays at storage. */
export function setWorkStage(
  work: PanelWork[],
  requestId: string,
  assigneeId: string,
  stageId: number,
  now = new Date(),
): PanelWork[] {
  if (!Number.isInteger(stageId) || stageId < 1 || stageId > 14) return work;
  return work.map((item) =>
    item.requestId === requestId && item.assigneeId === assigneeId && item.status !== 'done'
      ? { ...item, stageId, updatedAt: now.toISOString() }
      : item,
  );
}

export function lotsFromWork(work: PanelWork[]): PepLot[] {
  return work.map((item) => ({
    id: item.requestId,
    barcode: item.panelId || item.requestId,
    name: item.name,
    program: item.panelId || item.requestId,
    operator: workerName(item.assigneeId),
    formatLabel: workStatusLabel(item.status),
    note: `${workStatusLabel(item.status)} to ${workerName(item.assigneeId)}`,
    n: item.wells,
    stageId: item.status === 'done' ? 15 : item.stageId,
    lumaUid: item.requestId,
    started: item.pickedUpAt,
  }));
}

export function isPanelWork(value: unknown): value is PanelWork {
  if (!value || typeof value !== 'object') return false;
  const item = value as PanelWork;
  return (
    typeof item.requestId === 'string' &&
    typeof item.panelId === 'string' &&
    typeof item.name === 'string' &&
    typeof item.assigneeId === 'string' &&
    WORK_STATUS.includes(item.status) &&
    Number.isInteger(item.wells) &&
    item.wells >= 0 &&
    Number.isInteger(item.stageId) &&
    item.stageId >= 1 &&
    item.stageId <= 15 &&
    typeof item.pickedUpAt === 'string' &&
    typeof item.updatedAt === 'string'
  );
}
