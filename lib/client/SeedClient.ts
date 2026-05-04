import { HttpClient } from './HttpClient';

export class SeedClient extends HttpClient {
  reset = () => this.request<{ inserted: number }>('/seed', { method: 'POST' });
}
