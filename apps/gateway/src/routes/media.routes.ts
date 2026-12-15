import { FastifyPluginAsync } from 'fastify';
import crypto from 'crypto';
import axios from 'axios';
import { z } from 'zod';
import {
  SendFileByUrlSchema,
  SendVoiceSchema,
  SendPreuploadedMediaSchema,
  OutboundMessageJob,
  MessageType,
  ApiResponse,
} from '@gareen/shared';
import { WarmupGuardService } from '../services/warmup-guard.service.js';

function detectMimeAndType(url: string, fileName?: string): { type: MessageType; mimetype: string } {
  const target = (fileName || url).toLowerCase();
  if (target.match(/\.(jpg|jpeg|png|webp|gif)/)) {
    const ext = target.split('.').pop() || 'jpg';
    return { type: 'IMAGE', mimetype: `image/${ext === 'jpg' ? 'jpeg' : ext}` };
  }
  if (target.match(/\.(mp4|mov|avi|mkv)/)) {
    return { type: 'VIDEO', mimetype: 'video/mp4' };
  }
  if (target.match(/\.(ogg|opus|webm)/)) {
    return { type: 'VOICE', mimetype: 'audio/ogg; codecs=opus' };
  }
  if (target.match(/\.(mp3|wav|m4a|aac)/)) {
    return { type: 'AUDIO', mimetype: 'audio/mpeg' };
  }
  if (target.match(/\.pdf/)) {
    return { type: 'DOCUMENT', mimetype: 'application/pdf' };
  }
  return { type: 'DOCUMENT', mimetype: 'application/octet-stream' };
}

