import type { TaskStatus, TaskPriority } from '@/lib/models/task';

// todo: reuse status, priority from shared

const STATUS_LABEL: Record<TaskStatus, string> = {
  'todo': 'Todo',
  'in-progress': 'In progress',
  'done': 'Done',
};

const STATUS_COLOR: Record<TaskStatus, string> = {
  'todo': 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
  'in-progress': 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  'done': 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
};

const PRIORITY_LABEL: Record<TaskPriority, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

const PRIORITY_COLOR: Record<TaskPriority, string> = {
  high: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
  medium: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  low: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400',
};

const PILL = 'rounded-full px-2 py-0.5 text-[11px] font-medium';

export function StatusBadge({ status }: { status: TaskStatus }) {
  return <span className={`${PILL} ${STATUS_COLOR[status]}`}>{STATUS_LABEL[status]}</span>;
}

export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  return <span className={`${PILL} ${PRIORITY_COLOR[priority]}`}>{PRIORITY_LABEL[priority]}</span>;
}
