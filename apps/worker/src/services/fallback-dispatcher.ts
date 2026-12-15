import crypto from 'crypto';
import axios from 'axios';
import { prisma } from '@gareen/database';
import { OutboundMessageJob } from '@gareen/shared';
import { config } from '../config/index.js';

function decrypt(value: string): Record<string, any> {
  const [iv, tag, data] = value.split(':'); const key = crypto.createHash('sha256').update(config.encryptionKey).digest();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'hex')); decipher.setAuthTag(Buffer.from(tag, 'hex'));
  return JSON.parse(decipher.update(data, 'hex', 'utf8') + decipher.final('utf8'));
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function dispatchFallbacks(job: OutboundMessageJob, failure: string): Promise<void> {
  const instance = await prisma.instance.findUnique({ where: { id: job.instanceId }, select: { userId: true } }); if (!instance) return;
  const rules = await prisma.fallbackRule.findMany({ where: { userId: instance.userId, instanceId: job.instanceId, enabled: true, triggerStatuses: { has: 'FAILED' } } });
  for (const rule of rules) {
    if (rule.delaySeconds > 0) await sleep(Math.min(rule.delaySeconds, 300) * 1000);
    const connectors = await prisma.channelConnector.findMany({ where: { id: { in: rule.connectorIds }, userId: instance.userId, enabled: true } });
    const contact = await prisma.contact.findFirst({ where: { userId: instance.userId, OR: [{ phone: job.to.replace(/\D/g, '') }, { phone: job.to.split('@')[0].replace(/\D/g, '') }] } });
    const custom = (contact?.customFields || {}) as Record<string, any>;
    const message = String(rule.messageTemplate || job.content || job.caption || 'We could not reach you on WhatsApp.').replace(/{{\s*message\s*}}/gi, job.content || '').replace(/{{\s*phone\s*}}/gi, job.to).replace(/{{\s*error\s*}}/gi, failure);
    for (const connector of connectors) {
      const credentials = decrypt(connector.credentialsEncrypted); const settings = (connector.settings || {}) as Record<string, any>; const fallbackId = crypto.randomUUID();
      try {
        if (connector.type === 'TELEGRAM') {
          const chatId = custom.telegramChatId || settings.defaultChatId; if (!chatId) throw new Error('Contact has no Telegram chat ID');
          await axios.post(`https://api.telegram.org/bot${credentials.botToken}/sendMessage`, { chat_id: chatId, text: message, disable_web_page_preview: false }, { timeout: 20000 });
        } else if (connector.type === 'TWILIO_SMS') {
          const auth = Buffer.from(`${credentials.accountSid}:${credentials.authToken}`).toString('base64'); const form = new URLSearchParams({ To: `+${job.to.replace(/\D/g, '')}`, From: credentials.fromNumber, Body: message });
          await axios.post(`https://api.twilio.com/2010-04-01/Accounts/${credentials.accountSid}/Messages.json`, form.toString(), { headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' }, timeout: 20000 });
        } else {
          const headers = { 'Content-Type': 'application/json', ...(credentials.apiKey ? { Authorization: `Bearer ${credentials.apiKey}` } : {}), ...(credentials.headers || {}) };
          await axios.post(credentials.url, { to: `+${job.to.replace(/\D/g, '')}`, message, from: credentials.from || settings.from }, { headers, timeout: 20000 });
        }
        await prisma.messageLog.create({ data: { instanceId: job.instanceId, messageId: fallbackId, toJid: job.to, direction: 'OUTBOUND', type: 'TEXT', status: 'SENT', content: message, channel: connector.type, sentAt: new Date(), rawMessage: JSON.stringify({ fallbackFor: job.messageId, connectorId: connector.id }) } });
        break;
      } catch (error) {
        await prisma.messageLog.create({ data: { instanceId: job.instanceId, messageId: fallbackId, toJid: job.to, direction: 'OUTBOUND', type: 'TEXT', status: 'FAILED', content: message, channel: connector.type, errorMessage: error instanceof Error ? error.message : String(error), rawMessage: JSON.stringify({ fallbackFor: job.messageId, connectorId: connector.id }) } });
      }
    }
  }
}
