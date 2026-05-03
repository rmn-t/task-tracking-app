import { z } from 'zod';
import { LLMError } from '@/lib/shared/errors';
import { truncate } from '@/lib/shared/strings';
import type {
  LLMClient,
  LLMMessage,
  LLMTool,
  LLMToolCall,
} from '@/lib/server/llm/LLMClient';
import { zodToJsonSchema } from './zodToJsonSchema';
import type { ToolName, ToolRegistry } from './toolRegistry';
import type {
  AgentDefinition,
  AgentEvent,
  AgentLoopResult,
  ToolDefinition,
} from './types';

/** Simple safety measure, in order to avoid infite loops. Every step is one call to LLM */
const DEFAULT_MAX_STEPS = 10;

export interface RunAgentLoopOptions<TInput, TResult> {
  llm: LLMClient;
  registry: ToolRegistry;
  definition: AgentDefinition<TInput, TResult>;
  input: TInput;
}

interface ToolExecution {
  /** Events that are used for visibility on UI side, showing called tools and prettified results */
  tracingEvents: AgentEvent[];
  /** Actual result from tool call that can be send to LLM */
  toolCallResultMessage: LLMMessage;
}

type ToolCallResult =
  | { success: true; result: unknown; summary: string }
  | { success: false; error: string };

/** Main logic for running the agent loop. */
export async function runAgentLoop<TInput, TResult>(
  opts: RunAgentLoopOptions<TInput, TResult>,
): Promise<AgentLoopResult<TResult>> {
  const { llm, registry, definition, input } = opts;

  const tools = buildLLMTools(definition.enabledTools, registry);
  const llmMessageHistory: LLMMessage[] = [
    { role: 'system', content: definition.systemPrompt },
    { role: 'user', content: definition.buildUserMessage(input) },
  ];
  const responseFormat = {
    type: 'json_schema' as const,
    name: definition.name,
    schema: zodToJsonSchema(definition.outputSchema),
  };

  const maxSteps = definition.maxSteps ?? DEFAULT_MAX_STEPS;
  const tracingEvents: AgentEvent[] = [];
  for (let step = 0; step < maxSteps; step++) {
    const response = await llm.chat({
      messages: llmMessageHistory,
      tools: tools.length > 0 ? tools : undefined,
      responseFormat,
    });

    if (response.toolCalls.length === 0) {
      // all tools calls are done, early exit with final response from LLM
      const result = parseFinalOutput(response.content, definition.name, definition.outputSchema);
      return { events: tracingEvents, result };
    }

    llmMessageHistory.push({
      role: 'assistant',
      content: response.content,
      toolCalls: response.toolCalls,
    });

    // run tools, until LLM executes everything it needs
    const toolCallResults = await Promise.all(
      response.toolCalls.map((call) =>
        executeToolCall(call, registry, definition.name),
      ),
    );

    for (const toolCallResult of toolCallResults) {
      tracingEvents.push(...toolCallResult.tracingEvents);
      llmMessageHistory.push(toolCallResult.toolCallResultMessage);
    }
  }

  throw new LLMError(
    `agent ${definition.name} exceeded MAX_STEPS=${maxSteps} without finishing`,
  );
}

function buildLLMTools(
  enabledTools: readonly ToolName[],
  registry: ToolRegistry,
): LLMTool[] {
  return enabledTools.map((name) => {
    const entry = registry[name];
    return {
      name: entry.name,
      description: entry.description,
      parameters: zodToJsonSchema(entry.argsSchema),
    };
  });
}

/**
 * Validates a tool call from the LLM, executes it, and returns its events +
 * tool message. The caller appends them after `Promise.all` settles so the
 * trace stays paired (call → result) even when multiple tools run in parallel.
 */
async function executeToolCall(
  call: LLMToolCall,
  registry: ToolRegistry,
  agentName: string,
): Promise<ToolExecution> {
  const toolName = call.name as ToolName;

  const requestEvent: AgentEvent = {
    type: 'tool_call',
    id: call.id,
    name: toolName,
    args: call.arguments,
    argsLabel: buildArgsLabel(call.arguments as Record<string, unknown>),
  };

  const outcome = await executeTool(call, registry, agentName);

  const resultEvent: AgentEvent = {
    type: 'tool_result',
    id: call.id,
    name: toolName,
    summary: outcome.success ? outcome.summary : `error: ${outcome.error}`,
  };
  const toolCallResultMessage: LLMMessage = {
    role: 'tool',
    content: JSON.stringify(outcome.success ? outcome.result : { error: outcome.error }),
    toolCallId: call.id,
  };

  return { tracingEvents: [requestEvent, resultEvent], toolCallResultMessage };
}

/**
 * Runs the tool and returns either a positive result or failed one, 
 * avoids failing the whole loop if one tool fails
 */
async function executeTool(
  call: LLMToolCall,
  registry: ToolRegistry,
  agentName: string,
): Promise<ToolCallResult> {
  try {
    const toolDefinition = resolveToolForExecution(registry, call.name, agentName);
    const args = parseRawToolCallArgs(toolDefinition, call, agentName);
    const result = await toolDefinition.execute(args);
    return {
      success: true,
      result,
      summary: toolDefinition.summarizeResult(result),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[agent ${agentName}] tool ${call.name} threw:`, err);
    return { success: false, error: message };
  }
}

function resolveToolForExecution(
  registry: ToolRegistry,
  callName: string,
  agentName: string,
): ToolDefinition<unknown, unknown> {
  if (!(callName in registry)) {
    throw new LLMError(`agent ${agentName} requested unknown tool "${callName}"`);
  }
  return registry[callName as ToolName] as unknown as ToolDefinition<unknown, unknown>;
}

function parseRawToolCallArgs(
  toolDefinition: ToolDefinition<unknown, unknown>,
  call: LLMToolCall,
  agentName: string,
): unknown {
  const parsed = toolDefinition.argsSchema.safeParse(call.arguments);
  if (!parsed.success) {
    throw new LLMError(
      `agent ${agentName} called ${call.name} with invalid args: ${parsed.error.message}`,
    );
  }
  return parsed.data;
}

function parseFinalOutput<TResult>(
  content: string,
  agentName: string,
  outputSchema: z.ZodType<TResult>,
): TResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch (err) {
    throw new LLMError(
      `agent ${agentName} returned non-JSON content: ${truncate(content)}`,
      err,
    );
  }
  const validated = outputSchema.safeParse(parsed);
  if (!validated.success) {
    throw new LLMError(
      `agent ${agentName} returned output that did not match schema: ${validated.error.message}`,
    );
  }
  return validated.data as TResult;
}

function buildArgsLabel(args: Record<string, unknown>): string {
  const parts: string[] = [];
  for (const [k, v] of Object.entries(args)) {
    if (v === undefined || v === null || v === '') continue;
    parts.push(`${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`);
  }
  return parts.join(', ');
}