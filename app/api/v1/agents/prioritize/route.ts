import { getLLMClient } from '@/lib/server/llm/factory';
import { getTaskService } from '@/lib/server/tasks/factory';
import { PrioritizationAgent } from '@/lib/server/agents/PrioritizationAgent';
import { handle } from '../../_lib/handle';

export const POST = handle(async (req) => {
  return new PrioritizationAgent(getLLMClient(), getTaskService()).run();
});
