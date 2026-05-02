import { getLLMClient } from '@/lib/llm/factory';
import { getTaskService } from '@/lib/services/factory';
import { PrioritizationAgent } from '@/lib/agents/PrioritizationAgent';
import { handle } from '../../_lib/handle';

export const POST = handle(async (req) => {
  return new PrioritizationAgent(getLLMClient(), getTaskService()).run();
});
