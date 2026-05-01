import type { LLMChatOptions, LLMChatResult, LLMClient } from './LLMClient';

/**
 * Deterministic stub used when OPENAI_API_KEY is absent.
 * Each agent registers its own mock handler keyed by a recognizable substring
 * in the system prompt; the rest of the demo runs offline.
 */
export class MockLLMClient implements LLMClient {
  readonly providerName = 'mock';
  private readonly handlers = new Map<string, (opts: LLMChatOptions) => LLMChatResult>();

  register(systemPromptMarker: string, handler: (opts: LLMChatOptions) => LLMChatResult): void {
    this.handlers.set(systemPromptMarker, handler);
  }

  async chat(opts: LLMChatOptions): Promise<LLMChatResult> {
    const sys = opts.messages.find((m) => m.role === 'system')?.content ?? '';
    for (const [marker, handler] of this.handlers) {
      if (sys.includes(marker)) return handler(opts);
    }
    return {
      content: '[mock] no handler registered for this prompt; set OPENAI_API_KEY for real output.',
      toolCalls: [],
    };
  }
}
