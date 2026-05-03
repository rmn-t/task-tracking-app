import { z } from 'zod';
import type { Task } from '@/lib/shared/models/task';
import { TaskService } from '@/lib/server/tasks/TaskService';
import type { ToolDefinition } from '../types';

const getTaskArgsSchema = z.object({
  id: z.string().min(1),
});

export type GetTaskArgs = z.infer<typeof getTaskArgsSchema>;

export interface GetTaskDeps {
  service: TaskService;
}

export function createGetTaskTool(deps: GetTaskDeps): ToolDefinition<GetTaskArgs, Task> {
  return {
    name: 'get_task',
    description:
      'Fetch a single task by id. Returns the full record (title, description, status, priority, subtasks, all timestamps). Use this to read a task before deciding how to act on it.',
    argsSchema: getTaskArgsSchema,
    execute: async ({ id }) => deps.service.get(id),
    summarizeResult: (task) => `Retrieve info for "${task.title}"`,
  };
}
