import { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify';
import crypto from 'crypto';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import {
  OutboundMessageJob,
  MessageType,
  ApiKeyScope,
  CheckWhatsAppRpcRequest,
  CheckWhatsAppRpcResponse,
} from '@gareen/shared';
import { executeGroupRpc } from '../services/group-rpc.js';
import { executeMessageControlRpc, executeChatModifyRpc } from '../services/message-control-rpc.js';
import { executeProfileRpc } from '../services/profile-rpc.js';
import { executeDownloadMediaRpc } from '../services/download-media-rpc.js';
import { executeOperationsRpc } from '../services/operations-rpc.js';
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
  if (target.match(/\.(ogg|opus)/)) {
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

function normalizeChatId(chatId: string): string {
  if (!chatId) return '';
  const trimmed = chatId.trim();
  if (trimmed.includes('@g.us') || trimmed.includes('@lid')) {
    return trimmed;
  }
  const rawNum = trimmed.split('@')[0].replace(/\D/g, '');
  if (rawNum.startsWith('0') && rawNum.length === 11) {
    return `92${rawNum.substring(1)}@s.whatsapp.net`;
  }
  return `${rawNum}@s.whatsapp.net`;
}

function isPrivateOrBlockedIp(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '::1' ||
    lower === '::' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  if (/^10\./.test(lower)) return true;
  if (/^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(lower)) return true;
  if (/^192\.168\./.test(lower)) return true;
  if (/^169\.254\./.test(lower)) return true;
  if (/^(0|127)\./.test(lower)) return true;
  if (/^(22[4-9]|23\d|24\d|25[0-5])\./.test(lower)) return true;
  if (/^(fc|fd|fe8|fe9|fea|feb)/i.test(lower.replace(/:/g, ''))) return true;
  if (lower.startsWith('::ffff:')) {
    return isPrivateOrBlockedIp(lower.slice('::ffff:'.length));
  }
  return false;
}

async function assertPublicDownloadUrl(input: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(input);
  } catch {
    throw new Error('INVALID_DOWNLOAD_URL');
  }

  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) {
    throw new Error('INVALID_DOWNLOAD_URL');
  }
  if (isPrivateOrBlockedIp(parsed.hostname)) throw new Error('BLOCKED_DOWNLOAD_HOST');

  const addresses = isIP(parsed.hostname)
    ? [{ address: parsed.hostname }]
    : await lookup(parsed.hostname, { all: true, verbatim: true });
  if (!addresses.length || addresses.some(({ address }) => isPrivateOrBlockedIp(address))) {
    throw new Error('BLOCKED_DOWNLOAD_HOST');
  }
  return parsed;
}

async function downloadPublicFile(input: string, maxBytes = 50 * 1024 * 1024) {
  let currentUrl = input;
  for (let redirectCount = 0; redirectCount <= 3; redirectCount += 1) {
    const parsed = await assertPublicDownloadUrl(currentUrl);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15_000);
    try {
      const response = await fetch(parsed, { signal: controller.signal, redirect: 'manual' });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get('location');
        if (!location || redirectCount === 3) throw new Error('UNSAFE_DOWNLOAD_REDIRECT');
        currentUrl = new URL(location, parsed).toString();
        continue;
      }
      if (!response.ok) throw new Error(`REMOTE_DOWNLOAD_${response.status}`);

      const contentLength = Number(response.headers.get('content-length') || 0);
      if (contentLength > maxBytes) throw new Error('DOWNLOAD_TOO_LARGE');
      if (!response.body) throw new Error('EMPTY_DOWNLOAD_RESPONSE');

      const chunks: Buffer[] = [];
      let receivedBytes = 0;
      for await (const chunk of response.body as any) {
        const buffer = Buffer.from(chunk);
        receivedBytes += buffer.length;
        if (receivedBytes > maxBytes) throw new Error('DOWNLOAD_TOO_LARGE');
        chunks.push(buffer);
      }
      return {
        buffer: Buffer.concat(chunks, receivedBytes),
        contentType: response.headers.get('content-type') || 'application/octet-stream',
        finalUrl: parsed.toString(),
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }
  throw new Error('UNSAFE_DOWNLOAD_REDIRECT');
}

