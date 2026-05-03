import { z } from 'zod';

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

export interface AgentRunResult<T> {
  provider: string;
  steps: AgentStep[];
  result: T;
}
