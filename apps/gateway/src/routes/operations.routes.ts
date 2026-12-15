import crypto from 'crypto';
import { FastifyPluginAsync } from 'fastify';
import type { OutboundMessageJob } from '@gareen/shared';
import { executeOperationsRpc } from '../services/operations-rpc.js';

type Body = Record<string, any>;

async function ownedInstance(fastify: any, userId: string, instanceId: string) {
  return fastify.prisma.instance.findFirst({ where: { id: instanceId, userId } });
}

function serializeJob(job: any, position: number | null = null) {
  const state = job.finishedOn ? 'completed' : job.failedReason ? 'failed' : job.processedOn ? 'active' : job.delay > 0 ? 'delayed' : 'waiting';
  return {
    id: String(job.id),
    messageId: job.data?.messageId,
    instanceId: job.data?.instanceId,
    to: job.data?.to,
    type: job.data?.type,
    contentPreview: String(job.data?.content || '').slice(0, 160),
    priority: Number(job.opts?.priority || 0),
    attemptsMade: job.attemptsMade,
    maxAttempts: Number(job.opts?.attempts || 1),
    state,
    position,
    createdAt: new Date(job.timestamp).toISOString(),
    scheduledFor: new Date(job.timestamp + Number(job.delay || 0)).toISOString(),
    estimatedDispatchAt: position ? new Date(Math.max(Date.now(), job.timestamp + Number(job.delay || 0)) + position * 4_000).toISOString() : null,
    failedReason: job.failedReason || null,
  };
}

