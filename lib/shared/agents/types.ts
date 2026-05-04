import { z } from 'zod';
import { taskStatusSchema, taskPrioritySchema, type Task } from '@/lib/shared/models/task';

/**
 * UI-facing trace step. Loop-based agents use `tool_call` / `tool_result` mostly. Rest are for the future cases.
 */
export const agentStepSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('thought'), text: z.string() }),
  z.object({ kind: z.literal('warn'), text: z.string() }),
  z.object({ kind: z.literal('question'), text: z.string() }),
  z.object({ kind: z.literal('tool_call'), text: z.string(), tool: z.string() }),
  z.object({ kind: z.literal('tool_result'), text: z.string(), tool: z.string() }),
]);
export type AgentStep = z.infer<typeof agentStepSchema>;

export const prioritizationSignalSchema = z.enum([
  'stuck',
  'high-prio',
  'aging',
  'momentum',
  'unblocking',
]);
export type PrioritizationSignal = z.infer<typeof prioritizationSignalSchema>;

export const prioritizationItemSchema = z.object({
  taskId: z.string(),
  rationale: z.string(),
  signal: prioritizationSignalSchema,
});
export type PrioritizationItem = z.infer<typeof prioritizationItemSchema>;

export const prioritizationResultSchema = z.object({
  items: z.array(prioritizationItemSchema),
  summary: z.string(),
});
export type PrioritizationResult = z.infer<typeof prioritizationResultSchema>;

/** Returns either list of generated subtasks or clarifying questions */
export const decompositionResultSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('subtasks'),
    subtasks: z.array(z.string().min(1)),
  }),
  z.object({
    kind: z.literal('questions'),
    questions: z.array(z.string().min(1)),
  }),
]);
export type DecompositionResult = z.infer<typeof decompositionResultSchema>;

export const statusUpdateToneSchema = z.enum(['upbeat', 'neutral', 'concerned']);
export type StatusUpdateTone = z.infer<typeof statusUpdateToneSchema>;

export const statusUpdateSectionSchema = z.object({
  header: z.string(),
  body: z.string(),
  include: z.boolean(),
});
export type StatusUpdateSection = z.infer<typeof statusUpdateSectionSchema>;

export const statusUpdateResultSchema = z.object({
  sections: z.array(statusUpdateSectionSchema),
  tone: statusUpdateToneSchema,
});
export type StatusUpdateResult = z.infer<typeof statusUpdateResultSchema>;

/**
 * Used by organize tasks agent
 * `descriptionAppend` is intentionally append-only - the agent cannot overwrite an
 * existing description for safety reasons.
 * At least one field should be provided for update, otherwise there is no point in it
 */
export const organizeTaskPatchSchema = z
  .object({
    status: taskStatusSchema.nullable(),
    priority: taskPrioritySchema.nullable(),
    title: z.string().min(1).max(200).nullable(),
    descriptionAppend: z.string().max(2000).nullable(),
  })
  .refine(
    (p) =>
      p.status !== null ||
      p.priority !== null ||
      p.title !== null ||
      (p.descriptionAppend !== null && p.descriptionAppend.trim().length > 0),
    { message: 'patch must change at least one field' },
  );
export type OrganizeTaskPatch = z.infer<typeof organizeTaskPatchSchema>;

export const organizeProposalSchema = z.object({
  taskId: z.string(),
  patch: organizeTaskPatchSchema,
  rationale: z.string(),
});
export type OrganizeProposal = z.infer<typeof organizeProposalSchema>;

export const organizeSkippedSchema = z.object({
  taskId: z.string(),
  reason: z.string(),
});
export type OrganizeSkipped = z.infer<typeof organizeSkippedSchema>;

export const organizeResultSchema = z.object({
  intent: z.string(),
  proposals: z.array(organizeProposalSchema),
  skipped: z.array(organizeSkippedSchema),
  summary: z.string(),
});
export type OrganizeResult = z.infer<typeof organizeResultSchema>;

export interface AgentRunResult<T> {
  provider: string;
  steps: AgentStep[];
  result: T;
}

/**
 * Reports either with an error or updated task entity for organize tasks event 
 */
export interface OrganizeApplyOutcome {
  taskId: string;
  error: string | null;
  task: Task | null;
}

export interface OrganizeApplyResponse {
  results: OrganizeApplyOutcome[];
}
