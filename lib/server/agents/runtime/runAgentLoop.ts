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

const DEFAULT_MAX_STEPS = 10;

export interface RunAgentLoopOptions<TInput, TResult> {
  llm: LLMClient;
  registry: ToolRegistry;
  definition: AgentDefinition<TInput, TResult>;
  input: TInput;
}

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
  const max = definition.maxSteps ?? DEFAULT_MAX_STEPS;
  const events: AgentEvent<TResult>[] = [];

  for (let step = 0; step < max; step++) {
    const response = await llm.chat({
      messages,
      tools: tools.length > 0 ? tools : undefined,
      responseFormat,
    });

    if (response.toolCalls.length > 0) {
      messages.push({
        role: 'assistant',
        content: response.content,
        toolCalls: response.toolCalls,
      });
      for (const call of response.toolCalls) {
        await executeToolCallInto(call, registry, definition.name, events, messages);
      }
      // run tools, until LLM executes everything it needs
      continue;
    }

    const result = parseFinalOutput(response.content, definition.name, definition.outputSchema);
    events.push({ type: 'final', result });
    return { events, result, transcript: messages };
  }

  throw new LLMError(
    `agent ${definition.name} exceeded MAX_STEPS=${max} without finishing`,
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
 * Validates a tool call from the LLM, executes it, and appends the resulting
 * events and tool message in place. Mutates `events` and `messages`.
 */
async function executeToolCallInto<TResult>(
  call: LLMToolCall,
  registry: ToolRegistry,
  agentName: string,
  events: AgentEvent<TResult>[],
  messages: LLMMessage[],
): Promise<void> {
  const toolDefinition = resolveToolForExecution(registry, call.name, agentName);
  const args = parseRawToolCallArgs(toolDefinition, call, agentName);

  events.push({
    type: 'tool_call',
    id: call.id,
    name: call.name as ToolName,
    args,
    argsLabel: buildArgsLabel(args as Record<string, unknown>),
  });

  const result = await toolDefinition.execute(args);
  events.push({
    type: 'tool_result',
    id: call.id,
    name: call.name as ToolName,
    summary: toolDefinition.summarizeResult(result),
  });

  messages.push({
    role: 'tool',
    content: JSON.stringify(result),
    toolCallId: call.id,
  });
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