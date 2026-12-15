import { FastifyPluginAsync } from 'fastify';
import crypto from 'crypto';
import {
  SendTextMessageSchema,
  SendMediaMessageSchema,
  OutboundMessageJob,
  ApiResponse,
  sendPollSchema,
  sendLocationSchema,
  sendContactSchema,
} from '@gareen/shared';
import { WarmupGuardService } from '../services/warmup-guard.service.js';

export const messagesRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticateAny);

  // Helper to resolve instance for the requesting user
  const resolveInstance = async (instanceId?: string, userId?: string) => {
    if (instanceId && userId) {
      return fastify.prisma.instance.findFirst({
        where: { id: instanceId, userId },
      });
    }
    if (userId) {
      let inst = await fastify.prisma.instance.findFirst({
        where: { userId, status: 'CONNECTED' },
        orderBy: { updatedAt: 'desc' },
      });
      if (!inst) {
        inst = await fastify.prisma.instance.findFirst({
          where: { userId },
          orderBy: { updatedAt: 'desc' },
        });
      }
      return inst;
    }
    return null;
  };

  // Unified /send endpoint supporting direct instanceId in request body (Step 5 cURL)
  fastify.post('/send', async (request, reply) => {
    const body = request.body as {
      instanceId?: string;
      to?: string;
      message?: string;
      text?: string;
    };

    const instanceId = body?.instanceId;
    const to = body?.to;
    const text = body?.message || body?.text;

    if (!instanceId || !to || !text) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Fields "instanceId", "to", and "message" are required.',
        },
      } satisfies ApiResponse);
    }

    const instance = await fastify.prisma.instance.findFirst({
      where: { id: instanceId, userId: request.user.id },
    });

    if (!instance) {
      return reply.status(404).send({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Instance not found or unauthorized',
        },
      } satisfies ApiResponse);
    }

    if (instance.status !== 'CONNECTED') {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'INSTANCE_NOT_CONNECTED',
          message: `Cannot send message. Instance status is currently "${instance.status}"`,
        },
      } satisfies ApiResponse);
    }

    // 🛡️ ANTI-BAN: Warm-up Pacing Ladder Quota Check
    const guard = new WarmupGuardService(fastify);
    const check = await guard.checkAndIncrement(instanceId);
    if (!check.allowed) {
      return reply.status(429).send({
        error: 'WarmupQuotaExceeded',
        message: `Account protection active: Daily warm-up limit reached for this instance (${check.currentUsage}/${check.limit} msgs sent). Quota resets at 00:00 UTC to protect account from Meta bans.`,
        tier: check.tierInfo.tier,
        limit: check.limit,
        currentUsage: check.currentUsage,
      });
    }

    const messageId = `msg_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

    const messageLog = await fastify.prisma.messageLog.create({
      data: {
        instanceId,
        messageId,
        toJid: to,
        direction: 'OUTBOUND',
        type: 'TEXT',
        status: 'QUEUED',
        content: text,
      },
    });

    const jobData: OutboundMessageJob = {
      messageId,
      instanceId,
      to,
      type: 'TEXT',
      content: text,
      createdAt: new Date().toISOString(),
    };

    await fastify.queues.outbound.add(`send:${instanceId}:${messageId}`, jobData, {
      jobId: messageId,
    });

    return reply.status(202).send({
      success: true,
      message: 'Message queued for delivery',
      data: {
        messageId,
        status: 'QUEUED',
        createdAt: messageLog.createdAt,
      },
    } satisfies ApiResponse);
  });

  // Send plain text message
  fastify.post('/:id/messages/text', async (request, reply) => {
    const { id: instanceId } = request.params as { id: string };

    const parseResult = SendTextMessageSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid message payload',
          details: parseResult.error.format(),
        },
      } satisfies ApiResponse);
    }

    const instance = await fastify.prisma.instance.findFirst({
      where: { id: instanceId, userId: request.user.id },
    });

    if (!instance) {
      return reply.status(404).send({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Instance not found or unauthorized',
        },
      } satisfies ApiResponse);
    }

    if (instance.status !== 'CONNECTED') {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'INSTANCE_NOT_CONNECTED',
          message: `Cannot send message. Instance status is currently "${instance.status}"`,
        },
      } satisfies ApiResponse);
    }

    // 🛡️ ANTI-BAN: Warm-up Pacing Ladder Quota Check
    const guard = new WarmupGuardService(fastify);
    const check = await guard.checkAndIncrement(instanceId);
    if (!check.allowed) {
      return reply.status(429).send({
        error: 'WarmupQuotaExceeded',
        message: `Account protection active: Daily warm-up limit reached for this instance (${check.currentUsage}/${check.limit} msgs sent). Quota resets at 00:00 UTC to protect account from Meta bans.`,
        tier: check.tierInfo.tier,
        limit: check.limit,
        currentUsage: check.currentUsage,
      });
    }

    const { to, text, mentions, replyToMessageId } = parseResult.data;
    const messageId = `msg_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

    // Record message log in PostgreSQL
    const messageLog = await fastify.prisma.messageLog.create({
      data: {
        instanceId,
        messageId,
        toJid: to,
        direction: 'OUTBOUND',
        type: 'TEXT',
        status: 'QUEUED',
        content: text,
      },
    });

    const jobData: OutboundMessageJob = {
      messageId,
      instanceId,
      to,
      type: 'TEXT',
      content: text,
      mentions,
      replyToMessageId,
      createdAt: new Date().toISOString(),
    };

    // Push into BullMQ queue with instance-specific jobId or group tag
    await fastify.queues.outbound.add(`send:${instanceId}:${messageId}`, jobData, {
      jobId: messageId,
    });

    return reply.status(202).send({
      success: true,
      message: 'Message queued for delivery',
      data: {
        messageId,
        status: 'QUEUED',
        createdAt: messageLog.createdAt,
      },
    } satisfies ApiResponse);
  });

  // Send media message (image, video, audio, document)
  fastify.post('/:id/messages/media', async (request, reply) => {
    const { id: instanceId } = request.params as { id: string };

    const parseResult = SendMediaMessageSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid media message payload',
          details: parseResult.error.format(),
        },
      } satisfies ApiResponse);
    }

    const instance = await fastify.prisma.instance.findFirst({
      where: { id: instanceId, userId: request.user.id },
    });

    if (!instance) {
      return reply.status(404).send({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Instance not found or unauthorized',
        },
      } satisfies ApiResponse);
    }

    if (instance.status !== 'CONNECTED') {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'INSTANCE_NOT_CONNECTED',
          message: `Cannot send message. Instance status is currently "${instance.status}"`,
        },
      } satisfies ApiResponse);
    }

    // 🛡️ ANTI-BAN: Warm-up Pacing Ladder Quota Check
    const guard = new WarmupGuardService(fastify);
    const check = await guard.checkAndIncrement(instanceId);
    if (!check.allowed) {
      return reply.status(429).send({
        error: 'WarmupQuotaExceeded',
        message: `Account protection active: Daily warm-up limit reached for this instance (${check.currentUsage}/${check.limit} msgs sent). Quota resets at 00:00 UTC to protect account from Meta bans.`,
        tier: check.tierInfo.tier,
        limit: check.limit,
        currentUsage: check.currentUsage,
      });
    }

    const { to, type, mediaUrl, caption, fileName, mimetype } = parseResult.data;
    const messageId = `media_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

    const messageLog = await fastify.prisma.messageLog.create({
      data: {
        instanceId,
        messageId,
        toJid: to,
        direction: 'OUTBOUND',
        type,
        status: 'QUEUED',
        content: caption || null,
        mediaUrl,
      },
    });

    const jobData: OutboundMessageJob = {
      messageId,
      instanceId,
      to,
      type,
      content: caption || '',
      mediaUrl,
      fileName,
      mimetype,
      caption,
      createdAt: new Date().toISOString(),
    };

    await fastify.queues.outbound.add(`send:${instanceId}:${messageId}`, jobData, {
      jobId: messageId,
    });

    return reply.status(202).send({
      success: true,
      message: 'Media message queued for delivery',
      data: {
        messageId,
        status: 'QUEUED',
        createdAt: messageLog.createdAt,
      },
    } satisfies ApiResponse);
  });

  // Get message history for an instance
  fastify.get('/:id/messages', async (request, reply) => {
    const { id: instanceId } = request.params as { id: string };
    const query = request.query as { limit?: string; page?: string; status?: string };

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

    const limit = Math.min(parseInt(query.limit || '100', 10), 500);
    const page = Math.max(parseInt(query.page || '1', 10), 1);
    const skip = (page - 1) * limit;

    const [rawMessages, total] = await Promise.all([
      fastify.prisma.messageLog.findMany({
        where: { instanceId },
        take: limit,
        skip,
        orderBy: { createdAt: 'desc' },
      }),
      fastify.prisma.messageLog.count({
        where: { instanceId },
      }),
    ]);

    // Resolve any LID to its real canonical phone number JID
    const messages = await Promise.all(
      rawMessages.map(async (msg) => {
        let fromJid = msg.fromJid;
        let toJid = msg.toJid;
        if (fromJid && fromJid.includes('@lid')) {
          const rawLid = fromJid.match(/([^\s()]+@lid)/)?.[1] || fromJid;
          const mapped = await fastify.redis.get(`map:lid_to_pn:${rawLid}`);
          if (mapped) fromJid = mapped;
        }
        if (toJid && toJid.includes('@lid')) {
          const rawLid = toJid.match(/([^\s()]+@lid)/)?.[1] || toJid;
          const mapped = await fastify.redis.get(`map:lid_to_pn:${rawLid}`);
          if (mapped) toJid = mapped;
        }
        return { ...msg, fromJid, toJid };
      })
    );

    return reply.send({
      success: true,
      data: {
        messages,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      },
    } satisfies ApiResponse);
  });

  // ── 1. SEND POLL ──────────────────────────────────────────────────────────
  const handleSendPoll = async (request: any, reply: any) => {
    const body = request.body as any;
    const instanceId = request.params?.id || body?.instanceId;
    const chatId = body?.chatId || body?.to;
    const message = body?.message;
    const rawOptions = body?.options || [];
    const multipleAnswers = Boolean(body?.multipleAnswers);

    if (!chatId || !message || !Array.isArray(rawOptions) || rawOptions.length < 2) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Fields "chatId" (or "to"), "message", and at least 2 "options" are required.',
        },
      });
    }

    const instance = await resolveInstance(instanceId, request.user.id);
    if (!instance) {
      return reply.status(404).send({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Instance not found or unauthorized' },
      });
    }

    if (instance.status !== 'CONNECTED') {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'INSTANCE_NOT_CONNECTED',
          message: `Cannot send poll. Instance status is currently "${instance.status}"`,
        },
      });
    }

    const guard = new WarmupGuardService(fastify);
    const check = await guard.checkAndIncrement(instance.id);
    if (!check.allowed) {
      return reply.status(429).send({
        error: 'WarmupQuotaExceeded',
        message: `Account protection active: Daily warm-up limit reached (${check.currentUsage}/${check.limit} msgs sent).`,
      });
    }

    const optionsList = rawOptions.map((opt: any) =>
      typeof opt === 'string' ? opt : (opt.optionName || String(opt))
    );
    const selectableCount = multipleAnswers ? 0 : 1;
    const messageId = `poll_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

    await fastify.prisma.messageLog.create({
      data: {
        instanceId: instance.id,
        messageId,
        toJid: chatId,
        direction: 'OUTBOUND',
        type: 'POLL',
        status: 'QUEUED',
        content: message,
        rawMessage: JSON.stringify({ poll: { name: message, values: optionsList, selectableCount } }),
      },
    });

    const jobData: OutboundMessageJob = {
      messageId,
      instanceId: instance.id,
      to: chatId,
      chatId,
      type: 'POLL',
      content: message,
      pollData: {
        name: message,
        values: optionsList,
        selectableCount,
      },
      payload: {
        name: message,
        values: optionsList,
        selectableCount,
      },
      createdAt: new Date().toISOString(),
    };

    const job = await fastify.queues.outbound.add(`poll:${instance.id}:${messageId}`, jobData, {
      jobId: messageId,
    });

    return reply.status(200).send({
      success: true,
      jobId: job.id,
      messageId,
      message: 'Poll queued successfully',
      data: { messageId, jobId: job.id },
    });
  };

  fastify.post('/send-poll', handleSendPoll);
  fastify.post('/:id/messages/poll', handleSendPoll);

  // ── 2. SEND LOCATION ──────────────────────────────────────────────────────
  const handleSendLocation = async (request: any, reply: any) => {
    const body = request.body as any;
    const instanceId = request.params?.id || body?.instanceId;
    const chatId = body?.chatId || body?.to;
    const latitude = Number(body?.latitude ?? body?.degreesLatitude);
    const longitude = Number(body?.longitude ?? body?.degreesLongitude);
    const name = body?.name || body?.nameLocation;
    const address = body?.address;

    if (!chatId || isNaN(latitude) || isNaN(longitude)) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Fields "chatId" (or "to"), "latitude", and "longitude" are required numbers.',
        },
      });
    }

    const instance = await resolveInstance(instanceId, request.user.id);
    if (!instance) {
      return reply.status(404).send({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Instance not found or unauthorized' },
      });
    }

    if (instance.status !== 'CONNECTED') {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'INSTANCE_NOT_CONNECTED',
          message: `Cannot send location. Instance status is currently "${instance.status}"`,
        },
      });
    }

    const guard = new WarmupGuardService(fastify);
    const check = await guard.checkAndIncrement(instance.id);
    if (!check.allowed) {
      return reply.status(429).send({
        error: 'WarmupQuotaExceeded',
        message: `Account protection active: Daily warm-up limit reached (${check.currentUsage}/${check.limit} msgs sent).`,
      });
    }

    const messageId = `loc_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const displayContent = name ? `${name} (${latitude}, ${longitude})` : `Location: ${latitude}, ${longitude}`;

    await fastify.prisma.messageLog.create({
      data: {
        instanceId: instance.id,
        messageId,
        toJid: chatId,
        direction: 'OUTBOUND',
        type: 'LOCATION',
        status: 'QUEUED',
        content: displayContent,
        rawMessage: JSON.stringify({ location: { degreesLatitude: latitude, degreesLongitude: longitude, name, address } }),
      },
    });

    const jobData: OutboundMessageJob = {
      messageId,
      instanceId: instance.id,
      to: chatId,
      chatId,
      type: 'LOCATION',
      content: displayContent,
      locationData: {
        degreesLatitude: latitude,
        degreesLongitude: longitude,
        name,
        address,
      },
      payload: {
        degreesLatitude: latitude,
        degreesLongitude: longitude,
        name,
        address,
      },
      createdAt: new Date().toISOString(),
    };

    const job = await fastify.queues.outbound.add(`loc:${instance.id}:${messageId}`, jobData, {
      jobId: messageId,
    });

    return reply.status(200).send({
      success: true,
      jobId: job.id,
      messageId,
      message: 'Location pin queued successfully',
      data: { messageId, jobId: job.id },
    });
  };

  fastify.post('/send-location', handleSendLocation);
  fastify.post('/:id/messages/location', handleSendLocation);

  // ── 3. SEND CONTACT ───────────────────────────────────────────────────────
  const handleSendContact = async (request: any, reply: any) => {
    const body = request.body as any;
    const instanceId = request.params?.id || body?.instanceId;
    const chatId = body?.chatId || body?.to;
    const contact = body?.contact || body;

    const phoneContact = String(contact?.phoneContact || contact?.phoneNumber || contact?.phone || '').trim();
    const firstName = String(contact?.firstName || contact?.name || '').trim();
    const lastName = String(contact?.lastName || '').trim();
    const company = String(contact?.company || '').trim();

    if (!chatId || !phoneContact || !firstName) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Fields "chatId" (or "to"), and "contact" with "phoneContact" and "firstName" are required.',
        },
      });
    }

    const instance = await resolveInstance(instanceId, request.user.id);
    if (!instance) {
      return reply.status(404).send({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Instance not found or unauthorized' },
      });
    }

    if (instance.status !== 'CONNECTED') {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'INSTANCE_NOT_CONNECTED',
          message: `Cannot send contact. Instance status is currently "${instance.status}"`,
        },
      });
    }

    const guard = new WarmupGuardService(fastify);
    const check = await guard.checkAndIncrement(instance.id);
    if (!check.allowed) {
      return reply.status(429).send({
        error: 'WarmupQuotaExceeded',
        message: `Account protection active: Daily warm-up limit reached (${check.currentUsage}/${check.limit} msgs sent).`,
      });
    }

    const messageId = `cont_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const fullName = `${firstName} ${lastName}`.trim();

    await fastify.prisma.messageLog.create({
      data: {
        instanceId: instance.id,
        messageId,
        toJid: chatId,
        direction: 'OUTBOUND',
        type: 'CONTACT',
        status: 'QUEUED',
        content: `Contact: ${fullName} (+${phoneContact.replace(/\D/g, '')})`,
        rawMessage: JSON.stringify({ contact: { phoneContact, firstName, lastName, company } }),
      },
    });

    const jobData: OutboundMessageJob = {
      messageId,
      instanceId: instance.id,
      to: chatId,
      chatId,
      type: 'CONTACT',
      content: `Contact: ${fullName}`,
      contactData: {
        phoneContact,
        firstName,
        lastName,
        company,
      },
      payload: {
        phoneContact,
        firstName,
        lastName,
        company,
      },
      createdAt: new Date().toISOString(),
    };

    const job = await fastify.queues.outbound.add(`cont:${instance.id}:${messageId}`, jobData, {
      jobId: messageId,
    });

    return reply.status(200).send({
      success: true,
      jobId: job.id,
      messageId,
      message: 'Contact card queued successfully',
      data: { messageId, jobId: job.id },
    });
  };

  fastify.post('/send-contact', handleSendContact);
  fastify.post('/:id/messages/contact', handleSendContact);
};
