import { FastifyPluginAsync } from 'fastify';
import crypto from 'crypto';
import {
  SendInteractiveButtonsSchema,
  SendCtaButtonsSchema,
  SendInteractiveListSchema,
  OutboundMessageJob,
  ApiResponse,
} from '@gareen/shared';
import { WarmupGuardService } from '../services/warmup-guard.service.js';

export const interactiveRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticateAny);

  // Helper: check instance & queue job
  const queueInteractiveJob = async (
    targetInstanceId: string,
    to: string,
    interactiveType: 'BUTTONS' | 'CTA' | 'LIST',
    interactiveData: any,
    userId?: string
  ) => {
    const instance = await fastify.prisma.instance.findFirst({
      where: { id: targetInstanceId, userId },
    });

    if (!instance) {
      throw { statusCode: 404, code: 'NOT_FOUND', message: 'Instance not found or unauthorized' };
    }

    if (instance.status !== 'CONNECTED') {
      throw {
        statusCode: 400,
        code: 'INSTANCE_NOT_CONNECTED',
        message: `Instance status is currently "${instance.status}"`,
      };
    }

    // 🛡️ ANTI-BAN: Warm-up Pacing Ladder Quota Check
    const guard = new WarmupGuardService(fastify);
    const check = await guard.checkAndIncrement(targetInstanceId);
    if (!check.allowed) {
      throw {
        statusCode: 429,
        error: 'WarmupQuotaExceeded',
        message: `Account protection active: Daily warm-up limit reached for this instance (${check.currentUsage}/${check.limit} msgs sent). Quota resets at 00:00 UTC to protect account from Meta bans.`,
        tier: check.tierInfo.tier,
        limit: check.limit,
        currentUsage: check.currentUsage,
      };
    }

    const messageId = `interactive_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

    await fastify.prisma.messageLog.create({
      data: {
        instanceId: targetInstanceId,
        messageId,
        toJid: to,
        direction: 'OUTBOUND',
        type: 'BUTTON',
        status: 'QUEUED',
        content: interactiveData.body || interactiveData.title || 'Interactive Message',
      },
    });

    const jobData: OutboundMessageJob = {
      messageId,
      instanceId: targetInstanceId,
      to,
      type: 'BUTTON',
      content: interactiveData.body || interactiveData.title || '',
      interactiveType,
      interactiveData,
      createdAt: new Date().toISOString(),
    };

    await fastify.queues.outbound.add(`interactive:${targetInstanceId}:${messageId}`, jobData, {
      jobId: messageId,
    });

    return {
      messageId,
      status: 'QUEUED',
      type: interactiveType,
    };
  };

  // Helper: resolve active instance if not passed
  const resolveActiveInstance = async (userId?: string, instanceId?: string) => {
    if (instanceId) return instanceId;
    const active = await fastify.prisma.instance.findFirst({
      where: { userId, status: 'CONNECTED' },
      orderBy: { updatedAt: 'desc' },
    });
    if (!active) {
      throw {
        statusCode: 400,
        code: 'NO_ACTIVE_INSTANCE',
        message: 'No connected instance found. Pass "instanceId".',
      };
    }
    return active.id;
  };

  // 1. Quick Reply Buttons (POST /api/v1/instances/:id/messages/interactive-buttons)
  fastify.post('/:id/messages/interactive-buttons', async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = SendInteractiveButtonsSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: parsed.error.errors[0]?.message },
      } satisfies ApiResponse);
    }

    try {
      const result = await queueInteractiveJob(
        id,
        parsed.data.to,
        'BUTTONS',
        {
          body: parsed.data.body,
          footer: parsed.data.footer,
          header: parsed.data.header,
          buttons: parsed.data.buttons,
        },
        request.user.id
      );
      return reply.send({ success: true, data: result } satisfies ApiResponse);
    } catch (err: any) {
      if (err.statusCode === 429) {
        return reply.status(429).send(err);
      }
      return reply.status(err.statusCode || 500).send({
        success: false,
        error: { code: err.code || 'INTERNAL_ERROR', message: err.message },
      } satisfies ApiResponse);
    }
  });

  // Green API Unified: POST /api/v1/sendButtons
  fastify.post('/sendButtons', async (request, reply) => {
    const parsed = SendInteractiveButtonsSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: parsed.error.errors[0]?.message },
      } satisfies ApiResponse);
    }

    try {
      const instanceId = await resolveActiveInstance(request.user.id, parsed.data.instanceId);
      const result = await queueInteractiveJob(
        instanceId,
        parsed.data.to,
        'BUTTONS',
        {
          body: parsed.data.body,
          footer: parsed.data.footer,
          header: parsed.data.header,
          buttons: parsed.data.buttons,
        },
        request.user.id
      );
      return reply.send({ idMessage: result.messageId, status: result.status });
    } catch (err: any) {
      if (err.statusCode === 429) {
        return reply.status(429).send(err);
      }
      return reply.status(err.statusCode || 500).send({
        success: false,
        error: { code: err.code || 'INTERNAL_ERROR', message: err.message },
      } satisfies ApiResponse);
    }
  });

  // 2. CTA & URL Buttons (POST /api/v1/instances/:id/messages/cta-buttons)
  fastify.post('/:id/messages/cta-buttons', async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = SendCtaButtonsSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: parsed.error.errors[0]?.message },
      } satisfies ApiResponse);
    }

    try {
      const result = await queueInteractiveJob(
        id,
        parsed.data.to,
        'CTA',
        {
          body: parsed.data.body,
          footer: parsed.data.footer,
          header: parsed.data.header,
          actions: parsed.data.actions,
        },
        request.user.id
      );
      return reply.send({ success: true, data: result } satisfies ApiResponse);
    } catch (err: any) {
      if (err.statusCode === 429) {
        return reply.status(429).send(err);
      }
      return reply.status(err.statusCode || 500).send({
        success: false,
        error: { code: err.code || 'INTERNAL_ERROR', message: err.message },
      } satisfies ApiResponse);
    }
  });

  // Green API Unified: POST /api/v1/sendCtaButtons
  fastify.post('/sendCtaButtons', async (request, reply) => {
    const parsed = SendCtaButtonsSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: parsed.error.errors[0]?.message },
      } satisfies ApiResponse);
    }

    try {
      const instanceId = await resolveActiveInstance(request.user.id, parsed.data.instanceId);
      const result = await queueInteractiveJob(
        instanceId,
        parsed.data.to,
        'CTA',
        {
          body: parsed.data.body,
          footer: parsed.data.footer,
          header: parsed.data.header,
          actions: parsed.data.actions,
        },
        request.user.id
      );
      return reply.send({ idMessage: result.messageId, status: result.status });
    } catch (err: any) {
      if (err.statusCode === 429) {
        return reply.status(429).send(err);
      }
      return reply.status(err.statusCode || 500).send({
        success: false,
        error: { code: err.code || 'INTERNAL_ERROR', message: err.message },
      } satisfies ApiResponse);
    }
  });

  // 3. Sectioned List Menu (POST /api/v1/instances/:id/messages/interactive-list)
  fastify.post('/:id/messages/interactive-list', async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = SendInteractiveListSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: parsed.error.errors[0]?.message },
      } satisfies ApiResponse);
    }

    try {
      const result = await queueInteractiveJob(
        id,
        parsed.data.to,
        'LIST',
        {
          title: parsed.data.title,
          body: parsed.data.body,
          footer: parsed.data.footer,
          buttonText: parsed.data.buttonText,
          sections: parsed.data.sections,
        },
        request.user.id
      );
      return reply.send({ success: true, data: result } satisfies ApiResponse);
    } catch (err: any) {
      if (err.statusCode === 429) {
        return reply.status(429).send(err);
      }
      return reply.status(err.statusCode || 500).send({
        success: false,
        error: { code: err.code || 'INTERNAL_ERROR', message: err.message },
      } satisfies ApiResponse);
    }
  });

  // Green API Unified: POST /api/v1/sendList
  fastify.post('/sendList', async (request, reply) => {
    const parsed = SendInteractiveListSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: parsed.error.errors[0]?.message },
      } satisfies ApiResponse);
    }

    try {
      const instanceId = await resolveActiveInstance(request.user.id, parsed.data.instanceId);
      const result = await queueInteractiveJob(
        instanceId,
        parsed.data.to,
        'LIST',
        {
          title: parsed.data.title,
          body: parsed.data.body,
          footer: parsed.data.footer,
          buttonText: parsed.data.buttonText,
          sections: parsed.data.sections,
        },
        request.user.id
      );
      return reply.send({ idMessage: result.messageId, status: result.status });
    } catch (err: any) {
      if (err.statusCode === 429) {
        return reply.status(429).send(err);
      }
      return reply.status(err.statusCode || 500).send({
        success: false,
        error: { code: err.code || 'INTERNAL_ERROR', message: err.message },
      } satisfies ApiResponse);
    }
  });
};
