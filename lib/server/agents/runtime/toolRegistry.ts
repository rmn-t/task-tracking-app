import { TaskService } from '@/lib/server/tasks/TaskService';
import { createListTasksTool } from './tools/listTasks';
import { createGetTaskTool } from './tools/getTask';

export interface ToolRegistryDeps {
  service: TaskService;
}

export function buildToolRegistry(deps: ToolRegistryDeps) {
  return {
    list_tasks: createListTasksTool(deps),
    get_task: createGetTaskTool(deps),
  };
}

export type ToolRegistry = ReturnType<typeof buildToolRegistry>;
export type ToolName = keyof ToolRegistry;
