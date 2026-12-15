import { FastifyPluginAsync } from 'fastify';
import crypto from 'crypto';
import { config } from '../config/index.js';

type Body = Record<string, any>;
const success = (data: unknown) => ({ success: true, data });
const cleanPhone = (value: unknown) => String(value || '').replace(/\D/g, '');

function encrypt(value: string): string {
  const key = crypto.createHash('sha256').update(config.encryptionKey).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return `${iv.toString('hex')}:${cipher.getAuthTag().toString('hex')}:${encrypted.toString('hex')}`;
}

function decrypt(value: string): string {
  const [ivHex, tagHex, encryptedHex] = value.split(':');
  const key = crypto.createHash('sha256').update(config.encryptionKey).digest();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  return decipher.update(encryptedHex, 'hex', 'utf8') + decipher.final('utf8');
}

function validateUrl(value: string): URL {
  const url = new URL(value);
  if (!['https:', ...(config.env === 'production' ? [] : ['http:'])].includes(url.protocol)) throw new Error('Integration URL must use HTTPS');
  const host = url.hostname.toLowerCase();
  if (config.env === 'production' && (host === 'localhost' || host === '127.0.0.1' || host === '::1' || /^10\.|^192\.168\.|^169\.254\.|^172\.(1[6-9]|2\d|3[01])\./.test(host))) throw new Error('Private network URLs are disabled in production');
  return url;
}

function getPath(object: any, path: string | undefined): unknown {
  if (!path) return undefined;
  return path.split('.').reduce((value, key) => value?.[key], object);
}

function flatten(object: any, prefix = '', result: Record<string, unknown> = {}) {
  if (object && typeof object === 'object' && !Array.isArray(object)) {
    for (const [key, value] of Object.entries(object)) flatten(value, prefix ? `${prefix}.${key}` : key, result);
  } else if (prefix) result[prefix] = object;
  return result;
}

function render(template: string, payload: any): string {
  const values = { ...flatten(payload), ...payload };
  return template.replace(/{{\s*([\w.-]+)\s*}}/g, (_match, key) => String(values[key] ?? ''));
}

function publicWebhookPath(id: string, token?: string) {
  return `/api/v1/crm/integrations/hooks/${id}${token ? `?token=${encodeURIComponent(token)}` : ''}`;
}

