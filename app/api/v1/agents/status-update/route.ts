import { z } from 'zod';
import { getLLMClient } from '@/lib/llm/factory';
import { getTaskService } from '@/lib/services/factory';
import { StatusUpdateAgent } from '@/lib/agents/StatusUpdateAgent';
import { handle } from '../../_lib/handle';

const statusUpdateInputSchema = z.object({
  userId: z.string().min(1),
});

export const POST = handle(async (req) => {
  const { userId } = statusUpdateInputSchema.parse(await req.json());
  return new StatusUpdateAgent(getLLMClient(), getTaskService()).run(userId);
});
