export type LLMRole = 'system' | 'user' | 'assistant' | 'tool';

export interface LLMMessage {
  role: LLMRole;
  content: string;
  /** Set on `tool` role messages — references the assistant's tool call by id. */
  toolCallId?: string;
  /** Set on `assistant` role messages that issued tool calls (no content in that case). */
  toolCalls?: LLMToolCall[];
}

export interface LLMTool {
  name: string;
  description: string;
  parameters: Record<string, unknown>; // JSON Schema
}

export interface LLMToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface LLMChatOptions {
  messages: LLMMessage[];
  tools?: LLMTool[];
  /** When set, the model is forced to return JSON matching this schema. */
  responseFormat?: { type: 'json_schema'; schema: Record<string, unknown>; name: string };
  temperature?: number;
  maxTokens?: number;
}

export interface LLMChatResult {
  content: string;
  toolCalls: LLMToolCall[];
}

export interface LLMClient {
  chat(opts: LLMChatOptions): Promise<LLMChatResult>;
  /** Identifies the implementation — `'openai'`, `'mock'`, etc. Used by AGENT_LOG. */
  readonly providerName: string;
}
