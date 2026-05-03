import { z } from 'zod';
import { getLLMClient } from '@/lib/server/llm/factory';
import { getTaskService } from '@/lib/server/tasks/factory';
import { OrganizeAgent } from '@/lib/server/agents/OrganizeAgent';
import { handle } from '../../../_lib/handle';

const organizePlanInputSchema = z.object({
  prompt: z.string().trim().min(1).max(2000),
});

export const POST = handle(async (req) => {
  const { prompt } = organizePlanInputSchema.parse(await req.json());
  return new OrganizeAgent(getLLMClient(), getTaskService()).run(prompt);
});
