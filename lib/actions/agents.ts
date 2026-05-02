'use server';

// todo: rework later, temp file

import { getTaskService } from '@/lib/services/factory';
import { getLLMClient } from '@/lib/llm/factory';
import { PrioritizationAgent } from '@/lib/agents/PrioritizationAgent';
import { DecompositionAgent } from '@/lib/agents/DecompositionAgent';
import { StatusUpdateAgent } from '@/lib/agents/StatusUpdateAgent';
import type {
  AgentRunResult,
  DecompositionResult,
  PrioritizationResult,
  StatusUpdateResult,
} from '@/lib/agents/types';
import { fail, ok, type ActionResult } from './result';

export async function runPrioritizationAction(): Promise<ActionResult<AgentRunResult<PrioritizationResult>>> {
  try {
    const agent = new PrioritizationAgent(getLLMClient(), getTaskService());
    return ok(await agent.run());
  } catch (e) {
    return fail(e);
  }
}

export async function runDecompositionAction(
  taskId: string,
  answers?: string[],
): Promise<ActionResult<AgentRunResult<DecompositionResult>>> {
  try {
    const agent = new DecompositionAgent(getLLMClient(), getTaskService());
    return ok(await agent.run(taskId, answers));
  } catch (e) {
    return fail(e);
  }
}

export async function runStatusUpdateAction(
  userId: string,
): Promise<ActionResult<AgentRunResult<StatusUpdateResult>>> {
  try {
    const agent = new StatusUpdateAgent(getLLMClient(), getTaskService());
    return ok(await agent.run(userId));
  } catch (e) {
    return fail(e);
  }
}
