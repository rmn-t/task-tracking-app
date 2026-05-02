import type { TaskPriority, TaskStatus } from '@/lib/shared/models/task';

export const PRIORITY_RANK: Record<TaskPriority, number> = { high: 3, medium: 2, low: 1 };
export const PRIORITY_LABEL: Record<TaskPriority, string> = { high: 'High', medium: 'Medium', low: 'Low' };

export const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: 'Todo',
  'in-progress': 'In progress',
  done: 'Done',
};

export const STATUS_ICON: Record<TaskStatus, 'circle-dashed' | 'circle-dot' | 'circle-check'> = {
  todo: 'circle-dashed',
  'in-progress': 'circle-dot',
  done: 'circle-check',
};

const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

export function formatRelative(ts: number, now: number = Date.now()): string {
  const diff = now - ts;
  if (diff < HOUR) return Math.max(1, Math.round(diff / 60_000)) + 'm ago';
  if (diff < DAY) return Math.round(diff / HOUR) + 'h ago';
  if (diff < 7 * DAY) return Math.round(diff / DAY) + 'd ago';
  return Math.round(diff / (7 * DAY)) + 'w ago';
}

export function daysOld(ts: number, now: number = Date.now()): number {
  return Math.floor((now - ts) / DAY);
}

export function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
