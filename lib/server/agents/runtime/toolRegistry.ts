import { TaskService } from '@/lib/server/tasks/TaskService';
import { createListTasksTool } from './tools/listTasks';
import type { ToolName, ToolRegistryEntry } from './types';

export type ToolRegistry = {
  [K in ToolName]: ToolRegistryEntry<unknown, unknown>;
};

export interface ToolRegistryDeps {
  service: TaskService;
}

/**
 * Build the tool registry. Bound to a TaskService so the mock LLM and
 * production both share the same data path. Tools never reach into the
 * repository directly — services are the only layer allowed to do that.
 */
export function buildToolRegistry(deps: ToolRegistryDeps): ToolRegistry {
  const listTasks = createListTasksTool({ service: deps.service });
  return {
    list_tasks: listTasks as unknown as ToolRegistryEntry<unknown, unknown>,
  };
}
