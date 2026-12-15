export interface GareenClientOptions { apiKey: string; baseUrl?: string }

export class GareenClient {
  private readonly baseUrl: string;
  constructor(private readonly options: GareenClientOptions) { this.baseUrl = (options.baseUrl || 'http://localhost:3001').replace(/\/$/, ''); }
  async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, { ...init, headers: { 'content-type': 'application/json', 'x-api-key': this.options.apiKey, ...(init.headers || {}) } });
    if (!response.ok) throw new Error(`Gareen API ${response.status}: ${await response.text()}`);
    return response.json() as Promise<T>;
  }
  sendText(instanceId: string, to: string, content: string) { return this.request(`/api/v1/instances/${instanceId}/messages/text`, { method: 'POST', body: JSON.stringify({ to, content }) }); }
  queue(instanceId: string) { return this.request(`/api/v1/operations/instances/${instanceId}/queue`); }
  calls(instanceId: string) { return this.request(`/api/v1/operations/instances/${instanceId}/calls`); }
  sync(instanceId: string) { return this.request(`/api/v1/operations/instances/${instanceId}/sync`, { method: 'POST', body: '{}' }); }
}
