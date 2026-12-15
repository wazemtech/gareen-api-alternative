import { FastifyPluginAsync } from 'fastify';
import crypto from 'crypto';
import { executeOperationsRpc } from '../services/operations-rpc.js';

type Body = Record<string, any>;
const cleanPhone = (value: unknown) => String(value || '').replace(/\D/g, '');

export const statusRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticateAny);

  const createStatus = async (request: any, reply: any, forcedType?: 'TEXT' | 'IMAGE' | 'VIDEO' | 'VOICE') => {
    const body = request.body as Body; const params = request.params as Body;
    const instanceId = String(params.instanceId || body.instanceId || '');
    const instance = await fastify.prisma.instance.findFirst({ where: { id: instanceId, userId: request.user.id } });
    if (!instance) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Instance not found' } });
    if (instance.connectionType !== 'BAILEYS') return reply.code(400).send({ success: false, error: { code: 'UNSUPPORTED', message: 'WhatsApp Status publishing requires a linked-device instance' } });
    const rawType = forcedType || String(body.type || (body.mediaUrl ? 'IMAGE' : 'TEXT')).toUpperCase();
    if (!['TEXT','IMAGE','VIDEO','VOICE'].includes(rawType)) return reply.code(400).send({ success: false, error: { code: 'INVALID_TYPE', message: 'Status type must be TEXT, IMAGE, VIDEO or VOICE' } });
    const type = rawType as 'TEXT' | 'IMAGE' | 'VIDEO' | 'VOICE';
    if (type === 'VOICE' && !body.mediaUrl && !body.urlFile) return reply.code(400).send({ success: false, error: { code: 'MEDIA_REQUIRED', message: 'Voice status requires mediaUrl or urlFile' } });
    let recipients = Array.isArray(body.recipients) ? body.recipients.map(cleanPhone).filter((phone: string) => phone.length >= 7) : [];
    if (!recipients.length || body.allContacts) {
      recipients = (await fastify.prisma.contact.findMany({ where: { userId: request.user.id, OR: [{ instanceId }, { instanceId: null }], isOptedOut: false }, select: { phone: true } })).map((contact: any) => contact.phone);
    }
    const scheduledAt = body.scheduledAt ? new Date(body.scheduledAt) : new Date(); const messageId = crypto.randomUUID();
    const post = await fastify.prisma.statusPost.create({ data: { userId: request.user.id, instanceId, type, text: body.text || body.message || null, mediaUrl: body.mediaUrl || body.urlFile || null, caption: body.caption || null, backgroundColor: body.backgroundColor || null, font: body.font == null ? null : Number(body.font), recipients: [...new Set(recipients)], status: scheduledAt > new Date() ? 'SCHEDULED' : 'QUEUED', scheduledAt, messageId } });
    await fastify.prisma.messageLog.create({ data: { instanceId, messageId, toJid: 'status@broadcast', type, status: 'QUEUED', content: post.text || post.caption, mediaUrl: post.mediaUrl } });
    await fastify.prisma.statusHistory.create({ data: { instanceId, direction: 'OUTBOUND', messageId, authorJid: instance.phoneNumber || null, type, content: post.text || post.caption, mediaUrl: post.mediaUrl, rawPayload: body } });
    await fastify.queues.outbound.add('status-post', { messageId, instanceId, to: 'status@broadcast', type, content: post.text || '', mediaUrl: post.mediaUrl || undefined, caption: post.caption || undefined, fileName: body.fileName, mimetype: body.mimetype, createdAt: new Date().toISOString(), metadata: { isStatus: true, statusPostId: post.id, statusJidList: post.recipients, backgroundColor: post.backgroundColor, font: post.font } }, { jobId: `status-${post.id}`, delay: Math.max(0, scheduledAt.getTime() - Date.now()), attempts: 3, backoff: { type: 'exponential', delay: 5000 } });
    return reply.code(201).send({ success: true, data: post });
  };

  fastify.post('/instances/:instanceId/status', (request, reply) => createStatus(request, reply));
  fastify.post('/sendTextStatus', (request, reply) => createStatus(request, reply, 'TEXT'));
  fastify.post('/sendMediaStatus', (request, reply) => createStatus(request, reply));
  fastify.post('/sendVoiceStatus', (request, reply) => createStatus(request, reply, 'VOICE'));
  fastify.get('/instances/:instanceId/status', async (request, reply) => { const { instanceId } = request.params as { instanceId: string }; const instance = await fastify.prisma.instance.findFirst({ where: { id: instanceId, userId: request.user.id } }); if (!instance) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Instance not found' } }); return { success: true, data: await fastify.prisma.statusPost.findMany({ where: { instanceId, userId: request.user.id }, orderBy: { createdAt: 'desc' }, take: 250 }) }; });
  fastify.post('/instances/:instanceId/status/:id/cancel', async (request, reply) => { const { instanceId, id } = request.params as any; const post = await fastify.prisma.statusPost.findFirst({ where: { id, instanceId, userId: request.user.id } }); if (!post) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Status post not found' } }); const job = await fastify.queues.outbound.getJob(`status-${id}`); if (job) await job.remove().catch(() => undefined); await fastify.prisma.statusPost.update({ where: { id }, data: { status: 'CANCELLED' } }); return { success: true, data: { id, status: 'CANCELLED' } }; });

  fastify.delete('/instances/:instanceId/status/:id', async (request, reply) => {
    const { instanceId, id } = request.params as any;
    const post = await fastify.prisma.statusPost.findFirst({ where: { id, instanceId, userId: request.user.id } });
    if (!post) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Status post not found' } });
    const job = await fastify.queues.outbound.getJob(`status-${id}`);
    if (job && !(await job.isCompleted())) await job.remove().catch(() => undefined);
    if (post.messageId && post.status === 'PUBLISHED') {
      const result = await executeOperationsRpc(fastify.redis, { instanceId, action: 'DELETE_STATUS', messageId: post.messageId });
      if (!result.success) return reply.code(400).send({ success: false, error: { code: 'DELETE_FAILED', message: result.error } });
    }
    await fastify.prisma.statusPost.update({ where: { id }, data: { status: 'CANCELLED' } });
    return { success: true, data: { id, deleted: true } };
  });

  fastify.get('/instances/:instanceId/status/:id/statistics', async (request, reply) => {
    const { instanceId, id } = request.params as any;
    const post = await fastify.prisma.statusPost.findFirst({ where: { id, instanceId, userId: request.user.id }, include: { viewEvents: { orderBy: { viewedAt: 'desc' } } } });
    if (!post) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Status post not found' } });
    const delivered = post.viewEvents.filter((item: any) => item.deliveredAt).length;
    const viewed = post.viewEvents.filter((item: any) => item.viewedAt).length;
    const replied = post.viewEvents.filter((item: any) => item.repliedAt).length;
    return { success: true, data: { statusPostId: post.id, recipients: post.recipients.length, delivered, viewed, replied, failed: Math.max(0, post.recipients.length - delivered), deliveryRate: post.recipients.length ? delivered / post.recipients.length : 0, viewRate: delivered ? viewed / delivered : 0, replyRate: viewed ? replied / viewed : 0, viewers: post.viewEvents } };
  });

  fastify.get('/instances/:instanceId/status-history/incoming', async (request, reply) => {
    const { instanceId } = request.params as any;
    if (!await fastify.prisma.instance.findFirst({ where: { id: instanceId, userId: request.user.id } })) return reply.code(404).send({ success: false });
    return { success: true, data: await fastify.prisma.statusHistory.findMany({ where: { instanceId, direction: 'INBOUND' }, orderBy: { occurredAt: 'desc' }, take: Math.min(Number((request.query as any).limit || 250), 1000) }) };
  });

  fastify.get('/instances/:instanceId/status-history/outgoing', async (request, reply) => {
    const { instanceId } = request.params as any;
    if (!await fastify.prisma.instance.findFirst({ where: { id: instanceId, userId: request.user.id } })) return reply.code(404).send({ success: false });
    return { success: true, data: await fastify.prisma.statusHistory.findMany({ where: { instanceId, direction: 'OUTBOUND' }, orderBy: { occurredAt: 'desc' }, take: Math.min(Number((request.query as any).limit || 250), 1000) }) };
  });

  fastify.get('/instances/:instanceId/status-analytics', async (request, reply) => {
    const { instanceId } = request.params as any;
    if (!await fastify.prisma.instance.findFirst({ where: { id: instanceId, userId: request.user.id } })) return reply.code(404).send({ success: false });
    const since = new Date(Date.now() - Math.max(Number((request.query as any).days || 30), 1) * 86_400_000);
    const posts = await fastify.prisma.statusPost.findMany({ where: { instanceId, userId: request.user.id, createdAt: { gte: since } }, include: { viewEvents: true }, orderBy: { createdAt: 'desc' } });
    const hours = Array.from({ length: 24 }, (_, hour) => ({ hour, posts: 0, views: 0, viewRate: 0 }));
    for (const post of posts) { const bucket = hours[(post.publishedAt || post.createdAt).getHours()]; bucket.posts += 1; bucket.views += post.viewEvents.filter((v: any) => v.viewedAt).length; }
    for (const bucket of hours) bucket.viewRate = bucket.posts ? bucket.views / bucket.posts : 0;
    const bestHour = [...hours].sort((a, b) => b.viewRate - a.viewRate)[0];
    return { success: true, data: { totalPosts: posts.length, totalRecipients: posts.reduce((n: number, p: any) => n + p.recipients.length, 0), totalViews: posts.reduce((n: number, p: any) => n + p.viewEvents.filter((v: any) => v.viewedAt).length, 0), bestHour, hours, comparisons: posts.map((p: any) => ({ id: p.id, type: p.type, publishedAt: p.publishedAt, recipients: p.recipients.length, views: p.viewEvents.filter((v: any) => v.viewedAt).length, viewRate: p.recipients.length ? p.viewEvents.filter((v: any) => v.viewedAt).length / p.recipients.length : 0 })) } };
  });
};
