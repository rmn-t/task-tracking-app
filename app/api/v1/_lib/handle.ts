import 'server-only';
import { ZodError } from 'zod';
import { toHttpStatus } from '@/lib/shared/errors';

type Handler<C> = (req: Request, ctx: C) => Promise<unknown>;

/**
 * Centralized handling for API routes
 */
export function handle<C = unknown>(fn: Handler<C>) {
  return async (req: Request, ctx: C): Promise<Response> => {
    try {
      const result = await fn(req, ctx);
      if (result instanceof Response) return result;
      return Response.json(result);
    } catch (err) {
      console.error('[api]', err);
      const status = toHttpStatus(err);
      if (err instanceof ZodError) {
        return Response.json(
          {
            error: 'Invalid request',
            issues: err.issues.map((i) => ({
              path: i.path.join('.'),
              message: i.message,
            })),
          },
          { status },
        );
      }
      const message = err instanceof Error ? err.message : 'Unknown error';
      return Response.json({ error: message }, { status });
    }
  };
}
