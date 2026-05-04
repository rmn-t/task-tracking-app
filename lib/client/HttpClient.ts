import type { ApiErrorBody } from '@/lib/shared/errors';

type RequestOptions = Omit<RequestInit, 'body'> & {
  body?: BodyInit | null;
  /** Value to JSON-encode into the body; sets content-type automatically. */
  json?: unknown;
};

export class HttpClient {
  constructor(protected readonly baseUrl: string = '') {}

  protected async request<T>(path: string, init: RequestOptions = {}): Promise<T> {
    const { json, body, headers, ...rest } = init;
    const hasJson = json !== undefined;

    const res = await fetch(this.baseUrl + path, {
      ...rest,
      body: hasJson ? JSON.stringify(json) : body,
      headers: hasJson
        ? { 'content-type': 'application/json', ...headers }
        : headers,
    });

    if (!res.ok) throw await this.buildError(res);
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }

  private async buildError(res: Response): Promise<Error> {
    const fallback = res.statusText || `HTTP ${res.status}`;
    try {
      const data = (await res.json()) as Partial<ApiErrorBody>;
      return new Error(data.error || fallback);
    } catch {
      return new Error(fallback);
    }
  }
}
