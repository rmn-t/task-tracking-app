import OpenAI from 'openai';
import { LLMError } from '@/lib/shared/errors';
import type {
  LLMChatOptions,
  LLMChatResult,
  LLMClient,
  LLMMessage,
  LLMToolCall,
} from './LLMClient';

export interface OpenAIClientOptions {
  apiKey: string;
  model?: string;
}

export class OpenAIClient implements LLMClient {
  readonly providerName = 'openai';
  private readonly client: OpenAI;
  private readonly model: string;

  constructor(opts: OpenAIClientOptions) {
    this.client = new OpenAI({ apiKey: opts.apiKey });
    this.model = opts.model ?? process.env.OPENAI_MODEL ?? 'gpt-5.4-nano';
  }

  async chat(opts: LLMChatOptions): Promise<LLMChatResult> {
    try {
      const response = await this.client.chat.completions.create({
        model: this.model,
        messages: opts.messages.map(toOpenAIMessage),
        tools: opts.tools?.map((t) => ({
          type: 'function',
          function: { name: t.name, description: t.description, parameters: t.parameters },
        })),
        response_format: opts.responseFormat
          ? {
              type: 'json_schema',
              json_schema: {
                name: opts.responseFormat.name,
                schema: opts.responseFormat.schema,
                strict: true,
              },
            }
          : undefined,
        temperature: opts.temperature ?? 0.2,
        max_tokens: opts.maxTokens,
      });

      const choice = response.choices[0];
      if (!choice) throw new LLMError('OpenAI returned no choices');

      const toolCalls: LLMToolCall[] = (choice.message.tool_calls ?? []).flatMap((tc) =>
        tc.type === 'function'
          ? [
              {
                id: tc.id,
                name: tc.function.name,
                arguments: safeParseJson(tc.function.arguments),
              },
            ]
          : [],
      );

      return {
        content: choice.message.content ?? '',
        toolCalls,
      };
    } catch (err) {
      if (err instanceof LLMError) throw err;
      throw new LLMError('OpenAI request failed', err);
    }
  }
}

function toOpenAIMessage(m: LLMMessage) {
  if (m.role === 'tool') {
    return { role: 'tool' as const, content: m.content, tool_call_id: m.toolCallId ?? '' };
  }
  if (m.role === 'assistant' && m.toolCalls && m.toolCalls.length > 0) {
    return {
      role: 'assistant' as const,
      content: m.content || null,
      tool_calls: m.toolCalls.map((c) => ({
        id: c.id,
        type: 'function' as const,
        function: { name: c.name, arguments: JSON.stringify(c.arguments) },
      })),
    };
  }
  return { role: m.role, content: m.content };
}

function safeParseJson(s: string): Record<string, unknown> {
  try {
    return JSON.parse(s) as Record<string, unknown>;
  } catch {
    return {};
  }
}
