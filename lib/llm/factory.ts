import 'server-only';
import { MockLLMClient } from './MockLLMClient';
import { OpenAIClient } from './OpenAIClient';
import type { LLMClient } from './LLMClient';

let _client: LLMClient | null = null;

export function getLLMClient(): LLMClient {
  if (_client) return _client;
  const key = process.env.OPENAI_API_KEY;
  _client = key
    ? new OpenAIClient({ apiKey: key, model: process.env.OPENAI_MODEL })
    : new MockLLMClient();
  return _client;
}

export function isUsingMockLLM(): boolean {
  return getLLMClient().providerName === 'mock';
}
