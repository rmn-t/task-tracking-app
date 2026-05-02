import { z } from 'zod';

export const agentStepSchema = z.object({
  kind: z.enum(['thought', 'warn', 'question']),
  text: z.string(),
});
export type AgentStep = z.infer<typeof agentStepSchema>;

export const prioritizationRecSchema = z.object({
  taskId: z.string(),
  rank: z.number().int().min(1),
  reasons: z.array(z.string()).min(1),
});
export type PrioritizationRec = z.infer<typeof prioritizationRecSchema>;

export const prioritizationResultSchema = z.object({
  recs: z.array(prioritizationRecSchema),
});
export type PrioritizationResult = z.infer<typeof prioritizationResultSchema>;

export const decompositionResultSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('subtasks'),
    subtasks: z.array(z.string().min(1)).min(1),
  }),
  z.object({
    kind: z.literal('questions'),
    questions: z.array(z.string().min(1)).min(1).max(3),
  }),
]);
export type DecompositionResult = z.infer<typeof decompositionResultSchema>;

export const statusUpdateResultSchema = z.object({
  message: z.string().min(1),
});
export type StatusUpdateResult = z.infer<typeof statusUpdateResultSchema>;

export interface AgentRunResult<T> {
  provider: string;
  steps: AgentStep[];
  result: T;
}
