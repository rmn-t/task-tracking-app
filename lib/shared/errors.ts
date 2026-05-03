import { ZodError } from 'zod';

export class AppError extends Error {
  constructor(message: string, public readonly cause?: unknown) {
    super(message);
    this.name = this.constructor.name;
  }
}

export class NotFoundError extends AppError {}
export class ValidationError extends AppError {}
export class LLMError extends AppError {}

export function toHttpStatus(err: unknown): number {
  if (err instanceof NotFoundError) return 404;
  if (err instanceof ValidationError) return 400;
  if (err instanceof ZodError) return 400;
  if (err instanceof LLMError) return 502;
  return 500;
}

export type ApiErrorBody = {
  error: string;
  requestId: string;
};
