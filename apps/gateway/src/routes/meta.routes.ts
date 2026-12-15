import { FastifyPluginAsync } from 'fastify';
import crypto from 'crypto';
import { config } from '../config/index.js';

type Body = Record<string, any>;
const graphVersion = process.env.META_GRAPH_VERSION || 'v22.0';
const hash = (value: string) => crypto.createHash('sha256').update(value).digest('hex');
const cleanPhone = (value: unknown) => String(value || '').replace(/\D/g, '');

function encrypt(value: string): string {
  const key = crypto.createHash('sha256').update(config.encryptionKey).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return `${iv.toString('hex')}:${cipher.getAuthTag().toString('hex')}:${encrypted.toString('hex')}`;
}

function decrypt(value: string): string {
  const [iv, tag, data] = value.split(':');
  const key = crypto.createHash('sha256').update(config.encryptionKey).digest();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'hex'));
  decipher.setAuthTag(Buffer.from(tag, 'hex'));
  return decipher.update(data, 'hex', 'utf8') + decipher.final('utf8');
}

async function graph(path: string, token: string, init?: RequestInit) {
  const response = await fetch(`https://graph.facebook.com/${graphVersion}/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init?.headers || {}) },
  });
  const data = await response.json() as any;
  if (!response.ok) throw new Error(data?.error?.message || `Meta Graph API returned ${response.status}`);
  return data;
}

export const metaRoutes: FastifyPluginAsync = async (fastify) => {
  const dashboard = { preHandler: fastify.authenticateAny };

  fastify.post('/instances', dashboard, async (request, reply) => {
    const body = request.body as Body;
    if (!body.name || !body.phoneNumberId || !body.wabaId || !body.accessToken) return reply.code(400).send({ success: false, error: { code: 'INVALID_INPUT', message: 'Name, phone number ID, WABA ID and access token are required' } });
    const verifyToken = String(body.verifyToken || crypto.randomBytes(24).toString('base64url'));
    const instance = await fastify.prisma.instance.create({ data: {
      userId: request.user.id, name: String(body.name), connectionType: 'META_CLOUD', status: 'CONNECTED',
      metaPhoneNumberId: String(body.phoneNumberId), metaWabaId: String(body.wabaId),
      metaAccessTokenEncrypted: encrypt(String(body.accessToken)), metaVerifyTokenHash: hash(verifyToken),
      phoneNumber: body.phoneNumber ? cleanPhone(body.phoneNumber) : null, connectedAt: new Date(),
    } });
    return reply.code(201).send({ success: true, data: { ...instance, metaAccessTokenEncrypted: undefined, verifyToken, webhookPath: `/api/v1/meta/webhook/${instance.id}` } });
  });

  fastify.patch('/instances/:id', dashboard, async (request, reply) => {
    const { id } = request.params as { id: string }; const body = request.body as Body;
    const current = await fastify.prisma.instance.findFirst({ where: { id, userId: request.user.id, connectionType: 'META_CLOUD' } });
    if (!current) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Meta Cloud instance not found' } });
    const verifyToken = body.rotateVerifyToken ? crypto.randomBytes(24).toString('base64url') : undefined;
    const instance = await fastify.prisma.instance.update({ where: { id }, data: {
      ...(body.name ? { name: String(body.name) } : {}), ...(body.phoneNumberId ? { metaPhoneNumberId: String(body.phoneNumberId) } : {}),
      ...(body.wabaId ? { metaWabaId: String(body.wabaId) } : {}), ...(body.accessToken ? { metaAccessTokenEncrypted: encrypt(String(body.accessToken)) } : {}),
      ...(verifyToken ? { metaVerifyTokenHash: hash(verifyToken) } : {}),
    } });
    return { success: true, data: { ...instance, metaAccessTokenEncrypted: undefined, verifyToken, webhookPath: `/api/v1/meta/webhook/${id}` } };
  });

  fastify.post('/instances/:id/test', dashboard, async (request, reply) => {
    const { id } = request.params as { id: string };
    const instance = await fastify.prisma.instance.findFirst({ where: { id, userId: request.user.id, connectionType: 'META_CLOUD' } });
    if (!instance?.metaPhoneNumberId || !instance.metaAccessTokenEncrypted) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Meta credentials are incomplete' } });
    try { const data = await graph(`${instance.metaPhoneNumberId}?fields=display_phone_number,verified_name,quality_rating`, decrypt(instance.metaAccessTokenEncrypted)); return { success: true, data }; }
    catch (error) { return reply.code(502).send({ success: false, error: { code: 'META_ERROR', message: error instanceof Error ? error.message : String(error) } }); }
  });

  fastify.get('/instances/:id/templates', dashboard, async (request, reply) => {
    const { id } = request.params as { id: string };
    const instance = await fastify.prisma.instance.findFirst({ where: { id, userId: request.user.id, connectionType: 'META_CLOUD' } });
    if (!instance?.metaWabaId || !instance.metaAccessTokenEncrypted) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Meta instance not found' } });
    try { return { success: true, data: await graph(`${instance.metaWabaId}/message_templates?limit=250`, decrypt(instance.metaAccessTokenEncrypted)) }; }
    catch (error) { return reply.code(502).send({ success: false, error: { code: 'META_ERROR', message: error instanceof Error ? error.message : String(error) } }); }
  });

  fastify.post('/instances/:id/templates', dashboard, async (request, reply) => {
    const { id } = request.params as { id: string }; const body = request.body as Body;
    const instance = await fastify.prisma.instance.findFirst({ where: { id, userId: request.user.id, connectionType: 'META_CLOUD' } });
    if (!instance?.metaWabaId || !instance.metaAccessTokenEncrypted) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Meta instance not found' } });
    try { const data = await graph(`${instance.metaWabaId}/message_templates`, decrypt(instance.metaAccessTokenEncrypted), { method: 'POST', body: JSON.stringify({ name: body.name, language: body.language || 'en_US', category: body.category || 'UTILITY', components: body.components }) }); return reply.code(201).send({ success: true, data }); }
    catch (error) { return reply.code(502).send({ success: false, error: { code: 'META_ERROR', message: error instanceof Error ? error.message : String(error) } }); }
  });

  fastify.get('/webhook/:instanceId', async (request, reply) => {
    const { instanceId } = request.params as { instanceId: string }; const query = request.query as Body;
    const instance = await fastify.prisma.instance.findUnique({ where: { id: instanceId } });
    if (query['hub.mode'] !== 'subscribe' || !query['hub.verify_token'] || !instance?.metaVerifyTokenHash || hash(String(query['hub.verify_token'])) !== instance.metaVerifyTokenHash) return reply.code(403).send('Forbidden');
    return reply.type('text/plain').send(String(query['hub.challenge'] || ''));
  });

  fastify.post('/webhook/:instanceId', async (request, reply) => {
    const { instanceId } = request.params as { instanceId: string }; const body = (request.body || {}) as Body;
    const instance = await fastify.prisma.instance.findFirst({ where: { id: instanceId, connectionType: 'META_CLOUD' } });
    if (!instance) return reply.code(404).send({ success: false });
    const changes = (body.entry || []).flatMap((entry: any) => entry.changes || []).map((change: any) => change.value || {});
    for (const value of changes) {
      for (const receipt of value.statuses || []) {
        const next = receipt.status === 'read' ? 'READ' : receipt.status === 'delivered' ? 'DELIVERED' : receipt.status === 'sent' ? 'SENT' : receipt.status === 'failed' ? 'FAILED' : null;
        if (!next) continue;
        const current = await fastify.prisma.messageLog.findFirst({ where: { instanceId, messageId: receipt.id } });
        if (current) await fastify.prisma.messageLog.update({ where: { id: current.id }, data: { status: next, ...(next === 'SENT' ? { sentAt: new Date() } : {}), ...(next === 'FAILED' ? { errorMessage: JSON.stringify(receipt.errors || []) } : {}) } });
        if (current?.campaignRecipientId) {
          const recipient = await fastify.prisma.campaignRecipient.findUnique({ where: { id: current.campaignRecipientId } });
          if (recipient && next === 'DELIVERED' && recipient.status === 'SENT') await fastify.prisma.$transaction([fastify.prisma.campaignRecipient.update({ where: { id: recipient.id }, data: { status: 'DELIVERED', deliveredAt: new Date() } }), fastify.prisma.campaign.update({ where: { id: recipient.campaignId }, data: { deliveredCount: { increment: 1 } } })]);
          if (recipient && next === 'READ' && !['READ','REPLIED'].includes(recipient.status)) await fastify.prisma.$transaction([fastify.prisma.campaignRecipient.update({ where: { id: recipient.id }, data: { status: 'READ', readAt: new Date() } }), fastify.prisma.campaign.update({ where: { id: recipient.campaignId }, data: { readCount: { increment: 1 } } })]);
        }
      }
      for (const message of value.messages || []) {
        const phone = cleanPhone(message.from); if (phone.length < 7) continue;
        const profile = (value.contacts || []).find((item: any) => cleanPhone(item.wa_id) === phone)?.profile?.name || null;
        const contact = await fastify.prisma.contact.upsert({ where: { userId_instanceId_phone: { userId: instance.userId, instanceId, phone } }, create: { userId: instance.userId, instanceId, phone, name: profile, lastMessageAt: new Date(), lastReplyAt: new Date(), messageCount: 1 }, update: { ...(profile ? { name: profile } : {}), lastMessageAt: new Date(), lastReplyAt: new Date(), messageCount: { increment: 1 } } });
        const chatJid = `${phone}@s.whatsapp.net`;
        const conversation = await fastify.prisma.conversation.upsert({ where: { instanceId_chatJid: { instanceId, chatJid } }, create: { userId: instance.userId, instanceId, contactId: contact.id, chatJid, status: 'OPEN' }, update: { contactId: contact.id, status: 'OPEN', lastMessageAt: new Date() } });
        const text = message.text?.body || message.button?.text || message.interactive?.button_reply?.title || message.interactive?.list_reply?.title || message.image?.caption || message.document?.filename || (message.order ? '[Product order]' : `[${message.type || 'message'}]`);
        const type = message.order ? 'ORDER' : message.type === 'image' ? 'IMAGE' : message.type === 'video' ? 'VIDEO' : message.type === 'audio' ? 'AUDIO' : message.type === 'document' ? 'DOCUMENT' : message.type === 'location' ? 'LOCATION' : message.type === 'contacts' ? 'CONTACT' : 'TEXT';
        const exists = await fastify.prisma.messageLog.findFirst({ where: { instanceId, messageId: message.id } });
        if (!exists) await fastify.prisma.messageLog.create({ data: { instanceId, conversationId: conversation.id, messageId: message.id, fromJid: chatJid, toJid: 'me', direction: 'INBOUND', type, status: 'DELIVERED', content: text, mediaUrl: message.image?.id || message.video?.id || message.audio?.id || message.document?.id || null, rawMessage: JSON.stringify(message), channel: 'META_CLOUD' } });
        if (message.order) {
          const items = message.order.product_items || []; const catalog = await fastify.prisma.productCatalog.findFirst({ where: { userId: instance.userId, OR: [{ instanceId }, { metaCatalogId: message.order.catalog_id }] } });
          const products = catalog ? await fastify.prisma.product.findMany({ where: { catalogId: catalog.id, retailerId: { in: items.map((item: any) => String(item.product_retailer_id)) } } }) : [];
          const total = items.reduce((sum: number, item: any) => sum + Math.round(Number(item.item_price || 0) * 1000) * Number(item.quantity || 1), 0);
          await fastify.prisma.productOrder.create({ data: { instanceId, catalogId: catalog?.id || null, contactId: contact.id, phone, currency: items[0]?.currency || catalog?.currency || 'USD', totalAmount1000: total, rawPayload: message.order, items: { create: items.map((item: any) => { const product = products.find((p) => p.retailerId === String(item.product_retailer_id)); return { productId: product?.id || null, retailerId: String(item.product_retailer_id), name: product?.name || String(item.product_retailer_id), quantity: Number(item.quantity || 1), priceAmount1000: Math.round(Number(item.item_price || 0) * 1000) }; }) } } });
        }
        await fastify.redis.publish('meta:inbound', JSON.stringify({ instanceId, userId: instance.userId, conversationId: conversation.id, chatJid, phone, text, pushName: profile || '', contactId: contact.id, messageId: message.id, type }));
      }
    }
    return reply.code(200).send('EVENT_RECEIVED');
  });
};
