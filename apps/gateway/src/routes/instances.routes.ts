import { FastifyPluginAsync } from 'fastify';
import {
  CreateInstanceSchema,
  UpdateInstanceSchema,
  ApiResponse,
  setProfilePictureSchema,
  setProfileStatusSchema,
  getContactInfoSchema,
} from '@gareen/shared';
import { WarmupGuardService } from '../services/warmup-guard.service.js';
import { executeSessionHealthRpc, executePrekeyPruneRpc } from '../services/session-diagnostics-rpc.js';
import { executeProfileRpc } from '../services/profile-rpc.js';

export const instancesRoutes: FastifyPluginAsync = async (fastify) => {
  // Apply authentication (accepts either Dashboard JWT or API Key with instances:manage scope)
  fastify.addHook('preHandler', fastify.authenticateAny);

  fastify.patch('/:id/delivery-settings', async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = request.body as { holdDeliveryUntilReply?: unknown };
    if (typeof body?.holdDeliveryUntilReply !== 'boolean') return reply.code(400).send({ error: 'holdDeliveryUntilReply must be boolean' });
    const instance = await fastify.prisma.instance.findFirst({ where: { id, userId: request.user.id } });
    if (!instance) return reply.code(404).send({ error: 'Instance not found' });
    if (instance.connectionType !== 'BAILEYS') return reply.code(400).send({ error: 'This feature requires a linked-device instance' });
    const updated = await fastify.prisma.instance.update({ where: { id }, data: { holdDeliveryUntilReply: body.holdDeliveryUntilReply } });
    return { success: true, data: { holdDeliveryUntilReply: updated.holdDeliveryUntilReply } };
  });

  // List all instances for the user
  fastify.get('/', async (request, reply) => {
    const instances = await fastify.prisma.instance.findMany({
      where: { userId: request.user.id },
      select: {
        id: true,
        name: true,
        status: true,
        connectionType: true,
        holdDeliveryUntilReply: true,
        qrCode: true,
        phoneNumber: true,
        pushName: true,
        webhookUrl: true,
        proxyUrl: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            messageLogs: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return reply.send({
      success: true,
      data: instances,
    } satisfies ApiResponse);
  });

  // Create a new WhatsApp instance
  fastify.post('/', async (request, reply) => {
    const parseResult = CreateInstanceSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid instance parameters',
          details: parseResult.error.format(),
        },
      } satisfies ApiResponse);
    }

    const { name, webhookUrl, webhookSecret, proxyUrl, connectionType } = parseResult.data;

    const agencyCustomer = await fastify.prisma.agencyCustomer.findFirst({ where: { userId: request.user.id }, orderBy: { createdAt: 'asc' } });
    if (agencyCustomer) {
      if (!agencyCustomer.isActive) return reply.status(403).send({ success: false, error: { code: 'SUBACCOUNT_DISABLED', message: 'This reseller subaccount is disabled' } } satisfies ApiResponse);
      const instanceCount = await fastify.prisma.instance.count({ where: { userId: request.user.id } });
      if (instanceCount >= agencyCustomer.instanceQuota) return reply.status(403).send({ success: false, error: { code: 'INSTANCE_QUOTA_EXCEEDED', message: `Your plan allows ${agencyCustomer.instanceQuota} instances` } } satisfies ApiResponse);
    }

    const instance = await fastify.prisma.instance.create({
      data: {
        name,
        webhookUrl: webhookUrl || null,
        webhookSecret: webhookSecret || null,
        proxyUrl: proxyUrl || null,
        userId: request.user.id,
        status: 'IDLE',
        connectionType,
      },
    });

    // Notify workers to prepare instance via Redis pub/sub
    if (connectionType === 'BAILEYS') {
      await fastify.redis.publish('instance:commands', JSON.stringify({ action: 'INIT', instanceId: instance.id }));
    }

    return reply.status(201).send({
      success: true,
      message: 'Instance created successfully',
      data: instance,
    } satisfies ApiResponse);
  });

  // Get specific instance details
  fastify.get('/:id', async (request, reply) => {
    const { id } = request.params as { id: string };

    const instance = await fastify.prisma.instance.findFirst({
      where: { id, userId: request.user.id },
      include: {
        _count: {
          select: {
            messageLogs: true,
            webhookDeliveries: true,
          },
        },
      },
    });

    if (!instance) {
      return reply.status(404).send({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Instance not found',
        },
      } satisfies ApiResponse);
    }

    return reply.send({
      success: true,
      data: instance,
    } satisfies ApiResponse);
  });

  // Get instance analytics metrics
  fastify.get('/:id/analytics', async (request, reply) => {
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
      },
    } satisfies ApiResponse);
  });

  // Request fresh QR code / start connection
  fastify.post('/:id/qr', async (request, reply) => {
    const { id } = request.params as { id: string };

    const instance = await fastify.prisma.instance.findFirst({
      where: { id, userId: request.user.id },
    });

    if (!instance) {
      return reply.status(404).send({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Instance not found',
        },
      } satisfies ApiResponse);
    }

    // Check if temporary QR exists in Redis
    const cachedQr = await fastify.redis.get(`instance:${id}:qr`);

    // Signal worker to connect or refresh QR
    await fastify.redis.publish('instance:commands', JSON.stringify({
      action: 'START_OR_REFRESH_QR',
      instanceId: id,
    }));

    return reply.send({
      success: true,
      data: {
        instanceId: id,
        status: instance.status,
        qrCode: cachedQr || instance.qrCode,
      },
    } satisfies ApiResponse);
  });

  // Restart instance
  fastify.post('/:id/restart', async (request, reply) => {
    const { id } = request.params as { id: string };

    const instance = await fastify.prisma.instance.findFirst({
      where: { id, userId: request.user.id },
    });

    if (!instance) {
      return reply.status(404).send({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Instance not found',
        },
      } satisfies ApiResponse);
    }

    await fastify.redis.publish('instance:commands', JSON.stringify({
      action: 'RESTART',
      instanceId: id,
    }));

    return reply.send({
      success: true,
      message: 'Instance restart signal sent',
    } satisfies ApiResponse);
  });

  // Disconnect / Logout instance
  fastify.post('/:id/logout', async (request, reply) => {
    const { id } = request.params as { id: string };

    const instance = await fastify.prisma.instance.findFirst({
      where: { id, userId: request.user.id },
    });

    if (!instance) {
      return reply.status(404).send({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Instance not found',
        },
      } satisfies ApiResponse);
    }

    await fastify.redis.publish('instance:commands', JSON.stringify({
      action: 'LOGOUT',
      instanceId: id,
    }));

    return reply.send({
      success: true,
      message: 'Instance logout signal sent',
    } satisfies ApiResponse);
  });

  // Update instance (webhook, proxyUrl, name)
  fastify.patch('/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const parseResult = UpdateInstanceSchema.safeParse(request.body);

    if (!parseResult.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid update parameters',
          details: parseResult.error.format(),
        },
      } satisfies ApiResponse);
    }

    const instance = await fastify.prisma.instance.findFirst({
      where: { id, userId: request.user.id },
    });

    if (!instance) {
      return reply.status(404).send({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Instance not found',
        },
      } satisfies ApiResponse);
    }

    const { name, webhookUrl, webhookSecret, proxyUrl } = parseResult.data;

    const updated = await fastify.prisma.instance.update({
      where: { id, userId: request.user.id },
      data: {
        ...(name !== undefined && { name }),
        ...(webhookUrl !== undefined && { webhookUrl: webhookUrl || null }),
        ...(webhookSecret !== undefined && { webhookSecret: webhookSecret || null }),
        ...(proxyUrl !== undefined && { proxyUrl: proxyUrl || null }),
      },
    });

    return reply.send({
      success: true,
      message: 'Instance updated successfully',
      data: updated,
    } satisfies ApiResponse);
  });

  // Delete instance and purge credentials
  fastify.delete('/:id', async (request, reply) => {
    const { id } = request.params as { id: string };

    const instance = await fastify.prisma.instance.findFirst({
      where: { id, userId: request.user.id },
    });

    if (!instance) {
      return reply.status(404).send({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Instance not found',
        },
      } satisfies ApiResponse);
    }

    // Stop session in worker
    await fastify.redis.publish('instance:commands', JSON.stringify({
      action: 'TERMINATE',
      instanceId: id,
    }));

    // Cascade deletes session keys, message logs, deliveries
    await fastify.prisma.instance.delete({
      where: { id, userId: request.user.id },
    });

    return reply.send({
      success: true,
      message: 'Instance deleted successfully',
    } satisfies ApiResponse);
  });

  // Get instance warm-up stats & pacing ladder diagnostics
  fastify.get('/:id/warmup-stats', async (request, reply) => {
    const { id } = request.params as { id: string };

    const instance = await fastify.prisma.instance.findFirst({
      where: { id, userId: request.user.id },
    });

    if (!instance) {
      return reply.status(404).send({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Instance not found',
        },
      } satisfies ApiResponse);
    }

    const guard = new WarmupGuardService(fastify);
    const stats = await guard.getWarmupStats(id);

    return reply.send({
      success: true,
      data: stats,
    } satisfies ApiResponse);
  });

  // Get live session socket health & watchdog diagnostics
  fastify.get('/:id/health', async (request, reply) => {
    const { id } = request.params as { id: string };

    const instance = await fastify.prisma.instance.findFirst({
      where: { id, userId: request.user.id },
    });

    if (!instance) {
      return reply.status(404).send({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Instance not found',
        },
      } satisfies ApiResponse);
    }

    try {
      const healthRes = await executeSessionHealthRpc(fastify.redis, id);
      return reply.send({
        success: true,
        data: healthRes.data || {
          instanceId: id,
          dbStatus: instance.status,
          wsReadyState: -1,
          wsStatusText: 'NOT_LOADED',
          lockOwned: false,
          isZombie: false,
        },
      } satisfies ApiResponse);
    } catch (err: any) {
      return reply.send({
        success: true,
        data: {
          instanceId: id,
          dbStatus: instance.status,
          wsReadyState: -1,
          wsStatusText: 'NOT_LOADED',
          lockOwned: false,
          isZombie: false,
          error: err.message,
        },
      } satisfies ApiResponse);
    }
  });

  // Manually trigger pre-key database pruning
  fastify.post('/:id/prune-keys', async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = (request.body as any) || {};

    const instance = await fastify.prisma.instance.findFirst({
      where: { id, userId: request.user.id },
    });

    if (!instance) {
      return reply.status(404).send({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Instance not found',
        },
      } satisfies ApiResponse);
    }

    try {
      const pruneRes = await executePrekeyPruneRpc(fastify.redis, id, {
        minAgeDays: body.minAgeDays,
        keepLatestCount: body.keepLatestCount,
      });

      return reply.send({
        success: true,
        message: 'Pre-key pruning executed successfully',
        data: pruneRes.data,
      } satisfies ApiResponse);
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        error: {
          code: 'PRUNE_FAILED',
          message: err.message || 'Failed to execute pre-key pruning',
        },
      } satisfies ApiResponse);
    }
  });

  // ── 📵 Incoming Call Suppression Engine — Settings ─────────────────────────

  // GET /instances/:id/call-settings — Read current call suppression config
  fastify.get('/:id/call-settings', async (request, reply) => {
    const { id } = request.params as { id: string };

    const instance = await fastify.prisma.instance.findFirst({
      where: { id, userId: request.user.id },
      select: {
        id: true,
        disableIncomingCalls: true,
        simulateCalling: true,
        autoRejectCallMessage: true,
      },
    });

    if (!instance) {
      return reply.status(404).send({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Instance not found' },
      } satisfies ApiResponse);
    }

    return reply.send({
      success: true,
      data: instance,
    } satisfies ApiResponse);
  });

  // PATCH /instances/:id/call-settings — Update call suppression config
  fastify.patch('/:id/call-settings', async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = request.body as {
      disableIncomingCalls?: boolean;
      simulateCalling?: boolean;
      autoRejectCallMessage?: string | null;
    };

    // Validate ownership first
    const existing = await fastify.prisma.instance.findFirst({
      where: { id, userId: request.user.id },
    });

    if (!existing) {
      return reply.status(404).send({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Instance not found' },
      } satisfies ApiResponse);
    }

    // Build update payload — only include defined fields
    const updateData: Record<string, any> = {};
    if (typeof body.disableIncomingCalls === 'boolean') {
      updateData.disableIncomingCalls = body.disableIncomingCalls;
    }
    if (typeof body.simulateCalling === 'boolean') {
      updateData.simulateCalling = body.simulateCalling;
    }
    if (body.autoRejectCallMessage !== undefined) {
      // Allow null/empty string to clear the message
      updateData.autoRejectCallMessage =
        body.autoRejectCallMessage?.trim() || null;
    }

    const updated = await fastify.prisma.instance.update({
      where: { id, userId: request.user.id },
      data: updateData,
      select: {
        id: true,
        disableIncomingCalls: true,
        simulateCalling: true,
        autoRejectCallMessage: true,
      },
    });

    return reply.send({
      success: true,
      message: 'Call settings updated successfully',
      data: updated,
    } satisfies ApiResponse);
  });
  // ──────────────────────────────────────────────────────────────────────────

  // ── ACCOUNT & PROFILE MANAGEMENT ──────────────────────────────────────────
  // 1. POST /instances/:id/profile/picture
  fastify.post('/:id/profile/picture', async (request, reply) => {
    const { id } = request.params as { id: string };
    const parseResult = setProfilePictureSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parseResult.error.errors[0]?.message || 'Invalid profile picture parameters',
          details: parseResult.error.format(),
        },
      } satisfies ApiResponse);
    }

    const { url } = parseResult.data;

    const instance = await fastify.prisma.instance.findFirst({
      where: { id, userId: request.user.id },
    });
    if (!instance) {
      return reply.status(404).send({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Instance not found or unauthorized' },
      } satisfies ApiResponse);
    }

    try {
      const result = await executeProfileRpc(fastify, id, 'SET_PROFILE_PICTURE', { url });
      return reply.send({ success: true, ...result });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        error: { code: 'PROFILE_RPC_ERROR', message: err.message || 'Failed to update profile picture' },
      } satisfies ApiResponse);
    }
  });

  // 2. POST /instances/:id/profile/status
  fastify.post('/:id/profile/status', async (request, reply) => {
    const { id } = request.params as { id: string };
    const parseResult = setProfileStatusSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parseResult.error.errors[0]?.message || 'Invalid profile status parameters',
          details: parseResult.error.format(),
        },
      } satisfies ApiResponse);
    }

    const { status } = parseResult.data;

    const instance = await fastify.prisma.instance.findFirst({
      where: { id, userId: request.user.id },
    });
    if (!instance) {
      return reply.status(404).send({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Instance not found or unauthorized' },
      } satisfies ApiResponse);
    }

    try {
      const result = await executeProfileRpc(fastify, id, 'SET_PROFILE_STATUS', { status });
      return reply.send({ success: true, ...result });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        error: { code: 'PROFILE_RPC_ERROR', message: err.message || 'Failed to update profile status' },
      } satisfies ApiResponse);
    }
  });

  // 3. POST /instances/:id/contacts/info
  fastify.post('/:id/contacts/info', async (request, reply) => {
    const { id } = request.params as { id: string };
    const parseResult = getContactInfoSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parseResult.error.errors[0]?.message || 'Invalid contact info parameters',
          details: parseResult.error.format(),
        },
      } satisfies ApiResponse);
    }

    const { chatId } = parseResult.data;

    const instance = await fastify.prisma.instance.findFirst({
      where: { id, userId: request.user.id },
    });
    if (!instance) {
      return reply.status(404).send({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Instance not found or unauthorized' },
      } satisfies ApiResponse);
    }

    try {
      const result = await executeProfileRpc(fastify, id, 'GET_CONTACT_INFO', { chatId });
      return reply.send({ success: true, data: result });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        error: { code: 'PROFILE_RPC_ERROR', message: err.message || 'Failed to get contact info' },
      } satisfies ApiResponse);
    }
  });

  // Fetch only profile pictures in one request. This avoids running the much
  // heavier contact-info/status lookup once per sidebar row.
  fastify.post('/:id/contacts/avatars', async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = request.body as { chatIds?: unknown };
    const chatIds = Array.isArray(body?.chatIds)
      ? [...new Set(body.chatIds.filter((value): value is string => typeof value === 'string' && value.length > 0))].slice(0, 100)
      : [];
    if (!chatIds.length) {
      return { success: true, data: {} };
    }
    const instance = await fastify.prisma.instance.findFirst({ where: { id, userId: request.user.id }, select: { id: true } });
    if (!instance) {
      return reply.status(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Instance not found or unauthorized' } });
    }
    const avatars: Record<string, { url: string | null; name: string | null; phone: string | null }> = {};
    const plans = await Promise.all(chatIds.map(async (chatId) => {
      const mappedPhone = chatId.endsWith('@lid')
        ? await fastify.redis.get(`map:lid_to_pn:${chatId}`)
        : null;
      const raw = mappedPhone?.replace(/\D/g, '') || '';
      const normalizedPhone = raw.startsWith('0') && raw.length === 11 ? `92${raw.slice(1)}` : raw;
      const target = normalizedPhone ? `${normalizedPhone}@s.whatsapp.net` : chatId;
      const cachedName = await fastify.redis.get(`contact:name:${id}:${chatId}`);
      return { chatId, target, mappedPhone: normalizedPhone || null, cachedName };
    }));
    const results = new Map<string, any>();
    const targets = [...new Set(plans.map(plan => plan.target))];
    for (let offset = 0; offset < targets.length; offset += 8) {
      await Promise.all(targets.slice(offset, offset + 8).map(async (target) => {
        try {
          results.set(target, await executeProfileRpc(fastify, id, 'GET_AVATAR', { chatId: target }));
        } catch {
          results.set(target, null);
        }
      }));
    }
    for (const plan of plans) {
      const result = results.get(plan.target);
      const name = plan.cachedName || result?.name || (await fastify.redis.get(`contact:name:${id}:${plan.chatId}`)) || (await fastify.redis.get(`contact:name:${id}:${plan.target}`)) || null;
      const entry = {
        url: result?.urlAvatar || null,
        name,
        phone: plan.mappedPhone || result?.phone || null,
      };
      avatars[plan.chatId] = entry;
      if (plan.target !== plan.chatId) {
        avatars[plan.target] = entry;
      }
    }
    return reply.send({ success: true, data: avatars });
  });
};

