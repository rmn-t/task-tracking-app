import { z } from 'zod';

/**
 * Simple wrapper to use zod schemas in OpenAI requests, applies fix to formatting issues
 */
export function zodToJsonSchema(schema: z.ZodType): Record<string, unknown> {
  const raw = z.toJSONSchema(schema) as Record<string, unknown>;
  return rewriteOneOf(raw) as Record<string, unknown>;
}

function rewriteOneOf(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(rewriteOneOf);
  if (node && typeof node === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      const key = k === 'oneOf' ? 'anyOf' : k;
      out[key] = rewriteOneOf(v);
    }
    return out;
  }
  return node;
}
