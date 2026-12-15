import { buildOpenApi, buildPostman } from '../services/api-catalog.js';
import { apiCatalog } from '../generated/api-catalog.js';
import crypto from 'crypto';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FastifyPluginAsync } from 'fastify';

type Body = Record<string, any>;

const normalizedEvents = [
  'message.received', 'message.sent', 'message.status', 'message.edited', 'message.deleted',
  'message.reaction', 'message.quoted', 'poll.updated', 'group.invitation', 'contacts.received',
  'sticker.received', 'call.incoming', 'call.outgoing', 'status.incoming', 'status.viewed',
  'connection.update', 'qr.updated', 'account.sync', 'plan.warning',
];

const marketplacePackages = {
  n8n: { file: 'n8n-nodes-gareen-1.0.1.tgz', contentType: 'application/gzip', name: 'n8n Community Node', install: 'Publish this npm package through GitHub Actions with provenance, then install n8n-nodes-gareen as a community node.' },
  zapier: { file: 'gareen-zapier-app-1.0.0.zip', contentType: 'application/zip', name: 'Zapier CLI App', install: 'Extract the package, run npm install, then deploy it with the Zapier Platform CLI.' },
  make: { file: 'gareen-make-app-1.0.0.zip', contentType: 'application/zip', name: 'Make Custom App', install: 'Create a Make custom app and copy the supplied connection and module definitions into its web editor.' },
  woocommerce: { file: 'gareen-engine-woocommerce-1.0.0.zip', contentType: 'application/zip', name: 'WooCommerce Plugin', install: 'Upload the ZIP from WordPress Plugins > Add New > Upload Plugin.' },
} as const;

function marketplaceDirectory() {
  return process.env.GAREEN_MARKETPLACE_DIR || fileURLToPath(new URL('../../../../marketplace/packages/', import.meta.url));
}

function sdkTemplate(language: string, baseUrl: string) {
  if (language === 'node') return `export class GareenClient {\n  constructor(private apiKey: string, private baseUrl = '${baseUrl}') {}\n  async request(path: string, init: RequestInit = {}) {\n    const response = await fetch(this.baseUrl + path, { ...init, headers: { 'content-type': 'application/json', 'x-api-key': this.apiKey, ...(init.headers || {}) } });\n    if (!response.ok) throw new Error(await response.text());\n    return response.json();\n  }\n  send(instanceId: string, to: string, content: string) { return this.request('/api/v1/instances/' + instanceId + '/messages/text', { method: 'POST', body: JSON.stringify({ to, text: content }) }); }\n}\n`;
  if (language === 'python') return `import requests\n\nclass GareenClient:\n    def __init__(self, api_key, base_url='${baseUrl}'):\n        self.base_url = base_url.rstrip('/')\n        self.headers = {'x-api-key': api_key, 'content-type': 'application/json'}\n    def request(self, method, path, **kwargs):\n        response = requests.request(method, self.base_url + path, headers=self.headers, timeout=30, **kwargs)\n        response.raise_for_status()\n        return response.json()\n    def send(self, instance_id, to, content):\n        return self.request('POST', f'/api/v1/instances/{instance_id}/messages/text', json={'to': to, 'text': content})\n`;
  if (language === 'php' || language === 'laravel') return `<?php\nfinal class GareenClient {\n  public function __construct(private string $apiKey, private string $baseUrl = '${baseUrl}') {}\n  public function request(string $method, string $path, array $body = []): array {\n    $ch = curl_init(rtrim($this->baseUrl, '/') . $path);\n    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_CUSTOMREQUEST => $method, CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'x-api-key: ' . $this->apiKey], CURLOPT_POSTFIELDS => json_encode($body), CURLOPT_TIMEOUT => 30]);\n    $raw = curl_exec($ch); if ($raw === false) throw new RuntimeException(curl_error($ch));\n    $status = curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch); if ($status >= 400) throw new RuntimeException($raw); return json_decode($raw, true);\n  }\n  public function send(string $instanceId, string $to, string $content): array { return $this->request('POST', "/api/v1/instances/$instanceId/messages/text", ['to' => $to, 'text' => $content]); }\n}\n`;
  return null;
}

