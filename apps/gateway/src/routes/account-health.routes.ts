import { FastifyPluginAsync } from 'fastify';
import { calculateInstanceHealth } from '@gareen/database';

type Body = Record<string, any>;

export const accountHealthRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticateAny);

  const owned = async (userId: string, instanceId: string) => fastify.prisma.instance.findFirst({ where: { id: instanceId, userId } });

  fastify.get('/instances/:instanceId', async (request, reply) => {
    const { instanceId } = request.params as Body;
    if (!await owned(request.user.id, instanceId)) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Instance not found' } });
    return { success: true, data: await calculateInstanceHealth(instanceId, true) };
  });

  fastify.get('/instances/:instanceId/history', async (request, reply) => {
    const { instanceId } = request.params as Body;
    if (!await owned(request.user.id, instanceId)) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Instance not found' } });
    return { success: true, data: await fastify.prisma.instanceHealthSnapshot.findMany({ where: { instanceId }, orderBy: { createdAt: 'desc' }, take: Math.min(Number((request.query as Body).limit || 90), 500) }) };
  });

  fastify.patch('/instances/:instanceId/settings', async (request, reply) => {
    const { instanceId } = request.params as Body; const body = request.body as Body;
    if (!await owned(request.user.id, instanceId)) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Instance not found' } });
    const minimumCampaignHealth = body.minimumCampaignHealth === undefined ? undefined : Math.min(95, Math.max(0, Number(body.minimumCampaignHealth)));
    const contactDailySendLimit = body.contactDailySendLimit === undefined ? undefined : Math.min(100, Math.max(1, Number(body.contactDailySendLimit)));
    const instance = await fastify.prisma.instance.update({ where: { id: instanceId }, data: {
      ...(body.autoPauseRiskyCampaigns !== undefined ? { autoPauseRiskyCampaigns: Boolean(body.autoPauseRiskyCampaigns) } : {}),
      ...(minimumCampaignHealth !== undefined ? { minimumCampaignHealth } : {}),
      ...(contactDailySendLimit !== undefined ? { contactDailySendLimit } : {}),
    }, select: { id: true, autoPauseRiskyCampaigns: true, minimumCampaignHealth: true, contactDailySendLimit: true } });
    return { success: true, data: instance };
  });
};

