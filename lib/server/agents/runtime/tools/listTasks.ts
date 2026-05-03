import { z } from 'zod';
import { TASK_STATUSES, TASK_PRIORITIES, type Task } from '@/lib/shared/models/task';
import { TaskService } from '@/lib/server/tasks/TaskService';
import type { ToolDefinition } from '../types';

const DURATION_RE = /^(\d+)\s*(h|d)$/i;

// LLMs often send `null` for "no value" instead of omitting the key. Plain `.optional()`
// rejects null, so each filter is `.nullable().optional()`; execute() normalizes null → undefined.
// `.transform()` would be cleaner but z.toJSONSchema can't serialize transforms, and the runtime
// hands this schema to OpenAI as the tool's parameter shape.
const listTasksArgsSchema = z.object({
  status: z.enum(TASK_STATUSES).nullable().optional(),
  priority: z.enum(TASK_PRIORITIES).nullable().optional(),
  assigneeId: z.string().nullable().optional(),
  /** Duration string like "7d" or "24h" — matches tasks whose status changed within this window. */
  since: z.string().regex(DURATION_RE).nullable().optional(),
  /** Duration string like "5d" or "48h" — matches tasks whose status hasn't changed for at least this long. */
  staleFor: z.string().regex(DURATION_RE).nullable().optional(),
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
      'Use status/priority/assigneeId for slicing; use `since` (e.g. "7d") to find tasks moved recently, and `staleFor` (e.g. "5d") for tasks stuck without status changes.',
    argsSchema: listTasksArgsSchema,
    execute: async (args) => {
      const sinceMs = args.since ? parseDuration(args.since) : undefined;
      const staleForMs = args.staleFor ? parseDuration(args.staleFor) : undefined;
      return deps.service.list({
        filter: {
          status: args.status ?? undefined,
          priority: args.priority ?? undefined,
          assigneeId: args.assigneeId ?? undefined,
          sinceMs,
          staleForMs,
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