export const integrationsRoutes: FastifyPluginAsync = async (fastify) => {
  const dashboard = { preHandler: [fastify.authenticateAny] };

  fastify.get('/integrations/catalog', dashboard, async () => success([
    { provider: 'N8N', name: 'n8n', mode: 'Community node', packageId: 'n8n', downloadPath: '/api/v1/developer/integration-packages/n8n/download', help: 'Install the Gareen community node for actions and webhook triggers.' },
    { provider: 'MAKE', name: 'Make', mode: 'Custom app', packageId: 'make', downloadPath: '/api/v1/developer/integration-packages/make/download', help: 'Import the Gareen custom app with message, health and event modules.' },
    { provider: 'ZAPIER', name: 'Zapier', mode: 'CLI app', packageId: 'zapier', downloadPath: '/api/v1/developer/integration-packages/zapier/download', help: 'Deploy the Gareen Zapier CLI app for message actions and event triggers.' },
    { provider: 'GOOGLE_SHEETS', name: 'Google Sheets', mode: 'Apps Script', help: 'Deploy an Apps Script web app; every event is sent as a row-shaped payload.' },
    { provider: 'GOHIGHLEVEL', name: 'GoHighLevel', mode: 'Workflow webhook', help: 'Connect a workflow webhook URL and use the inbound hook to sync contacts or send messages.' },
    { provider: 'BITRIX24', name: 'Bitrix24', mode: 'REST webhook', help: 'Use an inbound REST/webhook endpoint for CRM activity.' },
    { provider: 'SLACK', name: 'Slack', mode: 'Incoming webhook', help: 'Message and campaign events are formatted as Slack notifications.' },
    { provider: 'ROCKETCHAT', name: 'Rocket.Chat', mode: 'Incoming webhook', help: 'Message and campaign events are formatted for Rocket.Chat.' },
    { provider: 'WOOCOMMERCE', name: 'WooCommerce', mode: 'WordPress plugin', packageId: 'woocommerce', downloadPath: '/api/v1/developer/integration-packages/woocommerce/download', help: 'Install the Gareen plugin and send WhatsApp notifications when order status changes.' },
    { provider: 'SHOPIFY', name: 'Shopify', mode: 'Order webhook', help: 'Use the generated inbound URL to turn order events into WhatsApp notifications.' },
    { provider: 'CUSTOM', name: 'Custom webhook', mode: 'Webhook', help: 'Send or receive the standard Gareen integration event envelope.' },
  ]));

  fastify.get('/integrations', dashboard, async (request) => success(await fastify.prisma.integration.findMany({
    where: { userId: request.user.id },
    include: { instance: { select: { id: true, name: true } }, deliveries: { orderBy: { createdAt: 'desc' }, take: 5 } },
    orderBy: { createdAt: 'desc' },
  })));

  fastify.post('/integrations', dashboard, async (request, reply) => {
    const body = request.body as Body;
    if (body.instanceId && !await fastify.prisma.instance.findFirst({ where: { id: body.instanceId, userId: request.user.id } })) return reply.code(404).send({ success: false, error: { code: 'INSTANCE_NOT_FOUND', message: 'Instance not found' } });
    if (body.outboundUrl) try { validateUrl(String(body.outboundUrl)); } catch (error) { return reply.code(400).send({ success: false, error: { code: 'INVALID_URL', message: error instanceof Error ? error.message : 'Invalid URL' } }); }
    const webhookToken = crypto.randomBytes(32).toString('base64url');
    const integration = await fastify.prisma.integration.create({ data: {
      userId: request.user.id, instanceId: body.instanceId || null, name: String(body.name), provider: body.provider,
      enabled: body.enabled !== false, outboundUrl: body.outboundUrl || null,
      subscribedEvents: Array.isArray(body.subscribedEvents) ? body.subscribedEvents.map(String) : ['message.received'],
      settings: body.settings || undefined, secretEncrypted: body.signingSecret ? encrypt(String(body.signingSecret)) : null,
      webhookTokenHash: crypto.createHash('sha256').update(webhookToken).digest('hex'),
    } });
    return reply.code(201).send(success({ ...integration, secretEncrypted: undefined, webhookToken, webhookPath: publicWebhookPath(integration.id, webhookToken) }));
  });

  fastify.patch('/integrations/:id', dashboard, async (request, reply) => {
    const { id } = request.params as { id: string }; const body = request.body as Body;
    const current = await fastify.prisma.integration.findFirst({ where: { id, userId: request.user.id } });
    if (!current) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Integration not found' } });
    if (body.outboundUrl) try { validateUrl(String(body.outboundUrl)); } catch (error) { return reply.code(400).send({ success: false, error: { code: 'INVALID_URL', message: error instanceof Error ? error.message : 'Invalid URL' } }); }
    return success(await fastify.prisma.integration.update({ where: { id }, data: {
      ...(body.name !== undefined ? { name: String(body.name) } : {}), ...(body.enabled !== undefined ? { enabled: Boolean(body.enabled) } : {}),
      ...(body.instanceId !== undefined ? { instanceId: body.instanceId || null } : {}), ...(body.outboundUrl !== undefined ? { outboundUrl: body.outboundUrl || null } : {}),
      ...(body.subscribedEvents !== undefined ? { subscribedEvents: Array.isArray(body.subscribedEvents) ? body.subscribedEvents.map(String) : [] } : {}),
      ...(body.settings !== undefined ? { settings: body.settings } : {}), ...(body.signingSecret ? { secretEncrypted: encrypt(String(body.signingSecret)) } : {}),
    } }));
  });

  fastify.delete('/integrations/:id', dashboard, async (request) => { const { id } = request.params as { id: string }; const result = await fastify.prisma.integration.deleteMany({ where: { id, userId: request.user.id } }); return success({ deleted: result.count > 0 }); });
  fastify.get('/integrations/:id/deliveries', dashboard, async (request, reply) => { const { id } = request.params as { id: string }; const integration = await fastify.prisma.integration.findFirst({ where: { id, userId: request.user.id } }); if (!integration) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Integration not found' } }); return success(await fastify.prisma.integrationDelivery.findMany({ where: { integrationId: id }, orderBy: { createdAt: 'desc' }, take: 250 })); });

  fastify.post('/integrations/:id/rotate-token', dashboard, async (request, reply) => {
    const { id } = request.params as { id: string }; const integration = await fastify.prisma.integration.findFirst({ where: { id, userId: request.user.id } });
    if (!integration) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Integration not found' } });
    const webhookToken = crypto.randomBytes(32).toString('base64url');
    await fastify.prisma.integration.update({ where: { id }, data: { webhookTokenHash: crypto.createHash('sha256').update(webhookToken).digest('hex') } });
    return success({ webhookToken, webhookPath: publicWebhookPath(id, webhookToken) });
  });

  fastify.post('/integrations/:id/test', dashboard, async (request, reply) => {
    const { id } = request.params as { id: string }; const integration = await fastify.prisma.integration.findFirst({ where: { id, userId: request.user.id } });
    if (!integration?.outboundUrl) return reply.code(400).send({ success: false, error: { code: 'URL_REQUIRED', message: 'Outbound URL is not configured' } });
    const payload = { source: 'gareen', event: 'integration.test', timestamp: new Date().toISOString(), data: { integrationId: id, name: integration.name, message: 'Gareen integration is connected.' } };
    const delivery = await fastify.prisma.integrationDelivery.create({ data: { integrationId: id, event: 'integration.test', direction: 'OUTBOUND', payload } });
    try {
      const raw = JSON.stringify(payload); const signature = integration.secretEncrypted ? crypto.createHmac('sha256', decrypt(integration.secretEncrypted)).update(raw).digest('hex') : undefined;
      const response = await fetch(validateUrl(integration.outboundUrl), { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Gareen-Event': 'integration.test', ...(signature ? { 'X-Gareen-Signature': `sha256=${signature}` } : {}) }, body: raw });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      await fastify.prisma.integrationDelivery.update({ where: { id: delivery.id }, data: { status: 'SUCCESS', attempts: 1, statusCode: response.status } });
      await fastify.prisma.integration.update({ where: { id }, data: { lastSuccessAt: new Date(), lastError: null } });
      return success({ delivered: true, statusCode: response.status });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await fastify.prisma.integrationDelivery.update({ where: { id: delivery.id }, data: { status: 'FAILED', attempts: 1, error: message } });
      await fastify.prisma.integration.update({ where: { id }, data: { lastErrorAt: new Date(), lastError: message } });
      return reply.code(502).send({ success: false, error: { code: 'DELIVERY_FAILED', message } });
    }
  });

  // Public endpoint used by n8n/Make/Zapier/CRM/e-commerce workflows.
  fastify.post('/integrations/hooks/:id', async (request, reply) => {
    const { id } = request.params as { id: string }; const query = request.query as { token?: string }; const token = String(request.headers['x-integration-token'] || query.token || '');
    const integration = await fastify.prisma.integration.findUnique({ where: { id } });
    if (!integration?.enabled || !token) return reply.code(401).send({ success: false, error: { code: 'UNAUTHORIZED', message: 'Invalid integration token' } });
    const supplied = Buffer.from(crypto.createHash('sha256').update(token).digest('hex'));
    const expected = Buffer.from(integration.webhookTokenHash);
    if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) return reply.code(401).send({ success: false, error: { code: 'UNAUTHORIZED', message: 'Invalid integration token' } });
    const body = (request.body || {}) as Body; const settings = (integration.settings || {}) as Body;
    const delivery = await fastify.prisma.integrationDelivery.create({ data: { integrationId: id, event: String(body.event || request.headers['x-event-name'] || 'external.event'), direction: 'INBOUND', payload: body } });
    try {
      if (body.action === 'upsert_contact') {
        const phone = cleanPhone(body.phone); if (phone.length < 7) throw new Error('A valid phone number is required');
        const existing = await fastify.prisma.contact.findFirst({ where: { userId: integration.userId, instanceId: integration.instanceId, phone } });
        const contact = existing
          ? await fastify.prisma.contact.update({ where: { id: existing.id }, data: { name: body.name || existing.name, email: body.email || existing.email, company: body.company || existing.company, tags: Array.isArray(body.tags) ? [...new Set([...existing.tags, ...body.tags.map(String)])] : existing.tags, customFields: body.customFields || existing.customFields || undefined } })
          : await fastify.prisma.contact.create({ data: { userId: integration.userId, instanceId: integration.instanceId, phone, name: body.name || null, email: body.email || null, company: body.company || null, tags: Array.isArray(body.tags) ? body.tags.map(String) : [], customFields: body.customFields || undefined } });
        await fastify.prisma.integrationDelivery.update({ where: { id: delivery.id }, data: { status: 'SUCCESS', attempts: 1 } });
        return success({ action: 'upsert_contact', contact });
      }

      const instanceId = body.instanceId || integration.instanceId;
      const ownedInstance = instanceId ? await fastify.prisma.instance.findFirst({ where: { id: instanceId, userId: integration.userId } }) : null;
      if (!ownedInstance) throw new Error('A valid integration instance is required');
      const phoneCandidates = [body.phone, getPath(body, settings.recipientPhonePath), getPath(body, 'billing.phone'), getPath(body, 'shipping_address.phone'), getPath(body, 'customer.default_address.phone'), settings.fallbackPhone];
      const phone = cleanPhone(phoneCandidates.find((value) => cleanPhone(value).length >= 7));
      if (phone.length < 7) throw new Error('Recipient phone was not found in the incoming payload');
      const defaultTemplate = integration.provider === 'SHOPIFY' || integration.provider === 'WOOCOMMERCE'
        ? 'Hi {{billing.first_name}}{{customer.first_name}}, your order #{{number}}{{order_number}} has been received. Total: {{total_price}}{{total}}.'
        : '{{message}}';
      const content = render(String(body.message || settings.messageTemplate || defaultTemplate), body);
      const messageId = crypto.randomUUID();
      await fastify.prisma.messageLog.create({ data: { instanceId: ownedInstance.id, messageId, toJid: phone, type: 'TEXT', content, status: 'QUEUED' } });
      await fastify.queues.outbound.add('integration-message', { messageId, instanceId: ownedInstance.id, to: phone, type: 'TEXT', content, createdAt: new Date().toISOString(), metadata: { integrationId: id } }, { jobId: messageId });
      await fastify.prisma.integrationDelivery.update({ where: { id: delivery.id }, data: { status: 'SUCCESS', attempts: 1 } });
      return reply.code(202).send(success({ action: 'send_message', messageId, phone }));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await fastify.prisma.integrationDelivery.update({ where: { id: delivery.id }, data: { status: 'FAILED', attempts: 1, error: message } });
      return reply.code(400).send({ success: false, error: { code: 'INTEGRATION_ACTION_FAILED', message } });
    }
  });
};
