import { z } from 'zod';
import { getLLMClient } from '@/lib/server/llm/factory';
import { getTaskService } from '@/lib/server/tasks/factory';
import { PrioritizationAgent } from '@/lib/server/agents/PrioritizationAgent';
import { handle } from '../../_lib/handle';

const prioritizeInputSchema = z.object({
  userId: z.string().min(1),
});

export const POST = handle(async (req) => {
  const { userId } = prioritizeInputSchema.parse(await req.json());
  return new PrioritizationAgent(getLLMClient(), getTaskService()).run(userId);
});
