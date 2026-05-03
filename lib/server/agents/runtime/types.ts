import { z } from 'zod';
import type { LLMMessage } from '@/lib/server/llm/LLMClient';
import type { ToolName } from './toolRegistry';

export interface ToolDefinition<TArgs, TResult> {
  name: string;
  description: string;
  argsSchema: z.ZodType<TArgs>;
  execute: (args: TArgs) => Promise<TResult>;
  /** Short trace label rendered in the UI, e.g. "7 in-progress tasks". */
  summarizeResult: (result: TResult) => string;
}

export interface AgentDefinition<TInput, TResult> {
  /** Used for trace labels and as a marker for MockLLMClient routing. */
  name: string;
  systemPrompt: string;
  outputSchema: z.ZodType<TResult>;
  /** Whitelist of tools this agent may call. Type-checked against the registry. */
  enabledTools: readonly ToolName[];
  /** Builds the per-invocation user message from the typed input. */
  buildUserMessage: (input: TInput) => string;
  /** Defensive ceiling on agent loop iterations. Defaults to 8. */
  maxSteps?: number;
}

export interface ToolCallEvent {
  type: 'tool_call';
  id: string;
  name: ToolName;
  args: unknown;
  argsLabel: string;
}

export interface ToolResultEvent {
  type: 'tool_result';
  id: string;
  name: ToolName;
  summary: string;
}

export interface FinalEvent<T> {
  type: 'final';
  result: T;
}

export type AgentEvent<T> = ToolCallEvent | ToolResultEvent | FinalEvent<T>;

export interface AgentLoopResult<T> {
  events: AgentEvent<T>[];
  result: T;
  /** Full message transcript — useful for debugging, not surfaced to the UI. */
  transcript: LLMMessage[];
}
