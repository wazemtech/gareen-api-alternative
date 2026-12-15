import { FastifyPluginAsync } from 'fastify';
import crypto from 'crypto';
import { InboundWebhookJob, ApiResponse } from '@gareen/shared';

export const webhooksRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticateAny);

  // View webhook delivery logs for an instance
  fastify.get('/:id/webhooks/deliveries', async (request, reply) => {
    const { id: instanceId } = request.params as { id: string };

    const instance = await fastify.prisma.instance.findFirst({
      where: { id: instanceId, userId: request.user.id },
      select: { id: true },
    });
    if (!instance) {
      return reply.status(404).send({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Instance not found' },
      } satisfies ApiResponse);
    }

    const deliveries = await fastify.prisma.webhookDelivery.findMany({
      where: { instanceId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return reply.send({
      success: true,
      data: deliveries,
    } satisfies ApiResponse);
  });

  // Test webhook endpoint
  fastify.post('/:id/webhooks/test', async (request, reply) => {
    const { id: instanceId } = request.params as { id: string };

    const instance = await fastify.prisma.instance.findFirst({
      where: { id: instanceId, userId: request.user.id },
    });

    if (!instance) {
      return reply.status(404).send({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Instance not found' },
      } satisfies ApiResponse);
    }

    if (!instance.webhookUrl) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'NO_WEBHOOK_URL',
          message: 'This instance does not have a configured webhook URL',
        },
      } satisfies ApiResponse);
    }

    const testJob: InboundWebhookJob = {
      instanceId,
      event: 'connection.update',
      webhookUrl: instance.webhookUrl,
      webhookSecret: instance.webhookSecret || undefined,
      retryCount: 0,
      maxRetries: 3,
      timestamp: new Date().toISOString(),
      data: {
        type: 'WEBHOOK_PING_TEST',
        status: instance.status,
        timestamp: new Date().toISOString(),
      },
    };

    const testId = crypto.randomUUID();
    await fastify.queues.inbound.add(`test-webhook:${instanceId}:${testId}`, testJob, {
      jobId: `test-webhook:${instanceId}:${testId}`,
    });

    return reply.send({
      success: true,
      message: 'Test webhook event pushed to delivery queue',
    } satisfies ApiResponse);
  });
};
