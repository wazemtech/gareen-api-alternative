import { FastifyPluginAsync } from 'fastify';
import { ApiResponse } from '@gareen/shared';

export const analyticsRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticateAny);

  // Overall analytics for user's account
  fastify.get('/', async (request, reply) => {
    const userId = request.user.id;

    const instances = await fastify.prisma.instance.findMany({
      where: { userId },
      select: { id: true, name: true, status: true, phoneNumber: true },
    });

    const instanceIds = instances.map((i) => i.id);

    if (instanceIds.length === 0) {
      return reply.send({
        success: true,
        data: {
          totalInstances: 0,
          connectedInstances: 0,
          totalMessages: 0,
          sentMessages: 0,
          failedMessages: 0,
          inboundMessages: 0,
          outboundMessages: 0,
          deliveryRate: 0,
          byType: {},
          recentLogs: [],
          queueMetrics: { waiting: 0, active: 0, completed: 0, failed: 0 },
        },
      } satisfies ApiResponse);
    }

    const [
      totalMessages,
      sentMessages,
      failedMessages,
      inboundMessages,
      outboundMessages,
      typeGroups,
      recentLogs,
    ] = await Promise.all([
      fastify.prisma.messageLog.count({
        where: { instanceId: { in: instanceIds } },
      }),
      fastify.prisma.messageLog.count({
        where: { instanceId: { in: instanceIds }, status: { in: ['SENT', 'DELIVERED', 'READ'] } },
      }),
      fastify.prisma.messageLog.count({
        where: { instanceId: { in: instanceIds }, status: 'FAILED' },
      }),
      fastify.prisma.messageLog.count({
        where: { instanceId: { in: instanceIds }, direction: 'INBOUND' },
      }),
      fastify.prisma.messageLog.count({
        where: { instanceId: { in: instanceIds }, direction: 'OUTBOUND' },
      }),
      fastify.prisma.messageLog.groupBy({
        by: ['type'],
        where: { instanceId: { in: instanceIds } },
        _count: { id: true },
      }),
      fastify.prisma.messageLog.findMany({
        where: { instanceId: { in: instanceIds } },
        take: 10,
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    // Fetch queue metrics from BullMQ
    let queueMetrics: Record<string, number> = { waiting: 0, active: 0, completed: 0, failed: 0 };
    try {
      if (fastify.queues?.outbound) {
        const counts = await fastify.queues.outbound.getJobCounts(
          'waiting',
          'active',
          'completed',
          'failed'
        );
        queueMetrics = { ...queueMetrics, ...counts };
      }
    } catch {
      // Ignore queue error if Redis busy
    }

    const byType = typeGroups.reduce((acc, curr) => {
      acc[curr.type] = curr._count.id;
      return acc;
    }, {} as Record<string, number>);

    const deliveryRate = totalMessages > 0 ? Math.round((sentMessages / totalMessages) * 100) : 100;

    return reply.send({
      success: true,
      data: {
        totalInstances: instances.length,
        connectedInstances: instances.filter((i) => i.status === 'CONNECTED').length,
        totalMessages,
        sentMessages,
        failedMessages,
        inboundMessages,
        outboundMessages,
        deliveryRate,
        byType,
        recentLogs,
        queueMetrics,
      },
    } satisfies ApiResponse);
  });

  // Instance-specific analytics
  fastify.get('/:id', async (request, reply) => {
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

    const [
      totalMessages,
      sentMessages,
      failedMessages,
      inboundMessages,
      outboundMessages,
      typeGroups,
      recentLogs,
      webhookDeliveriesCount,
    ] = await Promise.all([
      fastify.prisma.messageLog.count({ where: { instanceId } }),
      fastify.prisma.messageLog.count({
        where: { instanceId, status: { in: ['SENT', 'DELIVERED', 'READ'] } },
      }),
      fastify.prisma.messageLog.count({ where: { instanceId, status: 'FAILED' } }),
      fastify.prisma.messageLog.count({ where: { instanceId, direction: 'INBOUND' } }),
      fastify.prisma.messageLog.count({ where: { instanceId, direction: 'OUTBOUND' } }),
      fastify.prisma.messageLog.groupBy({
        by: ['type'],
        where: { instanceId },
        _count: { id: true },
      }),
      fastify.prisma.messageLog.findMany({
        where: { instanceId },
        take: 20,
        orderBy: { createdAt: 'desc' },
      }),
      fastify.prisma.webhookDelivery.count({ where: { instanceId } }),
    ]);

    const byType = typeGroups.reduce((acc, curr) => {
      acc[curr.type] = curr._count.id;
      return acc;
    }, {} as Record<string, number>);

    const deliveryRate = totalMessages > 0 ? Math.round((sentMessages / totalMessages) * 100) : 100;

    return reply.send({
      success: true,
      data: {
        instanceId,
        instanceName: instance.name,
        status: instance.status,
        phoneNumber: instance.phoneNumber,
        proxyUrl: instance.proxyUrl,
        webhookUrl: instance.webhookUrl,
        totalMessages,
        sentMessages,
        failedMessages,
        inboundMessages,
        outboundMessages,
        deliveryRate,
        byType,
        recentLogs,
        webhookDeliveriesCount,
      },
    } satisfies ApiResponse);
  });
};
