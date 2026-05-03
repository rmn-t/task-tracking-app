import { z } from 'zod';
import { getTaskService } from '@/lib/server/tasks/factory';
import { organizeProposalSchema } from '@/lib/shared/agents/types';
import { handle } from '../../../_lib/handle';

const organizeApplyInputSchema = z.object({
  proposals: z.array(organizeProposalSchema).max(50),
});

export const POST = handle(async (req) => {
  const { proposals } = organizeApplyInputSchema.parse(await req.json());
  const results = await getTaskService().applyPatches(proposals);
  return { results };
});
