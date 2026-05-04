import { z } from 'zod';
import { getLLMClient } from '@/lib/server/llm/factory';
import { getTaskService } from '@/lib/server/tasks/factory';
import { DecompositionAgent } from '@/lib/server/agents/DecompositionAgent';
import { handle } from '../../_lib/handle';

const decomposeInputSchema = z.object({
  taskId: z.string().min(1),
  answers: z.array(z.string()).optional(),
});

export const POST = handle(async (req) => {
  const { taskId, answers } = decomposeInputSchema.parse(await req.json());
  return new DecompositionAgent(getLLMClient(), getTaskService()).run(taskId, answers);
});
