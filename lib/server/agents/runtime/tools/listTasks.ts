import { z } from 'zod';
import { TASK_STATUSES, TASK_PRIORITIES, type Task } from '@/lib/shared/models/task';
import { TaskService } from '@/lib/server/tasks/TaskService';
import type { ToolDefinition } from '../types';

const DURATION_RE = /^(\d+)\s*(h|d)$/i;

const listTasksArgsSchema = z.object({
  status: z.enum(TASK_STATUSES).nullable().optional(),
  priority: z.enum(TASK_PRIORITIES).nullable().optional(),
  assigneeId: z.string().nullable().optional(),
  /** Duration string like "7d" or "24h" - matches tasks whose status changed within this window. */
  statusChangedWithin: z.string().regex(DURATION_RE).nullable().optional(),
  /** Duration string like "5d" or "48h" - matches tasks whose status hasn't changed for at least this long. */
  statusUnchangedFor: z.string().regex(DURATION_RE).nullable().optional(),
});

export type ListTasksArgs = z.infer<typeof listTasksArgsSchema>;

function parseDuration(s: string): number {
  const m = DURATION_RE.exec(s);
  if (!m) return 0;
  const n = parseInt(m[1], 10);
  return m[2].toLowerCase() === 'h' ? n * 3_600_000 : n * 86_400_000;
}

export interface ListTasksDeps {
  service: TaskService;
}

export function createListTasksTool(
  deps: ListTasksDeps,
): ToolDefinition<ListTasksArgs, Task[]> {
  return {
    name: 'list_tasks',
    description:
      'List tasks from the board with optional filters. Returns full task records (title, description, subtasks, all timestamps). ' +
      'Use status/priority/assigneeId for slicing; use `statusChangedWithin` (e.g. "7d") to find tasks moved recently, and `statusUnchangedFor` (e.g. "5d") for tasks stuck without status changes.',
    argsSchema: listTasksArgsSchema,
    execute: async (args) => {
      const statusChangedWithinMs = args.statusChangedWithin ? parseDuration(args.statusChangedWithin) : undefined;
      const statusUnchangedForMs = args.statusUnchangedFor ? parseDuration(args.statusUnchangedFor) : undefined;
      return deps.service.list({
        filter: {
          status: args.status ?? undefined,
          priority: args.priority ?? undefined,
          assigneeId: args.assigneeId ?? undefined,
          statusChangedWithinMs,
          statusUnchangedForMs,
        },
      });
    },
    summarizeResult: (tasks) => {
      if (tasks.length === 0) return 'no matching tasks';
      const noun = tasks.length === 1 ? 'task' : 'tasks';
      return `${tasks.length} ${noun}`;
    },
  };
}
