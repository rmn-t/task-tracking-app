import { LLMError } from '@/lib/errors';
import type { LLMClient, LLMMessage, LLMTool } from '@/lib/llm/LLMClient';
import { zodToJsonSchema } from './zodToJsonSchema';
import type { ToolRegistry } from './toolRegistry';
import type {
  AgentDefinition,
  AgentEvent,
  AgentLoopResult,
  ToolName,
} from './types';

const DEFAULT_MAX_STEPS = 8;

export interface RunAgentLoopOptions<TInput, TResult> {
  llm: LLMClient;
  registry: ToolRegistry;
  definition: AgentDefinition<TInput, TResult>;
  input: TInput;
  /** Optional live-event hook — same array also returned at the end. */
  onEvent?: (event: AgentEvent<TResult>) => void;
}

export async function runAgentLoop<TInput, TResult>(
  opts: RunAgentLoopOptions<TInput, TResult>,
): Promise<AgentLoopResult<TResult>> {
  const { llm, registry, definition, input, onEvent } = opts;
  const events: AgentEvent<TResult>[] = [];
  const emit = (e: AgentEvent<TResult>) => {
    events.push(e);
    onEvent?.(e);
  };

  const tools: LLMTool[] = definition.tools.map((name) => {
    const entry = registry[name];
    return {
      name: entry.definition.name,
      description: entry.definition.description,
      parameters: zodToJsonSchema(entry.definition.argsSchema),
    };
  });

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

  for (let step = 0; step < max; step++) {
    const r = await llm.chat({
      messages,
      tools: tools.length > 0 ? tools : undefined,
      responseFormat,
    });

    if (r.toolCalls.length > 0) {
      messages.push({
        role: 'assistant',
        content: r.content,
        toolCalls: r.toolCalls,
      });

      for (const call of r.toolCalls) {
        const entry = registry[call.name as ToolName];
        if (!entry) {
          throw new LLMError(
            `agent ${definition.name} requested unknown tool "${call.name}"`,
          );
        }
        const parsed = entry.definition.argsSchema.safeParse(call.arguments);
        if (!parsed.success) {
          throw new LLMError(
            `agent ${definition.name} called ${call.name} with invalid args: ${parsed.error.message}`,
          );
        }
        const argsLabel = formatArgs(parsed.data as Record<string, unknown>);
        emit({
          type: 'tool_call',
          id: call.id,
          name: call.name as ToolName,
          args: parsed.data,
          argsLabel,
        });

        const result = await entry.executor(parsed.data);
        const summary = entry.definition.summarize(result);
        emit({
          type: 'tool_result',
          id: call.id,
          name: call.name as ToolName,
          summary,
        });

        messages.push({
          role: 'tool',
          content: JSON.stringify(result),
          toolCallId: call.id,
        });
      }
      continue;
    }

    let parsedResult: unknown;
    try {
      parsedResult = JSON.parse(r.content);
    } catch (err) {
      throw new LLMError(
        `agent ${definition.name} returned non-JSON content: ${truncate(r.content)}`,
        err,
      );
    }
    const validated = definition.outputSchema.safeParse(parsedResult);
    if (!validated.success) {
      throw new LLMError(
        `agent ${definition.name} returned output that did not match schema: ${validated.error.message}`,
      );
    }
    const final = validated.data as TResult;
    emit({ type: 'final', result: final });
    return { events, result: final, transcript: messages };
  }

  throw new LLMError(
    `agent ${definition.name} exceeded MAX_STEPS=${max} without committing`,
  );
}

function formatArgs(args: Record<string, unknown>): string {
  const parts: string[] = [];
  for (const [k, v] of Object.entries(args)) {
    if (v === undefined || v === null || v === '') continue;
    parts.push(`${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`);
  }
  return parts.length === 0 ? '∅' : parts.join(', ');
}

function truncate(s: string, max = 200): string {
  return s.length > max ? `${s.slice(0, max)}…` : s;
}