export const operationsRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticateAny);

  // Message queue management
  fastify.get('/instances/:instanceId/queue', async (request, reply) => {
    const { instanceId } = request.params as Body;
    if (!await ownedInstance(fastify, request.user.id, instanceId)) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Instance not found' } });
    const query = request.query as Body;
    const states = String(query.states || 'waiting,delayed,active,failed').split(',') as any[];
    const jobs = await fastify.queues.outbound.getJobs(states, 0, Math.min(Number(query.limit || 200) - 1, 499), true);
    const filtered = jobs.filter((job: any) => job.data.instanceId === instanceId);
    const paused = await fastify.redis.exists(`queue:paused:${instanceId}`);
    return { success: true, data: filtered.map((job: any, index: number) => serializeJob(job, index + 1)), meta: { paused: Boolean(paused), count: filtered.length } };
  });

  fastify.get('/instances/:instanceId/queue/count', async (request, reply) => {
    const { instanceId } = request.params as Body;
    if (!await ownedInstance(fastify, request.user.id, instanceId)) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Instance not found' } });
    const jobs = await fastify.queues.outbound.getJobs(['waiting', 'delayed', 'active', 'failed'], 0, 4999, true);
    const own = jobs.filter((job: any) => job.data.instanceId === instanceId);
    const counts = own.reduce((acc: Record<string, number>, job: any) => {
      const state = job.failedReason ? 'failed' : job.processedOn ? 'active' : job.delay > 0 ? 'delayed' : 'waiting';
      acc[state] = (acc[state] || 0) + 1; return acc;
    }, {});
    return { success: true, data: { total: own.length, ...counts, paused: Boolean(await fastify.redis.exists(`queue:paused:${instanceId}`)) } };
  });

  fastify.post('/instances/:instanceId/queue/pause', async (request, reply) => {
    const { instanceId } = request.params as Body;
    if (!await ownedInstance(fastify, request.user.id, instanceId)) return reply.code(404).send({ success: false });
    await fastify.redis.set(`queue:paused:${instanceId}`, JSON.stringify({ at: new Date().toISOString(), by: request.user.actorId || request.user.id }));
    return { success: true, data: { paused: true } };
  });

  fastify.post('/instances/:instanceId/queue/resume', async (request, reply) => {
    const { instanceId } = request.params as Body;
    if (!await ownedInstance(fastify, request.user.id, instanceId)) return reply.code(404).send({ success: false });
    await fastify.redis.del(`queue:paused:${instanceId}`);
    return { success: true, data: { paused: false } };
  });

  fastify.delete('/instances/:instanceId/queue', async (request, reply) => {
    const { instanceId } = request.params as Body;
    if (!await ownedInstance(fastify, request.user.id, instanceId)) return reply.code(404).send({ success: false });
    const jobs = await fastify.queues.outbound.getJobs(['waiting', 'delayed', 'failed'], 0, 9999, true);
    const own = jobs.filter((job: any) => job.data.instanceId === instanceId);
    await Promise.all(own.map(async (job: any) => { await job.remove(); }));
    await fastify.prisma.messageLog.updateMany({ where: { instanceId, status: { in: ['PENDING', 'QUEUED'] } }, data: { status: 'FAILED', errorMessage: 'Cancelled by queue administrator' } });
    return { success: true, data: { removed: own.length } };
  });

  fastify.delete('/instances/:instanceId/queue/:jobId', async (request, reply) => {
    const { instanceId, jobId } = request.params as Body;
    if (!await ownedInstance(fastify, request.user.id, instanceId)) return reply.code(404).send({ success: false });
    const job = await fastify.queues.outbound.getJob(jobId);
    if (!job || job.data.instanceId !== instanceId) return reply.code(404).send({ success: false, error: { code: 'JOB_NOT_FOUND', message: 'Queue job not found' } });
    if (await job.isActive()) return reply.code(409).send({ success: false, error: { code: 'JOB_ACTIVE', message: 'An active job cannot be cancelled' } });
    await job.remove();
    await fastify.prisma.messageLog.updateMany({ where: { instanceId, messageId: job.data.messageId }, data: { status: 'FAILED', errorMessage: 'Cancelled by queue administrator' } });
    return { success: true, data: { removed: true } };
  });

  fastify.patch('/instances/:instanceId/queue/:jobId/priority', async (request, reply) => {
    const { instanceId, jobId } = request.params as Body; const priority = Math.max(0, Number((request.body as Body)?.priority || 0));
    if (!await ownedInstance(fastify, request.user.id, instanceId)) return reply.code(404).send({ success: false });
    const job = await fastify.queues.outbound.getJob(jobId);
    if (!job || job.data.instanceId !== instanceId) return reply.code(404).send({ success: false, error: { code: 'JOB_NOT_FOUND', message: 'Queue job not found' } });
    if (typeof (job as any).changePriority !== 'function') return reply.code(409).send({ success: false, error: { code: 'PRIORITY_UNAVAILABLE', message: 'Queue driver does not support changing job priority' } });
    await (job as any).changePriority({ priority });
    await fastify.redis.publish('instance:events', JSON.stringify({ instanceId, event: 'queue:updated', data: { jobId, priority } }));
    return { success: true, data: { jobId, priority } };
  });

  fastify.post('/instances/:instanceId/queue/:messageId/retry', async (request, reply) => {
    const { instanceId, messageId } = request.params as Body;
    if (!await ownedInstance(fastify, request.user.id, instanceId)) return reply.code(404).send({ success: false });
    const log = await fastify.prisma.messageLog.findFirst({ where: { instanceId, messageId } });
    if (!log) return reply.code(404).send({ success: false, error: { code: 'MESSAGE_NOT_FOUND', message: 'Message log not found' } });
    const newMessageId = crypto.randomUUID();
    const data: OutboundMessageJob = { messageId: newMessageId, instanceId, to: log.toJid, type: log.type as any, content: log.content || '', mediaUrl: log.mediaUrl || undefined, createdAt: new Date().toISOString(), metadata: { retriedFrom: messageId } };
    await fastify.prisma.messageLog.create({ data: { instanceId, messageId: newMessageId, toJid: log.toJid, type: log.type, content: log.content, mediaUrl: log.mediaUrl, status: 'QUEUED' } });
    await fastify.queues.outbound.add('manual-retry', data, { jobId: newMessageId, priority: Number((request.body as Body)?.priority || 0) });
    return reply.code(202).send({ success: true, data: { messageId: newMessageId, retriedFrom: messageId } });
  });

  // Calls journal and callback tasks
  fastify.get('/instances/:instanceId/calls', async (request, reply) => {
    const { instanceId } = request.params as Body; const query = request.query as Body;
    if (!await ownedInstance(fastify, request.user.id, instanceId)) return reply.code(404).send({ success: false });
    const calls = await fastify.prisma.callLog.findMany({ where: { instanceId, ...(query.status ? { status: query.status } : {}), ...(query.direction ? { direction: query.direction } : {}) }, orderBy: { startedAt: 'desc' }, take: Math.min(Number(query.limit || 250), 1000) });
    return { success: true, data: calls };
  });

  fastify.get('/instances/:instanceId/calls/analytics', async (request, reply) => {
    const { instanceId } = request.params as Body;
    if (!await ownedInstance(fastify, request.user.id, instanceId)) return reply.code(404).send({ success: false });
    const since = new Date(Date.now() - Math.max(Number((request.query as Body).days || 30), 1) * 86_400_000);
    const calls = await fastify.prisma.callLog.findMany({ where: { instanceId, startedAt: { gte: since } } });
    const byStatus = calls.reduce((a: Record<string, number>, c: any) => { a[c.status] = (a[c.status] || 0) + 1; return a; }, {});
    const durations = calls.map((c: any) => c.durationSeconds).filter((v: any) => typeof v === 'number');
    return { success: true, data: { total: calls.length, voice: calls.filter((c: any) => !c.isVideo).length, video: calls.filter((c: any) => c.isVideo).length, byStatus, averageDurationSeconds: durations.length ? Math.round(durations.reduce((a: number, b: number) => a + b, 0) / durations.length) : 0, callbackPending: calls.filter((c: any) => c.callbackStatus === 'PENDING').length } };
  });

  fastify.patch('/instances/:instanceId/calls/:callId/callback', async (request, reply) => {
    const { instanceId, callId } = request.params as Body; const body = request.body as Body;
    if (!await ownedInstance(fastify, request.user.id, instanceId)) return reply.code(404).send({ success: false });
    const call = await fastify.prisma.callLog.findFirst({ where: { instanceId, OR: [{ id: callId }, { callId }] } });
    if (!call) return reply.code(404).send({ success: false, error: { code: 'CALL_NOT_FOUND', message: 'Call not found' } });
    return { success: true, data: await fastify.prisma.callLog.update({ where: { id: call.id }, data: { callbackStatus: String(body.status || 'PENDING'), callbackAssigneeId: body.assigneeId || null, callbackDueAt: body.dueAt ? new Date(body.dueAt) : null, notes: body.notes ?? call.notes } }) };
  });

  // Connection timeline and synchronization control
  fastify.get('/instances/:instanceId/connection-timeline', async (request, reply) => {
    const { instanceId } = request.params as Body;
    if (!await ownedInstance(fastify, request.user.id, instanceId)) return reply.code(404).send({ success: false });
    return { success: true, data: await fastify.prisma.instanceStateEvent.findMany({ where: { instanceId }, orderBy: { occurredAt: 'desc' }, take: Math.min(Number((request.query as Body).limit || 250), 1000) }), realtime: { transport: 'socket.io', room: `instance:${instanceId}`, events: ['instance:qr', 'instance:status', 'sync:progress'], qrTtlSeconds: 60 } };
  });

  fastify.get('/instances/:instanceId/sync', async (request, reply) => {
    const { instanceId } = request.params as Body;
    if (!await ownedInstance(fastify, request.user.id, instanceId)) return reply.code(404).send({ success: false });
    const [runs, health] = await Promise.all([
      fastify.prisma.syncRun.findMany({ where: { instanceId }, orderBy: { createdAt: 'desc' }, take: 50 }),
      executeOperationsRpc(fastify.redis, { instanceId, action: 'FULL_SYNC', payload: { healthOnly: true } }).catch(() => null),
    ]);
    return { success: true, data: { runs, health: health?.data || null } };
  });

  fastify.post('/instances/:instanceId/sync', async (request, reply) => {
    const { instanceId } = request.params as Body;
    if (!await ownedInstance(fastify, request.user.id, instanceId)) return reply.code(404).send({ success: false });
    const run = await fastify.prisma.syncRun.create({ data: { instanceId, type: String((request.body as Body)?.type || 'FULL'), status: 'QUEUED' } });
    const result = await executeOperationsRpc(fastify.redis, { instanceId, action: 'FULL_SYNC', syncRunId: run.id }, 60_000);
    if (!result.success) return reply.code(503).send({ success: false, error: { code: 'SYNC_FAILED', message: result.error || 'Sync could not start' } });
    return reply.code(202).send({ success: true, data: await fastify.prisma.syncRun.findUnique({ where: { id: run.id } }) });
  });

  // Native WhatsApp address-book operations, mirrored into CRM by the worker.
  fastify.post('/instances/:instanceId/native-contacts', async (request, reply) => {
    const { instanceId } = request.params as Body; const body = request.body as Body;
    if (!await ownedInstance(fastify, request.user.id, instanceId)) return reply.code(404).send({ success: false });
    if (!body.phone || !body.name) return reply.code(400).send({ success: false, error: { code: 'INVALID_INPUT', message: 'phone and name are required' } });
    const result = await executeOperationsRpc(fastify.redis, { instanceId, action: 'NATIVE_CONTACT_ADD', jid: String(body.phone), name: String(body.name), organization: body.organization });
    return reply.code(result.success ? 201 : 400).send({ success: result.success, data: result.data, ...(result.error ? { error: { code: 'CONTACT_SYNC_FAILED', message: result.error } } : {}) });
  });

  fastify.put('/instances/:instanceId/native-contacts/:jid', async (request, reply) => {
    const { instanceId, jid } = request.params as Body; const body = request.body as Body;
    if (!await ownedInstance(fastify, request.user.id, instanceId)) return reply.code(404).send({ success: false });
    const result = await executeOperationsRpc(fastify.redis, { instanceId, action: 'NATIVE_CONTACT_EDIT', jid: decodeURIComponent(jid), name: String(body.name || ''), organization: body.organization });
    return reply.code(result.success ? 200 : 400).send({ success: result.success, data: result.data, ...(result.error ? { error: { code: 'CONTACT_SYNC_FAILED', message: result.error } } : {}) });
  });

  fastify.delete('/instances/:instanceId/native-contacts/:jid', async (request, reply) => {
    const { instanceId, jid } = request.params as Body;
    if (!await ownedInstance(fastify, request.user.id, instanceId)) return reply.code(404).send({ success: false });
    const result = await executeOperationsRpc(fastify.redis, { instanceId, action: 'NATIVE_CONTACT_DELETE', jid: decodeURIComponent(jid) });
    return reply.code(result.success ? 200 : 400).send({ success: result.success, data: result.data, ...(result.error ? { error: { code: 'CONTACT_SYNC_FAILED', message: result.error } } : {}) });
  });

  fastify.get('/instances/:instanceId/native-contacts/audit', async (request, reply) => {
    const { instanceId } = request.params as Body;
    if (!await ownedInstance(fastify, request.user.id, instanceId)) return reply.code(404).send({ success: false });
    return { success: true, data: await fastify.prisma.contactSyncAudit.findMany({ where: { instanceId }, orderBy: { createdAt: 'desc' }, take: 500 }) };
  });
};
