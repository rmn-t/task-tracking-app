import { z } from 'zod';

/**
 * Thin wrapper around Zod 4's native `z.toJSONSchema()`.
 * Kept as a named function so call sites stay stable if we ever need to
 * post-process the schema (e.g. force every key into `required` for
 * OpenAI strict mode).
 */
export function zodToJsonSchema(schema: z.ZodType): Record<string, unknown> {
  return z.toJSONSchema(schema) as Record<string, unknown>;
}
