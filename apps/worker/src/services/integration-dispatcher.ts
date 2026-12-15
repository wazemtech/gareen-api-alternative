import axios from 'axios';
import crypto from 'crypto';
import { prisma } from '@gareen/database';
import { config } from '../config/index.js';

function decrypt(value: string): string {
  const [ivHex, tagHex, encryptedHex] = value.split(':');
  const key = crypto.createHash('sha256').update(config.encryptionKey).digest();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  return decipher.update(encryptedHex, 'hex', 'utf8') + decipher.final('utf8');
}

function safeOutboundUrl(value: string): URL {
  const url = new URL(value);
  if (!['https:', ...(config.env === 'production' ? [] : ['http:'])].includes(url.protocol)) throw new Error('Integration URL must use HTTPS');
  const host = url.hostname.toLowerCase();
  if (config.env === 'production' && (host === 'localhost' || host === '127.0.0.1' || host === '::1' || /^10\.|^192\.168\.|^169\.254\.|^172\.(1[6-9]|2\d|3[01])\./.test(host))) {
    throw new Error('Private network integration URLs are disabled in production');
  }
  return url;
}

function providerPayload(provider: string, event: string, payload: Record<string, unknown>) {
  if (provider === 'SLACK') return { text: `Gareen · ${event}\n${String(payload.summary || payload.text || payload.message || JSON.stringify(payload)).slice(0, 2500)}` };
  if (provider === 'ROCKETCHAT') return { text: `**Gareen · ${event}**\n${String(payload.summary || payload.text || payload.message || JSON.stringify(payload)).slice(0, 2500)}` };
  if (provider === 'GOOGLE_SHEETS') return { event, timestamp: new Date().toISOString(), row: payload };
  return { source: 'gareen', event, timestamp: new Date().toISOString(), data: payload };
}

export async function dispatchIntegrationEvent(userId: string, instanceId: string | null, event: string, payload: Record<string, unknown>) {
  const integrations = await prisma.integration.findMany({
    where: {
      userId,
      enabled: true,
      outboundUrl: { not: null },
      OR: [{ instanceId: null }, ...(instanceId ? [{ instanceId }] : [])],
    },
  });

  for (const integration of integrations) {
    if (!integration.subscribedEvents.includes('*') && !integration.subscribedEvents.includes(event)) continue;
    const body = providerPayload(integration.provider, event, payload);
    const delivery = await prisma.integrationDelivery.create({ data: { integrationId: integration.id, event, direction: 'OUTBOUND', payload: body as any } });
    try {
      const target = safeOutboundUrl(integration.outboundUrl!);
      const rawBody = JSON.stringify(body);
      const signature = integration.secretEncrypted
        ? crypto.createHmac('sha256', decrypt(integration.secretEncrypted)).update(rawBody).digest('hex')
        : undefined;
      const response = await axios.post(target.toString(), body, {
        timeout: 15000,
        headers: { 'Content-Type': 'application/json', 'X-Gareen-Event': event, ...(signature ? { 'X-Gareen-Signature': `sha256=${signature}` } : {}) },
        validateStatus: () => true,
      });
      if (response.status < 200 || response.status >= 300) throw new Error(`HTTP ${response.status}`);
      await prisma.$transaction([
        prisma.integrationDelivery.update({ where: { id: delivery.id }, data: { status: 'SUCCESS', attempts: 1, statusCode: response.status } }),
        prisma.integration.update({ where: { id: integration.id }, data: { lastSuccessAt: new Date(), lastError: null } }),
      ]);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await prisma.$transaction([
        prisma.integrationDelivery.update({ where: { id: delivery.id }, data: { status: 'FAILED', attempts: 1, error: message } }),
        prisma.integration.update({ where: { id: integration.id }, data: { lastErrorAt: new Date(), lastError: message } }),
      ]);
    }
  }
}
