import { z } from 'zod';
import type { LLMMessage } from '@/lib/server/llm/LLMClient';

export type ToolName = 'list_tasks';

export interface ToolDefinition<TArgs, TResult> {
  name: ToolName;
  description: string;
  argsSchema: z.ZodType<TArgs>;
  execute: (args: TArgs) => Promise<TResult>;
  /** Short trace label rendered in the UI, e.g. "7 in-progress tasks". */
  summarize: (result: TResult) => string;
}

export interface ToolRegistryEntry<TArgs, TResult> {
  definition: ToolDefinition<TArgs, TResult>;
  /** Pass-through to definition.execute, after the args have already been Zod-parsed. */
  executor: (args: TArgs) => Promise<TResult>;
}

export interface AgentDefinition<TInput, TResult> {
  /** Used for trace labels and as a marker for MockLLMClient routing. */
  name: string;
  systemPrompt: string;
  outputSchema: z.ZodType<TResult>;
  /** Whitelist of tools this agent may call. */
  tools: readonly ToolName[];
  /** Builds the per-invocation user message from the typed input. */
  buildUserMessage: (input: TInput) => string;
  /** Defensive ceiling on agent loop iterations. Defaults to 8. */
  maxSteps?: number;
}

export type AgentEvent<T> =
  | { type: 'tool_call'; id: string; name: ToolName; args: unknown; argsLabel: string }
  | { type: 'tool_result'; id: string; name: ToolName; summary: string }
  | { type: 'final'; result: T };

export interface AgentLoopResult<T> {
  events: AgentEvent<T>[];
  result: T;
  /** Full message transcript — useful for debugging, not surfaced to the UI. */
  transcript: LLMMessage[];
}
