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

/** Main logic for running the agent loop. Decided not to split into smaller pieces */
export async function runAgentLoop<TInput, TResult>(
  opts: RunAgentLoopOptions<TInput, TResult>,
): Promise<AgentLoopResult<TResult>> {
  const { llm, registry, definition, input } = opts;

  const tools = buildLLMTools(definition.enabledTools, registry);
  const messages: LLMMessage[] = [
    { role: 'system', content: definition.systemPrompt },
    { role: 'user', content: definition.buildUserMessage(input) },
  ];
  const responseFormat = {
    type: 'json_schema' as const,
    name: definition.name,
    schema: zodToJsonSchema(definition.outputSchema),
  };

  const maxSteps = definition.maxSteps ?? DEFAULT_MAX_STEPS;
  const collectedEvents: AgentEvent<TResult>[] = [];
  for (let step = 0; step < maxSteps; step++) {
    const response = await llm.chat({
      messages,
      tools: tools.length > 0 ? tools : undefined,
      responseFormat,
    });

    if (response.toolCalls.length === 0) {
      const result = parseFinalOutput(response.content, definition.name, definition.outputSchema);
      collectedEvents.push({ type: 'final', result });
      return { events: collectedEvents, result };
    }

    messages.push({
      role: 'assistant',
      content: response.content,
      toolCalls: response.toolCalls,
    });

    const executions = await Promise.all(
      response.toolCalls.map((call) =>
        executeToolCall<TResult>(call, registry, definition.name),
      ),
    );

    // run tools, until LLM executes everything it needs
    for (const exec of executions) {
      collectedEvents.push(exec.callEvent, exec.resultEvent);
      messages.push(exec.toolMessage);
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

interface ToolExecution<TResult> {
  callEvent: AgentEvent<TResult>;
  resultEvent: AgentEvent<TResult>;
  toolMessage: LLMMessage;
}

/**
 * Validates a tool call from the LLM, executes it, and returns its events +
 * tool message. The caller appends them after `Promise.all` settles so the
 * trace stays paired (call → result) even when multiple tools run in parallel.
 */
async function executeToolCall<TResult>(
  call: LLMToolCall,
  registry: ToolRegistry,
  agentName: string,
): Promise<ToolExecution<TResult>> {
  const toolDefinition = resolveToolForExecution(registry, call.name, agentName);
  const args = parseRawToolCallArgs(toolDefinition, call, agentName);

  const callEvent: AgentEvent<TResult> = {
    type: 'tool_call',
    id: call.id,
    name: call.name as ToolName,
    args,
    argsLabel: buildArgsLabel(args as Record<string, unknown>),
  };

  const result = await toolDefinition.execute(args);
  const resultEvent: AgentEvent<TResult> = {
    type: 'tool_result',
    id: call.id,
    name: call.name as ToolName,
    summary: toolDefinition.summarizeResult(result),
  };

  const toolMessage: LLMMessage = {
    role: 'tool',
    content: JSON.stringify(result),
    toolCallId: call.id,
  };

  return { callEvent, resultEvent, toolMessage };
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