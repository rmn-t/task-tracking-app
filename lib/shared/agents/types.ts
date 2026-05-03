import { z } from 'zod';
import { taskStatusSchema, taskPrioritySchema } from '@/lib/shared/models/task';

/**
 * UI-facing trace step. Loop-based agents emit `tool_call` / `tool_result`.
 * `thought` / `warn` / `question` are kept in the schema for future single-shot agents.
 */
export const agentStepSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('thought'), text: z.string() }),
  z.object({ kind: z.literal('warn'), text: z.string() }),
  z.object({ kind: z.literal('question'), text: z.string() }),
  z.object({ kind: z.literal('tool_call'), text: z.string(), tool: z.string() }),
  z.object({ kind: z.literal('tool_result'), text: z.string(), tool: z.string() }),
]);
export type AgentStep = z.infer<typeof agentStepSchema>;

/**
 * Prioritization (Agent A).
 * Tool-using agent: investigates the board via `list_tasks`, commits a ranked picks list.
 */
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

/**
 * Decomposition (Agent B).
 * Tool-using agent: fetches the task via `get_task`, returns either a list of subtasks
 * or clarifying questions when the task is too vague.
 */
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

/**
 * Status update (Agent C).
 * Tool-using agent: investigates the board, drafts a Slack-style update with
 * model-decided sections + tone.
 */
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
 * Organize (Agent D — own idea).
 * Tool-using agent: turns a free-form instruction ("bump all stuck high-prio todos",
 * "append a Q1-planning note to every backend task") into a list of proposed per-task
 * patches. The agent only proposes — apply is a separate deterministic step driven by
 * the user clicking through the diff in the UI.
 *
 * Patch fields use `.nullable()` because OpenAI strict json_schema requires every
 * declared property to be in `required`. The model emits `null` for fields it isn't
 * touching; the apply route ignores nulls.
 *
 * `descriptionAppend` is intentionally append-only — the agent cannot overwrite an
 * existing description. Title gets full-replace because rename requests are common.
 */
export const taskPatchSchema = z.object({
  status: taskStatusSchema.nullable(),
  priority: taskPrioritySchema.nullable(),
  title: z.string().min(1).max(200).nullable(),
  descriptionAppend: z.string().max(2000).nullable(),
});
export type TaskPatch = z.infer<typeof taskPatchSchema>;

export const organizeProposalSchema = z.object({
  taskId: z.string(),
  patch: taskPatchSchema,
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
