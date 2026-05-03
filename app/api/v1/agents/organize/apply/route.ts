import { z } from 'zod';
import { getTaskService } from '@/lib/server/tasks/factory';
import { organizeProposalSchema } from '@/lib/shared/agents/types';
import type {
  OrganizeProposal,
  TaskPatch,
} from '@/lib/shared/agents/types';
import type { Task, UpdateTaskInput } from '@/lib/shared/models/task';
import { handle } from '../../../_lib/handle';

const organizeApplyInputSchema = z.object({
  proposals: z.array(organizeProposalSchema).max(50),
});

interface ApplyOutcome {
  taskId: string;
  ok: boolean;
  error: string | null;
  task: Task | null;
}

/**
 * Deterministic apply step — NOT an agent. The LLM produced a plan; the user picked
 * which rows to apply; this loop fans out to taskService.update without further LLM calls.
 *
 * `descriptionAppend` is the only patch field that needs current-task context — we
 * read the existing description, concatenate with a blank-line separator, and write
 * back via the standard description field. Everything else maps 1:1.
 */
export const POST = handle(async (req) => {
  const { proposals } = organizeApplyInputSchema.parse(await req.json());
  const service = getTaskService();
  const results: ApplyOutcome[] = [];

  for (const p of proposals) {
    try {
      const patch = await buildUpdateInput(p);
      if (Object.keys(patch).length === 0) {
        results.push({ taskId: p.taskId, ok: true, error: null, task: null });
        continue;
      }
      const task = await service.update(p.taskId, patch);
      results.push({ taskId: p.taskId, ok: true, error: null, task });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      results.push({ taskId: p.taskId, ok: false, error: message, task: null });
    }
  }

  return { results };

  async function buildUpdateInput(p: OrganizeProposal): Promise<UpdateTaskInput> {
    const patch: TaskPatch = p.patch;
    const out: UpdateTaskInput = {};
    if (patch.status !== null) out.status = patch.status;
    if (patch.priority !== null) out.priority = patch.priority;
    if (patch.title !== null) out.title = patch.title;
    if (patch.descriptionAppend !== null && patch.descriptionAppend.trim().length > 0) {
      const existing = await service.get(p.taskId);
      out.description = existing.description.trim().length > 0
        ? `${existing.description}\n\n${patch.descriptionAppend}`
        : patch.descriptionAppend;
    }
    return out;
  }
});
