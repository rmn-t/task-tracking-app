import { z } from 'zod';

/**
 * Thin wrapper around Zod 4's native `z.toJSONSchema()`.
 *
 * Post-processing: recursively rewrites `oneOf` → `anyOf`. OpenAI's strict
 * `response_format: json_schema` rejects `oneOf` anywhere in the schema
 * (even nested), but accepts `anyOf`. Zod emits `oneOf` for
 * `z.discriminatedUnion` — without this rewrite, any discriminated-union
 * output schema produces a 400 from OpenAI.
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
