import { NotFoundError, ValidationError } from '@/lib/errors';

// todo: rework later, temp file

export type ActionResult<T> = { ok: true; data: T } | { ok: false, error: string; code: 'not_found' | 'validation' | 'internal' };

export function ok<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

export function fail(err: unknown): ActionResult<never> {
  if (err instanceof NotFoundError) return { ok: false, error: err.message, code: 'not_found' };
  if (err instanceof ValidationError) return { ok: false, error: err.message, code: 'validation' };
  const msg = err instanceof Error ? err.message : 'Unknown error';
  console.error('[action error]', err);
  return { ok: false, error: msg, code: 'internal' };
}
