import axios from 'axios';
import crypto from 'crypto';
import { prisma } from '@gareen/database';
import { OutboundMessageJob } from '@gareen/shared';
import { config } from '../config/index.js';
import { dispatchIntegrationEvent } from './integration-dispatcher.js';

function decrypt(value: string): string {
  const [ivHex, tagHex, encryptedHex] = value.split(':');
  const key = crypto.createHash('sha256').update(config.encryptionKey).digest();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  return decipher.update(encryptedHex, 'hex', 'utf8') + decipher.final('utf8');
}

function payloadFor(job: OutboundMessageJob) {
  const to = job.to.split('@')[0].replace(/\D/g, '');
  if (job.type === 'STICKER') throw new Error('Sticker conversion is currently supported on BAILEYS instances only');
  const base = { messaging_product: 'whatsapp', recipient_type: 'individual', to };
  const meta = job.metadata || {};
  if (meta.metaTemplate && typeof meta.metaTemplate === 'object') return { ...base, type: 'template', template: meta.metaTemplate };
  if (job.type === 'IMAGE' || job.type === 'VIDEO' || job.type === 'AUDIO' || job.type === 'DOCUMENT') {
    const type = job.type.toLowerCase();
    return { ...base, type, [type]: { link: job.mediaUrl, ...(job.caption && type !== 'audio' ? { caption: job.caption } : {}), ...(job.fileName && type === 'document' ? { filename: job.fileName } : {}) } };
  }
  if (job.type === 'LOCATION' && job.locationData) return { ...base, type: 'location', location: { latitude: job.locationData.degreesLatitude, longitude: job.locationData.degreesLongitude, name: job.locationData.name, address: job.locationData.address } };
  if (job.type === 'CONTACT' && job.contactData) return { ...base, type: 'contacts', contacts: [{ name: { formatted_name: `${job.contactData.firstName} ${job.contactData.lastName || ''}`.trim(), first_name: job.contactData.firstName, last_name: job.contactData.lastName }, phones: [{ phone: job.contactData.phoneContact, type: 'CELL' }], org: job.contactData.company ? { company: job.contactData.company } : undefined }] };
  if (job.type === 'PRODUCT') return { ...base, type: 'interactive', interactive: { type: 'product', body: { text: job.content || 'Product' }, action: { catalog_id: (meta as any).catalogId, product_retailer_id: (meta as any).productRetailerId } } };
  if (job.type === 'PRODUCT_LIST') return { ...base, type: 'interactive', interactive: { type: 'product_list', header: { type: 'text', text: (meta as any).header || 'Products' }, body: { text: job.content || 'Choose products' }, footer: (meta as any).footer ? { text: (meta as any).footer } : undefined, action: { catalog_id: (meta as any).catalogId, sections: (meta as any).sections } } };
  if ((job.type === 'BUTTON' || job.type === 'TEMPLATE') && job.interactiveData) {
    if (job.interactiveType === 'LIST') return { ...base, type: 'interactive', interactive: { type: 'list', header: job.interactiveData.header ? { type: 'text', text: job.interactiveData.header } : undefined, body: { text: job.interactiveData.body || job.content }, footer: job.interactiveData.footer ? { text: job.interactiveData.footer } : undefined, action: { button: job.interactiveData.buttonText || 'Choose', sections: job.interactiveData.sections?.map((section) => ({ title: section.title, rows: section.rows.map((row) => ({ id: row.rowId, title: row.title, description: row.description })) })) } } };
    return { ...base, type: 'interactive', interactive: { type: 'button', body: { text: job.interactiveData.body || job.content }, footer: job.interactiveData.footer ? { text: job.interactiveData.footer } : undefined, action: { buttons: job.interactiveData.buttons?.slice(0, 3).map((button) => ({ type: 'reply', reply: { id: button.buttonId, title: button.buttonText } })) } } };
  }
  return { ...base, type: 'text', text: { preview_url: true, body: job.content } };
}

export async function processMetaCloudJob(job: OutboundMessageJob): Promise<boolean> {
  const instance = await prisma.instance.findUnique({ where: { id: job.instanceId } });
  if (!instance || instance.connectionType !== 'META_CLOUD') return false;
  if (!instance.metaPhoneNumberId || !instance.metaAccessTokenEncrypted) throw new Error('Meta Cloud instance credentials are incomplete');
  try {
    await prisma.messageLog.updateMany({ where: { messageId: job.messageId }, data: { status: 'PROCESSING', attempts: { increment: 1 } } });
    const response = await axios.post(`https://graph.facebook.com/${process.env.META_GRAPH_VERSION || 'v22.0'}/${instance.metaPhoneNumberId}/messages`, payloadFor(job), { headers: { Authorization: `Bearer ${decrypt(instance.metaAccessTokenEncrypted)}`, 'Content-Type': 'application/json' }, timeout: 30000 });
    const finalMessageId = response.data?.messages?.[0]?.id || job.messageId;
    await prisma.messageLog.updateMany({ where: { messageId: job.messageId }, data: { status: 'SENT', sentAt: new Date(), messageId: finalMessageId, rawMessage: JSON.stringify(response.data) } });
    const recipientId = job.metadata?.campaignRecipientId as string | undefined; const campaignId = job.metadata?.campaignId as string | undefined;
    if (recipientId && campaignId) { const moved = await prisma.campaignRecipient.updateMany({ where: { id: recipientId, status: { notIn: ['SENT','DELIVERED','READ','REPLIED'] } }, data: { status: 'SENT', sentAt: new Date(), messageId: finalMessageId } }); if (moved.count) await prisma.campaign.update({ where: { id: campaignId }, data: { sentCount: { increment: 1 } } }); }
    await dispatchIntegrationEvent(instance.userId, instance.id, 'message.sent', { instanceId: instance.id, messageId: finalMessageId, to: job.to, type: job.type, channel: 'META_CLOUD', campaignId: campaignId || null });
    return true;
  } catch (error) {
    const message = axios.isAxiosError(error) ? JSON.stringify(error.response?.data || error.message) : error instanceof Error ? error.message : String(error);
    await prisma.messageLog.updateMany({ where: { messageId: job.messageId }, data: { status: 'FAILED', errorMessage: message } });
    throw new Error(message);
  }
}