export const developerRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticateAny);
  fastify.get('/catalog', async () => ({ success: true, data: apiCatalog }));

  fastify.get('/instances/:instanceId/events', async (request, reply) => {
    const { instanceId } = request.params as Body; const query = request.query as Body;
    if (!await fastify.prisma.instance.findFirst({ where: { id: instanceId, userId: request.user.id } })) return reply.code(404).send({ success: false });
    const events = await fastify.prisma.eventJournal.findMany({ where: { instanceId, ...(query.type ? { eventType: String(query.type) } : {}), ...(query.before ? { occurredAt: { lt: new Date(query.before) } } : {}) }, orderBy: { occurredAt: 'desc' }, take: Math.min(Number(query.limit || 250), 1000) });
    return { success: true, data: events, meta: { supportedEvents: normalizedEvents } };
  });

  fastify.post('/instances/:instanceId/events/simulate', async (request, reply) => {
    const { instanceId } = request.params as Body; const body = request.body as Body;
    const instance = await fastify.prisma.instance.findFirst({ where: { id: instanceId, userId: request.user.id } });
    if (!instance) return reply.code(404).send({ success: false });
    if (!normalizedEvents.includes(String(body.event))) return reply.code(400).send({ success: false, error: { code: 'INVALID_EVENT', message: 'Unsupported normalized event type' } });
    const timestamp = new Date().toISOString(); const payload = body.data || {};
    const event = await fastify.prisma.eventJournal.create({ data: { instanceId, eventType: String(body.event), correlationId: body.correlationId || crypto.randomUUID(), payload, source: 'SIMULATOR' } });
    await fastify.redis.publish('instance:events', JSON.stringify({ instanceId, event: body.event, data: payload }));
    if (instance.webhookUrl) await fastify.queues.inbound.add(`simulated:${event.id}`, { instanceId, event: body.event, data: payload, webhookUrl: instance.webhookUrl, webhookSecret: instance.webhookSecret || undefined, retryCount: 0, maxRetries: 5, timestamp }, { jobId: `simulated:${event.id}` });
    return reply.code(202).send({ success: true, data: event });
  });

  fastify.post('/webhook-signature/debug', async (request) => {
    const body = request.body as Body; const serialized = typeof body.payload === 'string' ? body.payload : JSON.stringify(body.payload || {});
    const digest = crypto.createHmac('sha256', String(body.secret || '')).update(serialized).digest('hex');
    const expected = `sha256=${digest}`; const supplied = String(body.signature || '');
    const valid = supplied.length === expected.length && crypto.timingSafeEqual(Buffer.from(supplied), Buffer.from(expected));
    return { success: true, data: { valid, expectedSignature: expected, serializedPayload: serialized } };
  });

  fastify.get('/openapi.json', async request => buildOpenApi(new URL(request.url, request.protocol + '://' + request.host).origin));

  fastify.get('/postman-collection.json', async request => buildPostman(new URL(request.url, request.protocol + '://' + request.host).origin));

  fastify.get('/sdk/:language', async (request, reply) => {
    const { language } = request.params as Body; const code = sdkTemplate(String(language).toLowerCase(), `${request.protocol}://${request.host}`);
    if (!code) return reply.code(404).send({ success: false, error: { code: 'SDK_NOT_FOUND', message: 'Available SDKs: node, python, php, laravel' } });
    const extension = language === 'node' ? 'ts' : language === 'python' ? 'py' : 'php';
    return reply.type('text/plain').header('Content-Disposition', `attachment; filename="gareen-client.${extension}"`).send(code);
  });

  fastify.get('/integration-packages', async () => ({
    success: true,
    data: Object.entries(marketplacePackages).map(([id, item]) => {
      const path = resolve(marketplaceDirectory(), item.file);
      return {
        id,
        name: item.name,
        fileName: item.file,
        install: item.install,
        available: existsSync(path),
        size: existsSync(path) ? statSync(path).size : null,
        downloadPath: `/api/v1/developer/integration-packages/${id}/download`,
      };
    }),
  }));

  fastify.get('/integration-packages/:packageId/download', async (request, reply) => {
    const { packageId } = request.params as { packageId: string };
    const item = marketplacePackages[packageId as keyof typeof marketplacePackages];
    if (!item) return reply.code(404).send({ success: false, error: { code: 'PACKAGE_NOT_FOUND', message: 'Integration package not found' } });
    const path = resolve(marketplaceDirectory(), item.file);
    if (!existsSync(path)) return reply.code(404).send({ success: false, error: { code: 'PACKAGE_UNAVAILABLE', message: 'Integration package has not been built on this server' } });
    return reply
      .type(item.contentType)
      .header('Content-Disposition', `attachment; filename="${item.file}"`)
      .header('Content-Length', String(statSync(path).size))
      .send(createReadStream(path));
  });
};
