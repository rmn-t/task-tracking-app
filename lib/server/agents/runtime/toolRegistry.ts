import { TaskService } from '@/lib/server/tasks/TaskService';
import { createListTasksTool } from './tools/listTasks';
import { createGetTaskTool } from './tools/getTask';

export interface ToolRegistryDeps {
  service: TaskService;
}

/**
 * Single source of truth for tools. Add a new tool by:
 *   1. Writing its factory in `./tools/<name>.ts` returning a `ToolDefinition`.
 *   2. Adding one line below.
 * `ToolName` and the agent whitelist's type-check update automatically.
 */
export function buildToolRegistry(deps: ToolRegistryDeps) {
  return {
    list_tasks: createListTasksTool(deps),
    get_task: createGetTaskTool(deps),
  };
}

export type ToolRegistry = ReturnType<typeof buildToolRegistry>;
export type ToolName = keyof ToolRegistry;