export const mediaRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticateAny);

  // Explicit sticker endpoint. Never infer stickers from a .webp extension.
  fastify.post('/:id/messages/sticker', { bodyLimit: 29 * 1024 * 1024 }, async (request, reply) => {
    const parsed = z.object({
      to: z.string().min(7),
      mediaUrl: z.string().url().refine(value => /^https?:\/\//i.test(value)).optional(),
      mediaBase64: z.string().min(4).max(28 * 1024 * 1024)
        .regex(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/).optional(),
    }).refine(value => Boolean(value.mediaUrl) !== Boolean(value.mediaBase64), {
      message: 'Provide exactly one of mediaUrl or mediaBase64 (raw base64, without data URI prefix)',
    }).safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ success: false, error: parsed.error.flatten() });
    const { id: instanceId } = request.params as { id: string };
    const instance = await fastify.prisma.instance.findFirst({ where: { id: instanceId, userId: request.user.id } });
    if (!instance) return reply.code(404).send({ error: 'Instance not found' });
    if (instance.status !== 'CONNECTED') return reply.code(400).send({ error: 'Instance is not connected' });
    if (instance.connectionType !== 'BAILEYS') return reply.code(400).send({ error: 'Sticker conversion requires a BAILEYS instance' });
    const guard = new WarmupGuardService(fastify);
    const check = await guard.checkAndIncrement(instanceId);
    if (!check.allowed) return reply.code(429).send({ error: 'WarmupQuotaExceeded', ...check });
    const messageId = `sticker_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const { to, mediaUrl, mediaBase64 } = parsed.data;
    await fastify.prisma.messageLog.create({ data: {
      instanceId, messageId, toJid: to, direction: 'OUTBOUND', type: 'STICKER',
      status: 'QUEUED', mediaUrl, content: '[Sticker]',
    } });
    const job: OutboundMessageJob = {
      instanceId, messageId, to, type: 'STICKER', content: '', mediaUrl, mediaBase64,
      mimetype: 'image/webp', createdAt: new Date().toISOString(),
    };
    await fastify.queues.outbound.add(`sticker:${instanceId}:${messageId}`, job, { jobId: messageId });
    return reply.code(202).send({ success: true, data: { messageId, status: 'QUEUED', type: 'STICKER' } });
  });

  // 1. sendFileByUrl (Instance & Unified routes)
  const handleSendFileByUrl = async (
    targetInstanceId: string,
    to: string,
    fileUrl: string,
    fileName?: string,
    caption?: string,
    userId?: string
  ) => {
    const instance = await fastify.prisma.instance.findFirst({
      where: { id: targetInstanceId, userId },
    });

    if (!instance) {
      throw { statusCode: 404, code: 'NOT_FOUND', message: 'Instance not found' };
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

    const { type, mimetype } = detectMimeAndType(fileUrl, fileName);
    const messageId = `media_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

    await fastify.prisma.messageLog.create({
      data: {
        instanceId: targetInstanceId,
        messageId,
        toJid: to,
        direction: 'OUTBOUND',
        type: (type === 'VOICE' ? 'AUDIO' : type) as any,
        status: 'QUEUED',
        content: caption || fileName || fileUrl,
        mediaUrl: fileUrl,
      },
    });

    const jobData: OutboundMessageJob = {
      messageId,
      instanceId: targetInstanceId,
      to,
      type,
      content: caption || '',
      mediaUrl: fileUrl,
      fileName: fileName || fileUrl.split('/').pop() || 'file',
      mimetype,
      caption,
      createdAt: new Date().toISOString(),
    };

    await fastify.queues.outbound.add(`media:${targetInstanceId}:${messageId}`, jobData, {
      jobId: messageId,
    });

    return {
      messageId,
      status: 'QUEUED',
      type,
      fileUrl,
    };
  };

  // POST /api/v1/instances/:id/send-file-by-url
  fastify.post('/:id/send-file-by-url', async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = SendFileByUrlSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: parsed.error.errors[0]?.message },
      } satisfies ApiResponse);
    }

    const fileUrl = parsed.data.urlFile || parsed.data.url!;
    try {
      const result = await handleSendFileByUrl(
        id,
        parsed.data.to,
        fileUrl,
        parsed.data.fileName,
        parsed.data.caption,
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

  // Green API Unified: POST /api/v1/sendFileByUrl
  fastify.post('/sendFileByUrl', async (request, reply) => {
    const parsed = SendFileByUrlSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: parsed.error.errors[0]?.message },
      } satisfies ApiResponse);
    }

    let instanceId = parsed.data.instanceId;
    if (!instanceId) {
      const active = await fastify.prisma.instance.findFirst({
        where: { userId: request.user.id, status: 'CONNECTED' },
        orderBy: { updatedAt: 'desc' },
      });
      if (!active) {
        return reply.status(400).send({
          success: false,
          error: { code: 'NO_ACTIVE_INSTANCE', message: 'No connected instance found. Pass "instanceId".' },
        } satisfies ApiResponse);
      }
      instanceId = active.id;
    }

    const fileUrl = parsed.data.urlFile || parsed.data.url!;
    try {
      const result = await handleSendFileByUrl(
        instanceId,
        parsed.data.to,
        fileUrl,
        parsed.data.fileName,
        parsed.data.caption,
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

  // 2. sendVoice (PTT Voice Notes)
  const handleSendVoice = async (
    targetInstanceId: string,
    to: string,
    audioUrl: string | undefined,
    userId?: string,
    mediaBase64?: string
  ) => {
    const instance = await fastify.prisma.instance.findFirst({
      where: { id: targetInstanceId, userId },
    });

    if (!instance) {
      throw { statusCode: 404, code: 'NOT_FOUND', message: 'Instance not found' };
    }

    if (instance.status !== 'CONNECTED') {
      throw {
        statusCode: 400,
        code: 'INSTANCE_NOT_CONNECTED',
        message: `Instance status is "${instance.status}"`,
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

    const messageId = `voice_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

    await fastify.prisma.messageLog.create({
      data: {
        instanceId: targetInstanceId,
        messageId,
        toJid: to,
        direction: 'OUTBOUND',
        type: 'AUDIO',
        status: 'QUEUED',
        content: 'PTT Voice Note',
        mediaUrl: audioUrl || null,
      },
    });

    const jobData: OutboundMessageJob = {
      messageId,
      instanceId: targetInstanceId,
      to,
      type: 'VOICE',
      content: audioUrl || 'Uploaded voice note',
      ...(audioUrl ? { mediaUrl: audioUrl } : {}),
      ...(mediaBase64 ? { mediaBase64 } : {}),
      ptt: true,
      mimetype: 'audio/ogg; codecs=opus',
      createdAt: new Date().toISOString(),
    };

    await fastify.queues.outbound.add(`voice:${targetInstanceId}:${messageId}`, jobData, {
      jobId: messageId,
    });

    return { messageId, status: 'QUEUED', type: 'VOICE' };
  };

  // POST /api/v1/instances/:id/send-voice
  fastify.post('/:id/send-voice', async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = SendVoiceSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: parsed.error.errors[0]?.message },
      } satisfies ApiResponse);
    }

    const audioUrl = parsed.data.urlFile || parsed.data.url!;
    try {
      const result = await handleSendVoice(id, parsed.data.to, audioUrl, request.user.id);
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

  // Browser recorders produce WebM. Queue the bytes for worker-side Opus/PTT transcoding.
  fastify.post('/:id/send-voice-upload', async (request, reply) => {
    const { id } = request.params as { id: string };
    if (!request.isMultipart()) {
      return reply.status(400).send({
        success: false,
        error: { code: 'MULTIPART_REQUIRED', message: 'A multipart voice recording is required' },
      } satisfies ApiResponse);
    }

    const file = await request.file({ limits: { fileSize: 20 * 1024 * 1024, files: 1 } });
    if (!file) {
      return reply.status(400).send({
        success: false,
        error: { code: 'NO_FILE', message: 'No voice recording uploaded' },
      } satisfies ApiResponse);
    }

    const toField = (file.fields as any)?.to;
    const to = typeof toField?.value === 'string' ? toField.value.trim() : '';
    if (!to) {
      return reply.status(400).send({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Recipient field "to" is required' },
      } satisfies ApiResponse);
    }

    const buffer = await file.toBuffer();
    if (!buffer.length) {
      return reply.status(400).send({
        success: false,
        error: { code: 'EMPTY_FILE', message: 'The voice recording is empty' },
      } satisfies ApiResponse);
    }

    try {
      const result = await handleSendVoice(id, to, undefined, request.user.id, buffer.toString('base64'));
      return reply.send({ success: true, data: result } satisfies ApiResponse);
    } catch (err: any) {
      return reply.status(err.statusCode || 500).send({
        success: false,
        error: { code: err.code || 'INTERNAL_ERROR', message: err.message },
      } satisfies ApiResponse);
    }
  });

  // Green API Unified: POST /api/v1/sendVoice
  fastify.post('/sendVoice', async (request, reply) => {
    const parsed = SendVoiceSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: parsed.error.errors[0]?.message },
      } satisfies ApiResponse);
    }

    let instanceId = parsed.data.instanceId;
    if (!instanceId) {
      const active = await fastify.prisma.instance.findFirst({
        where: { userId: request.user.id, status: 'CONNECTED' },
        orderBy: { updatedAt: 'desc' },
      });
      if (!active) {
        return reply.status(400).send({
          success: false,
          error: { code: 'NO_ACTIVE_INSTANCE', message: 'No connected instance found. Pass "instanceId".' },
        } satisfies ApiResponse);
      }
      instanceId = active.id;
    }

    const audioUrl = parsed.data.urlFile || parsed.data.url!;
    try {
      const result = await handleSendVoice(instanceId, parsed.data.to, audioUrl, request.user.id);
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

  // 3. uploadFile (One-time CDN upload for broadcast fan-out)
  const handleUploadFile = async (
    targetInstanceId: string,
    fileBuffer: Buffer,
    fileName: string,
    mimetype: string,
    userId?: string
  ) => {
    const instance = await fastify.prisma.instance.findFirst({
      where: { id: targetInstanceId, userId },
    });

    if (!instance) {
      throw { statusCode: 404, code: 'NOT_FOUND', message: 'Instance not found' };
    }

    if (instance.status !== 'CONNECTED') {
      throw {
        statusCode: 400,
        code: 'INSTANCE_NOT_CONNECTED',
        message: `Instance status is "${instance.status}"`,
      };
    }

    const { type } = detectMimeAndType(fileName, fileName);
    const requestId = crypto.randomUUID();
    const rpcSub = fastify.redis.duplicate();

    const rpcPromise = new Promise<{ mediaId: string; error?: string }>((resolve, reject) => {
      const timeout = setTimeout(() => {
        rpcSub.quit().catch(() => {});
        reject(new Error('Timeout uploading media to WhatsApp CDN'));
      }, 45000);

      rpcSub.subscribe(`instance:rpc:response:${requestId}`, (err) => {
        if (err) {
          clearTimeout(timeout);
          rpcSub.quit().catch(() => {});
          reject(err);
        }
      });

      rpcSub.on('message', (_channel, message) => {
        clearTimeout(timeout);
        rpcSub.quit().catch(() => {});
        try {
          resolve(JSON.parse(message));
        } catch (e) {
          reject(e);
        }
      });
    });

    await fastify.redis.publish(
      'instance:rpc:requests',
      JSON.stringify({
        action: 'UPLOAD_MEDIA',
        requestId,
        instanceId: targetInstanceId,
        fileBase64: fileBuffer.toString('base64'),
        type,
        mimetype,
        fileName,
      })
    );

    const rpcResult = await rpcPromise;
    if (rpcResult.error) {
      throw { statusCode: 500, code: 'CDN_UPLOAD_FAILED', message: rpcResult.error };
    }

    return {
      mediaId: rpcResult.mediaId,
      fileName,
      type,
      mimetype,
      expiresInDays: 7,
    };
  };

  // POST /api/v1/instances/:id/upload-file (Multipart or JSON URL)
  fastify.post('/:id/upload-file', async (request, reply) => {
    const { id } = request.params as { id: string };

    const instance = await fastify.prisma.instance.findFirst({
      where: { id, userId: request.user.id },
      select: { id: true },
    });
    if (!instance) {
      return reply.status(404).send({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Instance not found' },
      } satisfies ApiResponse);
    }

    let fileBuffer: Buffer | null = null;
    let fileName = 'file';
    let mimetype = 'application/octet-stream';

    const isMultipart = request.isMultipart();

    if (isMultipart) {
      const data = await request.file();
      if (!data) {
        return reply.status(400).send({
          success: false,
          error: { code: 'NO_FILE', message: 'No file uploaded' },
        } satisfies ApiResponse);
      }
      fileBuffer = await data.toBuffer();
      fileName = data.filename;
      mimetype = data.mimetype;
    } else {
      const body = request.body as { urlFile?: string; url?: string; fileName?: string };
      const targetUrl = body?.urlFile || body?.url;
      if (!targetUrl) {
        return reply.status(400).send({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Either multipart file or "urlFile" is required' },
        } satisfies ApiResponse);
      }
      const downloaded = await axios.get(targetUrl, { responseType: 'arraybuffer', timeout: 30000 });
      fileBuffer = Buffer.from(downloaded.data);
      fileName = body.fileName || targetUrl.split('/').pop() || 'file';
      mimetype = String(downloaded.headers['content-type'] || 'application/octet-stream');
    }

    try {
      const result = await handleUploadFile(id, fileBuffer, fileName, mimetype, request.user.id);
      return reply.send({ success: true, data: result } satisfies ApiResponse);
    } catch (err: any) {
      return reply.status(err.statusCode || 500).send({
        success: false,
        error: { code: err.code || 'INTERNAL_ERROR', message: err.message },
      } satisfies ApiResponse);
    }
  });

  // Green API Unified: POST /api/v1/uploadFile
  fastify.post('/uploadFile', async (request, reply) => {
    let instanceId = (request.query as any)?.instanceId;

    if (!instanceId) {
      const active = await fastify.prisma.instance.findFirst({
        where: { userId: request.user.id, status: 'CONNECTED' },
        orderBy: { updatedAt: 'desc' },
      });
      if (!active) {
        return reply.status(400).send({
          success: false,
          error: { code: 'NO_ACTIVE_INSTANCE', message: 'No connected instance found. Specify instanceId.' },
        } satisfies ApiResponse);
      }
      instanceId = active.id;
    }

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

    let fileBuffer: Buffer | null = null;
    let fileName = 'file';
    let mimetype = 'application/octet-stream';

    if (request.isMultipart()) {
      const data = await request.file();
      if (!data) {
        return reply.status(400).send({ error: 'No file uploaded' });
      }
      fileBuffer = await data.toBuffer();
      fileName = data.filename;
      mimetype = data.mimetype;
    } else {
      const body = request.body as { urlFile?: string; url?: string; fileName?: string };
      const targetUrl = body?.urlFile || body?.url;
      if (!targetUrl) {
        return reply.status(400).send({ error: 'No file or url provided' });
      }
      const downloaded = await axios.get(targetUrl, { responseType: 'arraybuffer', timeout: 30000 });
      fileBuffer = Buffer.from(downloaded.data);
      fileName = body.fileName || targetUrl.split('/').pop() || 'file';
      mimetype = String(downloaded.headers['content-type'] || 'application/octet-stream');
    }

    try {
      const result = await handleUploadFile(instanceId, fileBuffer, fileName, mimetype, request.user.id);
      return reply.send({ mediaId: result.mediaId, fileName: result.fileName });
    } catch (err: any) {
      return reply.status(err.statusCode || 500).send({ error: err.message });
    }
  });

  // 4. sendPreuploaded (Fan-out broadcast using mediaId)
  fastify.post('/:id/send-preuploaded', async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = SendPreuploadedMediaSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: parsed.error.errors[0]?.message },
      } satisfies ApiResponse);
    }

    const { to, mediaId, caption } = parsed.data;

    const instance = await fastify.prisma.instance.findFirst({
      where: { id, userId: request.user.id },
      select: { id: true, status: true },
    });
    if (!instance) {
      return reply.status(404).send({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Instance not found' },
      } satisfies ApiResponse);
    }
    if (instance.status !== 'CONNECTED') {
      return reply.status(400).send({
        success: false,
        error: { code: 'INSTANCE_NOT_CONNECTED', message: `Instance status is currently "${instance.status}"` },
      } satisfies ApiResponse);
    }

    const cachedPointer = await fastify.redis.get(`wa:media:${mediaId}`);
    if (!cachedPointer) {
      return reply.status(404).send({
        success: false,
        error: { code: 'MEDIA_NOT_FOUND', message: 'Pre-uploaded media was not found or has expired' },
      } satisfies ApiResponse);
    }
    let cachedMedia: any;
    try {
      cachedMedia = JSON.parse(cachedPointer);
    } catch {
      return reply.status(500).send({
        success: false,
        error: { code: 'INVALID_MEDIA_POINTER', message: 'Stored media metadata is invalid' },
      } satisfies ApiResponse);
    }
    if (cachedMedia.instanceId && cachedMedia.instanceId !== id) {
      return reply.status(403).send({
        success: false,
        error: { code: 'MEDIA_INSTANCE_MISMATCH', message: 'Media belongs to a different instance' },
      } satisfies ApiResponse);
    }
    const mediaType = (cachedMedia.type || 'DOCUMENT') as MessageType;

    // 🛡️ ANTI-BAN: Warm-up Pacing Ladder Quota Check
    const guard = new WarmupGuardService(fastify);
    const check = await guard.checkAndIncrement(id);
    if (!check.allowed) {
      return reply.status(429).send({
        error: 'WarmupQuotaExceeded',
        message: `Account protection active: Daily warm-up limit reached for this instance (${check.currentUsage}/${check.limit} msgs sent). Quota resets at 00:00 UTC to protect account from Meta bans.`,
        tier: check.tierInfo.tier,
        limit: check.limit,
        currentUsage: check.currentUsage,
      });
    }

    const messageId = `fanout_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

    await fastify.prisma.messageLog.create({
      data: {
        instanceId: id,
        messageId,
        toJid: to,
        direction: 'OUTBOUND',
        type: (mediaType === 'VOICE' ? 'AUDIO' : mediaType) as any,
        status: 'QUEUED',
        content: caption || `Pre-uploaded Media (${mediaId})`,
      },
    });

    const jobData: OutboundMessageJob = {
      messageId,
      instanceId: id,
      to,
      type: mediaType,
      content: caption || '',
      caption,
      mediaId,
      createdAt: new Date().toISOString(),
    };

    await fastify.queues.outbound.add(`fanout:${id}:${messageId}`, jobData, {
      jobId: messageId,
    });

    return reply.send({
      success: true,
      data: { messageId, status: 'QUEUED', mediaId, type: mediaType },
    } satisfies ApiResponse);
  });
};
