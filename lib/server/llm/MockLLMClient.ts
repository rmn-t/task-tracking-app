import { LLMError } from '@/lib/shared/errors';
import type { LLMChatOptions, LLMChatResult, LLMClient } from './LLMClient';

/**
 * Used when `OPENAI_API_KEY` is absent. The app boots, the board is fully usable,
 * but any agent invocation throws so the UI can surface a clear "set the key" hint.
 */
export class MockLLMClient implements LLMClient {
  readonly providerName = 'mock';

  async chat(_opts: LLMChatOptions): Promise<LLMChatResult> {
    throw new LLMError(
      'OPENAI_API_KEY is not set. Add it to .env.local to enable AI features.',
    );
  }
}
