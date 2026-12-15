import { FastifyPluginAsync } from 'fastify';
import crypto from 'crypto';

async function rpc(fastify: any, payload: Record<string, unknown>, timeoutMs = 30000) {
  const requestId = crypto.randomUUID(); const channel = `instance:rpc:response:${requestId}`; const subscriber = fastify.redis.duplicate();
  try {
    await subscriber.subscribe(channel);
    const result = await new Promise<any>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Worker request timed out')), timeoutMs);
      subscriber.on('message', (_channel: string, message: string) => { clearTimeout(timer); resolve(JSON.parse(message)); });
      fastify.redis.publish('instance:rpc:requests', JSON.stringify({ requestId, ...payload })).catch(reject);
    });
    if (!result.success) throw new Error(result.error || 'Worker request failed');
    return result.data;
  } finally { await subscriber.quit(); }
}

export const historyRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticateAny);

  fastify.get('/instances/:instanceId/chats/:chatId/history', async (request, reply) => {
    const { instanceId, chatId } = request.params as any; const query = request.query as any;
    const instance = await fastify.prisma.instance.findFirst({ where: { id: instanceId, userId: request.user.id } });
    if (!instance) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Instance not found' } });
    const phone = decodeURIComponent(chatId).split('@')[0].replace(/\D/g, ''); const limit = Math.min(Math.max(Number(query.limit) || 100, 1), 1000);
    const messages = await fastify.prisma.messageLog.findMany({ where: { instanceId, ...(query.before ? { createdAt: { lt: new Date(query.before) } } : {}), OR: [{ toJid: { contains: phone } }, { fromJid: { contains: phone } }] }, orderBy: { createdAt: 'desc' }, take: limit });
    return { success: true, data: messages.reverse(), meta: { count: messages.length, nextBefore: messages[0]?.createdAt || null } };
  });

  fastify.post('/instances/:instanceId/chats/:chatId/sync-history', async (request, reply) => {
    const { instanceId, chatId } = request.params as any; const body = request.body as any;
    const instance = await fastify.prisma.instance.findFirst({ where: { id: instanceId, userId: request.user.id } });
    if (!instance) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Instance not found' } });
    if (instance.connectionType !== 'BAILEYS') return reply.code(400).send({ success: false, error: { code: 'UNSUPPORTED', message: 'On-demand device history sync is for linked-device instances' } });
    try { return { success: true, data: await rpc(fastify, { action: 'FETCH_HISTORY', instanceId, chatId: decodeURIComponent(chatId), count: Math.min(Number(body?.count) || 50, 500) }, 45000) }; }
    catch (error) { return reply.code(503).send({ success: false, error: { code: 'SYNC_FAILED', message: error instanceof Error ? error.message : String(error) } }); }
  });

  fastify.get('/instances/:instanceId/messages/:messageId/download', async (request, reply) => {
    const { instanceId, messageId } = request.params as any;
    const instance = await fastify.prisma.instance.findFirst({ where: { id: instanceId, userId: request.user.id } });
    if (!instance) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Instance not found' } });
    try {
      const data = await rpc(fastify, { action: 'DOWNLOAD_MEDIA', instanceId, messageId }, 60000);
      const buffer = Buffer.from(data.base64, 'base64'); reply.header('Content-Type', data.mimetype || 'application/octet-stream'); reply.header('Content-Disposition', `attachment; filename="${String(data.fileName || `media-${messageId}`).replace(/["\r\n]/g, '_')}"`); return reply.send(buffer);
    } catch (error) { return reply.code(404).send({ success: false, error: { code: 'DOWNLOAD_FAILED', message: error instanceof Error ? error.message : String(error) } }); }
  });

  fastify.post('/instances/:instanceId/messages/forward', async (request, reply) => {
    const { instanceId } = request.params as any; const body = request.body as any;
    const instance = await fastify.prisma.instance.findFirst({ where: { id: instanceId, userId: request.user.id } });
    if (!instance) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Instance not found' } });
    const source = await fastify.prisma.messageLog.findFirst({ where: { instanceId, OR: [{ id: String(body.messageId) }, { messageId: String(body.messageId) }] } });
    if (!source?.rawMessage) return reply.code(404).send({ success: false, error: { code: 'SOURCE_NOT_FOUND', message: 'Source message or raw payload is unavailable' } });
    const targets: string[] = [...new Set<string>((Array.isArray(body.to) ? body.to : [body.to]).map((value: unknown) => String(value).replace(/\D/g, '')).filter((value: string) => value.length >= 7))]; const queued: string[] = [];
    for (const to of targets) { const messageId = crypto.randomUUID(); await fastify.prisma.messageLog.create({ data: { instanceId, messageId, toJid: to, type: source.type, content: source.content, status: 'QUEUED' } }); await fastify.queues.outbound.add('forward-message', { messageId, instanceId, to, type: source.type, content: source.content || '', createdAt: new Date().toISOString(), metadata: { forwardMessageId: source.id } }, { jobId: messageId }); queued.push(messageId); }
    return reply.code(202).send({ success: true, data: { queued } });
  });
};