function safeDownloadName(value: string | undefined, fallback = 'downloaded-file'): string {
  const cleaned = (value || fallback)
    .replace(/[\r\n]/g, '')
    .replace(/[\\/:*?"<>|]/g, '_')
    .trim()
    .slice(0, 180);
  return cleaned || fallback;
}

export const greenApiCompatRoutes: FastifyPluginAsync = async (fastify) => {
  const checkWhatsAppOnWorker = async (instanceId: string, phone: string) => {
    const cacheKey = `wa:verified:${instanceId}:${phone}`;
    const cached = await fastify.redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached) as { existsWhatsapp: boolean; jid?: string | null };
    }

    const requestId = crypto.randomUUID();
    const responseChannel = `instance:rpc:response:${requestId}`;
    const rpcSub = fastify.redis.duplicate();
    await rpcSub.subscribe(responseChannel);

    try {
      const responsePromise = new Promise<CheckWhatsAppRpcResponse>((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Timeout waiting for WhatsApp worker')), 15000);
        rpcSub.once('message', (_channel, message) => {
          clearTimeout(timeout);
          try {
            resolve(JSON.parse(message));
          } catch (error) {
            reject(error);
          }
        });
      });

      const rpcRequest: CheckWhatsAppRpcRequest = {
        requestId,
        instanceId,
        numbers: [phone],
        getProfilePic: false,
      };
      await fastify.redis.publish('instance:rpc:requests', JSON.stringify(rpcRequest));
      const response = await responsePromise;
      if (response.error) throw new Error(response.error);

      const result = response.results[0] || { phoneNumber: phone, existsWhatsapp: false, jid: null };
      await fastify.redis.set(cacheKey, JSON.stringify(result), 'EX', result.existsWhatsapp ? 86400 : 43200);
      return result;
    } finally {
      await rpcSub.quit().catch(() => undefined);
    }
  };

  const historyStart = (minutes?: string) => {
    if (minutes === undefined) return undefined;
    const parsed = Number(minutes);
    if (!Number.isFinite(parsed) || parsed <= 0) return null;
    return new Date(Date.now() - Math.min(parsed, 43200) * 60_000);
  };

  const greenActionScopes: Record<string, ApiKeyScope> = {
    getStateInstance: 'instances:manage',
    getDeviceInfo: 'instances:manage',
    getSettings: 'webhooks:manage',
    setSettings: 'webhooks:manage',
    sendMessage: 'messages:send',
    sendFileByUrl: 'messages:send',
    sendButtons: 'messages:send',
    sendListMessage: 'messages:send',
    sendPoll: 'messages:send',
    sendLocation: 'messages:send',
    sendContact: 'messages:send',
    setProfilePicture: 'instances:manage',
    setProfileStatus: 'instances:manage',
    getContactInfo: 'messages:read',
    checkWhatsapp: 'messages:read',
    qr: 'instances:manage',
    reboot: 'instances:manage',
    logout: 'instances:manage',
    lastIncomingMessages: 'messages:read',
    lastOutgoingMessages: 'messages:read',
    receiveNotification: 'messages:read',
    deleteNotification: 'messages:read',
    createGroup: 'instances:manage',
    getGroupData: 'messages:read',
    addGroupParticipant: 'instances:manage',
    removeGroupParticipant: 'instances:manage',
    setGroupAdmin: 'instances:manage',
    removeGroupAdmin: 'instances:manage',
    getGroupInviteLink: 'messages:read',
    leaveGroup: 'instances:manage',
    getPairingCode: 'instances:manage',
    sendReaction: 'messages:send',
    deleteMessage: 'messages:send',
    editMessage: 'messages:send',
    readChat: 'messages:send',
    archiveChat: 'messages:send',
    unarchiveChat: 'messages:send',
    pinChat: 'messages:send',
    unpinChat: 'messages:send',
    muteChat: 'messages:send',
    unmuteChat: 'messages:send',
    clearChat: 'messages:send',
    deleteChat: 'messages:send',
    updateGroupName: 'instances:manage',
    setGroupPicture: 'instances:manage',
    updateGroupSettings: 'instances:manage',
    getContacts: 'messages:read',
    getChats: 'messages:read',
    getAvatar: 'messages:read',
    sendTyping: 'messages:send',
    stopTyping: 'messages:send',
    setDisappearingChatMessages: 'messages:send',
    downloadFile: 'messages:read',
    forwardMessages: 'messages:send',
    updateApiToken: 'instances:manage',
    getWaSettings: 'instances:manage',
    getStateInstanceHistory: 'instances:manage',
    showMessagesQueue: 'messages:read',
    getMessagesQueueCount: 'messages:read',
    clearMessagesQueue: 'messages:send',
    lastIncomingCalls: 'messages:read',
    lastOutgoingCalls: 'messages:read',
    sendVoiceStatus: 'messages:send',
    deleteStatus: 'messages:send',
    getStatusStatistic: 'messages:read',
    getIncomingStatuses: 'messages:read',
    getOutgoingStatuses: 'messages:read',
    addContact: 'instances:manage',
    editContact: 'instances:manage',
    deleteContact: 'instances:manage',
  };

  // Reusable credential extraction middleware
  const requireGreenAuth = async (
    req: FastifyRequest<{ Params: { idInstance: string; token: string } }>,
    reply: FastifyReply
  ) => {
    const { idInstance, token } = req.params;
    const action = req.routeOptions.url?.split('/')[2];
    const requiredScope = action && greenActionScopes[action];
    if (!requiredScope) {
      reply.status(403).send({ error: 'Unrecognized compatibility action' });
      return null;
    }

    // Once a dedicated compatibility token exists, only that exact token can
    // access this instance. Account-wide keys for other integrations stay valid.
    const requestedInstance = await fastify.prisma.instance.findUnique({ where: { id: idInstance } });
    if (!requestedInstance) {
      reply.status(404).send({ error: 'Instance not found' });
      return null;
    }
    const dedicatedKey = await fastify.prisma.apiKey.findFirst({
      where: { userId: requestedInstance.userId, name: `Instance Token: ${requestedInstance.id}` },
    });
    if (dedicatedKey) {
      const supplied = Buffer.from(crypto.createHash('sha256').update(token).digest('hex'), 'hex');
      const expected = Buffer.from(dedicatedKey.keyHash, 'hex');
      const matches = supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected);
      const hasScope = dedicatedKey.scopes.includes('all') || dedicatedKey.scopes.includes(requiredScope);
      const expired = dedicatedKey.expiresAt ? dedicatedKey.expiresAt <= new Date() : false;
      if (!matches || !dedicatedKey.isActive || expired || !hasScope) {
        reply.status(401).send({ error: 'Invalid or expired instance API token', code: 'INVALID_API_KEY' });
        return null;
      }
      await fastify.prisma.apiKey.update({
        where: { id: dedicatedKey.id },
        data: { lastUsedAt: new Date() },
      });
      return { instance: requestedInstance, userId: requestedInstance.userId };
    }

    const key = await fastify.verifyApiKey(token, requiredScope);
    if (!key.ok) {
      reply.status(key.statusCode).send({ error: key.message, code: key.code });
      return null;
    }

    // The path must name the exact owned instance. Never substitute another connected instance.
    if (requestedInstance.userId !== key.userId) {
      reply.status(404).send({ error: 'Instance not found' });
      return null;
    }
    return { instance: requestedInstance, userId: key.userId };
  };

  // 1. getStateInstance (Health & Auth State Engine)
  fastify.get<{ Params: { idInstance: string; token: string } }>(
    '/waInstance:idInstance/getStateInstance/:token',
    async (req, reply) => {
      const auth = await requireGreenAuth(req, reply);
      if (!auth) return;

      const stateMap: Record<string, string> = {
        CONNECTED: 'authorized',
        SCAN_QR: 'notAuthorized',
        IDLE: 'notAuthorized',
        CONNECTING: 'starting',
        DISCONNECTED: 'sleepMode',
        LOGGED_OUT: 'notAuthorized',
      };

      const stateInstance = stateMap[auth.instance.status] || 'notAuthorized';
      return reply.send({ stateInstance });
    }
  );

  // 2. getDeviceInfo (Device Context & Telemetry)
  fastify.get<{ Params: { idInstance: string; token: string } }>(
    '/waInstance:idInstance/getDeviceInfo/:token',
    async (req, reply) => {
      const auth = await requireGreenAuth(req, reply);
      if (!auth) return;

      return reply.send({
        battery: null,
        plugged: null,
        platform: 'multi-device',
        phone: auth.instance.phoneNumber || '',
        waVersion: null,
        deviceInfoAvailable: false,
      });
    }
  );

  // 3. getSettings (Per-Instance Configuration)
  fastify.get<{ Params: { idInstance: string; token: string } }>(
    '/waInstance:idInstance/getSettings/:token',
    async (req, reply) => {
      const auth = await requireGreenAuth(req, reply);
      if (!auth) return;

      const phone = auth.instance.phoneNumber || '0000000000';
      return reply.send({
        wid: `${phone}@s.whatsapp.net`,
        countryInstance: 'pk',
        typeAccount: 'whatsapp',
        webhookUrl: auth.instance.webhookUrl || '',
        webhookUrlToken: auth.instance.webhookSecret || '',
        incomingWebhook: 'yes',
        outgoingMessageWebhook: 'yes',
        stateWebhook: 'yes',
        outgoingAPIMessageWebhook: 'yes',
      });
    }
  );

  // 4. setSettings (Update Instance Settings)
  fastify.post<{ Params: { idInstance: string; token: string } }>(
    '/waInstance:idInstance/setSettings/:token',
    async (req, reply) => {
      const auth = await requireGreenAuth(req, reply);
      if (!auth) return;

      const body = (req.body as any) || {};
      await fastify.prisma.instance.update({
        where: { id: auth.instance.id },
        data: {
          webhookUrl: body.webhookUrl !== undefined ? body.webhookUrl : auth.instance.webhookUrl,
          webhookSecret: body.webhookUrlToken !== undefined ? body.webhookUrlToken : auth.instance.webhookSecret,
        },
      });

      return reply.send({ saveSettings: true });
    }
  );

  // 5. sendMessage (Send Plain Text Message)
  fastify.post<{ Params: { idInstance: string; token: string } }>(
    '/waInstance:idInstance/sendMessage/:token',
    async (req, reply) => {
      const auth = await requireGreenAuth(req, reply);
      if (!auth) return;

      const body = req.body as { chatId: string; message: string; quotedMessageId?: string };
      if (!body?.chatId || !body?.message) {
        return reply.status(400).send({ error: 'chatId and message are required' });
      }

      if (auth.instance.status !== 'CONNECTED') {
        return reply.status(400).send({
          error: `Instance status is currently "${auth.instance.status}"`,
        });
      }

      // 🛡️ ANTI-BAN: Warm-up Pacing Ladder Quota Check
      const guard = new WarmupGuardService(fastify);
      const check = await guard.checkAndIncrement(auth.instance.id);
      if (!check.allowed) {
        return reply.status(429).send({
          error: 'WarmupQuotaExceeded',
          message: `Account protection active: Daily warm-up limit reached for this instance (${check.currentUsage}/${check.limit} msgs sent). Quota resets at 00:00 UTC to protect account from Meta bans.`,
          tier: check.tierInfo.tier,
          limit: check.limit,
          currentUsage: check.currentUsage,
        });
      }

      const to = normalizeChatId(body.chatId);
      const messageId = `msg_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

      await fastify.prisma.messageLog.create({
        data: {
          instanceId: auth.instance.id,
          messageId,
          toJid: to,
          direction: 'OUTBOUND',
          type: 'TEXT',
          status: 'QUEUED',
          content: body.message,
        },
      });

      const jobData: OutboundMessageJob = {
        messageId,
        instanceId: auth.instance.id,
        to,
        type: 'TEXT',
        content: body.message,
        replyToMessageId: body.quotedMessageId,
        createdAt: new Date().toISOString(),
      };

      await fastify.queues.outbound.add(`send:${auth.instance.id}:${messageId}`, jobData, {
        jobId: messageId,
      });

      return reply.send({ idMessage: messageId });
    }
  );

  // 6. sendFileByUrl (Send Media File via URL)
  fastify.post<{ Params: { idInstance: string; token: string } }>(
    '/waInstance:idInstance/sendFileByUrl/:token',
    async (req, reply) => {
      const auth = await requireGreenAuth(req, reply);
      if (!auth) return;

      const body = req.body as {
        chatId: string;
        urlFile: string;
        fileName?: string;
        caption?: string;
      };

      if (!body?.chatId || !body?.urlFile) {
        return reply.status(400).send({ error: 'chatId and urlFile are required' });
      }

      if (auth.instance.status !== 'CONNECTED') {
        return reply.status(400).send({
          error: `Instance status is currently "${auth.instance.status}"`,
        });
      }

      // 🛡️ ANTI-BAN: Warm-up Pacing Ladder Quota Check
      const guard = new WarmupGuardService(fastify);
      const check = await guard.checkAndIncrement(auth.instance.id);
      if (!check.allowed) {
        return reply.status(429).send({
          error: 'WarmupQuotaExceeded',
          message: `Account protection active: Daily warm-up limit reached for this instance (${check.currentUsage}/${check.limit} msgs sent). Quota resets at 00:00 UTC to protect account from Meta bans.`,
          tier: check.tierInfo.tier,
          limit: check.limit,
          currentUsage: check.currentUsage,
        });
      }

      const to = normalizeChatId(body.chatId);
      const { type, mimetype } = detectMimeAndType(body.urlFile, body.fileName);
      const messageId = `media_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

      await fastify.prisma.messageLog.create({
        data: {
          instanceId: auth.instance.id,
          messageId,
          toJid: to,
          direction: 'OUTBOUND',
          type: (type === 'VOICE' ? 'AUDIO' : type) as any,
          status: 'QUEUED',
          content: body.caption || body.fileName || body.urlFile,
          mediaUrl: body.urlFile,
        },
      });

      const jobData: OutboundMessageJob = {
        messageId,
        instanceId: auth.instance.id,
        to,
        type,
        content: body.caption || '',
        mediaUrl: body.urlFile,
        fileName: body.fileName,
        caption: body.caption,
        mimetype,
        createdAt: new Date().toISOString(),
      };

      await fastify.queues.outbound.add(`media:${auth.instance.id}:${messageId}`, jobData, {
        jobId: messageId,
      });

      return reply.send({ idMessage: messageId });
    }
  );

  // 7. sendButtons (Interactive Quick Reply Buttons)
  fastify.post<{ Params: { idInstance: string; token: string } }>(
    '/waInstance:idInstance/sendButtons/:token',
    async (req, reply) => {
      const auth = await requireGreenAuth(req, reply);
      if (!auth) return;

      const body = req.body as {
        chatId: string;
        message: string;
        footer?: string;
        header?: string;
        buttons: Array<{ buttonId: string; buttonText: string }>;
      };

      if (!body?.chatId || !body?.message || !body?.buttons?.length) {
        return reply.status(400).send({ error: 'chatId, message, and buttons are required' });
      }

      if (auth.instance.status !== 'CONNECTED') {
        return reply.status(400).send({
          error: `Instance status is currently "${auth.instance.status}"`,
        });
      }

      // 🛡️ ANTI-BAN: Warm-up Pacing Ladder Quota Check
      const guard = new WarmupGuardService(fastify);
      const check = await guard.checkAndIncrement(auth.instance.id);
      if (!check.allowed) {
        return reply.status(429).send({
          error: 'WarmupQuotaExceeded',
          message: `Account protection active: Daily warm-up limit reached for this instance (${check.currentUsage}/${check.limit} msgs sent). Quota resets at 00:00 UTC to protect account from Meta bans.`,
          tier: check.tierInfo.tier,
          limit: check.limit,
          currentUsage: check.currentUsage,
        });
      }

      const to = normalizeChatId(body.chatId);
      const messageId = `interactive_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

      await fastify.prisma.messageLog.create({
        data: {
          instanceId: auth.instance.id,
          messageId,
          toJid: to,
          direction: 'OUTBOUND',
          type: 'BUTTON',
          status: 'QUEUED',
          content: body.message,
        },
      });

      const jobData: OutboundMessageJob = {
        messageId,
        instanceId: auth.instance.id,
        to,
        type: 'BUTTON',
        content: body.message,
        interactiveType: 'BUTTONS',
        interactiveData: {
          body: body.message,
          footer: body.footer,
          header: body.header,
          buttons: body.buttons.map((b, idx) => ({
            buttonId: b.buttonId || `btn_${idx + 1}`,
            buttonText: b.buttonText,
          })),
        },
        createdAt: new Date().toISOString(),
      };

      await fastify.queues.outbound.add(`interactive:${auth.instance.id}:${messageId}`, jobData, {
        jobId: messageId,
      });

      return reply.send({ idMessage: messageId });
    }
  );

  // 8. sendListMessage (Interactive Sectioned List Menu)
  fastify.post<{ Params: { idInstance: string; token: string } }>(
    '/waInstance:idInstance/sendListMessage/:token',
    async (req, reply) => {
      const auth = await requireGreenAuth(req, reply);
      if (!auth) return;

      const body = req.body as {
        chatId: string;
        message: string;
        title?: string;
        footer?: string;
        buttonText?: string;
        sections: Array<{
          title: string;
          rows: Array<{ id?: string; rowId?: string; title: string; description?: string }>;
        }>;
      };

      if (!body?.chatId || !body?.message || !body?.sections?.length) {
        return reply.status(400).send({ error: 'chatId, message, and sections are required' });
      }

      if (auth.instance.status !== 'CONNECTED') {
        return reply.status(400).send({
          error: `Instance status is currently "${auth.instance.status}"`,
        });
      }

      // 🛡️ ANTI-BAN: Warm-up Pacing Ladder Quota Check
      const guard = new WarmupGuardService(fastify);
      const check = await guard.checkAndIncrement(auth.instance.id);
      if (!check.allowed) {
        return reply.status(429).send({
          error: 'WarmupQuotaExceeded',
          message: `Account protection active: Daily warm-up limit reached for this instance (${check.currentUsage}/${check.limit} msgs sent). Quota resets at 00:00 UTC to protect account from Meta bans.`,
          tier: check.tierInfo.tier,
          limit: check.limit,
          currentUsage: check.currentUsage,
        });
      }

      const to = normalizeChatId(body.chatId);
      const messageId = `interactive_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

      await fastify.prisma.messageLog.create({
        data: {
          instanceId: auth.instance.id,
          messageId,
          toJid: to,
          direction: 'OUTBOUND',
          type: 'BUTTON',
          status: 'QUEUED',
          content: body.message,
        },
      });

      const jobData: OutboundMessageJob = {
        messageId,
        instanceId: auth.instance.id,
        to,
        type: 'BUTTON',
        content: body.message,
        interactiveType: 'LIST',
        interactiveData: {
          title: body.title,
          body: body.message,
          footer: body.footer,
          buttonText: body.buttonText || 'View Options',
          sections: body.sections.map((s) => ({
            title: s.title,
            rows: s.rows.map((r, rIdx) => ({
              id: r.rowId || r.id || `row_${rIdx + 1}`,
              rowId: r.rowId || r.id || `row_${rIdx + 1}`,
              title: r.title,
              description: r.description,
            })),
          })),
        },
        createdAt: new Date().toISOString(),
      };

      await fastify.queues.outbound.add(`interactive:${auth.instance.id}:${messageId}`, jobData, {
        jobId: messageId,
      });

      return reply.send({ idMessage: messageId });
    }
  );

  // 8.1 sendPoll (Interactive WhatsApp Polls)
  fastify.post<{ Params: { idInstance: string; token: string } }>(
    '/waInstance:idInstance/sendPoll/:token',
    async (req, reply) => {
      const auth = await requireGreenAuth(req, reply);
      if (!auth) return;

      const body = req.body as {
        chatId: string;
        message: string;
        options: Array<string | { optionName: string }>;
        multipleAnswers?: boolean;
      };

      if (!body?.chatId || !body?.message || !Array.isArray(body?.options) || body.options.length < 2) {
        return reply.status(400).send({
          error: 'chatId, message, and at least 2 options are required',
        });
      }

      if (auth.instance.status !== 'CONNECTED') {
        return reply.status(400).send({
          error: `Instance status is currently "${auth.instance.status}"`,
        });
      }

      const guard = new WarmupGuardService(fastify);
      const check = await guard.checkAndIncrement(auth.instance.id);
      if (!check.allowed) {
        return reply.status(429).send({ error: 'WarmupQuotaExceeded' });
      }

      const to = normalizeChatId(body.chatId);
      const optionsList = body.options.map((opt) =>
        typeof opt === 'string' ? opt : (opt.optionName || String(opt))
      );
      const selectableCount = body.multipleAnswers ? 0 : 1;
      const messageId = `poll_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

      await fastify.prisma.messageLog.create({
        data: {
          instanceId: auth.instance.id,
          messageId,
          toJid: to,
          direction: 'OUTBOUND',
          type: 'POLL',
          status: 'QUEUED',
          content: body.message,
          rawMessage: JSON.stringify({ poll: { name: body.message, values: optionsList, selectableCount } }),
        },
      });

      const jobData: OutboundMessageJob = {
        messageId,
        instanceId: auth.instance.id,
        to,
        chatId: to,
        type: 'POLL',
        content: body.message,
        pollData: {
          name: body.message,
          values: optionsList,
          selectableCount,
        },
        payload: {
          name: body.message,
          values: optionsList,
          selectableCount,
        },
        createdAt: new Date().toISOString(),
      };

      await fastify.queues.outbound.add(`poll:${auth.instance.id}:${messageId}`, jobData, {
        jobId: messageId,
      });

      return reply.send({ idMessage: messageId });
    }
  );

  // 8.2 sendLocation (Live Google Map Pin)
  fastify.post<{ Params: { idInstance: string; token: string } }>(
    '/waInstance:idInstance/sendLocation/:token',
    async (req, reply) => {
      const auth = await requireGreenAuth(req, reply);
      if (!auth) return;

      const body = req.body as {
        chatId: string;
        latitude: number | string;
        longitude: number | string;
        nameLocation?: string;
        name?: string;
        address?: string;
      };

      const lat = Number(body?.latitude);
      const lng = Number(body?.longitude);

      if (!body?.chatId || isNaN(lat) || isNaN(lng)) {
        return reply.status(400).send({
          error: 'chatId, latitude, and longitude are required numbers',
        });
      }

      if (auth.instance.status !== 'CONNECTED') {
        return reply.status(400).send({
          error: `Instance status is currently "${auth.instance.status}"`,
        });
      }

      const guard = new WarmupGuardService(fastify);
      const check = await guard.checkAndIncrement(auth.instance.id);
      if (!check.allowed) {
        return reply.status(429).send({ error: 'WarmupQuotaExceeded' });
      }

      const to = normalizeChatId(body.chatId);
      const name = body.nameLocation || body.name || undefined;
      const address = body.address || undefined;
      const messageId = `loc_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      const displayContent = name ? `${name} (${lat}, ${lng})` : `Location: ${lat}, ${lng}`;

      await fastify.prisma.messageLog.create({
        data: {
          instanceId: auth.instance.id,
          messageId,
          toJid: to,
          direction: 'OUTBOUND',
          type: 'LOCATION',
          status: 'QUEUED',
          content: displayContent,
          rawMessage: JSON.stringify({ location: { degreesLatitude: lat, degreesLongitude: lng, name, address } }),
        },
      });

      const jobData: OutboundMessageJob = {
        messageId,
        instanceId: auth.instance.id,
        to,
        chatId: to,
        type: 'LOCATION',
        content: displayContent,
        locationData: {
          degreesLatitude: lat,
          degreesLongitude: lng,
          name,
          address,
        },
        payload: {
          degreesLatitude: lat,
          degreesLongitude: lng,
          name,
          address,
        },
        createdAt: new Date().toISOString(),
      };

      await fastify.queues.outbound.add(`loc:${auth.instance.id}:${messageId}`, jobData, {
        jobId: messageId,
      });

      return reply.send({ idMessage: messageId });
    }
  );

  // 8.3 sendContact (Clickable vCard 3.0 Contact Card)
  fastify.post<{ Params: { idInstance: string; token: string } }>(
    '/waInstance:idInstance/sendContact/:token',
    async (req, reply) => {
      const auth = await requireGreenAuth(req, reply);
      if (!auth) return;

      const body = req.body as {
        chatId: string;
        contact: {
          phoneContact: string | number;
          firstName: string;
          lastName?: string;
          company?: string;
        };
      };

      const phoneContact = String(body?.contact?.phoneContact || '').trim();
      const firstName = String(body?.contact?.firstName || '').trim();
      const lastName = String(body?.contact?.lastName || '').trim();
      const company = String(body?.contact?.company || '').trim();

      if (!body?.chatId || !phoneContact || !firstName) {
        return reply.status(400).send({
          error: 'chatId and contact with phoneContact and firstName are required',
        });
      }

      if (auth.instance.status !== 'CONNECTED') {
        return reply.status(400).send({
          error: `Instance status is currently "${auth.instance.status}"`,
        });
      }

      const guard = new WarmupGuardService(fastify);
      const check = await guard.checkAndIncrement(auth.instance.id);
      if (!check.allowed) {
        return reply.status(429).send({ error: 'WarmupQuotaExceeded' });
      }

      const to = normalizeChatId(body.chatId);
      const fullName = `${firstName} ${lastName}`.trim();
      const messageId = `cont_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

      await fastify.prisma.messageLog.create({
        data: {
          instanceId: auth.instance.id,
          messageId,
          toJid: to,
          direction: 'OUTBOUND',
          type: 'CONTACT',
          status: 'QUEUED',
          content: `Contact: ${fullName} (+${phoneContact.replace(/\D/g, '')})`,
          rawMessage: JSON.stringify({ contact: { phoneContact, firstName, lastName, company } }),
        },
      });

      const jobData: OutboundMessageJob = {
        messageId,
        instanceId: auth.instance.id,
        to,
        chatId: to,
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

      await fastify.queues.outbound.add(`cont:${auth.instance.id}:${messageId}`, jobData, {
        jobId: messageId,
      });

      return reply.send({ idMessage: messageId });
    }
  );

  // 8.4 setProfilePicture
  fastify.post<{ Params: { idInstance: string; token: string } }>(
    '/waInstance:idInstance/setProfilePicture/:token',
    async (req, reply) => {
      const auth = await requireGreenAuth(req, reply);
      if (!auth) return;

      const body = req.body as { urlFile?: string; url?: string };
      const imageUrl = body?.urlFile || body?.url;

      if (!imageUrl) {
        return reply.status(400).send({ error: 'urlFile parameter is required' });
      }

      try {
        await executeProfileRpc(fastify, auth.instance.id, 'SET_PROFILE_PICTURE', { url: imageUrl });
        return reply.send({ saveProfilePicture: true });
      } catch (err: any) {
        return reply.status(500).send({ error: err.message || 'Failed to set profile picture' });
      }
    }
  );

  // 8.5 setProfileStatus
  fastify.post<{ Params: { idInstance: string; token: string } }>(
    '/waInstance:idInstance/setProfileStatus/:token',
    async (req, reply) => {
      const auth = await requireGreenAuth(req, reply);
      if (!auth) return;

      const body = req.body as { status?: string };
      if (!body?.status) {
        return reply.status(400).send({ error: 'status parameter is required' });
      }

      try {
        await executeProfileRpc(fastify, auth.instance.id, 'SET_PROFILE_STATUS', { status: body.status });
        return reply.send({ setProfileStatus: true });
      } catch (err: any) {
        return reply.status(500).send({ error: err.message || 'Failed to set profile status' });
      }
    }
  );

  // 8.6 getContactInfo
  const handleGreenGetContactInfo = async (req: any, reply: any) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const body = (req.body || {}) as { chatId?: string };
    const query = (req.query || {}) as { chatId?: string };
    const chatId = body?.chatId || query?.chatId;

    if (!chatId) {
      return reply.status(400).send({ error: 'chatId parameter is required' });
    }

    try {
      const data = await executeProfileRpc(fastify, auth.instance.id, 'GET_CONTACT_INFO', { chatId });

      return reply.send({
        avatar: data.avatar || '',
        name: data.name || '',
        contactName: data.name || '',
        email: '',
        category: '',
        description: data.about || '',
        products: [],
        chatId: data.chatId,
        lastSeen: null,
        isArchive: false,
        isDisappearing: false,
        isMute: false,
        messageExpiration: 0,
        muteExpiration: null,
      });
    } catch (err: any) {
      return reply.status(500).send({ error: err.message || 'Failed to get contact info' });
    }
  };

  fastify.post('/waInstance:idInstance/getContactInfo/:token', handleGreenGetContactInfo);
  fastify.get('/waInstance:idInstance/getContactInfo/:token', handleGreenGetContactInfo);

  // 9. checkWhatsapp (Phone Number Verification)
  fastify.post<{ Params: { idInstance: string; token: string } }>(
    '/waInstance:idInstance/checkWhatsapp/:token',
    async (req, reply) => {
      const auth = await requireGreenAuth(req, reply);
      if (!auth) return;

      const body = req.body as { phoneNumber: string | number };
      const phone = String(body?.phoneNumber || '').replace(/[^0-9]/g, '');

      if (phone.length < 7 || phone.length > 15) {
        return reply.status(400).send({ error: 'phoneNumber must contain 7 to 15 digits' });
      }
      if (auth.instance.status !== 'CONNECTED') {
        return reply.status(409).send({ error: 'Instance must be connected to check WhatsApp registration' });
      }

      try {
        const result = await checkWhatsAppOnWorker(auth.instance.id, phone);
        return reply.send({
          existsWhatsapp: result.existsWhatsapp,
          jid: result.jid || null,
        });
      } catch (error: any) {
        return reply.status(502).send({ error: error?.message || 'WhatsApp lookup failed' });
      }
    }
  );

  // 10. qr (Get QR Code)
  fastify.get<{ Params: { idInstance: string; token: string } }>(
    '/waInstance:idInstance/qr/:token',
    async (req, reply) => {
      const auth = await requireGreenAuth(req, reply);
      if (!auth) return;

      return reply.send({
        type: 'qrCode',
        message: auth.instance.qrCode || '',
      });
    }
  );

  // 11. reboot (Restart Baileys Socket Session)
  fastify.post<{ Params: { idInstance: string; token: string } }>(
    '/waInstance:idInstance/reboot/:token',
    async (req, reply) => {
      const auth = await requireGreenAuth(req, reply);
      if (!auth) return;

      await fastify.redis.publish(
        'instance:commands',
        JSON.stringify({ action: 'RESTART', instanceId: auth.instance.id })
      );
      return reply.send({ isReboot: true });
    }
  );

  // 12. logout (Disconnect WhatsApp Instance)
  fastify.post<{ Params: { idInstance: string; token: string } }>(
    '/waInstance:idInstance/logout/:token',
    async (req, reply) => {
      const auth = await requireGreenAuth(req, reply);
      if (!auth) return;

      await fastify.redis.publish(
        'instance:commands',
        JSON.stringify({ action: 'LOGOUT', instanceId: auth.instance.id })
      );

      return reply.send({ isLogout: true });
    }
  );

  // 13. lastIncomingMessages & lastOutgoingMessages (Journal / Message History)
  fastify.get<{ Params: { idInstance: string; token: string }; Querystring: { minutes?: string } }>(
    '/waInstance:idInstance/lastIncomingMessages/:token',
    async (req, reply) => {
      const auth = await requireGreenAuth(req, reply);
      if (!auth) return;
      const start = historyStart(req.query.minutes);
      if (start === null) return reply.status(400).send({ error: 'minutes must be a positive number' });

      const messages = await fastify.prisma.messageLog.findMany({
        where: {
          instanceId: auth.instance.id,
          direction: 'INBOUND',
          ...(start ? { createdAt: { gte: start } } : {}),
        },
        take: 50,
        orderBy: { createdAt: 'desc' },
      });

      return reply.send(
        messages.map((m) => ({
          chatId: m.fromJid,
          idMessage: m.messageId,
          textMessage: m.content,
          timestamp: Math.floor(m.createdAt.getTime() / 1000),
          typeMessage: m.type.toLowerCase(),
        }))
      );
    }
  );

  fastify.get<{ Params: { idInstance: string; token: string }; Querystring: { minutes?: string } }>(
    '/waInstance:idInstance/lastOutgoingMessages/:token',
    async (req, reply) => {
      const auth = await requireGreenAuth(req, reply);
      if (!auth) return;
      const start = historyStart(req.query.minutes);
      if (start === null) return reply.status(400).send({ error: 'minutes must be a positive number' });

      const messages = await fastify.prisma.messageLog.findMany({
        where: {
          instanceId: auth.instance.id,
          direction: 'OUTBOUND',
          ...(start ? { createdAt: { gte: start } } : {}),
        },
        take: 50,
        orderBy: { createdAt: 'desc' },
      });

      return reply.send(
        messages.map((m) => ({
          chatId: m.toJid,
          idMessage: m.messageId,
          textMessage: m.content,
          statusMessage: m.status.toLowerCase(),
          timestamp: Math.floor(m.createdAt.getTime() / 1000),
          typeMessage: m.type.toLowerCase(),
        }))
      );
    }
  );

  // 14. receiveNotification & deleteNotification (Long-polling Receive Journal)
  fastify.get<{ Params: { idInstance: string; token: string } }>(
    '/waInstance:idInstance/receiveNotification/:token',
    async (req, reply) => {
      const auth = await requireGreenAuth(req, reply);
      if (!auth) return;

      const journalKey = `green:journal:${auth.instance.id}`;
      const item = await fastify.redis.lindex(journalKey, 0);

      if (!item) {
        return reply.send(null);
      }

      try {
        const parsed = JSON.parse(item);
        return reply.send(parsed);
      } catch {
        return reply.send(null);
      }
    }
  );

  fastify.delete<{ Params: { idInstance: string; token: string; receiptId: string } }>(
    '/waInstance:idInstance/deleteNotification/:token/:receiptId',
    async (req, reply) => {
      const auth = await requireGreenAuth(req, reply);
      if (!auth) return;

      const journalKey = `green:journal:${auth.instance.id}`;
      const items = await fastify.redis.lrange(journalKey, 0, 999);
      const matching = items.find((item) => {
        try {
          return String(JSON.parse(item)?.receiptId) === String(req.params.receiptId);
        } catch {
          return false;
        }
      });
      const removed = matching ? await fastify.redis.lrem(journalKey, 1, matching) : 0;
      return reply.send({ result: removed > 0 });
    }
  );

  // ==========================================
  // 15. WHATSAPP GROUP MANAGEMENT ENGINE
  // ==========================================

  // 15.1 createGroup
  fastify.post<{
    Params: { idInstance: string; token: string };
    Body: { groupName: string; chatIds: string[] };
  }>('/waInstance:idInstance/createGroup/:token', async (req, reply) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const { groupName, chatIds } = req.body || {};
    if (!groupName || !chatIds || !chatIds.length) {
      return reply.status(400).send({
        error: 'groupName and non-empty chatIds array are required',
      });
    }

    const rpcRes = await executeGroupRpc(fastify.redis, {
      instanceId: auth.instance.id,
      action: 'GROUP_CREATE',
      groupName,
      participants: chatIds,
    });

    if (!rpcRes.success) {
      return reply.status(400).send({
        error: rpcRes.error || 'Failed to create WhatsApp group',
      });
    }

    return reply.send({
      created: true,
      chatId: rpcRes.data.chatId,
      groupName: rpcRes.data.groupName,
      groupData: rpcRes.data.groupData,
    });
  });

  // 15.2 getGroupData
  const handleGreenGetGroupData = async (req: any, reply: any) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const groupId = req.body?.groupId || req.query?.groupId;
    if (!groupId) {
      return reply.status(400).send({ error: 'groupId is required' });
    }

    const rpcRes = await executeGroupRpc(fastify.redis, {
      instanceId: auth.instance.id,
      action: 'GROUP_METADATA',
      groupId: String(groupId),
    });

    if (!rpcRes.success) {
      return reply.status(400).send({
        error: rpcRes.error || 'Failed to retrieve group metadata',
      });
    }

    return reply.send(rpcRes.data);
  };

  fastify.post('/waInstance:idInstance/getGroupData/:token', handleGreenGetGroupData);
  fastify.get('/waInstance:idInstance/getGroupData/:token', handleGreenGetGroupData);

  // 15.3 addGroupParticipant
  fastify.post<{
    Params: { idInstance: string; token: string };
    Body: { groupId: string; participantChatId?: string; chatIds?: string[] };
  }>('/waInstance:idInstance/addGroupParticipant/:token', async (req, reply) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const { groupId, participantChatId, chatIds } = req.body || {};
    const participants = chatIds || (participantChatId ? [participantChatId] : []);
    if (!groupId || !participants.length) {
      return reply.status(400).send({
        error: 'groupId and participantChatId (or chatIds) are required',
      });
    }

    const rpcRes = await executeGroupRpc(fastify.redis, {
      instanceId: auth.instance.id,
      action: 'GROUP_PARTICIPANTS',
      groupId,
      participants,
      updateAction: 'add',
    });

    if (!rpcRes.success) {
      return reply.status(400).send({
        error: rpcRes.error || 'Failed to add participant to group',
      });
    }

    return reply.send({
      addParticipant: true,
      groupId: rpcRes.data.groupId,
      results: rpcRes.data.results,
    });
  });

  // 15.4 removeGroupParticipant
  fastify.post<{
    Params: { idInstance: string; token: string };
    Body: { groupId: string; participantChatId?: string; chatIds?: string[] };
  }>('/waInstance:idInstance/removeGroupParticipant/:token', async (req, reply) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const { groupId, participantChatId, chatIds } = req.body || {};
    const participants = chatIds || (participantChatId ? [participantChatId] : []);
    if (!groupId || !participants.length) {
      return reply.status(400).send({
        error: 'groupId and participantChatId (or chatIds) are required',
      });
    }

    const rpcRes = await executeGroupRpc(fastify.redis, {
      instanceId: auth.instance.id,
      action: 'GROUP_PARTICIPANTS',
      groupId,
      participants,
      updateAction: 'remove',
    });

    if (!rpcRes.success) {
      return reply.status(400).send({
        error: rpcRes.error || 'Failed to remove participant from group',
      });
    }

    return reply.send({
      removeParticipant: true,
      groupId: rpcRes.data.groupId,
      results: rpcRes.data.results,
    });
  });

  // 15.5 setGroupAdmin
  fastify.post<{
    Params: { idInstance: string; token: string };
    Body: { groupId: string; participantChatId?: string; chatIds?: string[] };
  }>('/waInstance:idInstance/setGroupAdmin/:token', async (req, reply) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const { groupId, participantChatId, chatIds } = req.body || {};
    const participants = chatIds || (participantChatId ? [participantChatId] : []);
    if (!groupId || !participants.length) {
      return reply.status(400).send({
        error: 'groupId and participantChatId are required',
      });
    }

    const rpcRes = await executeGroupRpc(fastify.redis, {
      instanceId: auth.instance.id,
      action: 'GROUP_PARTICIPANTS',
      groupId,
      participants,
      updateAction: 'promote',
    });

    if (!rpcRes.success) {
      return reply.status(400).send({
        error: rpcRes.error || 'Failed to promote participant to admin',
      });
    }

    return reply.send({
      setGroupAdmin: true,
      groupId: rpcRes.data.groupId,
    });
  });

  // 15.6 removeGroupAdmin
  fastify.post<{
    Params: { idInstance: string; token: string };
    Body: { groupId: string; participantChatId?: string; chatIds?: string[] };
  }>('/waInstance:idInstance/removeGroupAdmin/:token', async (req, reply) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const { groupId, participantChatId, chatIds } = req.body || {};
    const participants = chatIds || (participantChatId ? [participantChatId] : []);
    if (!groupId || !participants.length) {
      return reply.status(400).send({
        error: 'groupId and participantChatId are required',
      });
    }

    const rpcRes = await executeGroupRpc(fastify.redis, {
      instanceId: auth.instance.id,
      action: 'GROUP_PARTICIPANTS',
      groupId,
      participants,
      updateAction: 'demote',
    });

    if (!rpcRes.success) {
      return reply.status(400).send({
        error: rpcRes.error || 'Failed to demote participant from admin',
      });
    }

    return reply.send({
      removeGroupAdmin: true,
      groupId: rpcRes.data.groupId,
    });
  });

  // 15.7 getGroupInviteLink
  const handleGreenGetInviteLink = async (req: any, reply: any) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const groupId = req.body?.groupId || req.query?.groupId;
    if (!groupId) {
      return reply.status(400).send({ error: 'groupId is required' });
    }

    const rpcRes = await executeGroupRpc(fastify.redis, {
      instanceId: auth.instance.id,
      action: 'GROUP_INVITE_CODE',
      groupId: String(groupId),
    });

    if (!rpcRes.success) {
      return reply.status(400).send({
        error: rpcRes.error || 'Failed to get group invite link',
      });
    }

    return reply.send({
      inviteLink: rpcRes.data.inviteLink,
      inviteCode: rpcRes.data.inviteCode,
    });
  };

  fastify.post('/waInstance:idInstance/getGroupInviteLink/:token', handleGreenGetInviteLink);
  fastify.get('/waInstance:idInstance/getGroupInviteLink/:token', handleGreenGetInviteLink);

  // 15.8 leaveGroup
  fastify.post<{
    Params: { idInstance: string; token: string };
    Body: { groupId: string };
  }>('/waInstance:idInstance/leaveGroup/:token', async (req, reply) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const { groupId } = req.body || {};
    if (!groupId) {
      return reply.status(400).send({ error: 'groupId is required' });
    }

    const rpcRes = await executeGroupRpc(fastify.redis, {
      instanceId: auth.instance.id,
      action: 'GROUP_LEAVE',
      groupId: String(groupId),
    });

    if (!rpcRes.success) {
      return reply.status(400).send({
        error: rpcRes.error || 'Failed to leave group',
      });
    }

    return reply.send({
      save: true,
      groupId: rpcRes.data.groupId,
    });
  });

  // ==========================================
  // 16. 8-DIGIT PAIRING CODE & MESSAGE ACTIONS
  // ==========================================

  // 16.1 getPairingCode
  fastify.post<{
    Params: { idInstance: string; token: string };
    Body: { phoneNumber: string };
  }>('/waInstance:idInstance/getPairingCode/:token', async (req, reply) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const { phoneNumber } = req.body || {};
    if (!phoneNumber) {
      return reply.status(400).send({ error: 'phoneNumber is required' });
    }

    const rpcRes = await executeMessageControlRpc(fastify.redis, {
      instanceId: auth.instance.id,
      action: 'PAIRING_CODE',
      phoneNumber,
    });

    if (!rpcRes.success) {
      return reply.status(400).send({
        error: rpcRes.error || 'Failed to generate pairing code',
      });
    }

    return reply.send({
      pairingCode: rpcRes.data.pairingCode,
      expiresIn: rpcRes.data.expiresIn,
    });
  });

  // 16.2 sendReaction
  fastify.post<{
    Params: { idInstance: string; token: string };
    Body: { chatId: string; idMessage: string; reaction: string };
  }>('/waInstance:idInstance/sendReaction/:token', async (req, reply) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const { chatId, idMessage, reaction } = req.body || {};
    if (!chatId || !idMessage) {
      return reply.status(400).send({ error: 'chatId and idMessage are required' });
    }

    const rpcRes = await executeMessageControlRpc(fastify.redis, {
      instanceId: auth.instance.id,
      action: 'SEND_REACTION',
      chatId,
      idMessage,
      reaction: reaction ?? '',
    });

    if (!rpcRes.success) {
      return reply.status(400).send({
        error: rpcRes.error || 'Failed to send reaction',
      });
    }

    return reply.send({
      idMessage: rpcRes.data.idMessage,
    });
  });

  // 16.3 deleteMessage
  fastify.post<{
    Params: { idInstance: string; token: string };
    Body: { chatId: string; idMessage: string };
  }>('/waInstance:idInstance/deleteMessage/:token', async (req, reply) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const { chatId, idMessage } = req.body || {};
    if (!chatId || !idMessage) {
      return reply.status(400).send({ error: 'chatId and idMessage are required' });
    }

    const rpcRes = await executeMessageControlRpc(fastify.redis, {
      instanceId: auth.instance.id,
      action: 'DELETE_MESSAGE',
      chatId,
      idMessage,
    });

    if (!rpcRes.success) {
      return reply.status(400).send({
        error: rpcRes.error || 'Failed to delete message',
      });
    }

    return reply.send({
      result: true,
    });
  });

  // 16.4 editMessage
  fastify.post<{
    Params: { idInstance: string; token: string };
    Body: { chatId: string; idMessage: string; message: string };
  }>('/waInstance:idInstance/editMessage/:token', async (req, reply) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const { chatId, idMessage, message } = req.body || {};
    if (!chatId || !idMessage || !message) {
      return reply.status(400).send({ error: 'chatId, idMessage, and message are required' });
    }

    const rpcRes = await executeMessageControlRpc(fastify.redis, {
      instanceId: auth.instance.id,
      action: 'EDIT_MESSAGE',
      chatId,
      idMessage,
      message,
    });

    if (!rpcRes.success) {
      return reply.status(400).send({
        error: rpcRes.error || 'Failed to edit message',
      });
    }

    return reply.send({
      idMessage: rpcRes.data.idMessage,
      edited: true,
    });
  });

  // 16.5 readChat
  fastify.post<{
    Params: { idInstance: string; token: string };
    Body: { chatId: string; idMessage?: string };
  }>('/waInstance:idInstance/readChat/:token', async (req, reply) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const { chatId, idMessage } = req.body || {};
    if (!chatId) {
      return reply.status(400).send({ error: 'chatId is required' });
    }

    const rpcRes = await executeMessageControlRpc(fastify.redis, {
      instanceId: auth.instance.id,
      action: 'READ_CHAT',
      chatId,
      idMessage,
    });

    if (!rpcRes.success) {
      return reply.status(400).send({
        error: rpcRes.error || 'Failed to mark chat as read',
      });
    }

    return reply.send({
      read: true,
    });
  });

  // 17. Chat Organization Actions (Green API Drop-in)
  // 17.1 archiveChat & unarchiveChat
  fastify.post<{
    Params: { idInstance: string; token: string };
    Body: { chatId: string };
  }>('/waInstance:idInstance/archiveChat/:token', async (req, reply) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const { chatId } = req.body || {};
    if (!chatId) {
      return reply.status(400).send({ error: 'chatId parameter is required' });
    }

    try {
      await executeChatModifyRpc(fastify, auth.instance.id, 'ARCHIVE_CHAT', { chatId, archive: true });
      return reply.send({ isArchive: true });
    } catch (err: any) {
      return reply.status(500).send({ error: err.message || 'Failed to archive chat' });
    }
  });

  fastify.post<{
    Params: { idInstance: string; token: string };
    Body: { chatId: string };
  }>('/waInstance:idInstance/unarchiveChat/:token', async (req, reply) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const { chatId } = req.body || {};
    if (!chatId) {
      return reply.status(400).send({ error: 'chatId parameter is required' });
    }

    try {
      await executeChatModifyRpc(fastify, auth.instance.id, 'ARCHIVE_CHAT', { chatId, archive: false });
      return reply.send({ isArchive: false });
    } catch (err: any) {
      return reply.status(500).send({ error: err.message || 'Failed to unarchive chat' });
    }
  });

  // 17.2 pinChat & unpinChat
  fastify.post<{
    Params: { idInstance: string; token: string };
    Body: { chatId: string };
  }>('/waInstance:idInstance/pinChat/:token', async (req, reply) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const { chatId } = req.body || {};
    if (!chatId) {
      return reply.status(400).send({ error: 'chatId parameter is required' });
    }

    try {
      await executeChatModifyRpc(fastify, auth.instance.id, 'PIN_CHAT', { chatId, pin: true });
      return reply.send({ isPin: true });
    } catch (err: any) {
      return reply.status(500).send({ error: err.message || 'Failed to pin chat' });
    }
  });

  fastify.post<{
    Params: { idInstance: string; token: string };
    Body: { chatId: string };
  }>('/waInstance:idInstance/unpinChat/:token', async (req, reply) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const { chatId } = req.body || {};
    if (!chatId) {
      return reply.status(400).send({ error: 'chatId parameter is required' });
    }

    try {
      await executeChatModifyRpc(fastify, auth.instance.id, 'PIN_CHAT', { chatId, pin: false });
      return reply.send({ isPin: false });
    } catch (err: any) {
      return reply.status(500).send({ error: err.message || 'Failed to unpin chat' });
    }
  });

  // 17.3 muteChat & unmuteChat
  fastify.post<{
    Params: { idInstance: string; token: string };
    Body: { chatId: string; time?: number };
  }>('/waInstance:idInstance/muteChat/:token', async (req, reply) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const { chatId, time } = req.body || {};
    if (!chatId) {
      return reply.status(400).send({ error: 'chatId parameter is required' });
    }

    // Default: 8 hours (28800000ms) agar time specify na ho
    const muteTime = time !== undefined && time !== null ? (time < 100000000 ? time * 1000 : time) : 8 * 60 * 60 * 1000;

    try {
      await executeChatModifyRpc(fastify, auth.instance.id, 'MUTE_CHAT', { chatId, time: muteTime });
      return reply.send({ isMute: true });
    } catch (err: any) {
      return reply.status(500).send({ error: err.message || 'Failed to mute chat' });
    }
  });

  fastify.post<{
    Params: { idInstance: string; token: string };
    Body: { chatId: string };
  }>('/waInstance:idInstance/unmuteChat/:token', async (req, reply) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const { chatId } = req.body || {};
    if (!chatId) {
      return reply.status(400).send({ error: 'chatId parameter is required' });
    }

    try {
      await executeChatModifyRpc(fastify, auth.instance.id, 'MUTE_CHAT', { chatId, time: null });
      return reply.send({ isMute: false });
    } catch (err: any) {
      return reply.status(500).send({ error: err.message || 'Failed to unmute chat' });
    }
  });

  // 17.4 clearChat & deleteChat
  fastify.post<{
    Params: { idInstance: string; token: string };
    Body: { chatId: string };
  }>('/waInstance:idInstance/clearChat/:token', async (req, reply) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const { chatId } = req.body || {};
    if (!chatId) {
      return reply.status(400).send({ error: 'chatId parameter is required' });
    }

    try {
      await executeChatModifyRpc(fastify, auth.instance.id, 'CLEAR_CHAT', { chatId });
      return reply.send({ clearChat: true });
    } catch (err: any) {
      return reply.status(500).send({ error: err.message || 'Failed to clear chat' });
    }
  });

  fastify.post<{
    Params: { idInstance: string; token: string };
    Body: { chatId: string };
  }>('/waInstance:idInstance/deleteChat/:token', async (req, reply) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const { chatId } = req.body || {};
    if (!chatId) {
      return reply.status(400).send({ error: 'chatId parameter is required' });
    }

    try {
      await executeChatModifyRpc(fastify, auth.instance.id, 'DELETE_CHAT', { chatId });
      return reply.send({ deleteChat: true });
    } catch (err: any) {
      return reply.status(500).send({ error: err.message || 'Failed to delete chat' });
    }
  });

  // ── 18. GROUP CONTROL APIS (FULL PARITY) ──────────────────────────────────
  // 18.1 updateGroupName (Rename group title programmatically)
  fastify.post<{
    Params: { idInstance: string; token: string };
    Body: { groupId: string; groupName: string };
  }>('/waInstance:idInstance/updateGroupName/:token', async (req, reply) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const { groupId, groupName } = req.body || {};
    if (!groupId || !groupName) {
      return reply.status(400).send({ error: 'groupId and groupName parameters are required' });
    }

    try {
      const res = await executeGroupRpc(fastify.redis, {
        instanceId: auth.instance.id,
        action: 'GROUP_UPDATE_NAME',
        groupId: normalizeChatId(groupId),
        groupName: String(groupName).trim(),
      });

      if (!res.success) {
        return reply.status(400).send({ error: res.error || 'Failed to update group name' });
      }

      return reply.send({ result: true, groupName: String(groupName).trim() });
    } catch (err: any) {
      return reply.status(500).send({ error: err.message || 'Internal server error updating group name' });
    }
  });

  // 18.2 setGroupPicture (Update group avatar from public/provided image URL)
  fastify.post<{
    Params: { idInstance: string; token: string };
    Body: { groupId: string; urlFile?: string; urlAvatar?: string; file?: string };
  }>('/waInstance:idInstance/setGroupPicture/:token', async (req, reply) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const { groupId, urlFile, urlAvatar, file } = req.body || {};
    const pictureUrl = urlFile || urlAvatar || file;
    if (!groupId || !pictureUrl) {
      return reply.status(400).send({ error: 'groupId and urlFile (or urlAvatar) parameters are required' });
    }

    try {
      const res = await executeGroupRpc(fastify.redis, {
        instanceId: auth.instance.id,
        action: 'GROUP_SET_PICTURE',
        groupId: normalizeChatId(groupId),
        url: pictureUrl,
      });

      if (!res.success) {
        return reply.status(400).send({ error: res.error || 'Failed to set group picture' });
      }

      return reply.send({ result: true });
    } catch (err: any) {
      return reply.status(500).send({ error: err.message || 'Internal server error setting group picture' });
    }
  });

  // 18.3 updateGroupSettings (announcement: admins only send, locked: admins only edit info)
  fastify.post<{
    Params: { idInstance: string; token: string };
    Body: { groupId: string; announcement?: boolean; locked?: boolean };
  }>('/waInstance:idInstance/updateGroupSettings/:token', async (req, reply) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const { groupId, announcement, locked } = req.body || {};
    if (!groupId) {
      return reply.status(400).send({ error: 'groupId parameter is required' });
    }
    if (announcement === undefined && locked === undefined) {
      return reply.status(400).send({ error: 'At least one of announcement or locked must be specified' });
    }

    try {
      const res = await executeGroupRpc(fastify.redis, {
        instanceId: auth.instance.id,
        action: 'GROUP_UPDATE_SETTINGS',
        groupId: normalizeChatId(groupId),
        announcement: announcement !== undefined ? Boolean(announcement) : undefined,
        locked: locked !== undefined ? Boolean(locked) : undefined,
      });

      if (!res.success) {
        return reply.status(400).send({ error: res.error || 'Failed to update group settings' });
      }

      return reply.send({ result: true, announcement, locked });
    } catch (err: any) {
      return reply.status(500).send({ error: err.message || 'Internal server error updating group settings' });
    }
  });

  // ── 19. ADDRESS BOOK & CHAT EXTRACTION APIS ──────────────────────────────
  // 19.1 getContacts (Address book extraction with strict instance isolation & Redis cache)
  const handleGetContacts = async (
    req: FastifyRequest<{ Params: { idInstance: string; token: string } }>,
    reply: FastifyReply
  ) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    try {
      const contactMap = new Map<string, { id: string; name: string; type: string }>();

      // 1. Fetch full WhatsApp live address book from Redis (populated by Baileys contacts.upsert)
      try {
        const cachedContacts = await fastify.redis.hgetall(`instance:${auth.instance.id}:contacts`);
        for (const [normId, val] of Object.entries(cachedContacts || {})) {
          try {
            const parsed = JSON.parse(val);
            contactMap.set(normId, parsed);
          } catch (_) {}
        }
      } catch (_) {}

      // 2. Fetch CRM contacts strictly isolated to this instance (No cross-instance leakage)
      const dbContacts = await fastify.prisma.contact.findMany({
        where: { instanceId: auth.instance.id },
        select: { phone: true, name: true },
      });

      for (const c of dbContacts) {
        const id = c.phone.includes('@') ? c.phone.replace('@s.whatsapp.net', '@c.us') : `${c.phone.replace(/\D/g, '')}@c.us`;
        contactMap.set(id, {
          id,
          name: c.name || c.phone,
          type: id.includes('@g.us') ? 'group' : 'user',
        });
      }

      // 3. Fetch recent message logs to catch recent chats not in CRM address book
      // Correctly distinguishes INBOUND sender (fromJid) vs OUTBOUND recipient (toJid)
      const recentLogs = await fastify.prisma.messageLog.findMany({
        where: { instanceId: auth.instance.id },
        select: { toJid: true, fromJid: true, direction: true },
        orderBy: { createdAt: 'desc' },
        take: 500,
      });

      const myPhone = auth.instance.phoneNumber ? auth.instance.phoneNumber.replace(/\D/g, '') : null;

      for (const log of recentLogs) {
        let candidate: string | null = null;
        if (log.direction === 'INBOUND') {
          // Inbound sender is in fromJid (e.g. 923001234567:1@s.whatsapp.net)
          if (log.fromJid) {
            const rawSender = log.fromJid.split(' ')[0].split(':')[0];
            candidate = rawSender.includes('@') ? rawSender : `${rawSender}@s.whatsapp.net`;
          }
        } else {
          // Outbound target is in toJid
          candidate = log.toJid;
        }

        if (!candidate || candidate.includes('status@broadcast')) continue;
        const candidatePhone = candidate.replace(/\D/g, '');
        if (myPhone && candidatePhone === myPhone) continue; // Never list instance's own number as contact

        const norm = candidate.includes('@') ? candidate.replace('@s.whatsapp.net', '@c.us') : `${candidate}@c.us`;
        if (!contactMap.has(norm)) {
          contactMap.set(norm, {
            id: norm,
            name: norm.split('@')[0],
            type: norm.includes('@g.us') ? 'group' : 'user',
          });
        }
      }

      return reply.send(Array.from(contactMap.values()));
    } catch (err: any) {
      return reply.status(500).send({ error: err.message || 'Failed to retrieve contacts' });
    }
  };

  fastify.get<{ Params: { idInstance: string; token: string } }>(
    '/waInstance:idInstance/getContacts/:token',
    handleGetContacts
  );
  fastify.post<{ Params: { idInstance: string; token: string } }>(
    '/waInstance:idInstance/getContacts/:token',
    handleGetContacts
  );

  // 19.2 getChats (Active conversations with accurate unread count & last-message preview)
  const handleGetChats = async (
    req: FastifyRequest<{ Params: { idInstance: string; token: string } }>,
    reply: FastifyReply
  ) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    try {
      const conversations = await fastify.prisma.conversation.findMany({
        where: { instanceId: auth.instance.id },
        include: { contact: true },
        orderBy: { lastMessageAt: 'desc' },
        take: 200,
      });

      // Keep previews bounded, but calculate unread totals across the complete
      // instance history so active chats do not silently lose counts after 1,000 messages.
      const [recentLogs, unreadGroups, conversationLatestLogs] = await Promise.all([
        fastify.prisma.messageLog.findMany({
          where: { instanceId: auth.instance.id },
          orderBy: { createdAt: 'desc' },
          take: 1000,
        }),
        fastify.prisma.messageLog.groupBy({
          by: ['fromJid'],
          where: {
            instanceId: auth.instance.id,
            direction: 'INBOUND',
            status: { not: 'READ' },
            fromJid: { not: null },
          },
          _count: { _all: true },
        }),
        conversations.length
          ? fastify.prisma.messageLog.findMany({
              where: {
                instanceId: auth.instance.id,
                conversationId: { in: conversations.map((conversation) => conversation.id) },
              },
              orderBy: { createdAt: 'desc' },
              distinct: ['conversationId'],
            })
          : Promise.resolve([]),
      ]);

      const myPhone = auth.instance.phoneNumber ? auth.instance.phoneNumber.replace(/\D/g, '') : null;
      const chatLogsMap = new Map<string, { latest: any; unreadCount: number }>();
      const conversationLatestMap = new Map(
        conversationLatestLogs.flatMap((log) => log.conversationId ? [[log.conversationId, log] as const] : [])
      );

      const normalizeStoredChat = (value: string | null): string | null => {
        if (!value) return null;
        const raw = value.split(' ')[0];
        const deviceSeparator = raw.indexOf(':');
        const atSeparator = raw.indexOf('@');
        const withoutDevice = deviceSeparator >= 0 && (atSeparator < 0 || deviceSeparator < atSeparator)
          ? `${raw.slice(0, deviceSeparator)}${atSeparator >= 0 ? raw.slice(atSeparator) : ''}`
          : raw;
        return withoutDevice.includes('@')
          ? withoutDevice.replace('@s.whatsapp.net', '@c.us')
          : `${withoutDevice}@c.us`;
      };

      for (const log of recentLogs) {
        let chatTarget: string | null = null;
        if (log.direction === 'INBOUND') {
          if (log.fromJid) {
            const raw = log.fromJid.split(' ')[0].split(':')[0];
            chatTarget = raw.includes('@') ? raw : `${raw}@s.whatsapp.net`;
          }
        } else {
          chatTarget = log.toJid;
        }

        if (!chatTarget || chatTarget.includes('status@broadcast')) continue;
        const targetDigits = chatTarget.replace(/\D/g, '');
        if (myPhone && targetDigits === myPhone) continue;

        const normId = chatTarget.includes('@') ? chatTarget.replace('@s.whatsapp.net', '@c.us') : `${chatTarget}@c.us`;

        const existing = chatLogsMap.get(normId);
        if (!existing) {
          chatLogsMap.set(normId, {
            latest: log,
            unreadCount: 0,
          });
        }
      }

      for (const unread of unreadGroups) {
        const normId = normalizeStoredChat(unread.fromJid);
        if (!normId) continue;
        const existing = chatLogsMap.get(normId);
        if (existing) existing.unreadCount = unread._count._all;
        else chatLogsMap.set(normId, { latest: null, unreadCount: unread._count._all });
      }

      const chatList: any[] = [];
      const processedNormIds = new Set<string>();

      // Populate from active DB conversations
      for (const conv of conversations) {
        const jid = conv.chatJid;
        const normId = jid.includes('@') ? jid.replace('@s.whatsapp.net', '@c.us') : `${jid}@c.us`;
        processedNormIds.add(normId);

        const logInfo = chatLogsMap.get(normId);
        const latestLog = logInfo?.latest || conversationLatestMap.get(conv.id);

        chatList.push({
          id: normId,
          name: conv.contact?.name || normId.split('@')[0],
          notSpam: true,
          ephemeralExpiration: 0,
          ephemeralSettingTimestamp: 0,
          unreadCount: logInfo?.unreadCount || 0,
          lastMessage: latestLog
            ? {
                text: latestLog.content || (latestLog.mediaUrl ? `[${latestLog.type}]` : ''),
                type: (latestLog.type || 'text').toLowerCase(),
                timestamp: Math.floor(latestLog.createdAt.getTime() / 1000),
              }
            : null,
          lastMessageAt: latestLog ? latestLog.createdAt : conv.lastMessageAt,
        });
      }

      // Populate any additional active chats from message history
      for (const [normId, logInfo] of chatLogsMap.entries()) {
        if (!processedNormIds.has(normId)) {
          processedNormIds.add(normId);
          const latestLog = logInfo.latest;
          chatList.push({
            id: normId,
            name: normId.split('@')[0],
            notSpam: true,
            ephemeralExpiration: 0,
            ephemeralSettingTimestamp: 0,
            unreadCount: logInfo.unreadCount,
            lastMessage: latestLog
              ? {
                  text: latestLog.content || (latestLog.mediaUrl ? `[${latestLog.type}]` : ''),
                  type: (latestLog.type || 'text').toLowerCase(),
                  timestamp: Math.floor(latestLog.createdAt.getTime() / 1000),
                }
              : null,
            lastMessageAt: latestLog ? latestLog.createdAt : new Date(),
          });
        }
      }

      return reply.send(chatList);
    } catch (err: any) {
      return reply.status(500).send({ error: err.message || 'Failed to retrieve chats' });
    }
  };

  fastify.get<{ Params: { idInstance: string; token: string } }>(
    '/waInstance:idInstance/getChats/:token',
    handleGetChats
  );
  fastify.post<{ Params: { idInstance: string; token: string } }>(
    '/waInstance:idInstance/getChats/:token',
    handleGetChats
  );

  // 19.3 getAvatar (Direct WhatsApp CDN profile photo URL)
  fastify.post<{
    Params: { idInstance: string; token: string };
    Body: { chatId: string };
  }>('/waInstance:idInstance/getAvatar/:token', async (req, reply) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const { chatId } = req.body || {};
    if (!chatId) {
      return reply.status(400).send({ error: 'chatId parameter is required' });
    }

    try {
      const avatarRes = await executeProfileRpc(fastify, auth.instance.id, 'GET_AVATAR', {
        chatId: normalizeChatId(chatId),
      });

      return reply.send({
        urlAvatar: avatarRes?.urlAvatar || null,
        available: Boolean(avatarRes?.urlAvatar),
      });
    } catch (err: any) {
      return reply.send({
        urlAvatar: null,
        available: false,
        reason: err.message || 'Avatar not available or private',
      });
    }
  });

  // ── 20. MANUAL PRESENCE & EPHEMERAL APIS ──────────────────────────────────
  // 20.1 sendTyping (Live "typing..." or "recording audio..." indicator)
  fastify.post<{
    Params: { idInstance: string; token: string };
    Body: { chatId: string; presence?: 'composing' | 'recording' };
  }>('/waInstance:idInstance/sendTyping/:token', async (req, reply) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const { chatId, presence } = req.body || {};
    if (!chatId) {
      return reply.status(400).send({ error: 'chatId parameter is required' });
    }

    try {
      const res = await executeMessageControlRpc(fastify.redis, {
        instanceId: auth.instance.id,
        action: 'SEND_TYPING',
        chatId: normalizeChatId(chatId),
        presence: presence || 'composing',
      });

      if (!res.success) {
        return reply.status(400).send({ error: res.error || 'Failed to send typing indicator' });
      }

      return reply.send({ result: true });
    } catch (err: any) {
      return reply.status(500).send({ error: err.message || 'Failed to send typing indicator' });
    }
  });

  // 20.2 stopTyping (Cancel active typing indicator)
  fastify.post<{
    Params: { idInstance: string; token: string };
    Body: { chatId: string };
  }>('/waInstance:idInstance/stopTyping/:token', async (req, reply) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const { chatId } = req.body || {};
    if (!chatId) {
      return reply.status(400).send({ error: 'chatId parameter is required' });
    }

    try {
      const res = await executeMessageControlRpc(fastify.redis, {
        instanceId: auth.instance.id,
        action: 'STOP_TYPING',
        chatId: normalizeChatId(chatId),
      });

      if (!res.success) {
        return reply.status(400).send({ error: res.error || 'Failed to stop typing indicator' });
      }

      return reply.send({ result: true });
    } catch (err: any) {
      return reply.status(500).send({ error: err.message || 'Failed to stop typing indicator' });
    }
  });

  // 20.3 setDisappearingChatMessages (0 = off, 86400 = 24h, 604800 = 7d, 7776000 = 90d)
  fastify.post<{
    Params: { idInstance: string; token: string };
    Body: { chatId: string; ephemeralExpiration?: number; ephemeralDuration?: number };
  }>('/waInstance:idInstance/setDisappearingChatMessages/:token', async (req, reply) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const { chatId, ephemeralExpiration, ephemeralDuration } = req.body || {};
    if (!chatId) {
      return reply.status(400).send({ error: 'chatId parameter is required' });
    }

    const expiration = ephemeralExpiration !== undefined ? ephemeralExpiration : (ephemeralDuration ?? 0);

    try {
      const res = await executeMessageControlRpc(fastify.redis, {
        instanceId: auth.instance.id,
        action: 'SET_DISAPPEARING',
        chatId: normalizeChatId(chatId),
        ephemeralExpiration: Number(expiration),
      });

      if (!res.success) {
        return reply.status(400).send({ error: res.error || 'Failed to set disappearing messages' });
      }

      return reply.send({ result: true, ephemeralExpiration: Number(expiration) });
    } catch (err: any) {
      return reply.status(500).send({ error: err.message || 'Failed to set disappearing messages timer' });
    }
  });

  // ── 21. ENCRYPTED MEDIA DOWNLOADER & FORWARDING APIS ──────────────────────
  // 21.1 downloadFile (Decrypt incoming encrypted media messages or download by URL with SSRF/Size Protection)
  fastify.post<{
    Params: { idInstance: string; token: string };
    Querystring: { format?: string };
    Body: { downloadUrl?: string; urlFile?: string; messageId?: string; fileName?: string; format?: string };
  }>('/waInstance:idInstance/downloadFile/:token', async (req, reply) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const body = req.body || {};
    const downloadUrl = body.downloadUrl || body.urlFile;
    const messageId = body.messageId;
    const requestedFormat = (req.query as any)?.format || body.format;

    if (!downloadUrl && !messageId) {
      return reply.status(400).send({ error: 'Either downloadUrl, urlFile, or messageId is required' });
    }

    try {
      if (messageId) {
        // Decrypt media through Worker RPC
        const rpcRes = await executeDownloadMediaRpc(fastify.redis, auth.instance.id, messageId);
        if (!rpcRes.success || !rpcRes.data) {
          return reply.status(404).send({ error: rpcRes.error || 'Media message not found or decryption failed' });
        }

        const { base64, mimetype, fileName } = rpcRes.data;
        if (requestedFormat === 'json' || req.headers.accept?.includes('application/json')) {
          return reply.send({ success: true, base64, mimetype, fileName });
        }

        const buffer = Buffer.from(base64, 'base64');
        const responseFileName = safeDownloadName(fileName, 'download');
        return reply
          .type(mimetype || 'application/octet-stream')
          .header('Content-Disposition', `attachment; filename="${responseFileName}"`)
          .send(buffer);
      }

      if (downloadUrl) {
        try {
          const downloaded = await downloadPublicFile(downloadUrl);
          const inferredName = new URL(downloaded.finalUrl).pathname.split('/').pop();
          const fileName = safeDownloadName(body.fileName || inferredName);

          if (requestedFormat === 'json') {
            return reply.send({
              success: true,
              base64: downloaded.buffer.toString('base64'),
              mimetype: downloaded.contentType,
              fileName,
            });
          }

          return reply
            .type(downloaded.contentType)
            .header('Content-Disposition', `attachment; filename="${fileName}"`)
            .send(downloaded.buffer);
        } catch (fetchErr: any) {
          if (fetchErr.name === 'AbortError') {
            return reply.status(504).send({ error: 'Download request timed out after 15 seconds' });
          }
          if (fetchErr.message === 'DOWNLOAD_TOO_LARGE') {
            return reply.status(413).send({ error: 'File size exceeds maximum allowed limit of 50MB' });
          }
          if (['INVALID_DOWNLOAD_URL', 'BLOCKED_DOWNLOAD_HOST', 'UNSAFE_DOWNLOAD_REDIRECT'].includes(fetchErr.message)) {
            return reply.status(400).send({ error: 'Download URL is invalid or points to a blocked network address' });
          }
          if (String(fetchErr.message).startsWith('REMOTE_DOWNLOAD_')) {
            return reply.status(502).send({ error: `Remote server returned HTTP ${fetchErr.message.split('_').pop()}` });
          }
          throw fetchErr;
        }
      }
    } catch (err: any) {
      return reply.status(500).send({ error: err.message || 'File download and decryption failed' });
    }
  });

  // 21.2 forwardMessages (Forward messages across chats without re-uploading)
  fastify.post<{
    Params: { idInstance: string; token: string };
    Body: { chatId: string; messages: string[] };
  }>('/waInstance:idInstance/forwardMessages/:token', async (req, reply) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const { chatId, messages } = req.body || {};
    if (!chatId || !Array.isArray(messages) || messages.length === 0) {
      return reply.status(400).send({ error: 'chatId and non-empty messages array are required' });
    }

    try {
      const res = await executeMessageControlRpc(fastify.redis, {
        instanceId: auth.instance.id,
        action: 'FORWARD_MESSAGES',
        chatId: normalizeChatId(chatId),
        messages,
      });

      if (!res.success) {
        return reply.status(400).send({ error: res.error || 'Failed to forward messages' });
      }

      return reply.send({
        messages: res.data?.messages || [],
      });
    } catch (err: any) {
      return reply.status(500).send({ error: err.message || 'Internal server error forwarding messages' });
    }
  });

  // ── 22. TOKEN ROTATION & DIAGNOSTICS APIS ──────────────────────────────────
  // 22.1 updateApiToken (Rotate API security token with validation & instance-specific isolation)
  fastify.post<{
    Params: { idInstance: string; token: string };
    Body: { newApiToken?: string; apiToken?: string };
  }>('/waInstance:idInstance/updateApiToken/:token', async (req, reply) => {
    const auth = await requireGreenAuth(req, reply);
    if (!auth) return;

    const body = req.body || {};
    const newToken = body.newApiToken || body.apiToken || crypto.randomBytes(32).toString('hex');

    // Require enough entropy for an internet-facing bearer credential.
    if (
      typeof newToken !== 'string' ||
      newToken.length < 32 ||
      newToken.length > 128 ||
      !/^[a-zA-Z0-9_\-\.]+$/.test(newToken)
    ) {
      return reply.status(400).send({
        error: 'Invalid token format. Token must be between 32 and 128 characters and contain only letters, numbers, dashes, underscores, or dots.',
      });
    }

    const newKeyHash = crypto.createHash('sha256').update(newToken).digest('hex');

    // Instance-specific isolation: maintain key bound to this instance so other instances/integrations are NOT broken
    const instanceKeyName = `Instance Token: ${auth.instance.id}`;
    const existingInstanceKey = await fastify.prisma.apiKey.findFirst({
      where: {
        userId: auth.userId,
        name: instanceKeyName,
      },
    });

    if (existingInstanceKey) {
      await fastify.prisma.apiKey.update({
        where: { id: existingInstanceKey.id },
        data: {
          keyHash: newKeyHash,
          prefix: newToken.slice(0, 8),
          lastUsedAt: new Date(),
          isActive: true,
        },
      });
    } else {
      const currentKeyHash = crypto.createHash('sha256').update(req.params.token).digest('hex');
      const currentKey = await fastify.prisma.apiKey.findUnique({
        where: { keyHash: currentKeyHash },
      });

      // If current key was created exclusively for this instance, update it
      if (currentKey && currentKey.name.includes(auth.instance.id)) {
        await fastify.prisma.apiKey.update({
          where: { id: currentKey.id },
          data: {
            keyHash: newKeyHash,
            prefix: newToken.slice(0, 8),
            lastUsedAt: new Date(),
          },
        });
      } else {
        // If current key was a shared master key, create a dedicated instance key so other services aren't invalidated
        await fastify.prisma.apiKey.create({
          data: {
            name: instanceKeyName,
            keyHash: newKeyHash,
            prefix: newToken.slice(0, 8),
            userId: auth.userId,
            scopes: ['all'],
          },
        });
      }
    }

    return reply.send({
      result: true,
      apiToken: newToken,
    });
  });

  // 22.2 getWaSettings (Real device diagnostics: platform, WhatsApp version, pushName, avatar)
  fastify.get<{ Params: { idInstance: string; token: string } }>(
    '/waInstance:idInstance/getWaSettings/:token',
    async (req, reply) => {
      const auth = await requireGreenAuth(req, reply);
      if (!auth) return;

      let avatarUrl: string | null = null;
      if (auth.instance.phoneNumber) {
        try {
          const pic = await executeProfileRpc(fastify, auth.instance.id, 'GET_AVATAR', {
            chatId: normalizeChatId(auth.instance.phoneNumber),
          });
          avatarUrl = pic?.urlAvatar || null;
        } catch (_) {}
      }

      // Fetch actual protocol version cached from Baileys
      const waVersion = await fastify.redis.get('wa:version');

      return reply.send({
        avatar: avatarUrl,
        phone: auth.instance.phoneNumber || '',
        pushName: auth.instance.pushName || 'WhatsApp User',
        platform: auth.instance.connectionType === 'META_CLOUD' ? 'cloud-api' : 'multi-device',
        whatsappVersion: waVersion || null,
        battery: null, // Multi-Device protocol does not transmit mobile battery telemetry
        plugged: null,
      });
    }
  );

  // ── 23. ADVANCED GREEN-COMPATIBLE OPERATIONS ─────────────────────────────
  fastify.get('/waInstance:idInstance/getStateInstanceHistory/:token', async (req: any, reply) => {
    const auth = await requireGreenAuth(req, reply); if (!auth) return;
    const events = await fastify.prisma.instanceStateEvent.findMany({ where: { instanceId: auth.instance.id }, orderBy: { occurredAt: 'desc' }, take: Math.min(Number(req.query?.limit || 250), 1000) });
    return reply.send(events.map((event) => ({ stateInstance: event.status, timestamp: Math.floor(event.occurredAt.getTime() / 1000), reason: event.reason, metadata: event.metadata })));
  });

  fastify.get('/waInstance:idInstance/showMessagesQueue/:token', async (req: any, reply) => {
    const auth = await requireGreenAuth(req, reply); if (!auth) return;
    const jobs = await fastify.queues.outbound.getJobs(['waiting', 'delayed', 'active'], 0, 499, true);
    return reply.send(jobs.filter((job) => job.data.instanceId === auth.instance.id).map((job) => ({ messageID: job.data.messageId, type: job.name, body: job.data, priority: Number(job.opts.priority || 0), timestamp: Math.floor(job.timestamp / 1000) })));
  });

  fastify.get('/waInstance:idInstance/getMessagesQueueCount/:token', async (req: any, reply) => {
    const auth = await requireGreenAuth(req, reply); if (!auth) return;
    const jobs = await fastify.queues.outbound.getJobs(['waiting', 'delayed', 'active'], 0, 4999, true);
    return reply.send({ count: jobs.filter((job) => job.data.instanceId === auth.instance.id).length });
  });

  fastify.delete('/waInstance:idInstance/clearMessagesQueue/:token', async (req: any, reply) => {
    const auth = await requireGreenAuth(req, reply); if (!auth) return;
    const jobs = await fastify.queues.outbound.getJobs(['waiting', 'delayed', 'failed'], 0, 9999, true);
    const own = jobs.filter((job) => job.data.instanceId === auth.instance.id);
    await Promise.all(own.map((job) => job.remove()));
    await fastify.prisma.messageLog.updateMany({ where: { instanceId: auth.instance.id, status: { in: ['PENDING', 'QUEUED'] } }, data: { status: 'FAILED', errorMessage: 'Queue cleared by API' } });
    return reply.send({ isCleared: true, removed: own.length });
  });

  const callJournal = (direction: 'INBOUND' | 'OUTBOUND') => async (req: any, reply: FastifyReply) => {
    const auth = await requireGreenAuth(req, reply); if (!auth) return;
    const minutes = Math.max(Number(req.query?.minutes || req.body?.minutes || 1440), 1);
    const calls = await fastify.prisma.callLog.findMany({ where: { instanceId: auth.instance.id, direction, startedAt: { gte: new Date(Date.now() - minutes * 60_000) } }, orderBy: { startedAt: 'desc' }, take: 1000 });
    return reply.send(calls.map((call) => ({ idCall: call.callId, from: call.remoteJid, type: call.isVideo ? 'video' : 'voice', status: call.status, timestamp: Math.floor(call.startedAt.getTime() / 1000), duration: call.durationSeconds || 0 })));
  };
  fastify.get('/waInstance:idInstance/lastIncomingCalls/:token', callJournal('INBOUND'));
  fastify.post('/waInstance:idInstance/lastIncomingCalls/:token', callJournal('INBOUND'));
  fastify.get('/waInstance:idInstance/lastOutgoingCalls/:token', callJournal('OUTBOUND'));
  fastify.post('/waInstance:idInstance/lastOutgoingCalls/:token', callJournal('OUTBOUND'));

  fastify.post('/waInstance:idInstance/sendVoiceStatus/:token', async (req: any, reply) => {
    const auth = await requireGreenAuth(req, reply); if (!auth) return;
    const body = req.body || {}; const mediaUrl = body.urlFile || body.mediaUrl;
    if (!mediaUrl) return reply.status(400).send({ error: 'urlFile is required' });
    const recipients = Array.isArray(body.participants) ? body.participants.map((value: string) => value.split('@')[0].replace(/\D/g, '')).filter((value: string) => value.length >= 7) : [];
    const messageId = crypto.randomUUID();
    const post = await fastify.prisma.statusPost.create({ data: { userId: auth.userId, instanceId: auth.instance.id, type: 'VOICE', mediaUrl, backgroundColor: body.backgroundColor || null, recipients, status: 'QUEUED', scheduledAt: new Date(), messageId } });
    await fastify.prisma.messageLog.create({ data: { instanceId: auth.instance.id, messageId, toJid: 'status@broadcast', type: 'VOICE', status: 'QUEUED', mediaUrl } });
    await fastify.prisma.statusHistory.create({ data: { instanceId: auth.instance.id, direction: 'OUTBOUND', messageId, authorJid: auth.instance.phoneNumber, type: 'VOICE', mediaUrl, rawPayload: body } });
    await fastify.queues.outbound.add('sendVoiceStatus', { messageId, instanceId: auth.instance.id, to: 'status@broadcast', type: 'VOICE', content: '', mediaUrl, fileName: body.fileName, mimetype: body.mimetype || 'audio/mpeg', createdAt: new Date().toISOString(), metadata: { isStatus: true, statusPostId: post.id, statusJidList: recipients } }, { jobId: `status-${post.id}` });
    return reply.status(202).send({ idMessage: messageId });
  });

  fastify.delete('/waInstance:idInstance/deleteStatus/:token', async (req: any, reply) => {
    const auth = await requireGreenAuth(req, reply); if (!auth) return;
    const idMessage = String(req.body?.idMessage || req.query?.idMessage || '');
    const post = await fastify.prisma.statusPost.findFirst({ where: { instanceId: auth.instance.id, messageId: idMessage } });
    if (!post) return reply.status(404).send({ error: 'Status not found' });
    const result = await executeOperationsRpc(fastify.redis, { instanceId: auth.instance.id, action: 'DELETE_STATUS', messageId: idMessage });
    if (!result.success) return reply.status(400).send({ error: result.error });
    await fastify.prisma.statusPost.update({ where: { id: post.id }, data: { status: 'CANCELLED' } });
    return reply.send({ isDeleted: true });
  });

  fastify.get('/waInstance:idInstance/getStatusStatistic/:token', async (req: any, reply) => {
    const auth = await requireGreenAuth(req, reply); if (!auth) return;
    const idMessage = String(req.query?.idMessage || req.body?.idMessage || '');
    const post = await fastify.prisma.statusPost.findFirst({ where: { instanceId: auth.instance.id, messageId: idMessage }, include: { viewEvents: true } });
    if (!post) return reply.status(404).send({ error: 'Status not found' });
    return reply.send({ sent: post.recipients.length, delivered: post.viewEvents.filter((item) => item.deliveredAt).length, viewed: post.viewEvents.filter((item) => item.viewedAt).length, replied: post.viewEvents.filter((item) => item.repliedAt).length, viewers: post.viewEvents });
  });

  const statusHistory = (direction: 'INBOUND' | 'OUTBOUND') => async (req: any, reply: FastifyReply) => {
    const auth = await requireGreenAuth(req, reply); if (!auth) return;
    return reply.send(await fastify.prisma.statusHistory.findMany({ where: { instanceId: auth.instance.id, direction }, orderBy: { occurredAt: 'desc' }, take: Math.min(Number(req.query?.limit || 250), 1000) }));
  };
  fastify.get('/waInstance:idInstance/getIncomingStatuses/:token', statusHistory('INBOUND'));
  fastify.get('/waInstance:idInstance/getOutgoingStatuses/:token', statusHistory('OUTBOUND'));

  fastify.post('/waInstance:idInstance/addContact/:token', async (req: any, reply) => {
    const auth = await requireGreenAuth(req, reply); if (!auth) return;
    const result = await executeOperationsRpc(fastify.redis, { instanceId: auth.instance.id, action: 'NATIVE_CONTACT_ADD', jid: String(req.body?.phoneContact || req.body?.phone || ''), name: String(req.body?.firstName || req.body?.name || ''), organization: req.body?.company });
    return reply.status(result.success ? 200 : 400).send(result.success ? { created: true, data: result.data } : { error: result.error });
  });
  fastify.post('/waInstance:idInstance/editContact/:token', async (req: any, reply) => {
    const auth = await requireGreenAuth(req, reply); if (!auth) return;
    const result = await executeOperationsRpc(fastify.redis, { instanceId: auth.instance.id, action: 'NATIVE_CONTACT_EDIT', jid: String(req.body?.phoneContact || req.body?.phone || ''), name: String(req.body?.firstName || req.body?.name || ''), organization: req.body?.company });
    return reply.status(result.success ? 200 : 400).send(result.success ? { edited: true, data: result.data } : { error: result.error });
  });
  fastify.delete('/waInstance:idInstance/deleteContact/:token', async (req: any, reply) => {
    const auth = await requireGreenAuth(req, reply); if (!auth) return;
    const result = await executeOperationsRpc(fastify.redis, { instanceId: auth.instance.id, action: 'NATIVE_CONTACT_DELETE', jid: String(req.body?.phoneContact || req.body?.phone || '') });
    return reply.status(result.success ? 200 : 400).send(result.success ? { deleted: true } : { error: result.error });
  });
};


