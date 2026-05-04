import 'server-only';
import { ZodError } from 'zod';
import {
  AppError,
  toHttpStatus,
  type ApiErrorBody,
} from '@/lib/shared/errors';

type Handler<C> = (req: Request, ctx: C) => Promise<unknown>;

/**
 * Centralized handling for API routes
 */
export function handle<C = unknown>(fn: Handler<C>) {
  return async (req: Request, ctx: C): Promise<Response> => {
    const requestId = crypto.randomUUID();
    try {
      const result = await fn(req, ctx);
      if (result instanceof Response) return result;
      return Response.json(result);
    } catch (err) {
      console.error('[api]', requestId, err);
      const body: ApiErrorBody = { error: toErrorMessage(err), requestId };
      return Response.json(body, { status: toHttpStatus(err) });
    }
  };
}

function toErrorMessage(err: unknown): string {
  if (err instanceof ZodError) {
    const details = err.issues
      .map((i) => {
        const path = i.path.join('.');
        return path ? `${path}: ${i.message}` : i.message;
      })
      .join('; ');
    return details ? `Invalid request - ${details}` : 'Invalid request';
  }
  if (err instanceof AppError) return err.message;
  return 'Internal error';
}
