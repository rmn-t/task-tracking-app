import OpenAI from 'openai';
import type { ResponseInputItem } from 'openai/resources/responses/responses';
import { LLMError } from '@/lib/shared/errors';
import type {
  LLMChatOptions,
  LLMChatResult,
  LLMClient,
  LLMMessage,
  LLMTool,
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
    this.client = new OpenAI({ apiKey: opts.apiKey, timeout: 60_000 });
    this.model = opts.model ?? process.env.OPENAI_MODEL ?? 'gpt-5.4-nano';
  }

  async chat(opts: LLMChatOptions): Promise<LLMChatResult> {
    try {
      const response = await this.client.responses.create({
        model: this.model,
        input: opts.messages.flatMap(toResponseInputItems),
        tools: toResponseTools(opts.tools),
        text: toResponseFormat(opts.responseFormat),
        max_output_tokens: opts.maxTokens,
      });

      return {
        content: extractTextFromOutput(response.output),
        toolCalls: extractToolCalls(response.output),
      };
    } catch (err) {
      if (err instanceof LLMError) throw err;
      console.error('[openai] request failed:', err);
      throw new LLMError(mapOpenAIError(err), err);
    }
  }
}

// Convenience function for actually returning user friendly messages to UI
function mapOpenAIError(err: unknown): string {
  const e = err as { status?: number; code?: string; name?: string } | null;
  if (!e) return 'OpenAI request failed';
  const status = e.status;
  if (status === 401 || status === 403) return 'OpenAI rejected the API key - check OPENAI_API_KEY in .env.local';
  if (status === 429) return 'OpenAI is rate-limiting requests - try again in a moment';
  if (typeof status === 'number' && status >= 500) {
    return 'OpenAI is unavailable - try again in a moment';
  }
  const errorName = e.name;
  if (errorName === 'APIConnectionTimeoutError' || e.code === 'ETIMEDOUT') {
    return 'OpenAI timed out after 60s - the model may be overloaded';
  }
  if (errorName === 'APIConnectionError') {
    return 'Could not reach OpenAI - check your network';
  }
  return 'OpenAI request failed';
}

function toResponseInputItems(message: LLMMessage): ResponseInputItem[] {
  switch (message.role) {
    case 'system':
    case 'user':
      return [{ type: 'message', role: message.role, content: message.content }];
    case 'assistant': {
      const items: ResponseInputItem[] = [];
      if (message.content) {
        items.push({ type: 'message', role: 'assistant', content: message.content });
      }
      if (message.toolCalls) {
        for (const c of message.toolCalls) {
          items.push({
            type: 'function_call',
            call_id: c.id,
            name: c.name,
            arguments: JSON.stringify(c.arguments),
          });
        }
      }
      return items;
    }
    case 'tool':
      return [{
        type: 'function_call_output',
        call_id: message.toolCallId ?? '',
        output: message.content,
      }];
  }
}

function toResponseTools(tools: LLMTool[] | undefined) {
  return tools?.map((t) => ({
    type: 'function' as const,
    name: t.name,
    description: t.description,
    parameters: t.parameters,
    strict: false,
  }));
}

function toResponseFormat(rf: LLMChatOptions['responseFormat']) {
  if (!rf) return undefined;
  return {
    format: {
      type: 'json_schema' as const,
      name: rf.name,
      schema: rf.schema,
      strict: true,
    },
  };
}

function extractTextFromOutput(output: OpenAI.Responses.Response['output']): string {
  let text = '';
  for (const item of output) {
    if (item.type !== 'message' || item.role !== 'assistant') continue;
    for (const part of item.content) {
      if (part.type === 'output_text') text += part.text;
    }
  }
  return text;
}

function extractToolCalls(output: OpenAI.Responses.Response['output']): LLMToolCall[] {
  const calls: LLMToolCall[] = [];
  for (const item of output) {
    if (item.type !== 'function_call') continue;
    calls.push({
      id: item.call_id,
      name: item.name,
      arguments: safeParseJson(item.arguments),
    });
  }
  return calls;
}

function safeParseJson(s: string): Record<string, unknown> {
  try {
    return JSON.parse(s) as Record<string, unknown>;
  } catch (err) {
    console.warn('[openai] tool-call arguments were not valid JSON:', s, err);
    return {};
  }
}
