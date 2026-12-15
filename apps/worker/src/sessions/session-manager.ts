import makeWASocket, {
  DisconnectReason,
  WASocket,
  fetchLatestBaileysVersion,
  Browsers,
  proto,
  prepareWAMessageMedia,
  jidNormalizedUser,
  isJidUser,
  downloadMediaMessage,
} from '@whiskeysockets/baileys';
import crypto from 'crypto';
import { Boom } from '@hapi/boom';
import pino from 'pino';
import QRCode from 'qrcode';
import { Redis } from 'ioredis';
import { Queue } from 'bullmq';
import httpsProxyAgentPkg from 'https-proxy-agent';
import { SocksProxyAgent } from 'socks-proxy-agent';
import type { Agent } from 'https';
import axios from 'axios';

const HttpsProxyAgent = (httpsProxyAgentPkg as any).HttpsProxyAgent || httpsProxyAgentPkg;
import { prisma } from '@gareen/database';
import {
  InboundWebhookJob,
  InstanceStatus,
  WhatsAppNumberCheckResult,
  CheckWhatsAppRpcRequest,
  CheckWhatsAppRpcResponse,
  GroupRpcRequest,
  GroupRpcResponse,
  MessageControlRpcRequest,
  MessageControlRpcResponse,
  ProfileRpcRequest,
  ProfileRpcResponse,
  OutboundMessageJob,
  OperationsRpcRequest,
} from '@gareen/shared';
import { usePrismaAuthState } from '../auth/prisma-auth-adapter.js';
import { config } from '../config/index.js';
import { PrekeyPrunerService } from '../services/prekey-pruner.service.js';
import NodeCache from 'node-cache';
import { dispatchIntegrationEvent } from '../services/integration-dispatcher.js';
import { DeliveryExperiment } from '../services/delivery-experiment.js';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function normalizeOperationsJid(value: string): string {
  if (value.includes('@g.us') || value.includes('@lid') || value.includes('@s.whatsapp.net')) return jidNormalizedUser(value);
  return `${value.replace(/\D/g, '')}@s.whatsapp.net`;
}

function extractInboundContent(message: any): {
  type: 'TEXT' | 'IMAGE' | 'VIDEO' | 'AUDIO' | 'DOCUMENT' | 'LOCATION' | 'CONTACT' | 'POLL' | 'ORDER';
  text: string;
  mediaUrl: string | null;
} {
  let content = message || {};
  while (content.ephemeralMessage?.message || content.viewOnceMessage?.message || content.viewOnceMessageV2?.message) {
    content = content.ephemeralMessage?.message || content.viewOnceMessage?.message || content.viewOnceMessageV2?.message;
  }
  if (content.conversation) return { type: 'TEXT', text: content.conversation, mediaUrl: null };
  if (content.extendedTextMessage) return { type: 'TEXT', text: content.extendedTextMessage.text || '', mediaUrl: null };
  if (content.imageMessage) return { type: 'IMAGE', text: content.imageMessage.caption || '[Image]', mediaUrl: content.imageMessage.url || content.imageMessage.directPath || null };
  if (content.videoMessage) return { type: 'VIDEO', text: content.videoMessage.caption || '[Video]', mediaUrl: content.videoMessage.url || content.videoMessage.directPath || null };
  if (content.audioMessage) return { type: 'AUDIO', text: content.audioMessage.ptt ? '[Voice note]' : '[Audio]', mediaUrl: content.audioMessage.url || content.audioMessage.directPath || null };
  if (content.documentMessage) return { type: 'DOCUMENT', text: content.documentMessage.fileName || content.documentMessage.caption || '[Document]', mediaUrl: content.documentMessage.url || content.documentMessage.directPath || null };
  if (content.locationMessage) {
    const loc = content.locationMessage;
    return { type: 'LOCATION', text: loc.name || loc.address || `${loc.degreesLatitude}, ${loc.degreesLongitude}`, mediaUrl: loc.jpegThumbnail ? 'embedded:thumbnail' : null };
  }
  if (content.contactMessage || content.contactsArrayMessage) {
    const contact = content.contactMessage || content.contactsArrayMessage;
    return { type: 'CONTACT', text: contact.displayName || '[Contact]', mediaUrl: null };
  }
  if (content.pollCreationMessage || content.pollCreationMessageV2 || content.pollCreationMessageV3 || content.pollUpdateMessage) {
    const poll = content.pollCreationMessage || content.pollCreationMessageV2 || content.pollCreationMessageV3;
    return { type: 'POLL', text: poll?.name || '[Poll response]', mediaUrl: null };
  }
  if (content.orderMessage) return { type: 'ORDER', text: content.orderMessage.orderTitle || '[Product order]', mediaUrl: null };
  return { type: 'TEXT', text: 'Message', mediaUrl: null };
}

function detectNormalizedInboundEvent(message: any): string | null {
  let content = message || {};
  while (content.ephemeralMessage?.message || content.viewOnceMessage?.message || content.viewOnceMessageV2?.message) {
    content = content.ephemeralMessage?.message || content.viewOnceMessage?.message || content.viewOnceMessageV2?.message;
  }
  if (content.reactionMessage) return 'message.reaction';
  if (content.protocolMessage?.editedMessage) return 'message.edited';
  if (content.protocolMessage) return 'message.deleted';
  if (content.pollUpdateMessage) return 'poll.updated';
  if (content.groupInviteMessage) return 'group.invitation';
  if (content.contactsArrayMessage) return 'contacts.received';
  if (content.stickerMessage) return 'sticker.received';
  if (content.extendedTextMessage?.contextInfo?.quotedMessage) return 'message.quoted';
  return null;
}

export class SessionManager {
  private static instance: SessionManager;
  private readonly workerId = `worker:${process.pid}:${crypto.randomBytes(4).toString('hex')}`;
  private sessions = new Map<string, WASocket>();
  private sessionStartTimes = new Map<string, number>();
  private sessionInitTimes = new Map<string, number>();
  private reconnectAttempts = new Map<string, number>();
  private restartingSessions = new Set<string>();
  private msgRetryCounterCache = new NodeCache();
  private lockHeartbeatTimer: NodeJS.Timeout | null = null;
  private socketWatchdogTimer: NodeJS.Timeout | null = null;
  private redis: Redis;
  private pubRedis: Redis;
  private subRedis: Redis;
  private inboundQueue: Queue<InboundWebhookJob>;
  private outboundQueue: Queue<OutboundMessageJob>;
  private logger = pino({ level: config.env === 'development' ? 'info' : 'warn' });

  private constructor() {
    this.redis = new Redis({
      host: config.redis.host,
      port: config.redis.port,
      password: config.redis.password,
      db: config.redis.db,
    });

    this.pubRedis = this.redis.duplicate();
    this.subRedis = this.redis.duplicate();

    this.inboundQueue = new Queue<InboundWebhookJob>('inbound-webhooks', {
      connection: {
        host: config.redis.host,
        port: config.redis.port,
        password: config.redis.password,
        db: config.redis.db,
      },
    });
    this.outboundQueue = new Queue<OutboundMessageJob>('outbound-messages', {
      connection: {
        host: config.redis.host,
        port: config.redis.port,
        password: config.redis.password,
        db: config.redis.db,
      },
    });

    this.startLockHeartbeat();
    this.startSocketWatchdog();
    this.initCommandSubscriber();
  }

  public static getInstance(): SessionManager {
    if (!SessionManager.instance) {
      SessionManager.instance = new SessionManager();
    }
    return SessionManager.instance;
  }

  public async emitOperationalEvent(instanceId: string, eventType: string, data: Record<string, unknown>, correlationId?: string) {
    await prisma.eventJournal.create({ data: { instanceId, eventType, correlationId: correlationId || null, payload: data as any, source: 'ENGINE' } });
    this.publishEvent(instanceId, eventType, data);
    await this.queueWebhookEvent(instanceId, eventType, data, correlationId || crypto.randomUUID());
  }

  private async reconcilePersistentIdentities(instanceId: string, sock?: WASocket): Promise<void> {
    // Backfill mappings created by older releases before PostgreSQL became the
    // durable identity store.
    const legacyRedisKeys = await this.redis.keys('map:lid_to_pn:*');
    for (const key of legacyRedisKeys) {
      const lid = jidNormalizedUser(key.slice('map:lid_to_pn:'.length));
      const phoneJid = jidNormalizedUser((await this.redis.get(key)) || '');
      if (!lid.endsWith('@lid') || !phoneJid.endsWith('@s.whatsapp.net')) continue;
      const displayName =
        (await this.redis.get(`contact:name:${instanceId}:${lid}`)) ||
        (await this.redis.get(`contact:name:${instanceId}:${phoneJid}`));
      await prisma.contactIdentity.upsert({
        where: { instanceId_jid: { instanceId, jid: lid } },
        create: { instanceId, jid: lid, lid, phoneJid, displayName: displayName || null },
        update: { lid, phoneJid, ...(displayName ? { displayName } : {}) },
      });
    }
    let identities = await prisma.contactIdentity.findMany({ where: { instanceId } });
    if (sock && typeof (sock as any)?.signalRepository?.lidToJid === 'function') {
      const legacyRows = await prisma.messageLog.findMany({
        where: { instanceId, OR: [{ fromJid: { contains: '@lid' } }, { toJid: { contains: '@lid' } }] },
        select: { fromJid: true, toJid: true },
      });
      const lids = new Set<string>();
      for (const row of legacyRows) {
        for (const value of [row.fromJid, row.toJid]) {
          const lid = value?.match(/([^\s()]+@lid)/)?.[1];
          if (lid) lids.add(jidNormalizedUser(lid));
        }
      }
      for (const lid of lids) {
        if (identities.some(identity => identity.lid === lid && identity.phoneJid)) continue;
        try {
          const resolved = await (sock as any).signalRepository.lidToJid(lid);
          const phoneJid = resolved && !String(resolved).endsWith('@lid') ? jidNormalizedUser(String(resolved)) : '';
          if (!phoneJid.endsWith('@s.whatsapp.net')) continue;
          const displayName = await this.redis.get(`contact:name:${instanceId}:${lid}`);
          await prisma.contactIdentity.upsert({
            where: { instanceId_jid: { instanceId, jid: lid } },
            create: { instanceId, jid: lid, lid, phoneJid, displayName: displayName || null },
            update: { lid, phoneJid, ...(displayName ? { displayName } : {}) },
          });
        } catch {}
      }
      identities = await prisma.contactIdentity.findMany({ where: { instanceId } });
    }
    const mappings = new Map<string, string>();
    for (const identity of identities) {
      if (!identity.lid || !identity.phoneJid) continue;
      const lid = jidNormalizedUser(identity.lid);
      const phoneJid = jidNormalizedUser(identity.phoneJid);
      mappings.set(lid, phoneJid);
      await this.redis.set(`map:lid_to_pn:${lid}`, phoneJid);
      await this.redis.set(`map:pn_to_lid:${phoneJid}`, lid);
      await this.redis.set(`map:pn_to_lid:${phoneJid.split('@')[0]}`, lid);
      await prisma.messageLog.updateMany({ where: { instanceId, fromJid: lid }, data: { fromJid: phoneJid } });
      await prisma.messageLog.updateMany({ where: { instanceId, toJid: lid }, data: { toJid: phoneJid } });
    }

    // Repair legacy values such as "0323... (123@lid)" without inventing a
    // phone number from the numeric LID itself.
    const legacyMessages = await prisma.messageLog.findMany({
      where: { instanceId, OR: [{ fromJid: { contains: '@lid' } }, { toJid: { contains: '@lid' } }] },
      select: { id: true, fromJid: true, toJid: true },
    });
    for (const message of legacyMessages) {
      const resolve = (value: string | null) => {
        if (!value) return value;
        const lid = value.match(/([^\s()]+@lid)/)?.[1];
        if (lid && mappings.has(jidNormalizedUser(lid))) return mappings.get(jidNormalizedUser(lid))!;
        const direct = value.match(/([^\s()]+@s\.whatsapp\.net)/)?.[1];
        if (direct) return jidNormalizedUser(direct);
        const digits = value.replace(/\D/g, '');
        if (digits.length >= 7 && digits.length <= 15 && !value.includes('@lid')) {
          return `${digits.startsWith('0') && digits.length === 11 ? `92${digits.slice(1)}` : digits}@s.whatsapp.net`;
        }
        return value;
      };
      const fromJid = resolve(message.fromJid);
      const toJid = resolve(message.toJid) || message.toJid;
      if (fromJid !== message.fromJid || toJid !== message.toJid) {
        await prisma.messageLog.update({ where: { id: message.id }, data: { fromJid, toJid } });
      }
    }

    // Collapse local/international duplicates (0323… and 923…) while keeping
    // the existing saved name and conversation links.
    const contacts = await prisma.contact.findMany({ where: { instanceId }, orderBy: { updatedAt: 'desc' } });
    const groups = new Map<string, typeof contacts>();
    for (const contact of contacts) {
      const digits = contact.phone.replace(/\D/g, '');
      const canonical = digits.startsWith('0') && digits.length === 11 ? `92${digits.slice(1)}` : digits;
      if (canonical.length < 7 || canonical.length > 15) continue;
      groups.set(canonical, [...(groups.get(canonical) || []), contact]);
    }
    for (const [canonicalPhone, duplicates] of groups) {
      let keeper = duplicates.find(contact => contact.phone === canonicalPhone) || duplicates[0];
      if (keeper.phone !== canonicalPhone && duplicates.length === 1) {
        keeper = await prisma.contact.update({ where: { id: keeper.id }, data: { phone: canonicalPhone } });
      }
      for (const duplicate of duplicates) {
        if (duplicate.id === keeper.id) continue;
        await prisma.conversation.updateMany({ where: { instanceId, contactId: duplicate.id }, data: { contactId: keeper.id } });
        await prisma.contact.update({
          where: { id: keeper.id },
          data: {
            ...(!keeper.name && duplicate.name ? { name: duplicate.name } : {}),
            messageCount: { increment: duplicate.messageCount },
          },
        });
        await prisma.contact.delete({ where: { id: duplicate.id } });
      }
    }
  }

  /**
   * Acquire a distributed lock to ensure only one worker handles this instance.
   * Uses unique workerId and handles stale/abandoned locks gracefully.
   */
  private async acquireLock(instanceId: string, ttlSeconds = 30): Promise<boolean> {
    const lockKey = `lock:instance:${instanceId}`;
    const acquired = await this.redis.set(lockKey, this.workerId, 'EX', ttlSeconds, 'NX');
    if (acquired === 'OK') {
      return true;
    }

    // Check if the current lock is already owned by this worker
    const currentOwner = await this.redis.get(lockKey);
    if (currentOwner === this.workerId) {
      await this.redis.expire(lockKey, ttlSeconds);
      return true;
    }

    // Check if lock has expired / stale TTL
    const ttl = await this.redis.ttl(lockKey);
    if (ttl <= 0) {
      const forceAcquire = await this.redis.set(lockKey, this.workerId, 'EX', ttlSeconds);
      return forceAcquire === 'OK';
    }

    return false;
  }

  /**
   * Releases distributed lock strictly if owned by this worker process.
   */
  private async releaseLock(instanceId: string): Promise<void> {
    const lockKey = `lock:instance:${instanceId}`;
    const releaseScript = `
      if redis.call("get", KEYS[1]) == ARGV[1] then
        return redis.call("del", KEYS[1])
      else
        return 0
      end
    `;
    try {
      await this.redis.eval(releaseScript, 1, lockKey, this.workerId);
    } catch (err) {
      this.logger.warn({ err, instanceId }, '[SessionManager] Error releasing lock');
    }
  }

  /**
   * Periodic heartbeat renewing Redis lock for all active sockets managed by this worker.
   */
  private async renewLocks(): Promise<void> {
    const activeInstanceIds = Array.from(this.sessions.keys());
    if (activeInstanceIds.length === 0) return;

    const renewScript = `
      if redis.call("get", KEYS[1]) == ARGV[1] then
        return redis.call("expire", KEYS[1], ARGV[2])
      else
        return 0
      end
    `;

    for (const instanceId of activeInstanceIds) {
      try {
        const lockKey = `lock:instance:${instanceId}`;
        await this.redis.eval(renewScript, 1, lockKey, this.workerId, 30);
      } catch (err) {
        this.logger.warn({ err, instanceId }, '[SessionManager] Failed to renew instance lock');
      }
    }
  }

  private startLockHeartbeat(): void {
    this.lockHeartbeatTimer = setInterval(() => {
      this.renewLocks().catch(() => {});
    }, 10000);
    this.lockHeartbeatTimer.unref();
  }

  /**
   * Watchdog checking WebSocket health every 30s and auto-healing dead/frozen connections.
   */
  private startSocketWatchdog(): void {
    this.socketWatchdogTimer = setInterval(async () => {
      try {
        await this.checkZombieSockets();
      } catch (err) {
        this.logger.error(err, '[SessionManager] Error during socket watchdog cycle');
      }
    }, 30000);
    this.socketWatchdogTimer.unref();
  }

  private async checkZombieSockets(): Promise<void> {
    for (const [instanceId, sock] of this.sessions.entries()) {
      try {
        const readyState = (sock as any)?.ws?.readyState;
        const initStartedAt = this.sessionInitTimes.get(instanceId);
        if (readyState === 0 && initStartedAt && Date.now() - initStartedAt > 300_000) {
          const alertKey = `instance:stuck-alert:${instanceId}`;
          if (await this.redis.set(alertKey, '1', 'EX', 600, 'NX') === 'OK') {
            const payload = { instanceId, status: 'CONNECTING', stuckSeconds: Math.floor((Date.now() - initStartedAt) / 1000), autoRecovery: true, timestamp: new Date().toISOString() };
            await prisma.eventJournal.create({ data: { instanceId, eventType: 'connection.stuck', payload } });
            this.publishEvent(instanceId, 'connection:stuck', payload);
            await this.queueWebhookEvent(instanceId, 'connection.stuck', payload);
            try { sock.end(new Error('Connection initialization exceeded five minutes')); } catch {}
            this.sessions.delete(instanceId);
            this.sessionInitTimes.delete(instanceId);
            await this.releaseLock(instanceId);
            setTimeout(() => this.initSession(instanceId).catch(() => undefined), 2000);
            continue;
          }
        }
        // WebSocket readyState:
        // 0 = CONNECTING
        // 1 = OPEN
        // 2 = CLOSING
        // 3 = CLOSED
        if (readyState === 3 || readyState === 2) {
          console.warn(
            `[Watchdog] ⚠️ Zombie socket detected for instance ${instanceId} (readyState: ${readyState}). Initiating auto-heal.`
          );
          this.logger.warn(
            { instanceId, readyState },
            '[Watchdog] Zombie socket detected. Initiating auto-heal.'
          );

          try {
            sock.end(undefined);
          } catch {}

          this.sessions.delete(instanceId);
          this.sessionStartTimes.delete(instanceId);
          await this.releaseLock(instanceId);

          const inst = await prisma.instance.findUnique({
            where: { id: instanceId },
            select: { status: true },
          });

          if (inst?.status === 'CONNECTED' || inst?.status === 'CONNECTING') {
            console.log(`[Watchdog] 🔄 Re-initializing connection for instance ${instanceId}...`);
            setTimeout(() => {
              this.initSession(instanceId).catch((reconnectErr) => {
                this.logger.error({ reconnectErr, instanceId }, '[Watchdog] Auto-healing reconnect failed');
              });
            }, 2000);
          }
        }
      } catch (err) {
        this.logger.error({ err, instanceId }, '[Watchdog] Error inspecting socket readyState');
      }
    }
  }

  /**
   * Releases all distributed locks held by this worker during process shutdown.
   */
  public async cleanupAllLocks(): Promise<void> {
    this.logger.info('[SessionManager] Releasing all distributed locks for worker shutdown...');
    if (this.lockHeartbeatTimer) {
      clearInterval(this.lockHeartbeatTimer);
      this.lockHeartbeatTimer = null;
    }
    if (this.socketWatchdogTimer) {
      clearInterval(this.socketWatchdogTimer);
      this.socketWatchdogTimer = null;
    }
    for (const instanceId of Array.from(this.sessions.keys())) {
      await this.releaseLock(instanceId);
    }
  }

  /**
   * Returns live diagnostic health check for an instance session.
   */
  public async getSessionHealth(instanceId: string) {
    const sock = this.sessions.get(instanceId);
    const inst = await prisma.instance.findUnique({
      where: { id: instanceId },
      select: { status: true, name: true, phoneNumber: true },
    });
    const lockKey = `lock:instance:${instanceId}`;
    const lockOwner = await this.redis.get(lockKey);
    const transport = sock ? (sock as any).ws : undefined;
    const readyState = transport?.readyState ?? (transport?.isOpen ? 1 : transport?.isConnecting ? 0 : transport?.isClosed ? 3 : -1);
    const stateTextMap: Record<number, string> = {
      [-1]: 'NOT_LOADED',
      0: 'CONNECTING',
      1: 'OPEN',
      2: 'CLOSING',
      3: 'CLOSED',
    };
    return {
      instanceId,
      instanceName: inst?.name,
      dbStatus: inst?.status || 'UNKNOWN',
      wsReadyState: readyState !== undefined ? readyState : -1,
      wsStatusText: stateTextMap[readyState !== undefined ? readyState : -1] || 'UNKNOWN',
      lockOwned: lockOwner === this.workerId,
      lockOwner: lockOwner || 'NONE',
      isZombie: readyState === 2 || readyState === 3,
      workerId: this.workerId,
      uptimeSeconds: this.sessionStartTimes.get(instanceId)
        ? Math.floor((Date.now() - this.sessionStartTimes.get(instanceId)!) / 1000)
        : undefined,
    };
  }

  /**
   * Listen to control plane commands from API Gateway
   */
  private initCommandSubscriber() {
    this.subRedis.subscribe('instance:commands', 'instance:rpc:requests', 'meta:inbound', (err) => {
      if (err) this.logger.error(err, 'Failed to subscribe to instance Redis channels');
    });

    this.subRedis.on('message', async (channel, message) => {
      try {
        if (channel === 'meta:inbound') {
          const event = JSON.parse(message);
          const conversation = await prisma.conversation.findFirst({ where: { id: event.conversationId, userId: event.userId, instanceId: event.instanceId } });
          if (conversation) {
            const input = { instanceId: event.instanceId, userId: event.userId, conversation, chatJid: event.chatJid, phone: event.phone, text: event.text, pushName: event.pushName || '' };
            await this.runAutomations(input);
            await this.runBotFlows(input);
            await dispatchIntegrationEvent(event.userId, event.instanceId, 'message.received', event);
          }
          return;
        }
        if (channel === 'instance:rpc:requests') {
          const req = JSON.parse(message);
          if (req.action === 'GET_HEALTH') {
            const health = await this.getSessionHealth(req.instanceId);
            await this.pubRedis.publish(
              `instance:rpc:response:${req.requestId}`,
              JSON.stringify({ requestId: req.requestId, success: true, data: health })
            );
            return;
          } else if (req.action === 'PRUNE_PREKEYS') {
            const pruneRes = await PrekeyPrunerService.pruneInstancePrekeys(req.instanceId, req.options);
            await this.pubRedis.publish(
              `instance:rpc:response:${req.requestId}`,
              JSON.stringify({ requestId: req.requestId, success: true, data: pruneRes })
            );
            return;
          } else if (req.action === 'UPLOAD_MEDIA') {
            await this.handleUploadMediaRpc(req);
          } else if (req.action === 'FETCH_HISTORY') {
            await this.handleFetchHistoryRpc(req);
          } else if (req.action === 'DOWNLOAD_MEDIA') {
            await this.handleDownloadMediaRpc(req);
          } else if (
            ['FULL_SYNC', 'NATIVE_CONTACT_ADD', 'NATIVE_CONTACT_EDIT', 'NATIVE_CONTACT_DELETE',
              'CATALOG_GET_PRODUCTS', 'CATALOG_GET_COLLECTIONS', 'CATALOG_CREATE_PRODUCT',
              'CATALOG_EDIT_PRODUCT', 'CATALOG_DELETE_PRODUCT', 'CATALOG_CREATE_COLLECTION',
              'CATALOG_EDIT_COLLECTION', 'CATALOG_DELETE_COLLECTION', 'CATALOG_REORDER_COLLECTIONS',
              'DELETE_STATUS'].includes(req.action)
          ) {
            await this.handleOperationsRpc(req as OperationsRpcRequest);
          } else if (req.action?.startsWith('GROUP_')) {
            await this.handleGroupRpc(req as GroupRpcRequest);
          } else if (
            [
              'PAIRING_CODE',
              'SEND_REACTION',
              'DELETE_MESSAGE',
              'EDIT_MESSAGE',
              'READ_CHAT',
              'ARCHIVE_CHAT',
              'PIN_CHAT',
              'MUTE_CHAT',
              'CLEAR_CHAT',
              'DELETE_CHAT',
              'SYNC_APP_STATE',
              'SEND_TYPING',
              'STOP_TYPING',
              'SET_DISAPPEARING',
              'FORWARD_MESSAGES',
            ].includes(req.action)
          ) {
            await this.handleMessageControlRpc(req as MessageControlRpcRequest);
          } else if (
            ['SET_PROFILE_PICTURE', 'SET_PROFILE_STATUS', 'GET_CONTACT_INFO', 'GET_AVATAR'].includes(req.action)
          ) {
            await this.handleProfileRpc(req as ProfileRpcRequest);
          } else {
            await this.handleCheckWhatsAppRpc(req as CheckWhatsAppRpcRequest);
          }
          return;
        }

        const { action, instanceId } = JSON.parse(message);
        this.logger.info({ action, instanceId }, '[SessionManager] Received command');

        switch (action) {
          case 'INIT':
          case 'START_OR_REFRESH_QR':
            await this.initSession(instanceId);
            break;
          case 'RESTART':
            await this.restartSession(instanceId);
            break;
          case 'LOGOUT':
            await this.logoutSession(instanceId);
            break;
          case 'TERMINATE':
            await this.terminateSession(instanceId);
            break;
          case 'PRUNE_PREKEYS':
            await PrekeyPrunerService.pruneInstancePrekeys(instanceId);
            break;
        }
      } catch (e) {
        this.logger.error(e, 'Error handling instance command');
      }
    });
  }

  /**
   * Initialize or resume an isolated WhatsApp Baileys session
   */
  private readonly pendingSessionInits = new Map<string, Promise<WASocket | null>>();

  public async initSession(instanceId: string): Promise<WASocket | null> {
    const pending = this.pendingSessionInits.get(instanceId);
    if (pending) return pending;
    const initialization = this.initializeSession(instanceId);
    this.pendingSessionInits.set(instanceId, initialization);
    try {
      return await initialization;
    } finally {
      if (this.pendingSessionInits.get(instanceId) === initialization) this.pendingSessionInits.delete(instanceId);
    }
  }

  private async initializeSession(instanceId: string): Promise<WASocket | null> {
    if (this.sessions.has(instanceId)) {
      return this.sessions.get(instanceId)!;
    }

    const locked = await this.acquireLock(instanceId);
    if (!locked) {
      this.logger.warn(`Instance ${instanceId} is locked by another worker process.`);
      return null;
    }

    try {
      this.sessionInitTimes.set(instanceId, Date.now());
      const { version, isLatest } = await fetchLatestBaileysVersion();
      await this.redis.set('wa:version', version.join('.'), 'EX', 86400 * 7);
      console.log(`[Engine] Using WhatsApp Web Protocol Version: v${version.join('.')}, isLatest: ${isLatest}`);
      this.logger.info(`[Engine] Using WhatsApp Web Protocol Version: v${version.join('.')}, isLatest: ${isLatest}`);

      const { state, saveCreds } = await usePrismaAuthState(instanceId, this.logger);

      await prisma.instance.update({
        where: { id: instanceId },
        data: { status: 'CONNECTING' },
      });

      this.publishEvent(instanceId, 'instance:status', {
        instanceId,
        status: 'CONNECTING',
        timestamp: new Date().toISOString(),
      });

      // Optional Custom Proxy Resolution (Datacenter / Residential HTTP or SOCKS5)
      const instance = await prisma.instance.findUnique({
        where: { id: instanceId },
        select: { proxyUrl: true },
      });

      let proxyAgent: Agent | undefined = undefined;
      if (instance?.proxyUrl) {
        try {
          if (instance.proxyUrl.startsWith('socks')) {
            proxyAgent = new SocksProxyAgent(instance.proxyUrl) as unknown as Agent;
          } else {
            proxyAgent = new HttpsProxyAgent(instance.proxyUrl) as unknown as Agent;
          }
          this.logger.info(`[Instance ${instanceId}] Connecting via custom proxy`);
        } catch (proxyErr) {
          this.logger.error(proxyErr, `[Instance ${instanceId}] Failed to initialize proxy, falling back to direct connection`);
        }
      }

      const deliveryExperiment = new DeliveryExperiment(this.redis, instanceId);
      const experimentOptions = {
        gareenDeferDeliveryReceipt: (input: any) => deliveryExperiment.hold(input),
      };
      const sock = makeWASocket({
        ...experimentOptions,
        version, // WhatsApp Web version align karna mandatory hai
        logger: pino({ level: 'warn' }),
        auth: state,
        agent: proxyAgent,
        fetchAgent: proxyAgent,
        printQRInTerminal: false,

        // ❌ STRICT PROHIBITION: Never use default Browsers.macOS('Desktop')
        // ✅ ENFORCED: Standard Linux Chrome Desktop Identity
        browser: Browsers.ubuntu('Chrome'),

        // Bot Behavioral Flags Suppress:
        syncFullHistory: true,
        shouldSyncHistoryMessage: () => true, // App State sync keys aur bootstrap process karne ke liye zaroori hai
        markOnlineOnConnect: false,  // 24/7 static online status broadcast karna band karein
        generateHighQualityLinkPreview: true,

        // Network & Socket Keep-Alive Configuration:
        connectTimeoutMs: 60_000,
        defaultQueryTimeoutMs: 60_000,
        keepAliveIntervalMs: 30_000,
        retryRequestDelayMs: 2_000,
        maxMsgRetryCount: 5,

        msgRetryCounterCache: this.msgRetryCounterCache,
        getMessage: async (key) => {
          if (!key?.id) return undefined;

          const sanitizeMessage = (m: any) => {
            if (!m) return m;
            // Automatically strip corrupting viewOnce wrapper around interactive buttons
            if (m.viewOnceMessage?.message?.interactiveMessage) {
              return { interactiveMessage: m.viewOnceMessage.message.interactiveMessage };
            }
            return m;
          };

          // 1. Check Redis cache (sub-millisecond fast path)
          try {
            const cached = await this.redis.get(`msg:${key.id}`);
            if (cached) {
              return sanitizeMessage(JSON.parse(cached));
            }

            // 2. Check aliased message ID in Redis
            const aliasedId = await this.redis.get(`msg:alias:${key.id}`);
            if (aliasedId) {
              const cachedAliased = await this.redis.get(`msg:${aliasedId}`);
              if (cachedAliased) {
                return sanitizeMessage(JSON.parse(cachedAliased));
              }
            }
          } catch (redisErr) {
            this.logger.warn({ redisErr, keyId: key.id }, 'Redis lookup warning during getMessage');
          }

          // 3. Guaranteed permanent fallback: PostgreSQL MessageLog (recovers full Protobuf structure)
          try {
            const aliasedId = await this.redis.get(`msg:alias:${key.id}`).catch(() => null);
            const dbMsg = await prisma.messageLog.findFirst({
              where: {
                OR: [
                  { messageId: key.id },
                  { id: key.id },
                  ...(aliasedId ? [{ messageId: aliasedId }, { id: aliasedId }] : []),
                ],
              },
            });

            if (dbMsg?.rawMessage) {
              try {
                const parsed = JSON.parse(dbMsg.rawMessage);
                const sanitized = sanitizeMessage(parsed);
                // Repopulate Redis cache for any subsequent retries (7 days TTL)
                await this.redis.set(`msg:${key.id}`, JSON.stringify(sanitized), 'EX', 604800);
                this.logger.info({ keyId: key.id }, '[SessionManager] Restored full Protobuf message from DB for retry request');
                return sanitized;
              } catch (parseErr) {
                this.logger.error(parseErr, 'Failed to parse rawMessage from DB for retry');
              }
            }

            if (dbMsg?.content) {
              return { conversation: dbMsg.content };
            }
          } catch (dbErr) {
            this.logger.error(dbErr, 'Database query failed during getMessage retry');
          }

          return undefined;
        },
      });

      // Auto-inject native flow biz nodes on ANY interactive relay (including Baileys internal retry requests)
      const rawRelayMessage = sock.relayMessage.bind(sock);
      sock.relayMessage = async (jid: string, message: proto.IMessage, options: any = {}) => {
        if ((message as any)?.viewOnceMessage?.message?.interactiveMessage) {
          message = {
            interactiveMessage: (message as any).viewOnceMessage.message.interactiveMessage,
          } as any;
        }
        const isInteractive = Boolean((message as any)?.interactiveMessage);
        if (isInteractive && (!options?.additionalNodes || options.additionalNodes.length === 0)) {
          const isPrivate = !jid.endsWith('@g.us');
          options.additionalNodes = [
            {
              tag: 'biz',
              attrs: {},
              content: [
                {
                  tag: 'interactive',
                  attrs: {
                    type: 'native_flow',
                    v: '1',
                  },
                  content: [
                    {
                      tag: 'native_flow',
                      attrs: {
                        name: 'mixed',
                        v: '9',
                      },
                    },
                  ],
                },
              ],
            },
            ...(isPrivate
              ? [
                  {
                    tag: 'bot',
                    attrs: { biz_bot: '1' },
                  },
                ]
              : []),
          ];
        }
        return await rawRelayMessage(jid, message, options);
      };

      this.sessions.set(instanceId, sock);

      // Reconcile saved settings and pending receipts after toggles/reconnects.
      let releasingDeliveries = false;
      const deliveryTimer = setInterval(async () => {
        if (releasingDeliveries || !sock.ws.isOpen || this.sessions.get(instanceId) !== sock) return;
        releasingDeliveries = true;
        try {
          await deliveryExperiment.releaseIfDisabled((...args) => sock.sendReceipt(...args));
        } catch (error) {
          this.logger.warn({ instanceId, error }, 'Pending delivery receipts retained for retry');
        } finally { releasingDeliveries = false; }
      }, 5000);
      deliveryTimer.unref();
      sock.ev.on('connection.update', update => { if (update.connection === 'close') clearInterval(deliveryTimer); });

      // Creds update
      sock.ev.on('creds.update', async (credsUpdate: any) => {
        if (credsUpdate?.myAppStateKeyId) {
          this.logger.info({ myAppStateKeyId: credsUpdate.myAppStateKeyId }, `[Instance ${instanceId}] Received new myAppStateKeyId from WhatsApp`);
        }
        await saveCreds();
      });

      // Connection update (QR, Open, Close)
      sock.ev.on('connection.update', async (update) => {
        // An old socket must never remove or reconnect its replacement.
        if (this.sessions.get(instanceId) !== sock) return;
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
          try {
            const qrDataUrl = await QRCode.toDataURL(qr, { margin: 2, scale: 8 });

            await prisma.instance.update({
              where: { id: instanceId },
              data: {
                status: 'SCAN_QR',
                qrCode: qrDataUrl,
              },
            });
            await prisma.instanceStateEvent.create({ data: { instanceId, status: 'SCAN_QR', reason: 'QR_GENERATED', metadata: { expiresInSeconds: 60 } } });

            await this.redis.set(`instance:${instanceId}:qr`, qrDataUrl, 'EX', 60);

            this.publishEvent(instanceId, 'instance:qr', {
              instanceId,
              qrCode: qrDataUrl,
              status: 'SCAN_QR',
              timestamp: new Date().toISOString(),
            });
          } catch (qrErr) {
            this.logger.error(qrErr, 'Failed to generate QR data URL');
          }
        }

        if (connection === 'open') {
          // Reset reconnect attempts on successful connection
          this.reconnectAttempts.delete(instanceId);
          this.sessionInitTimes.delete(instanceId);

          const userJid = sock.user?.id;
          const phoneNumber = userJid ? userJid.split(':')[0] : null;
          const pushName = sock.user?.name || null;

          const existing = await prisma.instance.findUnique({
            where: { id: instanceId },
            select: { connectedAt: true },
          });

          await prisma.instance.update({
            where: { id: instanceId },
            data: {
              status: 'CONNECTED',
              phoneNumber,
              pushName,
              qrCode: null,
              ...(!existing?.connectedAt ? { connectedAt: new Date() } : {}),
            },
          });
          await prisma.instanceStateEvent.create({ data: { instanceId, status: 'CONNECTED', reason: 'SOCKET_OPEN', metadata: { phoneNumber, pushName } } });

          await this.redis.del(`instance:${instanceId}:qr`);
          await PrekeyPrunerService.pruneInstancePrekeys(instanceId).catch((err) =>
            this.logger.warn({ err, instanceId }, 'Safe stale pre-key pruning failed')
          );
          await this.reconcilePersistentIdentities(instanceId, sock).catch((err) =>
            this.logger.warn({ err, instanceId }, 'Failed to reconcile persistent WhatsApp identities')
          );

          // 🛡️ ANTI-BAN: 60-Second Quarantine / Initial Handshake Warm-up Gate
          await this.redis.set(`instance:warmup:${instanceId}`, 'ACTIVE', 'EX', 60);
          console.log(`[AntiBan] Instance ${instanceId} connected. 60-second warm-up gate ACTIVE. Outbound queue gated.`);
          this.logger.info(`[AntiBan] Instance ${instanceId} connected. 60-second warm-up gate ACTIVE. Outbound queue gated.`);

          this.sessionStartTimes.set(instanceId, Date.now());
          this.publishEvent(instanceId, 'instance:status', {
            instanceId,
            status: 'CONNECTED',
            phoneNumber,
            pushName,
            timestamp: new Date().toISOString(),
          });

          this.logger.info(`[Instance ${instanceId}] Connection established successfully`);
        }

        if (connection === 'close') {
          this.sessionInitTimes.delete(instanceId);
          const statusCode = (lastDisconnect?.error as Boom)?.output?.statusCode;
          const isLoggedOut = statusCode === DisconnectReason.loggedOut || statusCode === 401;

          this.sessionStartTimes.delete(instanceId);
          this.sessions.delete(instanceId);
          await this.releaseLock(instanceId);

          if (statusCode === DisconnectReason.connectionReplaced) {
            this.reconnectAttempts.delete(instanceId);
            await prisma.instance.update({ where: { id: instanceId }, data: { status: 'DISCONNECTED', qrCode: null } });
            await prisma.instanceStateEvent.create({ data: { instanceId, status: 'DISCONNECTED', reason: 'CONNECTION_REPLACED', metadata: { statusCode } } });
            this.publishEvent(instanceId, 'instance:status', { instanceId, status: 'DISCONNECTED', reason: 'CONNECTION_REPLACED', timestamp: new Date().toISOString() });
            this.logger.warn({ instanceId }, 'Session replaced (440); automatic reconnect stopped to avoid competing sockets. Credentials preserved.');
            return;
          }

          if (isLoggedOut) {
            // Checkpoint 2: DisconnectReason.loggedOut (401)
            // Purge all stored session keys from database and reset instance state ONLY on 401
            this.reconnectAttempts.delete(instanceId);
            await this.redis.del(`instance:${instanceId}:qr`);

            await prisma.sessionAuthKey.deleteMany({
              where: { instanceId },
            });

            await prisma.instance.update({
              where: { id: instanceId },
              data: {
                status: 'LOGGED_OUT',
                qrCode: null,
                phoneNumber: null,
                pushName: null,
              },
            });
            await prisma.instanceStateEvent.create({ data: { instanceId, status: 'LOGGED_OUT', reason: String(statusCode || 'LOGGED_OUT') } });

            this.publishEvent(instanceId, 'instance:status', {
              instanceId,
              status: 'LOGGED_OUT',
              timestamp: new Date().toISOString(),
            });

            this.logger.warn(`[Instance ${instanceId}] Device logged out (401). Session keys deleted from database.`);
          } else {
            // 🛡️ ANTI-BAN Part 1: Reconnection Throttling & Progressive Exponential Backoff
            // Safe cooldowns: 1st retry: 5s, 2nd: 15s, 3rd: 30s, 4th: 60s. Max attempts: 5.
            // On generic network errors (515, 503, connection lost, restart required), credentials are NEVER wiped.
            const attempt = this.reconnectAttempts.get(instanceId) || 0;

            if (attempt >= 5) {
              console.log(`[AntiBan] Max reconnect attempts (5) reached for instance ${instanceId}. Marking DISCONNECTED without wiping keys.`);
              this.logger.warn(`[AntiBan] Max reconnect attempts (5) reached for instance ${instanceId}. Marking DISCONNECTED without wiping keys.`);

              await prisma.instance.update({
                where: { id: instanceId },
                data: {
                  status: 'DISCONNECTED',
                  qrCode: null,
                },
              });
              await prisma.instanceStateEvent.create({ data: { instanceId, status: 'DISCONNECTED', reason: 'MAX_RECONNECT_ATTEMPTS', metadata: { statusCode, attempts: attempt } } });

              this.publishEvent(instanceId, 'instance:status', {
                instanceId,
                status: 'DISCONNECTED',
                timestamp: new Date().toISOString(),
              });

              this.reconnectAttempts.delete(instanceId);
              return;
            }

            const delays = [5000, 15000, 30000, 60000];
            const delayMs = delays[Math.min(attempt, delays.length - 1)];

            console.log(`[AntiBan] Connection lost (code: ${statusCode}). Attempting safe reconnect #${attempt + 1} in ${delayMs / 1000}s...`);
            this.logger.info(`[AntiBan] Connection lost (code: ${statusCode}). Attempting safe reconnect #${attempt + 1} in ${delayMs / 1000}s...`);

            this.reconnectAttempts.set(instanceId, attempt + 1);

            await prisma.instance.update({
              where: { id: instanceId },
              data: {
                status: 'DISCONNECTED',
                qrCode: null,
              },
            });
            await prisma.instanceStateEvent.create({ data: { instanceId, status: 'DISCONNECTED', reason: 'SOCKET_CLOSE', metadata: { statusCode, reconnectAttempt: attempt + 1 } } });

            this.publishEvent(instanceId, 'instance:status', {
              instanceId,
              status: 'DISCONNECTED',
              timestamp: new Date().toISOString(),
            });

            await sleep(delayMs);

            // If session was re-connected or manually initialized in the interim, skip
            if (this.sessions.has(instanceId)) {
              return;
            }

            try {
              await this.initSession(instanceId);
            } catch (err) {
              this.logger.error({ err, instanceId }, '[SessionManager] Safe reconnect attempt failed');
            }
          }
        }
      });

      // Capture incoming messages and route to Inbound Webhook Queue
      sock.ev.on('messages.upsert', async ({ messages, type }) => {
        for (const msg of messages) {
          if (msg.key?.id && msg.message) {
            await this.redis.set(`msg:${msg.key.id}`, JSON.stringify(msg.message), 'EX', 86400);
          }
        }

        if (type !== 'notify') return;

        for (const msg of messages) {
          if (!msg.key.fromMe && msg.message) {
            if (msg.key.remoteJid === 'status@broadcast') await this.handleIncomingStatus(instanceId, msg);
            else await this.handleIncomingMessage(instanceId, msg);
          }
        }
      });

      sock.ev.on('messaging-history.set', async (history: any) => {
        let imported = 0;
        let duplicates = 0;
        for (const mapping of history?.phoneNumberToLidMappings || []) {
          await cacheLidPhone(mapping?.lidJid, mapping?.pnJid);
        }
        const instanceOwner = await prisma.instance.findUnique({ where: { id: instanceId }, select: { userId: true } });
        for (const item of history?.messages || []) {
          const id = item?.key?.id; const remoteJid = jidNormalizedUser(item?.key?.remoteJid || '');
          if (!id || !item?.message || !remoteJid) continue;
          const historyPhone = item?.key?.senderPn || item?.key?.remoteJidAlt || item?.key?.participantPn;
          let canonicalRemote = remoteJid;
          if (remoteJid.endsWith('@lid')) {
            let resolvedPn = historyPhone;
            if (!resolvedPn) {
              resolvedPn = await this.redis.get(`map:lid_to_pn:${remoteJid}`);
            }
            if (!resolvedPn && (sock as any)?.signalRepository?.lidToJid) {
              try {
                const signalPn = await (sock as any).signalRepository.lidToJid(remoteJid);
                if (signalPn && !signalPn.endsWith('@lid')) resolvedPn = signalPn;
              } catch {}
            }
            if (resolvedPn) {
              const digits = resolvedPn.replace(/\D/g, '');
              const normDigits = digits.startsWith('0') && digits.length === 11 ? `92${digits.slice(1)}` : digits;
              if (normDigits) {
                canonicalRemote = `${normDigits}@s.whatsapp.net`;
                await cacheLidPhone(remoteJid, canonicalRemote);
              }
            }
          }
          const exists = await prisma.messageLog.findFirst({ where: { instanceId, messageId: id }, select: { id: true } });
          if (exists) { duplicates += 1; continue; }
          const inbound = !item.key.fromMe; const parsed = extractInboundContent(item.message);
          const rawTimestamp = Number(item.messageTimestamp || 0);
          const messageTime = new Date(rawTimestamp ? rawTimestamp * (rawTimestamp < 100000000000 ? 1000 : 1) : Date.now());
          let conversationId: string | null = null;
          if (instanceOwner && canonicalRemote !== 'status@broadcast') {
            let contactId: string | null = null;
            if (canonicalRemote.endsWith('@s.whatsapp.net')) {
              const phone = canonicalRemote.split('@')[0];
              const cachedName = await this.redis.get(`contact:name:${instanceId}:${canonicalRemote}`);
              const existingContact = await prisma.contact.findUnique({
                where: { userId_instanceId_phone: { userId: instanceOwner.userId, instanceId, phone } },
              });
              const contact = await prisma.contact.upsert({
                where: { userId_instanceId_phone: { userId: instanceOwner.userId, instanceId, phone } },
                create: { userId: instanceOwner.userId, instanceId, phone, name: cachedName || null, lastMessageAt: messageTime },
                update: { ...(!existingContact?.name && cachedName ? { name: cachedName } : {}), lastMessageAt: messageTime },
              });
              contactId = contact.id;
            }
            const conversation = await prisma.conversation.upsert({
              where: { instanceId_chatJid: { instanceId, chatJid: canonicalRemote } },
              create: { userId: instanceOwner.userId, instanceId, contactId, chatJid: canonicalRemote, status: 'OPEN', lastMessageAt: messageTime },
              update: { ...(contactId ? { contactId } : {}), lastMessageAt: messageTime },
            });
            conversationId = conversation.id;
          }
          await prisma.messageLog.create({ data: { instanceId, messageId: id, toJid: inbound ? 'me' : canonicalRemote, fromJid: inbound ? canonicalRemote : null, direction: inbound ? 'INBOUND' : 'OUTBOUND', type: parsed.type, status: inbound ? 'DELIVERED' : 'SENT', content: parsed.text, mediaUrl: parsed.mediaUrl, rawMessage: JSON.stringify(item.message), conversationId, sentAt: inbound ? null : messageTime, createdAt: messageTime } });
          imported += 1;
        }
        const activeSync = await prisma.syncRun.findFirst({ where: { instanceId, status: 'RUNNING' }, orderBy: { createdAt: 'desc' } });
        if (activeSync) await prisma.syncRun.update({ where: { id: activeSync.id }, data: { messagesSynced: { increment: imported }, duplicatesSkipped: { increment: duplicates }, progress: Math.max(activeSync.progress, 70) } });
        this.publishEvent(instanceId, 'sync:progress', { syncRunId: activeSync?.id, progress: 70, messagesSynced: imported, duplicatesSkipped: duplicates });
        this.logger.info({ instanceId, count: history?.messages?.length || 0 }, 'Historical messages synchronized');
      });

      const cacheContactNames = async (contacts: any[]) => {
        for (const contact of contacts || []) {
          const rawId = contact?.id ? jidNormalizedUser(contact.id) : '';
          if (!rawId || rawId.includes('status@broadcast')) continue;
          const contactLid = contact?.lid ? jidNormalizedUser(contact.lid) : (rawId.endsWith('@lid') ? rawId : '');
          const contactJid = contact?.jid ? jidNormalizedUser(contact.jid) : (rawId.endsWith('@s.whatsapp.net') ? rawId : '');
          if (contactLid && contactJid) await cacheLidPhone(contactLid, contactJid);
          const contactName = contact?.name || contact?.notify || contact?.verifiedName || '';
          if (contactName) {
            for (const id of new Set([rawId, contactLid, contactJid].filter(Boolean))) {
              await this.redis.set(`contact:name:${instanceId}:${id}`, contactName);
              await prisma.contactIdentity.upsert({
                where: { instanceId_jid: { instanceId, jid: id } },
                create: {
                  instanceId,
                  jid: id,
                  lid: contactLid || null,
                  phoneJid: contactJid || null,
                  displayName: contactName,
                  nameSource: contact?.name ? 'SAVED' : contact?.verifiedName ? 'VERIFIED' : 'PUSH',
                },
                update: {
                  ...(contactLid ? { lid: contactLid } : {}),
                  ...(contactJid ? { phoneJid: contactJid } : {}),
                  displayName: contactName,
                  nameSource: contact?.name ? 'SAVED' : contact?.verifiedName ? 'VERIFIED' : 'PUSH',
                },
              });
            }
          }
          const norm = rawId.includes('@') ? rawId.replace('@s.whatsapp.net', '@c.us') : `${rawId}@c.us`;
          await this.redis.hset(
            `instance:${instanceId}:contacts`,
            norm,
            JSON.stringify({
              id: norm,
              name: contactName || norm.split('@')[0],
              type: norm.includes('@g.us') ? 'group' : 'user',
            })
          );
        }
        const activeSync = await prisma.syncRun.findFirst({ where: { instanceId, status: 'RUNNING' }, orderBy: { createdAt: 'desc' } });
        if (activeSync) {
          await prisma.syncRun.update({ where: { id: activeSync.id }, data: { contactsSynced: { increment: contacts?.length || 0 }, progress: Math.max(activeSync.progress, 45) } });
          this.publishEvent(instanceId, 'sync:progress', { syncRunId: activeSync.id, progress: 45, contactsSynced: contacts?.length || 0 });
        }
      };
      const cacheLidPhone = async (lidValue?: string, phoneValue?: string) => {
        const lid = lidValue ? jidNormalizedUser(lidValue) : '';
        const rawPhone = phoneValue ? jidNormalizedUser(phoneValue) : '';
        if (!lid.endsWith('@lid') || !rawPhone) return;
        const digits = rawPhone.split('@')[0].replace(/\D/g, '');
        const normalizedDigits = digits.startsWith('0') && digits.length === 11 ? `92${digits.slice(1)}` : digits;
        if (!normalizedDigits) return;
        const phoneJid = `${normalizedDigits}@s.whatsapp.net`;
        const previousPhone = await this.redis.get(`map:lid_to_pn:${lid}`);
        await this.redis.set(`map:lid_to_pn:${lid}`, phoneJid);
        await this.redis.set(`map:pn_to_lid:${phoneJid}`, lid);
        await this.redis.set(`map:pn_to_lid:${normalizedDigits}`, lid);
        const cachedName =
          (await this.redis.get(`contact:name:${instanceId}:${lid}`)) ||
          (await this.redis.get(`contact:name:${instanceId}:${phoneJid}`));
        await prisma.contactIdentity.upsert({
          where: { instanceId_jid: { instanceId, jid: lid } },
          create: { instanceId, jid: lid, lid, phoneJid, displayName: cachedName || null },
          update: { lid, phoneJid, ...(cachedName ? { displayName: cachedName } : {}) },
        });
        await prisma.contactIdentity.upsert({
          where: { instanceId_jid: { instanceId, jid: phoneJid } },
          create: { instanceId, jid: phoneJid, lid, phoneJid, displayName: cachedName || null },
          update: { lid, phoneJid, ...(cachedName ? { displayName: cachedName } : {}) },
        });

        // Canonicalize historical rows as soon as WhatsApp reveals a LID alias.
        await prisma.messageLog.updateMany({ where: { instanceId, fromJid: lid }, data: { fromJid: phoneJid } });
        await prisma.messageLog.updateMany({ where: { instanceId, toJid: lid }, data: { toJid: phoneJid } });
        const [lidConversation, phoneConversation] = await Promise.all([
          prisma.conversation.findUnique({ where: { instanceId_chatJid: { instanceId, chatJid: lid } } }),
          prisma.conversation.findUnique({ where: { instanceId_chatJid: { instanceId, chatJid: phoneJid } } }),
        ]);
        if (lidConversation && phoneConversation) {
          await prisma.messageLog.updateMany({ where: { instanceId, conversationId: lidConversation.id }, data: { conversationId: phoneConversation.id } });
          await prisma.conversationNote.updateMany({ where: { conversationId: lidConversation.id }, data: { conversationId: phoneConversation.id } });
          await prisma.conversation.delete({ where: { id: lidConversation.id } });
        } else if (lidConversation && !phoneConversation) {
          await prisma.conversation.update({ where: { id: lidConversation.id }, data: { chatJid: phoneJid } });
        }
        if (previousPhone !== phoneJid) {
          this.publishEvent(instanceId, 'contact:updated', { jid: lid, phone: phoneJid, identityChanged: true });
        }
      };
      sock.ev.on('contacts.upsert', (contacts: any[]) => {
        cacheContactNames(contacts).catch((err) => this.logger.warn({ err }, 'Failed to cache contacts'));
      });
      sock.ev.on('contacts.update', (contacts: any[]) => {
        cacheContactNames(contacts).catch((err) => this.logger.warn({ err }, 'Failed to update contacts'));
        for (const contact of contacts || []) {
          const jid = contact?.id ? jidNormalizedUser(contact.id) : '';
          if (!jid) continue;
          void prisma.contactIdentity.updateMany({
            where: { instanceId, OR: [{ jid }, { lid: jid }, { phoneJid: jid }] },
            data: { avatarFetchedAt: null, avatarExpiresAt: null },
          });
          void this.redis.get(`map:lid_to_pn:${jid}`).then((phone) => {
            this.publishEvent(instanceId, 'contact:updated', { jid, phone: phone || null, profileChanged: true });
          });
        }
      });
      sock.ev.on('chats.phoneNumberShare', (mapping: any) => {
        cacheLidPhone(mapping?.lid, mapping?.jid).catch((err) => this.logger.warn({ err }, 'Failed to cache LID phone mapping'));
      });

      sock.ev.on('messages.update', (updates: any[]) => {
        for (const entry of updates || []) {
          const numericStatus = Number(entry?.update?.status);
          const status = numericStatus >= 4 ? 'READ' : numericStatus >= 3 ? 'DELIVERED' : numericStatus >= 2 ? 'SENT' : null;
          if (entry?.key?.id && status) {
            this.updateMessageStatus(instanceId, entry.key.id, status).catch((err) =>
              this.logger.warn({ err }, 'Failed to process message status update')
            );
          }
        }
      });

      sock.ev.on('message-receipt.update', (updates: any[]) => {
        for (const entry of updates || []) {
          const receipt = entry?.receipt || {};
          const status = receipt.readTimestamp || receipt.playedTimestamp ? 'READ' :
            receipt.receiptTimestamp || receipt.deliveredTimestamp ? 'DELIVERED' : null;
          if (entry?.key?.id && status) {
            this.updateMessageStatus(instanceId, entry.key.id, status).catch((err) =>
              this.logger.warn({ err }, 'Failed to process message receipt')
            );
            this.handleStatusReceipt(instanceId, entry, status).catch((err) =>
              this.logger.warn({ err }, 'Failed to process status viewer receipt')
            );
          }
        }
      });

      // ── 📵 Incoming Call Suppression Engine ────────────────────────────────
      // simulateCalling = true  → rejectCall after 3s (caller sees "No Answer", not "Call Declined")
      //                           3s is long enough to distinguish from "Call Declined" (instant)
      //                           25s caused WhatsApp WebSocket instability (code 428 disconnect)
      // simulateCalling = false → Immediate rejectCall (caller sees "Call Declined" instantly)
      // Dedup guard: same callId can fire multiple times on reconnect — process only once.
      const handledCallIds = new Set<string>();

      sock.ev.on('call', async (callEvents: any[]) => {
        try {
          const callInstance = await prisma.instance.findUnique({
            where: { id: instanceId },
            select: {
              disableIncomingCalls: true,
              simulateCalling: true,
              autoRejectCallMessage: true,
            },
          });

          for (const call of callEvents) {
            const normalizedStatus = call.status === 'offer' ? 'OFFERED'
              : call.status === 'accept' ? 'ACCEPTED'
              : call.status === 'reject' ? 'REJECTED'
              : call.status === 'timeout' ? 'MISSED'
              : call.status === 'terminate' ? 'ENDED'
              : 'RINGING';
            const remoteJid = jidNormalizedUser(call.chatId || call.from || '');
            const now = new Date();
            const existingCall = await prisma.callLog.findUnique({ where: { instanceId_callId: { instanceId, callId: String(call.id) } } });
            const callLog = await prisma.callLog.upsert({
              where: { instanceId_callId: { instanceId, callId: String(call.id) } },
              create: {
                instanceId,
                callId: String(call.id),
                direction: call.isFromMe ? 'OUTBOUND' : 'INBOUND',
                status: normalizedStatus as any,
                isVideo: Boolean(call.isVideo),
                remoteJid,
                startedAt: now,
                ...(normalizedStatus === 'ACCEPTED' ? { answeredAt: now } : {}),
                ...(['ENDED', 'REJECTED', 'MISSED'].includes(normalizedStatus) ? { endedAt: now } : {}),
                metadata: call,
                callbackStatus: normalizedStatus === 'MISSED' ? 'PENDING' : 'NONE',
              },
              update: {
                status: normalizedStatus as any,
                ...(normalizedStatus === 'ACCEPTED' ? { answeredAt: existingCall?.answeredAt || now } : {}),
                ...(['ENDED', 'REJECTED', 'MISSED'].includes(normalizedStatus) ? {
                  endedAt: now,
                  durationSeconds: existingCall?.answeredAt ? Math.max(0, Math.floor((now.getTime() - existingCall.answeredAt.getTime()) / 1000)) : null,
                } : {}),
                metadata: call,
                ...(normalizedStatus === 'MISSED' ? { callbackStatus: 'PENDING' } : {}),
              },
            });
            const callPayload = { callId: callLog.callId, direction: callLog.direction, status: callLog.status, isVideo: callLog.isVideo, remoteJid, timestamp: now.toISOString() };
            await prisma.eventJournal.create({ data: { instanceId, eventType: callLog.direction === 'INBOUND' ? 'call.incoming' : 'call.outgoing', correlationId: callLog.callId, payload: callPayload } });
            this.publishEvent(instanceId, 'call:update', callPayload);
            await this.queueWebhookEvent(instanceId, callLog.direction === 'INBOUND' ? 'call.incoming' : 'call.outgoing', callPayload, `${callLog.callId}:${callLog.status}`);

            if (normalizedStatus === 'MISSED' && callLog.direction === 'INBOUND' && callInstance?.autoRejectCallMessage?.trim() && remoteJid && await this.redis.set(`call:auto-reply:${instanceId}:${callLog.callId}`, '1', 'EX', 300, 'NX') === 'OK') {
              const messageId = crypto.randomUUID();
              await prisma.messageLog.create({ data: { instanceId, messageId, toJid: remoteJid, type: 'TEXT', content: callInstance.autoRejectCallMessage.trim(), status: 'QUEUED' } });
              await this.outboundQueue.add('missed-call-auto-reply', { messageId, instanceId, to: remoteJid, type: 'TEXT', content: callInstance.autoRejectCallMessage.trim(), createdAt: new Date().toISOString(), metadata: { callId: callLog.callId, source: 'MISSED_CALL_AUTOMATION' } }, { jobId: messageId });
            }

            // Suppression applies only to new incoming offers. Every other call
            // event is still journalled even when suppression is disabled.
            if (call.status !== 'offer' || call.isFromMe || !callInstance?.disableIncomingCalls) continue;

            // Dedup: same callId can re-fire after reconnect — skip if already handled
            if (handledCallIds.has(call.id)) {
              this.logger.info(`[AntiCall] Skipping duplicate call event ${call.id}`);
              continue;
            }
            handledCallIds.add(call.id);
            // Auto-cleanup after 60s to prevent memory leak on long-running instances
            setTimeout(() => handledCallIds.delete(call.id), 60_000);

            const callerJid: string = call.from;
            const callId: string = call.id;

            console.log(`[AntiCall] 📵 Intercepted incoming ${call.isVideo ? 'video' : 'voice'} call ${callId} from ${callerJid} (chatId: ${call.chatId}) on instance ${instanceId}`);
            this.logger.info(`[AntiCall] Intercepted incoming call ${callId} from ${callerJid} (chatId: ${call.chatId}) on instance ${instanceId}`);

            if (callInstance.simulateCalling) {
              // 🛡️ SILENT-DROP / NO-ANSWER MODE
              // rejectCall after 3s — short enough to avoid WebSocket instability (code 428)
              // but gives caller "No Answer" feel rather than instant "Call Declined"
              setTimeout(async () => {
                try {
                  await sock.rejectCall(callId, callerJid);
                  this.logger.info(`[AntiCall] Silent-drop rejectCall sent for ${callId}`);
                } catch {
                  // Ignore stale call cleanup errors
                }
              }, 3_000);
            } else {
              // Hard reject mode: immediate decline (caller sees "Call Declined")
              try {
                await sock.rejectCall(callId, callerJid);
                console.log(`[AntiCall] ✅ Hard reject sent for call ${callId}`);
              } catch (rejectErr) {
                this.logger.warn(`[AntiCall] Hard reject failed for ${callId}: ${rejectErr}`);
              }
            }

            // Auto-reply text message (if configured)
            if (callInstance.autoRejectCallMessage?.trim()) {
              const claimedAutoReply = await this.redis.set(`call:auto-reply:${instanceId}:${callId}`, '1', 'EX', 300, 'NX');
              if (claimedAutoReply !== 'OK') continue;
              // Resolve correct chat JID:
              // - WhatsApp call stanzas provide call.chatId (the caller's main chat JID, usually @s.whatsapp.net)
              //   and call.from (signaling JID, which can be a device LID like ...:10@lid).
              // - Chat messages CANNOT be delivered to device-suffixed JIDs (:10).
              // - Always normalize with jidNormalizedUser to strip any :device suffix.
              // - Always prefer @s.whatsapp.net phone JID for regular chat delivery.
              let primaryJid = '';
              let fallbackJid = '';

              if (call.chatId && isJidUser(call.chatId)) {
                primaryJid = jidNormalizedUser(call.chatId);
                if (call.from) fallbackJid = jidNormalizedUser(call.from);
              } else if (call.from && isJidUser(call.from)) {
                primaryJid = jidNormalizedUser(call.from);
                if (call.chatId) fallbackJid = jidNormalizedUser(call.chatId);
              } else {
                primaryJid = jidNormalizedUser(call.chatId || call.from);
                fallbackJid = jidNormalizedUser(call.from || call.chatId);
              }

              // Delay: 1.5s after hard reject, or 4s after silent drop (1s after rejectCall)
              const replyDelay = callInstance.simulateCalling ? 4_000 : 1_500;
              const replyText = callInstance.autoRejectCallMessage.trim();

              setTimeout(async () => {
                try {
                  const activeSock = this.sessions.get(instanceId) || sock;
                  if (!activeSock) {
                    this.logger.warn(`[AntiCall] No active socket found for instance ${instanceId} to send auto-reply`);
                    return;
                  }

                  console.log(`[AntiCall] 💬 Sending auto-reply to ${primaryJid}: "${replyText}"`);
                  try {
                    await activeSock.sendMessage(primaryJid, { text: replyText });
                    console.log(`[AntiCall] ✅ Auto-reply sent successfully to ${primaryJid}`);
                    this.logger.info(`[AntiCall] Auto-reply sent to ${primaryJid}`);
                  } catch (sendErr) {
                    if (fallbackJid && fallbackJid !== primaryJid) {
                      console.log(`[AntiCall] Primary JID ${primaryJid} failed (${sendErr}), retrying fallback JID ${fallbackJid}...`);
                      await activeSock.sendMessage(fallbackJid, { text: replyText });
                      console.log(`[AntiCall] ✅ Auto-reply sent to fallback ${fallbackJid}`);
                      this.logger.info(`[AntiCall] Auto-reply sent to fallback ${fallbackJid}`);
                    } else {
                      throw sendErr;
                    }
                  }
                } catch (msgErr) {
                  console.error(`[AntiCall] ❌ Failed to send auto-reply to ${primaryJid}:`, msgErr);
                  this.logger.warn(`[AntiCall] Failed to send auto-reply to ${primaryJid}: ${msgErr}`);
                }
              }, replyDelay);
            }
          }
        } catch (callErr) {
          this.logger.error(`[AntiCall] Error handling call event on instance ${instanceId}: ${callErr}`);
        }
      });
      // ──────────────────────────────────────────────────────────────────────

      return sock;
    } catch (err) {
      this.sessionInitTimes.delete(instanceId);
      this.logger.error(err, `Failed to initialize session for ${instanceId}`);
      await this.releaseLock(instanceId);
      return null;
    }
  }

  /**
   * Handle incoming message by dispatching to Inbound Webhook BullMQ
   */
  private async handleIncomingMessage(instanceId: string, msg: proto.IWebMessageInfo) {
    try {
      const from = msg.key.remoteJid || '';
      const m = msg.message;
      const inboundContent = extractInboundContent(m);

      let interactiveReply: {
        action: 'button_click' | 'list_select';
        selectedId: string;
        selectedText: string;
        description?: string;
        stanzaId?: string;
      } | null = null;

      if (m) {
        // 1. Native Flow Interactive Response
        if ((m as any).interactiveResponseMessage?.nativeFlowResponseMessage) {
          const native = (m as any).interactiveResponseMessage.nativeFlowResponseMessage;
          let parsedParams: any = {};
          try {
            parsedParams = JSON.parse(native.paramsJson || '{}');
          } catch { }
          interactiveReply = {
            action: native.name === 'quick_reply' ? 'button_click' : 'list_select',
            selectedId: parsedParams.id || parsedParams.selected_row_id || '',
            selectedText: parsedParams.display_text || parsedParams.title || '',
            stanzaId: (m as any).interactiveResponseMessage.contextInfo?.stanzaId || '',
          };
        }
        // 2. Template Button Reply
        else if (m.templateButtonReplyMessage) {
          interactiveReply = {
            action: 'button_click',
            selectedId: m.templateButtonReplyMessage.selectedId || '',
            selectedText: m.templateButtonReplyMessage.selectedDisplayText || '',
            stanzaId: m.templateButtonReplyMessage.contextInfo?.stanzaId || '',
          };
        }
        // 3. Buttons Response Message
        else if (m.buttonsResponseMessage) {
          interactiveReply = {
            action: 'button_click',
            selectedId: m.buttonsResponseMessage.selectedButtonId || '',
            selectedText: m.buttonsResponseMessage.selectedDisplayText || '',
            stanzaId: m.buttonsResponseMessage.contextInfo?.stanzaId || '',
          };
        }
        // 4. List Response Message
        else if (m.listResponseMessage) {
          interactiveReply = {
            action: 'list_select',
            selectedId: m.listResponseMessage.singleSelectReply?.selectedRowId || '',
            selectedText: m.listResponseMessage.title || '',
            description: m.listResponseMessage.description || '',
            stanzaId: m.listResponseMessage.contextInfo?.stanzaId || '',
          };
        }
      }

      const text = interactiveReply
        ? `[${interactiveReply.action.toUpperCase()}] ${interactiveReply.selectedText} (${interactiveReply.selectedId})`
        : inboundContent.text;

      let senderPhone: string | null = null;

      if (from?.endsWith('@lid')) {
        // Step 1: Check packet key attributes (remoteJidAlt, senderPn, participant)
        const alternatePhone =
          (msg.key as any)?.remoteJidAlt ||
          (msg.key as any)?.senderPn ||
          (msg as any)?.participant ||
          (msg as any)?.attrs?.sender_pn;
        if (alternatePhone) {
          const digits = jidNormalizedUser(alternatePhone).split('@')[0].replace(/\D/g, '');
          if (digits && digits.length >= 7 && digits.length <= 15) {
            senderPhone = `${digits}@s.whatsapp.net`;
          }
        }

        // Step 2: Check Redis bidirectional mapping
        if (!senderPhone) {
          const cached = await this.redis.get(`map:lid_to_pn:${from}`);
          if (cached) {
            senderPhone = jidNormalizedUser(cached);
          }
        }

        // Redis is only a cache. Recover aliases from PostgreSQL after a
        // restart, deployment, or local Redis data loss.
        if (!senderPhone) {
          const persistedIdentity = await prisma.contactIdentity.findUnique({
            where: { instanceId_jid: { instanceId, jid: jidNormalizedUser(from) } },
            select: { phoneJid: true },
          });
          if (persistedIdentity?.phoneJid) senderPhone = jidNormalizedUser(persistedIdentity.phoneJid);
        }

        // Step 3: Check contextInfo / stanzaId from interactive buttons or quoted messages
        if (!senderPhone) {
          const stanzaId =
            interactiveReply?.stanzaId ||
            (m as any)?.extendedTextMessage?.contextInfo?.stanzaId;
          if (stanzaId) {
            try {
              const originalOutbound = await prisma.messageLog.findFirst({
                where: { messageId: stanzaId },
                select: { toJid: true },
              });
              if (originalOutbound?.toJid && !originalOutbound.toJid.endsWith('@lid')) {
                senderPhone = jidNormalizedUser(originalOutbound.toJid);
              }
            } catch (err) {
              this.logger.warn({ err }, 'Failed to resolve LID to Phone mapping via stanzaId');
            }
          }
        }

        // Step 4: Check Baileys socket signal repository lidToJid
        const sock = this.sessions.get(instanceId);
        if (!senderPhone && sock && typeof (sock as any)?.signalRepository?.lidToJid === 'function') {
          try {
            const resolved = await (sock as any).signalRepository.lidToJid(from);
            if (resolved && !resolved.endsWith('@lid')) {
              senderPhone = jidNormalizedUser(resolved);
            }
          } catch {}
        }

        // Step 5: Check CRM Contact / Outbound logs in the same instance
        if (!senderPhone && msg.pushName) {
          try {
            const match = await prisma.contact.findFirst({
              where: {
                instanceId,
                name: msg.pushName,
                NOT: { phone: { endsWith: 'lid' } },
              },
              select: { phone: true },
            });
            if (match?.phone) {
              const d = match.phone.replace(/\D/g, '');
              if (d.length >= 7 && d.length <= 15) {
                senderPhone = `${d.startsWith('0') && d.length === 11 ? '92' + d.slice(1) : d}@s.whatsapp.net`;
              }
            }
          } catch {}
        }

        // Save resolved mapping in Redis with 30-day TTL
        if (senderPhone) {
          const cleanDigits = senderPhone.replace(/\D/g, '');
          await this.redis.set(`map:lid_to_pn:${from}`, senderPhone, 'EX', 2592000);
          await this.redis.set(`map:pn_to_lid:${senderPhone}`, from, 'EX', 2592000);
          if (cleanDigits) {
            await this.redis.set(`map:pn_to_lid:${cleanDigits}`, from, 'EX', 2592000);
            await this.redis.set(`map:pn_to_lid:${cleanDigits}@s.whatsapp.net`, from, 'EX', 2592000);
          }
          await prisma.contactIdentity.upsert({
            where: { instanceId_jid: { instanceId, jid: jidNormalizedUser(from) } },
            create: { instanceId, jid: jidNormalizedUser(from), lid: jidNormalizedUser(from), phoneJid: senderPhone, displayName: msg.pushName || null },
            update: { lid: jidNormalizedUser(from), phoneJid: senderPhone, ...(msg.pushName ? { displayName: msg.pushName } : {}) },
          });
          this.publishEvent(instanceId, 'contact:updated', { jid: from, phone: senderPhone, identityChanged: true });
          this.logger.info({ fromLid: from, senderPhone }, '[SessionManager] Synchronized LID <-> Phone mapping');
        }
      }

      // Canonical chat identifier: Always prefer real phone number JID over cryptic LID
      const canonicalJid = senderPhone || jidNormalizedUser(from);
      const chatJid = canonicalJid;
      const isLidWithoutPhone = canonicalJid.endsWith('@lid');
      const rawDigits = canonicalJid.split('@')[0].replace(/\D/g, '');
      const phone = isLidWithoutPhone ? '' : (rawDigits.startsWith('0') && rawDigits.length === 11 ? `92${rawDigits.slice(1)}` : rawDigits);

      if (msg.pushName && from) {
        // A push name is a fallback, never a replacement for a synced/saved
        // address-book name.
        await this.redis.set(`contact:name:${instanceId}:${jidNormalizedUser(from)}`, msg.pushName, 'EX', 2592000, 'NX');
        if (canonicalJid !== from) {
          await this.redis.set(`contact:name:${instanceId}:${canonicalJid}`, msg.pushName, 'EX', 2592000, 'NX');
        }
      }

      // Keep the CRM contact and shared inbox conversation synchronized with every inbound message.
      const instanceOwner = await prisma.instance.findUnique({ where: { id: instanceId }, select: { userId: true } });
      let contact: any = null;
      let conversation: any = null;
      if (instanceOwner) {
        if (phone && phone.length >= 7 && phone.length <= 15) {
          const existingContact = await prisma.contact.findUnique({
            where: { userId_instanceId_phone: { userId: instanceOwner.userId, instanceId, phone } },
            select: { name: true },
          });
          contact = await prisma.contact.upsert({
            where: { userId_instanceId_phone: { userId: instanceOwner.userId, instanceId, phone } },
            create: { userId: instanceOwner.userId, instanceId, phone, name: msg.pushName || null, lastMessageAt: new Date(), lastReplyAt: new Date(), messageCount: 1 },
            update: { ...(!existingContact?.name && msg.pushName ? { name: msg.pushName } : {}), lastMessageAt: new Date(), lastReplyAt: new Date(), messageCount: { increment: 1 } },
          });

          // Clean up any stale dummy contact that was mistakenly created with the numeric LID
          if (from.endsWith('@lid')) {
            const lidDigits = from.split('@')[0].replace(/\D/g, '');
            if (lidDigits && lidDigits !== phone) {
              await prisma.contact.deleteMany({
                where: { userId: instanceOwner.userId, instanceId, phone: lidDigits },
              }).catch(() => undefined);
            }
          }
        }
        conversation = await prisma.conversation.upsert({
          where: { instanceId_chatJid: { instanceId, chatJid: canonicalJid } },
          create: { userId: instanceOwner.userId, instanceId, contactId: contact?.id || null, chatJid: canonicalJid, status: 'OPEN', lastMessageAt: new Date() },
          update: { contactId: contact?.id || undefined, status: 'OPEN', lastMessageAt: new Date() },
        });

        // Also clean up any orphan conversation under raw LID if unified
        if (canonicalJid !== from && from.endsWith('@lid')) {
          await prisma.conversation.deleteMany({
            where: { instanceId, chatJid: from },
          }).catch(() => undefined);
        }
      }

      // Log inbound message to DB with CANONICAL JID (Real Phone Number)
      await prisma.messageLog.create({
        data: {
          instanceId,
          messageId: msg.key.id || `in_${Date.now()}`,
          toJid: 'me',
          fromJid: canonicalJid,
          direction: 'INBOUND',
          type: interactiveReply ? 'BUTTON' : inboundContent.type,
          status: 'DELIVERED',
          content: text,
          mediaUrl: inboundContent.mediaUrl,
          rawMessage: JSON.stringify(msg.message),
          conversationId: conversation?.id || null,
        },
      });

      const orderMessage = (m as any)?.orderMessage;
      if (orderMessage && phone.length >= 7) {
        const catalog = await prisma.productCatalog.findFirst({ where: { userId: instanceOwner?.userId, instanceId } });
        const amount = Number(orderMessage.totalAmount1000 || 0);
        await prisma.productOrder.create({ data: {
          instanceId, catalogId: catalog?.id || null, contactId: contact?.id || null, phone,
          currency: orderMessage.currency || catalog?.currency || 'USD', totalAmount1000: amount,
          rawPayload: orderMessage,
          items: { create: [{ retailerId: String(orderMessage.token || msg.key.id || 'whatsapp-order'), name: orderMessage.orderTitle || 'WhatsApp order', quantity: Number(orderMessage.itemCount || 1), priceAmount1000: amount }] },
        } });
      }

      if (phone.length >= 7) {
        const recipient = await prisma.campaignRecipient.findFirst({
          where: { phone, campaign: { instanceId }, status: { in: ['SENT', 'DELIVERED', 'READ'] } },
          orderBy: { sentAt: 'desc' },
        });
        if (recipient) {
          const moved = await prisma.campaignRecipient.updateMany({ where: { id: recipient.id, status: { not: 'REPLIED' } }, data: { status: 'REPLIED', repliedAt: new Date() } });
          if (moved.count) await prisma.campaign.update({ where: { id: recipient.campaignId }, data: { repliedCount: { increment: 1 } } });
        }

        const recentStatus = await prisma.statusPost.findFirst({
          where: { instanceId, status: 'PUBLISHED', recipients: { has: phone }, publishedAt: { gte: new Date(Date.now() - 86_400_000) } },
          orderBy: { publishedAt: 'desc' },
        });
        if (recentStatus) {
          const viewerJid = `${phone}@s.whatsapp.net`;
          await prisma.statusView.upsert({
            where: { statusPostId_viewerJid: { statusPostId: recentStatus.id, viewerJid } },
            create: { statusPostId: recentStatus.id, viewerJid, repliedAt: new Date() },
            update: { repliedAt: new Date() },
          });
        }
      }

      if (instanceOwner && conversation) {
        await this.runAutomations({ instanceId, userId: instanceOwner.userId, conversation, chatJid, phone, text, pushName: msg.pushName || '' });
        await this.runBotFlows({ instanceId, userId: instanceOwner.userId, conversation, chatJid, phone, text, pushName: msg.pushName || '' });
        await dispatchIntegrationEvent(instanceOwner.userId, instanceId, 'message.received', {
          instanceId, conversationId: conversation.id, contactId: contact?.id || null,
          phone, name: msg.pushName || contact?.name || '', text, type: inboundContent.type,
          mediaUrl: inboundContent.mediaUrl, messageId: msg.key.id, summary: `${msg.pushName || phone}: ${text}`,
        });
      }

      this.logger.info(
        { instanceId, from, isInteractive: !!interactiveReply, interactiveReply },
        '[SessionManager] Inbound message received'
      );

      const eventType = interactiveReply ? 'message:interactive_reply' : 'message.received';
      const canonicalSender = senderPhone || from;
      const eventData = interactiveReply
        ? {
          event: 'message:interactive_reply',
          instanceId,
          sender: canonicalSender,
          senderPhone: senderPhone || undefined,
          senderLid: from.endsWith('@lid') ? from : undefined,
          action: interactiveReply.action,
          selectedId: interactiveReply.selectedId,
          selectedText: interactiveReply.selectedText,
          description: interactiveReply.description,
          stanzaId: interactiveReply.stanzaId,
          messageId: msg.key.id,
          pushName: msg.pushName,
          timestamp: msg.messageTimestamp,
        }
        : {
          messageId: msg.key.id,
          from: canonicalSender,
          senderPhone: senderPhone || undefined,
          senderLid: from.endsWith('@lid') ? from : undefined,
          pushName: msg.pushName,
          text,
          type: inboundContent.type,
          mediaUrl: inboundContent.mediaUrl,
          messageTimestamp: msg.messageTimestamp,
          raw: msg,
        };

      // Broadcast event via Redis pub/sub
      this.publishEvent(instanceId, eventType, eventData);

      await this.queueWebhookEvent(instanceId, eventType, eventData, msg.key.id || crypto.randomUUID());
      await prisma.eventJournal.create({ data: { instanceId, eventType, correlationId: msg.key.id || null, payload: eventData as any } });
      const normalizedEvent = detectNormalizedInboundEvent(msg.message);
      if (normalizedEvent) {
        const normalizedPayload = { ...eventData, normalizedEvent };
        await prisma.eventJournal.create({ data: { instanceId, eventType: normalizedEvent, correlationId: msg.key.id || null, payload: normalizedPayload as any } });
        this.publishEvent(instanceId, normalizedEvent, normalizedPayload);
        await this.queueWebhookEvent(instanceId, normalizedEvent, normalizedPayload, msg.key.id || crypto.randomUUID());
      }
      await this.appendGreenNotification(instanceId, {
        typeWebhook: interactiveReply ? 'incomingMessageReceived' : 'incomingMessageReceived',
        instanceData: { idInstance: instanceId },
        timestamp: Math.floor(Date.now() / 1000),
        idMessage: msg.key.id,
        senderData: {
          chatId: canonicalSender.replace('@s.whatsapp.net', '@c.us'),
          sender: canonicalSender.replace('@s.whatsapp.net', '@c.us'),
          senderName: msg.pushName || '',
          senderContactName: msg.pushName || '',
        },
        messageData: {
          typeMessage: interactiveReply ? 'buttonsResponseMessage' : inboundContent.type.toLowerCase(),
          textMessageData: { textMessage: text },
          mediaUrl: inboundContent.mediaUrl,
        },
      });
    } catch (err) {
      this.logger.error(err, 'Error handling incoming message');
    }
  }

  public getSession(instanceId: string): WASocket | undefined {
    return this.sessions.get(instanceId);
  }

  public async restartSession(instanceId: string) {
    if (this.restartingSessions.has(instanceId)) {
      this.logger.warn(`[SessionManager] Restart already in progress for ${instanceId}, ignoring duplicate command`);
      return;
    }
    this.restartingSessions.add(instanceId);
    try {
      await this.terminateSession(instanceId);
      await sleep(2000);
      await this.initSession(instanceId);
    } finally {
      this.restartingSessions.delete(instanceId);
    }
  }

  public async logoutSession(instanceId: string) {
    const sock = this.sessions.get(instanceId);
    if (sock) {
      try {
        await sock.logout();
      } catch {
        // Ignore logout network exceptions
      }
    }
    await this.terminateSession(instanceId);
    await prisma.sessionAuthKey.deleteMany({
      where: { instanceId },
    });
    await prisma.instance.update({
      where: { id: instanceId },
      data: {
        status: 'LOGGED_OUT',
        qrCode: null,
        phoneNumber: null,
        pushName: null,
      },
    });
    await this.redis.del(`instance:${instanceId}:qr`);
    await this.redis.del(`instance:${instanceId}:pairing`);
    this.publishEvent(instanceId, 'instance:status', {
      instanceId,
      status: 'LOGGED_OUT',
      timestamp: new Date().toISOString(),
    });
  }

  public async terminateSession(instanceId: string) {
    const sock = this.sessions.get(instanceId);
    if (sock) {
      try {
        sock.end(undefined);
      } catch {}
      this.sessions.delete(instanceId);
      this.sessionStartTimes.delete(instanceId);
    }
    await this.releaseLock(instanceId);
  }

  private publishEvent(instanceId: string, event: string, data: unknown) {
    this.pubRedis.publish(
      'instance:events',
      JSON.stringify({
        instanceId,
        event,
        data,
      })
    );

    if (['instance:status', 'instance:qr', 'sync:progress', 'message:status_update'].includes(event)) {
      const eventType = event === 'instance:status' ? 'connection.update'
        : event === 'instance:qr' ? 'qr.updated'
        : event === 'sync:progress' ? 'account.sync'
        : 'message.status';
      prisma.eventJournal.create({ data: { instanceId, eventType, correlationId: (data as any)?.messageId || (data as any)?.syncRunId || null, payload: data as any } })
        .catch((error) => this.logger.warn({ error, eventType }, 'Failed to append event journal'));
    }

    if (event === 'instance:status' || event === 'instance:qr') {
      const webhookEvent = event === 'instance:qr' ? 'qr.updated' : 'connection.update';
      this.queueWebhookEvent(instanceId, webhookEvent, data as Record<string, unknown>).catch((err) =>
        this.logger.warn({ err, event, instanceId }, 'Failed to queue connection webhook')
      );
      this.appendGreenNotification(instanceId, {
        typeWebhook: event === 'instance:qr' ? 'incomingBlockWebhook' : 'stateInstanceChanged',
        instanceData: { idInstance: instanceId },
        timestamp: Math.floor(Date.now() / 1000),
        ...(event === 'instance:qr' ? { qrCode: (data as any)?.qrCode } : { stateInstance: (data as any)?.status }),
      }).catch((err) => this.logger.warn({ err }, 'Failed to append Green API notification'));
    }
  }

  private async queueWebhookEvent(
    instanceId: string,
    event: InboundWebhookJob['event'],
    data: Record<string, unknown>,
    suffix: string = crypto.randomUUID()
  ) {
    const instance = await prisma.instance.findUnique({
      where: { id: instanceId },
      select: { webhookUrl: true, webhookSecret: true },
    });
    if (!instance?.webhookUrl) return;
    const job: InboundWebhookJob = {
      instanceId,
      event,
      data,
      webhookUrl: instance.webhookUrl,
      webhookSecret: instance.webhookSecret || undefined,
      retryCount: 0,
      maxRetries: 5,
      timestamp: new Date().toISOString(),
    };
    await this.inboundQueue.add(`${event}:${instanceId}:${suffix}`, job, {
      jobId: `${event}:${instanceId}:${suffix}`,
      attempts: job.maxRetries,
      backoff: { type: 'exponential', delay: 1000 },
    });
  }

  private async appendGreenNotification(instanceId: string, body: Record<string, unknown>) {
    const journalKey = `green:journal:${instanceId}`;
    const item = JSON.stringify({ receiptId: crypto.randomUUID(), body });
    await this.redis.rpush(journalKey, item);
    await this.redis.ltrim(journalKey, -1000, -1);
    await this.redis.expire(journalKey, 604800);
  }

  private async handleIncomingStatus(instanceId: string, msg: proto.IWebMessageInfo) {
    const parsed = extractInboundContent(msg.message);
    const messageId = msg.key.id || crypto.randomUUID();
    const authorJid = jidNormalizedUser(msg.key.participant || '');
    const occurredAt = new Date(Number(msg.messageTimestamp || Date.now()) * (Number(msg.messageTimestamp || 0) < 100000000000 ? 1000 : 1));
    await prisma.statusHistory.upsert({
      where: { instanceId_messageId: { instanceId, messageId } },
      create: { instanceId, direction: 'INBOUND', messageId, authorJid, type: parsed.type, content: parsed.text, mediaUrl: parsed.mediaUrl, rawPayload: msg as any, occurredAt },
      update: { authorJid, type: parsed.type, content: parsed.text, mediaUrl: parsed.mediaUrl, rawPayload: msg as any, occurredAt },
    });
    const payload = { messageId, authorJid, type: parsed.type, text: parsed.text, mediaUrl: parsed.mediaUrl, timestamp: occurredAt.toISOString() };
    await prisma.eventJournal.create({ data: { instanceId, eventType: 'status.incoming', correlationId: messageId, payload } });
    this.publishEvent(instanceId, 'status:incoming', payload);
    await this.queueWebhookEvent(instanceId, 'status.incoming', payload, messageId);
  }

  private async handleStatusReceipt(instanceId: string, entry: any, status: 'SENT' | 'DELIVERED' | 'READ') {
    const messageId = String(entry?.key?.id || '');
    if (!messageId) return;
    const post = await prisma.statusPost.findFirst({ where: { instanceId, messageId } });
    if (!post) return;
    const viewerJid = jidNormalizedUser(entry?.receipt?.userJid || entry?.key?.participant || entry?.participant || '');
    if (!viewerJid) return;
    const existing = await prisma.statusView.findUnique({ where: { statusPostId_viewerJid: { statusPostId: post.id, viewerJid } } });
    const now = new Date();
    await prisma.statusView.upsert({
      where: { statusPostId_viewerJid: { statusPostId: post.id, viewerJid } },
      create: { statusPostId: post.id, viewerJid, ...(status === 'READ' ? { deliveredAt: now, viewedAt: now } : status === 'DELIVERED' ? { deliveredAt: now } : {}) },
      update: { ...(status === 'READ' ? { deliveredAt: existing?.deliveredAt || now, viewedAt: existing?.viewedAt || now } : status === 'DELIVERED' ? { deliveredAt: existing?.deliveredAt || now } : {}) },
    });
    if (status === 'READ' && !existing?.viewedAt) await prisma.statusPost.update({ where: { id: post.id }, data: { views: { increment: 1 } } });
    const payload = { statusPostId: post.id, messageId, viewerJid, status, timestamp: now.toISOString() };
    await prisma.eventJournal.create({ data: { instanceId, eventType: 'status.viewed', correlationId: messageId, payload } });
    this.publishEvent(instanceId, 'status:viewed', payload);
    await this.queueWebhookEvent(instanceId, 'status.viewed', payload, `${messageId}:${viewerJid}:${status}`);
  }

  private async handleOperationsRpc(req: OperationsRpcRequest) {
    const channel = `instance:rpc:response:${req.requestId}`;
    const respond = async (success: boolean, data?: unknown, error?: string) => {
      await this.pubRedis.publish(channel, JSON.stringify({ requestId: req.requestId, instanceId: req.instanceId, success, data, error }));
    };
    try {
      let sock = this.sessions.get(req.instanceId);
      if (!sock) sock = (await this.initSession(req.instanceId)) || undefined;
      if (!sock) throw new Error('WhatsApp session is not connected');

      if (req.action === 'FULL_SYNC') {
        const health = await this.getSessionHealth(req.instanceId);
        if ((req.payload as any)?.healthOnly) {
          const [contacts, chats, messages, authKeys] = await Promise.all([
            this.redis.hlen(`instance:${req.instanceId}:contacts`),
            prisma.conversation.count({ where: { instanceId: req.instanceId } }),
            prisma.messageLog.count({ where: { instanceId: req.instanceId } }),
            prisma.sessionAuthKey.count({ where: { instanceId: req.instanceId } }),
          ]);
          return respond(true, { ...health, contacts, chats, messages, encryptionHealthy: authKeys > 0 });
        }
        if (!req.syncRunId) throw new Error('syncRunId is required');
        await prisma.syncRun.update({ where: { id: req.syncRunId }, data: { status: 'RUNNING', progress: 10, startedAt: new Date() } });
        this.publishEvent(req.instanceId, 'sync:progress', { syncRunId: req.syncRunId, progress: 10 });
        const collections = ['regular', 'regular_high', 'regular_low', 'critical_block', 'critical_unblock_low'];
        let sentRequests = 0;
        for (const collectionName of collections) {
          try {
            await (sock as any).sendPeerDataOperationMessage({
              peerDataOperationRequestType: proto.Message.PeerDataOperationRequestType.COMPANION_SYNCD_SNAPSHOT_FATAL_RECOVERY,
              syncdCollectionFatalRecoveryRequest: { collectionName, timestamp: Date.now() },
            });
            sentRequests += 1;
          } catch (error) { this.logger.warn({ error, collectionName }, 'Sync recovery request failed'); }
        }
        const [contacts, chats, messages, authKeys] = await Promise.all([
          this.redis.hlen(`instance:${req.instanceId}:contacts`),
          prisma.conversation.count({ where: { instanceId: req.instanceId } }),
          prisma.messageLog.count({ where: { instanceId: req.instanceId } }),
          prisma.sessionAuthKey.count({ where: { instanceId: req.instanceId } }),
        ]);
        await prisma.syncRun.update({ where: { id: req.syncRunId }, data: { status: 'COMPLETED', progress: 100, contactsSynced: contacts, chatsSynced: chats, messagesSynced: messages, encryptionHealthy: authKeys > 0, completedAt: new Date(), metadata: { sentRequests } } });
        this.publishEvent(req.instanceId, 'sync:progress', { syncRunId: req.syncRunId, progress: 100, contacts, chats, messages, encryptionHealthy: authKeys > 0 });
        return respond(true, { syncRunId: req.syncRunId, sentRequests, contacts, chats, messages, encryptionHealthy: authKeys > 0 });
      }

      if (req.action.startsWith('NATIVE_CONTACT_')) {
        const jid = normalizeOperationsJid(String(req.jid || ''));
        if (!jid.split('@')[0]) throw new Error('A valid contact JID or phone is required');
        const previousRaw = await this.redis.hget(`instance:${req.instanceId}:contacts`, jid.replace('@s.whatsapp.net', '@c.us'));
        const previous = previousRaw ? JSON.parse(previousRaw) : null;
        try {
          if (req.action === 'NATIVE_CONTACT_DELETE') {
            if (typeof (sock as any).removeContact !== 'function') throw new Error('Connected WhatsApp library does not expose native contact deletion');
            await (sock as any).removeContact(jid);
            await this.redis.hdel(`instance:${req.instanceId}:contacts`, jid.replace('@s.whatsapp.net', '@c.us'));
          } else {
            if (!req.name) throw new Error('Contact name is required');
            if (typeof (sock as any).addOrEditContact !== 'function') throw new Error('Connected WhatsApp library does not expose native contact editing');
            await (sock as any).addOrEditContact(jid, { fullName: req.name, organization: req.organization || undefined });
            const normalized = jid.replace('@s.whatsapp.net', '@c.us');
            await this.redis.hset(`instance:${req.instanceId}:contacts`, normalized, JSON.stringify({ id: normalized, name: req.name, type: 'user' }));
          }
          const owner = await prisma.instance.findUnique({ where: { id: req.instanceId }, select: { userId: true } });
          const phone = jid.split('@')[0];
          if (owner && req.action === 'NATIVE_CONTACT_DELETE') await prisma.contact.deleteMany({ where: { userId: owner.userId, instanceId: req.instanceId, phone } });
          else if (owner) await prisma.contact.upsert({ where: { userId_instanceId_phone: { userId: owner.userId, instanceId: req.instanceId, phone } }, create: { userId: owner.userId, instanceId: req.instanceId, phone, name: req.name }, update: { name: req.name } });
          const audit = await prisma.contactSyncAudit.create({ data: { instanceId: req.instanceId, action: req.action, jid, previous, current: req.action === 'NATIVE_CONTACT_DELETE' ? undefined : { name: req.name, organization: req.organization } } });
          return respond(true, { jid, action: req.action, auditId: audit.id });
        } catch (error) {
          await prisma.contactSyncAudit.create({ data: { instanceId: req.instanceId, action: req.action, jid, previous, status: 'FAILED', error: error instanceof Error ? error.message : String(error) } });
          throw error;
        }
      }

      const api = sock as any;
      if (req.action === 'CATALOG_GET_PRODUCTS') {
        if (typeof api.getCatalog !== 'function') throw new Error('WhatsApp catalog API is unavailable for this account');
        return respond(true, await api.getCatalog({ jid: sock.user?.id, limit: 100 }));
      }
      if (req.action === 'CATALOG_GET_COLLECTIONS') {
        if (typeof api.getCollections !== 'function') throw new Error('WhatsApp collections API is unavailable for this account');
        return respond(true, await api.getCollections(sock.user?.id, 100));
      }
      if (req.action === 'CATALOG_CREATE_PRODUCT') {
        const createProduct = api.productCreate || api.createProduct;
        if (typeof createProduct !== 'function') throw new Error('WhatsApp product creation is unavailable for this account');
        return respond(true, await createProduct.call(api, req.payload));
      }
      if (req.action === 'CATALOG_EDIT_PRODUCT') {
        const editProduct = api.productUpdate || api.updateProduct;
        if (typeof editProduct !== 'function') throw new Error('WhatsApp product editing is unavailable for this account');
        return respond(true, await editProduct.call(api, req.collectionId, req.payload));
      }
      if (req.action === 'CATALOG_DELETE_PRODUCT') {
        const deleteProduct = api.productDelete || api.deleteProducts;
        if (typeof deleteProduct !== 'function') throw new Error('WhatsApp product deletion is unavailable for this account');
        return respond(true, await deleteProduct.call(api, [req.collectionId]));
      }
      if (req.action === 'CATALOG_CREATE_COLLECTION') {
        if (typeof api.createCollection !== 'function') throw new Error('WhatsApp collection creation is unavailable for this account');
        return respond(true, await api.createCollection(req.name, req.productIds || []));
      }
      if (req.action === 'CATALOG_EDIT_COLLECTION') {
        if (typeof api.editCollection !== 'function') throw new Error('WhatsApp collection editing is unavailable for this account');
        return respond(true, await api.editCollection(req.collectionId, req.name, req.productIds || []));
      }
      if (req.action === 'CATALOG_DELETE_COLLECTION') {
        if (typeof api.deleteCollections !== 'function') throw new Error('WhatsApp collection deletion is unavailable for this account');
        return respond(true, await api.deleteCollections([req.collectionId]));
      }
      if (req.action === 'CATALOG_REORDER_COLLECTIONS') {
        if (typeof api.moveCollections !== 'function') throw new Error('WhatsApp collection reordering is unavailable for this account');
        return respond(true, await api.moveCollections(req.collectionIds || []));
      }
      if (req.action === 'DELETE_STATUS') {
        if (!req.messageId) throw new Error('messageId is required');
        await sock.sendMessage('status@broadcast', { delete: { id: req.messageId, remoteJid: 'status@broadcast', fromMe: true } } as any);
        return respond(true, { deleted: true, messageId: req.messageId });
      }
      throw new Error(`Unsupported operations action: ${req.action}`);
    } catch (error) {
      if (req.syncRunId) await prisma.syncRun.updateMany({ where: { id: req.syncRunId }, data: { status: 'FAILED', error: error instanceof Error ? error.message : String(error), completedAt: new Date() } }).catch(() => undefined);
      await respond(false, undefined, error instanceof Error ? error.message : String(error));
    }
  }

  private async handleFetchHistoryRpc(req: any) {
    const channel = `instance:rpc:response:${req.requestId}`;
    try {
      let sock = this.sessions.get(req.instanceId);
      if (!sock) sock = (await this.initSession(req.instanceId)) || undefined;
      if (!sock) throw new Error('WhatsApp session is not connected');
      const chatId = String(req.chatId).includes('@') ? jidNormalizedUser(req.chatId) : `${String(req.chatId).replace(/\D/g, '')}@s.whatsapp.net`;
      const oldest = await prisma.messageLog.findFirst({ where: { instanceId: req.instanceId, OR: [{ toJid: { contains: chatId.split('@')[0] } }, { fromJid: { contains: chatId.split('@')[0] } }] }, orderBy: { createdAt: 'asc' } });
      const key = oldest ? { id: oldest.messageId, remoteJid: chatId, fromMe: oldest.direction === 'OUTBOUND' } : { id: '', remoteJid: chatId, fromMe: false };
      const timestamp = oldest ? Math.floor(oldest.createdAt.getTime() / 1000) : Math.floor(Date.now() / 1000);
      if (typeof (sock as any).fetchMessageHistory !== 'function') throw new Error('Connected WhatsApp version does not expose on-demand history sync');
      await (sock as any).fetchMessageHistory(Math.min(Number(req.count) || 50, 500), key, timestamp);
      await this.pubRedis.publish(channel, JSON.stringify({ requestId: req.requestId, success: true, data: { requested: true, chatId, count: Math.min(Number(req.count) || 50, 500) } }));
    } catch (error) { await this.pubRedis.publish(channel, JSON.stringify({ requestId: req.requestId, success: false, error: error instanceof Error ? error.message : String(error) })); }
  }

  private async handleDownloadMediaRpc(req: any) {
    const channel = `instance:rpc:response:${req.requestId}`;
    try {
      let sock = this.sessions.get(req.instanceId);
      if (!sock) sock = (await this.initSession(req.instanceId)) || undefined;
      if (!sock) throw new Error('WhatsApp session is not connected');
      const log = await prisma.messageLog.findFirst({ where: { instanceId: req.instanceId, OR: [{ id: String(req.messageId) }, { messageId: String(req.messageId) }] } });
      if (!log?.rawMessage) throw new Error('Encrypted media payload is unavailable');
      const message = JSON.parse(log.rawMessage); const media = message.imageMessage || message.videoMessage || message.audioMessage || message.documentMessage || message.stickerMessage;
      if (!media) throw new Error('Message does not contain downloadable media');
      const remoteJid = log.direction === 'INBOUND' ? String(log.fromJid || '').split(' ')[0] : log.toJid;
      const buffer = await downloadMediaMessage({ key: { id: log.messageId, remoteJid, fromMe: log.direction === 'OUTBOUND' }, message } as any, 'buffer', {}, { logger: this.logger as any, reuploadRequest: (sock as any).updateMediaMessage });
      await this.pubRedis.publish(channel, JSON.stringify({ requestId: req.requestId, success: true, data: { base64: Buffer.from(buffer as Buffer).toString('base64'), mimetype: media.mimetype || 'application/octet-stream', fileName: media.fileName || `${log.type.toLowerCase()}-${log.messageId}` } }));
    } catch (error) { await this.pubRedis.publish(channel, JSON.stringify({ requestId: req.requestId, success: false, error: error instanceof Error ? error.message : String(error) })); }
  }

  private decryptProviderKey(value: string): string {
    const [ivHex, tagHex, encryptedHex] = value.split(':');
    const key = crypto.createHash('sha256').update(config.encryptionKey).digest();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    return decipher.update(encryptedHex, 'hex', 'utf8') + decipher.final('utf8');
  }

  private isInsideBusinessHours(value: any): boolean {
    if (!value?.start || !value?.end) return true;
    const timeZone = value.timezone || 'Asia/Karachi';
    const parts = new Intl.DateTimeFormat('en-US', { timeZone, hour12: false, weekday: 'short', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date());
    const pick = (type: string) => parts.find((part) => part.type === type)?.value || '';
    const day = pick('weekday').toLowerCase();
    if (Array.isArray(value.days) && value.days.length && !value.days.map((v: any) => String(v).toLowerCase().slice(0, 3)).includes(day)) return false;
    const now = `${pick('hour').padStart(2, '0')}:${pick('minute').padStart(2, '0')}`;
    return now >= value.start && now <= value.end;
  }

  private renderAutomationText(content: string, data: Record<string, string>): string {
    return content.replace(/{{\s*([\w.-]+)\s*}}/g, (_match, key) => data[key] || '');
  }

  private cosineSimilarity(a: number[], b: number[]): number {
    if (!a.length || a.length !== b.length) return 0;
    let dot = 0; let aa = 0; let bb = 0;
    for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; aa += a[i] ** 2; bb += b[i] ** 2; }
    return aa && bb ? dot / (Math.sqrt(aa) * Math.sqrt(bb)) : 0;
  }

  private safeAgentToolUrl(value: string): string {
    const url = new URL(value); const host = url.hostname.toLowerCase();
    if (!['https:', ...(config.env === 'production' ? [] : ['http:'])].includes(url.protocol)) throw new Error('Tool endpoint must use HTTPS');
    if (config.env === 'production' && (host === 'localhost' || host === '127.0.0.1' || host === '::1' || /^10\.|^192\.168\.|^169\.254\.|^172\.(1[6-9]|2\d|3[01])\./.test(host))) throw new Error('Private network tool endpoint is blocked');
    return url.toString();
  }

  private async relevantKnowledge(rule: any, query: string): Promise<string> {
    const chunks = rule.knowledgeBase?.documents?.flatMap((document: any) => (document.chunks || []).map((chunk: any) => ({ title: document.title, content: chunk.content, embedding: chunk.embedding as number[] }))) || [];
    if (!chunks.length) return rule.knowledgeBase?.documents?.map((document: any) => `# ${document.title}\n${document.content}`).join('\n\n').slice(0, 24000) || '';
    let queryVector: number[] = [];
    try {
      const result = await axios.post(`${rule.aiProvider.baseUrl.replace(/\/$/, '')}/embeddings`, { model: rule.aiProvider.embeddingModel || 'text-embedding-3-small', input: [query] }, { timeout: 30000, headers: { Authorization: `Bearer ${this.decryptProviderKey(rule.aiProvider.apiKeyEncrypted)}`, 'Content-Type': 'application/json' } });
      queryVector = result.data?.data?.[0]?.embedding || [];
    } catch { /* lexical scoring below keeps the knowledge base available */ }
    const terms = query.toLowerCase().split(/\W+/).filter((term) => term.length > 2);
    return chunks.map((chunk: any) => ({ ...chunk, score: queryVector.length && chunk.embedding?.length ? this.cosineSimilarity(queryVector, chunk.embedding) : terms.filter((term) => chunk.content.toLowerCase().includes(term)).length / Math.max(1, terms.length) }))
      .sort((a: any, b: any) => b.score - a.score).slice(0, 6).map((chunk: any) => `# ${chunk.title}\n${chunk.content}`).join('\n\n').slice(0, 24000);
  }

  private async executeAgentTool(tool: any, args: Record<string, unknown>) {
    const url = this.safeAgentToolUrl(tool.endpointUrl);
    let headers: Record<string, string> = {};
    if (tool.headersEncrypted) try { headers = JSON.parse(this.decryptProviderKey(tool.headersEncrypted)); } catch {}
    const method = String(tool.method || 'POST').toUpperCase();
    const response = await axios.request({ url, method, headers: { 'Content-Type': 'application/json', ...headers }, ...(method === 'GET' ? { params: args } : { data: args }), timeout: Math.min(Number(tool.timeoutMs) || 15000, 30000), maxRedirects: 0, validateStatus: () => true });
    if (response.status < 200 || response.status >= 300) throw new Error(`Tool ${tool.name} returned HTTP ${response.status}`);
    return response.data;
  }

  private async runAutomations(input: {
    instanceId: string;
    userId: string;
    conversation: any;
    chatJid: string;
    phone: string;
    text: string;
    pushName: string;
  }) {
    const rules = await prisma.automationRule.findMany({
      where: { userId: input.userId, instanceId: input.instanceId, enabled: true },
      include: { template: true, aiProvider: true, knowledgeBase: { include: { documents: { include: { chunks: true } } } } },
      orderBy: { priority: 'asc' },
    });
    const normalized = input.text.toLowerCase();

    for (const rule of rules) {
      const started = Date.now();
      const insideHours = this.isInsideBusinessHours(rule.businessHours);
      const keywordsMatch = !rule.keywords.length || rule.keywords.some((keyword) => normalized.includes(keyword.toLowerCase()));
      const matches =
        (rule.type === 'KEYWORD' && keywordsMatch) ||
        (rule.type === 'WELCOME' && Date.now() - new Date(input.conversation.createdAt).getTime() < 5000) ||
        (rule.type === 'AWAY' && !insideHours) ||
        (rule.type === 'AI' && input.conversation.aiEnabled && insideHours) ||
        (rule.type === 'WEBHOOK' && keywordsMatch);
      if (!matches) continue;

      const dedupeKey = `automation:reply:${rule.id}:${input.chatJid}`;
      if (rule.replyOnceHours > 0 && await this.redis.get(dedupeKey)) continue;

      try {
        let output = rule.template?.content || rule.responseText || '';
        if (rule.type === 'WEBHOOK' && rule.webhookUrl) {
          const response = await axios.post(rule.webhookUrl, { instanceId: input.instanceId, conversationId: input.conversation.id, phone: input.phone, name: input.pushName, message: input.text }, { timeout: 15000 });
          output = typeof response.data?.reply === 'string' ? response.data.reply : output;
        }
        if (rule.type === 'AI') {
          if (!rule.aiProvider) throw new Error('AI provider is not configured for this rule');
          const memory = await prisma.messageLog.findMany({
            where: { instanceId: input.instanceId, OR: [{ conversationId: input.conversation.id }, { toJid: { contains: input.phone } }, { fromJid: { contains: input.phone } }] },
            orderBy: { createdAt: 'desc' }, take: 20,
          });
          const knowledge = await this.relevantKnowledge(rule, input.text);
          const agentTools = rule.toolIds.length ? await prisma.agentTool.findMany({ where: { id: { in: rule.toolIds }, userId: input.userId, enabled: true } }) : [];
          const messages: any[] = [
            { role: 'system', content: `${rule.systemPrompt || 'You are a helpful WhatsApp customer support assistant. Keep replies concise.'}${knowledge ? `\n\nUse this retrieved knowledge when relevant:\n${knowledge}` : ''}` },
            ...memory.reverse().map((message: any) => ({ role: message.direction === 'INBOUND' ? 'user' : 'assistant', content: message.content || `[${message.type}]` })),
          ];
          const tools = agentTools.map((tool: any) => ({ type: 'function', function: { name: tool.name, description: tool.description, parameters: tool.inputSchema } }));
          let response = await axios.post(`${rule.aiProvider.baseUrl.replace(/\/$/, '')}/chat/completions`, {
            model: rule.aiProvider.model,
            messages,
            ...(tools.length ? { tools, tool_choice: 'auto' } : {}),
          }, { timeout: 30000, headers: { Authorization: `Bearer ${this.decryptProviderKey(rule.aiProvider.apiKeyEncrypted)}`, 'Content-Type': 'application/json' } });
          let assistant = response.data?.choices?.[0]?.message || {};
          if (Array.isArray(assistant.tool_calls) && assistant.tool_calls.length) {
            messages.push(assistant);
            for (const call of assistant.tool_calls.slice(0, 5)) {
              const tool = agentTools.find((item: any) => item.name === call.function?.name);
              if (!tool) continue;
              let args: Record<string, unknown> = {}; try { args = JSON.parse(call.function?.arguments || '{}'); } catch {}
              let result: unknown;
              try { result = await this.executeAgentTool(tool, args); } catch (error) { result = { error: error instanceof Error ? error.message : String(error) }; }
              messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result).slice(0, 12000) });
            }
            response = await axios.post(`${rule.aiProvider.baseUrl.replace(/\/$/, '')}/chat/completions`, { model: rule.aiProvider.model, messages, ...(tools.length ? { tools } : {}) }, { timeout: 30000, headers: { Authorization: `Bearer ${this.decryptProviderKey(rule.aiProvider.apiKeyEncrypted)}`, 'Content-Type': 'application/json' } });
            assistant = response.data?.choices?.[0]?.message || {};
          }
          output = assistant.content || '';
        }

        output = this.renderAutomationText(output, { name: input.pushName, phone: input.phone, message: input.text });
        if (output) {
          const messageId = crypto.randomUUID();
          await prisma.messageLog.create({ data: { instanceId: input.instanceId, conversationId: input.conversation.id, messageId, toJid: input.chatJid, type: rule.template?.type === 'LIST' ? 'TEMPLATE' : rule.template?.type || 'TEXT', content: output, mediaUrl: rule.template?.mediaUrl || null, status: 'QUEUED' } });
          await this.outboundQueue.add('automation-reply', { messageId, instanceId: input.instanceId, to: input.chatJid, type: rule.template?.type === 'LIST' ? 'TEMPLATE' : rule.template?.type || 'TEXT', content: output, mediaUrl: rule.template?.mediaUrl || undefined, fileName: rule.template?.fileName || undefined, interactiveType: rule.template?.type === 'LIST' ? 'LIST' : rule.template?.type === 'BUTTON' ? 'BUTTONS' : undefined, interactiveData: rule.template?.interactiveData as any, createdAt: new Date().toISOString(), metadata: { conversationId: input.conversation.id, automationId: rule.id } }, { jobId: messageId });
        }
        if (rule.handoffOnMatch) await prisma.conversation.update({ where: { id: input.conversation.id }, data: { aiEnabled: false, status: 'PENDING', tags: { push: 'human-handoff' } } });
        if (rule.replyOnceHours > 0) await this.redis.set(dedupeKey, '1', 'EX', rule.replyOnceHours * 3600);
        await prisma.automationRun.create({ data: { automationId: rule.id, conversationId: input.conversation.id, status: 'SUCCESS', input: input.text, output, latencyMs: Date.now() - started, tokenEstimate: Math.ceil((input.text.length + output.length) / 4) } });
        // One conversational reply per inbound message; webhook-only actions may continue.
        if (output) break;
      } catch (error) {
        await prisma.automationRun.create({ data: { automationId: rule.id, conversationId: input.conversation.id, status: 'FAILED', input: input.text, error: error instanceof Error ? error.message : String(error), latencyMs: Date.now() - started } });
        this.logger.warn({ error, automationId: rule.id }, 'Automation execution failed');
      }
    }
  }

  private async runBotFlows(input: { instanceId: string; userId: string; conversation: any; chatJid: string; phone: string; text: string; pushName: string }) {
    const flows = await prisma.botFlow.findMany({ where: { userId: input.userId, instanceId: input.instanceId, enabled: true } });
    for (const flow of flows) {
      const trigger = flow.trigger as any; const keywords = Array.isArray(trigger?.keywords) ? trigger.keywords.map((value: any) => String(value).toLowerCase()) : [];
      if (trigger?.type === 'KEYWORD' && keywords.length && !keywords.some((keyword: string) => input.text.toLowerCase().includes(keyword))) continue;
      const nodes = Array.isArray(flow.nodes) ? flow.nodes as any[] : []; const edges = Array.isArray(flow.edges) ? flow.edges as any[] : [];
      const execution = await prisma.botFlowExecution.create({ data: { flowId: flow.id, conversationId: input.conversation.id, status: 'RUNNING', context: { input: input.text, phone: input.phone, name: input.pushName } } });
      try {
        let node = nodes.find((item) => item.type === 'START' || item.type === 'TRIGGER') || nodes[0]; let steps = 0;
        while (node && steps++ < 30) {
          await prisma.botFlowExecution.update({ where: { id: execution.id }, data: { currentNodeId: node.id } });
          const data = node.data || {}; let branch: string | undefined;
          if (node.type === 'MESSAGE' || node.type === 'BUTTONS' || node.type === 'CTA') {
            const content = this.renderAutomationText(String(data.text || data.body || ''), { name: input.pushName, phone: input.phone, message: input.text }); const messageId = crypto.randomUUID(); const isButtons = node.type === 'BUTTONS';
            const isCta = node.type === 'CTA';
            await prisma.messageLog.create({ data: { instanceId: input.instanceId, conversationId: input.conversation.id, messageId, toJid: input.chatJid, type: isButtons || isCta ? 'BUTTON' : 'TEXT', content, status: 'QUEUED' } });
            await this.outboundQueue.add('flow-message', { messageId, instanceId: input.instanceId, to: input.chatJid, type: isButtons || isCta ? 'BUTTON' : 'TEXT', content, interactiveType: isButtons ? 'BUTTONS' : isCta ? 'CTA' : undefined, interactiveData: isButtons ? { body: content, buttons: (data.buttons || []).map((button: any, index: number) => ({ buttonId: button.id || `button-${index + 1}`, buttonText: button.label || button.text })) } : isCta ? { body: content, actions: (data.actions || []).map((action: any) => ({ type: action.type || 'url', displayText: action.label || action.displayText || 'Open', url: action.url, phoneNumber: action.phoneNumber, copyCode: action.copyCode })) } : undefined, createdAt: new Date().toISOString(), metadata: { conversationId: input.conversation.id, flowId: flow.id } }, { jobId: messageId });
          } else if (node.type === 'CONDITION') {
            const value = String(data.value || '').toLowerCase(); const operator = data.operator || 'contains';
            branch = operator === 'equals' ? (input.text.toLowerCase() === value ? 'true' : 'false') : (input.text.toLowerCase().includes(value) ? 'true' : 'false');
          } else if (node.type === 'ASSIGN_AGENT') {
            await prisma.conversation.update({ where: { id: input.conversation.id }, data: { assigneeId: data.userId || null, status: 'PENDING' } });
          } else if (node.type === 'TAG') {
            const tag = String(data.tag || '').trim(); if (tag) { await prisma.conversation.update({ where: { id: input.conversation.id }, data: { tags: { push: tag } } }); if (input.conversation.contactId) { const contact = await prisma.contact.findUnique({ where: { id: input.conversation.contactId } }); if (contact && !contact.tags.includes(tag)) await prisma.contact.update({ where: { id: contact.id }, data: { tags: { push: tag } } }); } }
          } else if (node.type === 'HUMAN_HANDOFF') {
            await prisma.conversation.update({ where: { id: input.conversation.id }, data: { aiEnabled: false, status: 'PENDING', tags: { push: 'human-handoff' } } });
            this.publishEvent(input.instanceId, 'conversation:handoff', { conversationId: input.conversation.id, phone: input.phone, name: input.pushName, flowId: flow.id, sound: true });
          } else if (node.type === 'WEBHOOK' && data.url) {
            await axios.post(String(data.url), { flowId: flow.id, conversationId: input.conversation.id, phone: input.phone, name: input.pushName, message: input.text }, { timeout: 15000 });
          } else if (node.type === 'DELAY') {
            await sleep(Math.min(Math.max(Number(data.seconds) || 1, 1), 30) * 1000);
          } else if (node.type === 'AI' && data.aiProviderId) {
            const provider = await prisma.aiProviderConfig.findFirst({ where: { id: data.aiProviderId, userId: input.userId } });
            if (provider) { const result = await axios.post(`${provider.baseUrl.replace(/\/$/,'')}/chat/completions`, { model: provider.model, messages: [{ role: 'system', content: data.systemPrompt || 'Reply helpfully and briefly.' }, { role: 'user', content: input.text }] }, { headers: { Authorization: `Bearer ${this.decryptProviderKey(provider.apiKeyEncrypted)}` }, timeout: 30000 }); const content = String(result.data?.choices?.[0]?.message?.content || ''); if (content) { const messageId = crypto.randomUUID(); await prisma.messageLog.create({ data: { instanceId: input.instanceId, conversationId: input.conversation.id, messageId, toJid: input.chatJid, type: 'TEXT', content, status: 'QUEUED' } }); await this.outboundQueue.add('flow-ai', { messageId, instanceId: input.instanceId, to: input.chatJid, type: 'TEXT', content, createdAt: new Date().toISOString(), metadata: { conversationId: input.conversation.id, flowId: flow.id } }, { jobId: messageId }); } }
          }
          const next = edges.find((edge) => edge.source === node.id && (!branch || edge.label === branch || edge.condition === branch)) || edges.find((edge) => edge.source === node.id && !edge.label && !edge.condition);
          node = next ? nodes.find((item) => item.id === next.target) : undefined;
        }
        await prisma.botFlowExecution.update({ where: { id: execution.id }, data: { status: 'COMPLETED', currentNodeId: null, completedAt: new Date() } });
      } catch (error) {
        await prisma.botFlowExecution.update({ where: { id: execution.id }, data: { status: 'FAILED', error: error instanceof Error ? error.message : String(error), completedAt: new Date() } });
      }
    }
  }

  private async updateMessageStatus(
    instanceId: string,
    messageId: string,
    status: 'SENT' | 'DELIVERED' | 'READ'
  ) {
    const message = await prisma.messageLog.findFirst({ where: { instanceId, messageId } });
    if (!message || message.direction !== 'OUTBOUND') return;
    const rank: Record<string, number> = { PENDING: 0, QUEUED: 1, PROCESSING: 2, SENT: 3, DELIVERED: 4, READ: 5, FAILED: 6 };
    if ((rank[message.status] ?? 0) >= rank[status]) return;
    await prisma.messageLog.update({ where: { id: message.id }, data: { status } });
    if (message.campaignRecipientId && (status === 'DELIVERED' || status === 'READ')) {
      const recipient = await prisma.campaignRecipient.findUnique({ where: { id: message.campaignRecipientId } });
      if (recipient) {
        const shouldMove = status === 'DELIVERED'
          ? ['PENDING', 'QUEUED', 'PROCESSING', 'SENT'].includes(recipient.status)
          : !['READ', 'REPLIED'].includes(recipient.status);
        if (shouldMove) {
          await prisma.$transaction([
            prisma.campaignRecipient.update({ where: { id: recipient.id }, data: status === 'READ' ? { status: 'READ', readAt: new Date() } : { status: 'DELIVERED', deliveredAt: new Date() } }),
            prisma.campaign.update({ where: { id: recipient.campaignId }, data: status === 'READ' ? { readCount: { increment: 1 } } : { deliveredCount: { increment: 1 } } }),
          ]);
        }
      }
    }
    const eventData = { messageId, instanceId, status, to: message.toJid, timestamp: new Date().toISOString() };
    this.publishEvent(instanceId, 'message:status_update', eventData);
    await this.queueWebhookEvent(instanceId, 'message.status', eventData, `${messageId}:${status}`);
    await this.appendGreenNotification(instanceId, {
      typeWebhook: 'outgoingMessageStatus',
      instanceData: { idInstance: instanceId },
      timestamp: Math.floor(Date.now() / 1000),
      idMessage: messageId,
      status,
    });
  }

  /**
   * Handle CheckWhatsApp USync RPC request from API Gateway
   */
  private async handleCheckWhatsAppRpc(req: CheckWhatsAppRpcRequest) {
    const { requestId, instanceId, numbers, getProfilePic } = req;
    const responseChannel = `instance:rpc:response:${requestId}`;

    let sock = this.sessions.get(instanceId);
    if (!sock) {
      sock = (await this.initSession(instanceId)) || undefined;
    }

    if (!sock) {
      const errorResp: CheckWhatsAppRpcResponse = {
        requestId,
        instanceId,
        results: [],
        error: `WhatsApp instance ${instanceId} is not connected or active.`,
      };
      await this.pubRedis.publish(responseChannel, JSON.stringify(errorResp));
      return;
    }

    const results: WhatsAppNumberCheckResult[] = [];
    const CHUNK_SIZE = 50;

    for (let i = 0; i < numbers.length; i += CHUNK_SIZE) {
      const chunk = numbers.slice(i, i + CHUNK_SIZE);

      const queryJids = chunk.map((num) => {
        let clean = num.replace(/\D/g, '');
        if (clean.startsWith('0') && clean.length === 11) {
          clean = '92' + clean.substring(1);
        }
        return `${clean}@s.whatsapp.net`;
      });

      try {
        const onWaResults = await sock.onWhatsApp(...queryJids);

        for (let j = 0; j < chunk.length; j++) {
          const originalNum = chunk[j];
          let cleanDigits = originalNum.replace(/\D/g, '');
          if (cleanDigits.startsWith('0') && cleanDigits.length === 11) {
            cleanDigits = '92' + cleanDigits.substring(1);
          }

          const matched = onWaResults?.find((r) => r.jid?.includes(cleanDigits));
          const exists = Boolean(matched && matched.exists !== false);

          let profilePicUrl: string | null = null;
          if (exists && getProfilePic && matched?.jid) {
            try {
              profilePicUrl = (await sock.profilePictureUrl(matched.jid, 'image')) || null;
            } catch {
              profilePicUrl = null;
            }
          }

          results.push({
            phoneNumber: originalNum,
            existsWhatsapp: exists,
            jid: exists && matched ? matched.jid : null,
            profilePicUrl,
            cached: false,
          });
        }
      } catch (err: unknown) {
        this.logger.error({ err, chunk }, 'Failed to execute onWhatsApp USync query');
        for (const originalNum of chunk) {
          results.push({
            phoneNumber: originalNum,
            existsWhatsapp: false,
            jid: null,
            cached: false,
          });
        }
      }

      if (i + CHUNK_SIZE < numbers.length) {
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
    }

    const responsePayload: CheckWhatsAppRpcResponse = {
      requestId,
      instanceId,
      results,
    };

    await this.pubRedis.publish(responseChannel, JSON.stringify(responsePayload));
  }

  public getRedis(): Redis {
    return this.redis;
  }

  /**
   * Pre-upload media to WhatsApp CDN and store pointers in Redis (7 days TTL)
   */
  private async handleUploadMediaRpc(req: {
    requestId: string;
    instanceId: string;
    fileBase64: string;
    type: string;
    mimetype: string;
    fileName?: string;
  }) {
    const { requestId, instanceId, fileBase64, type, mimetype, fileName } = req;
    const responseChannel = `instance:rpc:response:${requestId}`;

    let sock = this.sessions.get(instanceId);
    if (!sock) {
      sock = (await this.initSession(instanceId)) || undefined;
    }

    if (!sock) {
      await this.pubRedis.publish(
        responseChannel,
        JSON.stringify({
          requestId,
          error: `Instance ${instanceId} is not connected or active.`,
        })
      );
      return;
    }

    try {
      const buffer = Buffer.from(fileBase64, 'base64');
      let mediaPayload: any = {};

      if (type === 'IMAGE') {
        mediaPayload = { image: buffer, mimetype: mimetype || 'image/jpeg' };
      } else if (type === 'VIDEO') {
        mediaPayload = { video: buffer, mimetype: mimetype || 'video/mp4' };
      } else if (type === 'AUDIO' || type === 'VOICE') {
        mediaPayload = { audio: buffer, mimetype: mimetype || 'audio/ogg; codecs=opus', ptt: type === 'VOICE' };
      } else {
        mediaPayload = { document: buffer, mimetype: mimetype || 'application/pdf', fileName: fileName || 'document.pdf' };
      }

      const preparedMessage = await prepareWAMessageMedia(mediaPayload, {
        upload: sock.waUploadToServer,
      });

      const mediaId = `media_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      const cacheKey = `wa:media:${mediaId}`;

      // Cache prepared pointer for 7 days
      await this.redis.set(
        cacheKey,
        JSON.stringify({ instanceId, type, mimetype, fileName, preparedMessage }),
        'EX',
        604800
      );

      await this.pubRedis.publish(
        responseChannel,
        JSON.stringify({
          requestId,
          mediaId,
          preparedMessage,
        })
      );
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      this.logger.error(err, 'Failed to pre-upload media to WhatsApp CDN');
      await this.pubRedis.publish(
        responseChannel,
        JSON.stringify({
          requestId,
          error: errMsg,
        })
      );
    }
  }

  /**
   * Handle WhatsApp Group Operations via Redis RPC
   */
  private async handleGroupRpc(req: GroupRpcRequest) {
    const { requestId, instanceId, action, groupName, groupId, participants, updateAction } = req;
    const responseChannel = `instance:rpc:response:${requestId}`;

    let sock = this.sessions.get(instanceId);
    if (!sock) {
      sock = (await this.initSession(instanceId)) || undefined;
    }

    if (!sock) {
      await this.pubRedis.publish(
        responseChannel,
        JSON.stringify({
          requestId,
          instanceId,
          success: false,
          error: `Instance ${instanceId} is not connected or active.`,
        } satisfies GroupRpcResponse)
      );
      return;
    }

    try {
      let data: any = null;

      switch (action) {
        case 'GROUP_CREATE': {
          if (!groupName || !participants?.length) {
            throw new Error('groupName and participants are required to create a group');
          }
          const cleanParticipants = participants.map((p) => {
            if (p.includes('@g.us') || p.includes('@lid')) return p;
            const num = p.split('@')[0].replace(/\D/g, '');
            if (num.startsWith('0') && num.length === 11) {
              return `92${num.substring(1)}@s.whatsapp.net`;
            }
            return `${num}@s.whatsapp.net`;
          });
          const group = await sock.groupCreate(groupName, cleanParticipants);
          data = {
            created: true,
            chatId: group.id,
            groupName: group.subject,
            groupData: group,
          };
          break;
        }

        case 'GROUP_METADATA': {
          if (!groupId) {
            throw new Error('groupId is required');
          }
          const cleanGroupId = groupId.includes('@g.us') ? groupId : `${groupId}@g.us`;
          const metadata = await sock.groupMetadata(cleanGroupId);
          data = {
            groupId: metadata.id,
            chatId: metadata.id,
            groupName: metadata.subject,
            owner: metadata.owner,
            creation: metadata.creation,
            desc: metadata.desc,
            participantsCount: metadata.participants.length,
            participants: metadata.participants.map((p) => ({
              chatId: p.id,
              isAdmin: p.admin === 'admin' || p.admin === 'superadmin',
              isSuperAdmin: p.admin === 'superadmin',
            })),
          };
          break;
        }

        case 'GROUP_PARTICIPANTS': {
          if (!groupId || !participants?.length || !updateAction) {
            throw new Error('groupId, participants, and updateAction (add|remove|promote|demote) are required');
          }
          const cleanGroupId = groupId.includes('@g.us') ? groupId : `${groupId}@g.us`;
          const cleanParticipants = participants.map((p) => {
            if (p.includes('@g.us') || p.includes('@lid')) return p;
            const num = p.split('@')[0].replace(/\D/g, '');
            if (num.startsWith('0') && num.length === 11) {
              return `92${num.substring(1)}@s.whatsapp.net`;
            }
            return `${num}@s.whatsapp.net`;
          });

          const updateResult = await sock.groupParticipantsUpdate(
            cleanGroupId,
            cleanParticipants,
            updateAction
          );

          data = {
            groupId: cleanGroupId,
            action: updateAction,
            results: updateResult.map((r) => ({
              chatId: r.jid,
              status: r.status === '200' ? 'success' : r.status === '403' ? 'invite_sent' : r.status,
              code: (r.content as any)?.attrs?.code,
            })),
          };
          break;
        }

        case 'GROUP_INVITE_CODE': {
          if (!groupId) {
            throw new Error('groupId is required');
          }
          const cleanGroupId = groupId.includes('@g.us') ? groupId : `${groupId}@g.us`;
          const code = await sock.groupInviteCode(cleanGroupId);
          data = {
            groupId: cleanGroupId,
            inviteCode: code,
            inviteLink: code ? `https://chat.whatsapp.com/${code}` : null,
          };
          break;
        }

        case 'GROUP_LEAVE': {
          if (!groupId) {
            throw new Error('groupId is required');
          }
          const cleanGroupId = groupId.includes('@g.us') ? groupId : `${groupId}@g.us`;
          await sock.groupLeave(cleanGroupId);
          data = {
            groupId: cleanGroupId,
            left: true,
          };
          break;
        }

        case 'GROUP_UPDATE_NAME': {
          if (!groupId || !groupName) {
            throw new Error('groupId and groupName are required');
          }
          const cleanGroupId = groupId.includes('@g.us') ? groupId : `${groupId}@g.us`;
          await sock.groupUpdateSubject(cleanGroupId, groupName);
          data = {
            groupId: cleanGroupId,
            groupName,
            updateGroupName: true,
          };
          break;
        }

        case 'GROUP_SET_PICTURE': {
          const picUrl = (req as any).url;
          if (!groupId || !picUrl) {
            throw new Error('groupId and url (or urlFile) are required');
          }
          const cleanGroupId = groupId.includes('@g.us') ? groupId : `${groupId}@g.us`;
          await sock.updateProfilePicture(cleanGroupId, { url: picUrl });
          data = {
            groupId: cleanGroupId,
            setGroupPicture: true,
          };
          break;
        }

        case 'GROUP_UPDATE_SETTINGS': {
          if (!groupId) {
            throw new Error('groupId is required');
          }
          const cleanGroupId = groupId.includes('@g.us') ? groupId : `${groupId}@g.us`;
          if (req.announcement !== undefined) {
            await sock.groupSettingUpdate(cleanGroupId, req.announcement ? 'announcement' : 'not_announcement');
          }
          if (req.locked !== undefined) {
            await sock.groupSettingUpdate(cleanGroupId, req.locked ? 'locked' : 'unlocked');
          }
          data = {
            groupId: cleanGroupId,
            updateGroupSettings: true,
            announcement: req.announcement,
            locked: req.locked,
          };
          break;
        }

        default:
          throw new Error(`Unknown group action: ${action}`);
      }

      await this.pubRedis.publish(
        responseChannel,
        JSON.stringify({
          requestId,
          instanceId,
          success: true,
          data,
        } satisfies GroupRpcResponse)
      );
    } catch (err: any) {
      let errMsg = err instanceof Error ? err.message : String(err);
      if (
        err?.output?.statusCode === 403 ||
        errMsg.includes('403') ||
        errMsg.toLowerCase().includes('forbidden') ||
        errMsg.toLowerCase().includes('admin')
      ) {
        errMsg = 'Bot must be an admin of the group to perform this action';
      }
      this.logger.error({ err, action, groupId }, '[SessionManager] Group RPC operation failed');
      await this.pubRedis.publish(
        responseChannel,
        JSON.stringify({
          requestId,
          instanceId,
          success: false,
          error: errMsg,
        } satisfies GroupRpcResponse)
      );
    }
  }

  /**
   * Handle WhatsApp Message Controls & Pairing Code RPC commands
   */
  private async handleMessageControlRpc(req: MessageControlRpcRequest) {
    const {
      requestId,
      instanceId,
      action,
      phoneNumber,
      chatId,
      idMessage,
      reaction,
      message,
      fromMe,
      participant,
      archive,
      pin,
      time,
    } = req;
    const responseChannel = `instance:rpc:response:${requestId}`;

    let sock = this.sessions.get(instanceId);
    if (!sock) {
      sock = (await this.initSession(instanceId)) || undefined;
    }

    if (!sock) {
      await this.pubRedis.publish(
        responseChannel,
        JSON.stringify({
          requestId,
          instanceId,
          success: false,
          error: `Instance ${instanceId} session is not active or available.`,
        } satisfies MessageControlRpcResponse)
      );
      return;
    }

    try {
      let data: any = null;

      // Helper to normalize JID
      const formatTargetJid = (jid?: string) => {
        if (!jid) return '';
        const trimmed = jid.trim();
        if (trimmed.includes('@g.us') || trimmed.includes('@s.whatsapp.net') || trimmed.includes('@lid')) {
          return trimmed;
        }
        const raw = trimmed.split('@')[0].replace(/\D/g, '');
        const num = raw.startsWith('0') && raw.length === 11 ? `92${raw.substring(1)}` : raw;
        return `${num}@s.whatsapp.net`;
      };

      switch (action) {
        case 'PAIRING_CODE': {
          const inst = await prisma.instance.findUnique({ where: { id: instanceId } });
          if (inst?.status === 'CONNECTED' || sock.authState?.creds?.registered) {
            throw new Error('Instance is already connected and registered on WhatsApp.');
          }

          if (!phoneNumber) {
            throw new Error('phoneNumber is required to generate a pairing code.');
          }

          let cleanNumber = phoneNumber.replace(/\D/g, '');
          if (cleanNumber.startsWith('0') && cleanNumber.length === 11) {
            cleanNumber = `92${cleanNumber.substring(1)}`;
          }

          if (cleanNumber.length < 8) {
            throw new Error('Invalid phone number provided.');
          }

          // Ensure socket connection is open before requesting pairing code
          if ((sock as any).ws?.readyState !== 1) {
            await new Promise<void>((resolve) => {
              const timeout = setTimeout(() => resolve(), 8000);
              const checkInterval = setInterval(() => {
                if ((sock as any).ws?.readyState === 1) {
                  clearInterval(checkInterval);
                  clearTimeout(timeout);
                  resolve();
                }
              }, 250);
            });
          }

          // Request pairing code from WhatsApp
          const rawCode = await sock.requestPairingCode(cleanNumber);
          // Format as standard 8-character with hyphen e.g. ABCD-1234 if 8 alphanumeric
          const code = rawCode?.length === 8 ? `${rawCode.slice(0, 4)}-${rawCode.slice(4)}` : rawCode;

          // Cache in Redis with 120s TTL
          await this.redis.set(`instance:${instanceId}:pairing`, code, 'EX', 120);

          data = {
            pairingCode: code,
            expiresIn: 120,
          };
          break;
        }

        case 'SEND_REACTION': {
          if (!chatId || !idMessage) {
            throw new Error('chatId and idMessage are required to send an emoji reaction.');
          }
          const targetJid = formatTargetJid(chatId);
          const isGroup = targetJid.includes('@g.us');

          let targetId = idMessage;
          const aliasedReact = await this.redis.get(`msg:alias:${idMessage}`);
          if (aliasedReact) {
            targetId = aliasedReact;
          }
          const existingMsg = await prisma.messageLog.findFirst({
            where: { instanceId, OR: [{ messageId: targetId }, { messageId: idMessage }, { id: idMessage }] },
          });
          const isFromMe = fromMe !== undefined ? fromMe : existingMsg ? existingMsg.direction === 'OUTBOUND' : true;
          if (existingMsg?.messageId) {
            targetId = existingMsg.messageId;
          }

          const reactionMessage = {
            react: {
              text: reaction ?? '',
              key: {
                remoteJid: targetJid,
                fromMe: isFromMe,
                id: targetId,
                participant: isGroup && !isFromMe ? participant || existingMsg?.fromJid || undefined : undefined,
              },
            },
          };

          const sent = await sock.sendMessage(targetJid, reactionMessage);
          // Cache reaction msg so getMessage() can serve WhatsApp retry requests
          // Without this, recipient sees "Waiting for this message" permanently
          if (sent?.key?.id && sent?.message) {
            await this.redis.set(`msg:${sent.key.id}`, JSON.stringify(sent.message), 'EX', 86400);
          }
          // Also ensure original message stays cached for retries
          if (targetId) {
            const origCached = await this.redis.get(`msg:${targetId}`);
            if (!origCached && existingMsg?.content) {
              await this.redis.set(`msg:${targetId}`, JSON.stringify({ conversation: existingMsg.content }), 'EX', 86400);
            }
          }
          if(existingMsg){let raw:any={};try{raw=JSON.parse(existingMsg.rawMessage||'{}')}catch{};await prisma.messageLog.update({where:{id:existingMsg.id},data:{rawMessage:JSON.stringify({...raw,_localReaction:reaction??''})}});}
          data = {
            idMessage: sent?.key?.id || `react_${Date.now()}`,
            reaction: reaction ?? '',
          };
          break;
        }

        case 'DELETE_MESSAGE': {
          if (!chatId || !idMessage) {
            throw new Error('chatId and idMessage are required to delete a message.');
          }
          const targetJid = formatTargetJid(chatId);
          const isGroup = targetJid.includes('@g.us');

          let targetId = idMessage;
          const aliasedDel = await this.redis.get(`msg:alias:${idMessage}`);
          if (aliasedDel) {
            targetId = aliasedDel;
          }
          const existingMsg = await prisma.messageLog.findFirst({
            where: { instanceId, OR: [{ messageId: targetId }, { messageId: idMessage }, { id: idMessage }] },
          });
          const isFromMe = fromMe !== undefined ? fromMe : existingMsg ? existingMsg.direction === 'OUTBOUND' : true;
          if (existingMsg?.messageId) {
            targetId = existingMsg.messageId;
          }

          // 🛡️ ANTI-BAN Part 2: Revocation (Delete For Everyone) Safety Margin
          // Real humans do not delete messages within 100ms of sending.
          // Enforce minimum 5s settling window on WhatsApp CDN to avoid bot behavioral anomaly detection.
          const msgTimestamp = existingMsg?.sentAt || existingMsg?.createdAt;
          if (msgTimestamp) {
            const elapsedMs = Date.now() - new Date(msgTimestamp).getTime();
            const minimumSafetyMarginMs = 5000;
            if (elapsedMs < minimumSafetyMarginMs) {
              const waitTime = minimumSafetyMarginMs - elapsedMs;
              console.log(`[AntiBan] Rapid delete throttled. Enforcing human safety margin: waiting ${waitTime}ms`);
              this.logger.info(`[AntiBan] Rapid delete throttled. Enforcing human safety margin: waiting ${waitTime}ms`);
              await sleep(waitTime);
            }
          }

          const sentDel = await sock.sendMessage(targetJid, {
            delete: {
              remoteJid: targetJid,
              fromMe: isFromMe,
              id: targetId,
              participant: isGroup && !isFromMe ? participant || existingMsg?.fromJid || undefined : undefined,
            },
          });
          // Cache delete protocol msg so getMessage() serves retry requests
          if (sentDel?.key?.id && sentDel?.message) {
            await this.redis.set(`msg:${sentDel.key.id}`, JSON.stringify(sentDel.message), 'EX', 86400);
          }
          // Keep original message cached so WhatsApp revoke can be validated
          if (targetId) {
            const origCached = await this.redis.get(`msg:${targetId}`);
            if (!origCached && existingMsg?.content) {
              await this.redis.set(`msg:${targetId}`, JSON.stringify({ conversation: existingMsg.content }), 'EX', 86400);
            }
          }

          if (existingMsg) {
            await prisma.messageLog.update({
              where: { id: existingMsg.id },
              data: { errorMessage: 'REVOKED: Message deleted for everyone' },
            });
          }

          data = {
            result: true,
            idMessage: targetId,
          };
          break;
        }

        case 'EDIT_MESSAGE': {
          if (!chatId || !idMessage || !message) {
            throw new Error('chatId, idMessage, and message text are required to edit a message.');
          }
          const targetJid = formatTargetJid(chatId);

          let targetId = idMessage;
          const aliasedEdit = await this.redis.get(`msg:alias:${idMessage}`);
          if (aliasedEdit) {
            targetId = aliasedEdit;
          }
          const existingMsg = await prisma.messageLog.findFirst({
            where: { instanceId, OR: [{ messageId: targetId }, { messageId: idMessage }, { id: idMessage }] },
          });

          // 15-minute protocol guardrail
          if (existingMsg) {
            const ageMinutes = (Date.now() - existingMsg.createdAt.getTime()) / (1000 * 60);
            if (ageMinutes > 15) {
              throw new Error('Messages older than 15 minutes cannot be edited on WhatsApp.');
            }
          }

          if (existingMsg?.messageId) {
            targetId = existingMsg.messageId;
          }

          const sentEdit = await sock.sendMessage(targetJid, {
            text: message,
            edit: {
              remoteJid: targetJid,
              fromMe: true,
              id: targetId,
            },
          });
          // Cache edit protocol msg so getMessage() serves retry requests
          if (sentEdit?.key?.id && sentEdit?.message) {
            await this.redis.set(`msg:${sentEdit.key.id}`, JSON.stringify(sentEdit.message), 'EX', 86400);
          }
          // Keep original message cached for Signal Protocol retries
          if (targetId) {
            const origCached = await this.redis.get(`msg:${targetId}`);
            if (!origCached && existingMsg?.content) {
              await this.redis.set(`msg:${targetId}`, JSON.stringify({ conversation: existingMsg.content }), 'EX', 86400);
            }
          }

          if (existingMsg) {
            await prisma.messageLog.update({
              where: { id: existingMsg.id },
              data: { content: message },
            });
          }

          data = {
            idMessage: targetId,
            edited: true,
            message,
          };
          break;
        }

        case 'READ_CHAT': {
          if (!chatId) {
            throw new Error('chatId is required to mark chat as read.');
          }
          const targetJid = formatTargetJid(chatId);
          if ((await new DeliveryExperiment(this.redis, instanceId).pendingForReply(targetJid)).length) {
            throw new Error('Delivery is held until reply. Reply or turn off Single tick until reply before sending read receipts.');
          }
          const isGroup = targetJid.includes('@g.us');

          if (idMessage) {
            try {
              if (typeof (sock as any).sendReceipt === 'function') {
                await (sock as any).sendReceipt(targetJid, isGroup ? participant : undefined, [idMessage], 'read');
              } else {
                await sock.readMessages([
                  {
                    remoteJid: targetJid,
                    id: idMessage,
                    participant: isGroup ? participant : undefined,
                    fromMe: false,
                  },
                ]);
              }
            } catch (readErr) {
              this.logger.warn({ readErr, idMessage }, 'Direct read receipt warning, continuing');
            }
            await prisma.messageLog.updateMany({
              where: { instanceId, messageId: idMessage, direction: 'INBOUND' },
              data: { status: 'READ' },
            });
          } else {
            try {
              const lastMsg = await prisma.messageLog.findFirst({
                where: {
                  instanceId,
                  OR: [{ toJid: targetJid }, { fromJid: targetJid }],
                },
                orderBy: { createdAt: 'desc' },
              });

              if (lastMsg && typeof (sock as any).sendReceipt === 'function') {
                await (sock as any).sendReceipt(targetJid, undefined, [lastMsg.messageId], 'read');
              }
            } catch (readErr) {
              this.logger.warn({ readErr, targetJid }, 'Bulk read receipt warning, continuing');
            }

            const targetDigits = targetJid.split('@')[0].replace(/\D/g, '');
            await prisma.messageLog.updateMany({
              where: {
                instanceId,
                direction: 'INBOUND',
                status: { not: 'READ' },
                OR: [
                  { fromJid: targetJid },
                  { fromJid: targetJid.replace('@s.whatsapp.net', '@c.us') },
                  ...(targetDigits ? [{ fromJid: { startsWith: `${targetDigits} ` } }] : []),
                ],
              },
              data: { status: 'READ' },
            });
          }

          data = {
            read: true,
            chatId: targetJid,
          };
          break;
        }

        case 'ARCHIVE_CHAT': {
          if (!chatId) throw new Error('chatId is required for ARCHIVE_CHAT');
          const targetJid = formatTargetJid(chatId);
          const isArchive = archive !== undefined ? Boolean(archive) : true;
          if (!sock.authState?.creds?.myAppStateKeyId) {
            throw new Error('WhatsApp App State key is not yet present on this session. Mobile device has not synchronized App State encryption keys with linked client. Please wait for sync or re-link.');
          }
          await sock.chatModify({ archive: isArchive } as any, targetJid);
          data = { success: true, isArchive, chatId: targetJid };
          break;
        }

        case 'PIN_CHAT': {
          if (!chatId) throw new Error('chatId is required for PIN_CHAT');
          const targetJid = formatTargetJid(chatId);
          const isPin = pin !== undefined ? Boolean(pin) : true;
          if (!sock.authState?.creds?.myAppStateKeyId) {
            throw new Error('WhatsApp App State key is not yet present on this session. Mobile device has not synchronized App State encryption keys with linked client. Please wait for sync or re-link.');
          }
          await sock.chatModify({ pin: isPin } as any, targetJid);
          data = { success: true, isPin, chatId: targetJid };
          break;
        }

        case 'MUTE_CHAT': {
          if (!chatId) throw new Error('chatId is required for MUTE_CHAT');
          const targetJid = formatTargetJid(chatId);
          const muteVal = (time === null || time === 0) ? null : (time ?? 8 * 60 * 60 * 1000);
          if (!sock.authState?.creds?.myAppStateKeyId) {
            throw new Error('WhatsApp App State key is not yet present on this session. Mobile device has not synchronized App State encryption keys with linked client. Please wait for sync or re-link.');
          }
          await sock.chatModify({ mute: muteVal } as any, targetJid);
          data = { success: true, isMute: muteVal !== null, chatId: targetJid };
          break;
        }

        case 'CLEAR_CHAT': {
          if (!chatId) throw new Error('chatId is required for CLEAR_CHAT');
          const targetJid = formatTargetJid(chatId);
          if (!sock.authState?.creds?.myAppStateKeyId) {
            throw new Error('WhatsApp App State key is not yet present on this session. Mobile device has not synchronized App State encryption keys with linked client. Please wait for sync or re-link.');
          }
          await sock.chatModify({ clear: true } as any, targetJid);
          data = { success: true, clearChat: true, message: 'Chat cleared successfully', chatId: targetJid };
          break;
        }

        case 'DELETE_CHAT': {
          if (!chatId) throw new Error('chatId is required for DELETE_CHAT');
          const targetJid = formatTargetJid(chatId);
          if (!sock.authState?.creds?.myAppStateKeyId) {
            throw new Error('WhatsApp App State key is not yet present on this session. Mobile device has not synchronized App State encryption keys with linked client. Please wait for sync or re-link.');
          }
          await sock.chatModify({ delete: true } as any, targetJid);
          data = { success: true, deleteChat: true, message: 'Chat deleted successfully', chatId: targetJid };
          break;
        }

        case 'SYNC_APP_STATE' as any: {
          const collections = ['regular', 'regular_high', 'regular_low', 'critical_block', 'critical_unblock_low'] as const;
          const sentIds: string[] = [];
          for (const col of collections) {
            try {
              const msgId = await (sock as any).sendPeerDataOperationMessage({
                peerDataOperationRequestType: proto.Message.PeerDataOperationRequestType.COMPANION_SYNCD_SNAPSHOT_FATAL_RECOVERY,
                syncdCollectionFatalRecoveryRequest: {
                  collectionName: col,
                  timestamp: Date.now(),
                },
              });
              sentIds.push(msgId);
            } catch (err: any) {
              this.logger.warn({ err: err.message, col }, 'Failed to send PDO recovery for collection');
            }
          }
          data = {
            success: true,
            sentRequests: sentIds.length,
            myAppStateKeyId: sock.authState?.creds?.myAppStateKeyId || null,
          };
          break;
        }

        case 'SEND_TYPING': {
          if (!chatId) throw new Error('chatId is required for SEND_TYPING');
          const targetJid = formatTargetJid(chatId);
          const presenceState = (req as any).presence || 'composing';
          await sock.sendPresenceUpdate(presenceState, targetJid);
          data = { success: true, sendTyping: true, presence: presenceState, chatId: targetJid };
          break;
        }

        case 'STOP_TYPING': {
          if (!chatId) throw new Error('chatId is required for STOP_TYPING');
          const targetJid = formatTargetJid(chatId);
          await sock.sendPresenceUpdate('paused', targetJid);
          data = { success: true, stopTyping: true, chatId: targetJid };
          break;
        }

        case 'SET_DISAPPEARING': {
          if (!chatId) throw new Error('chatId is required for SET_DISAPPEARING');
          const targetJid = formatTargetJid(chatId);
          const ephemeralExpiration = (req as any).ephemeralExpiration !== undefined ? Number((req as any).ephemeralExpiration) : 0;
          await sock.sendMessage(targetJid, { disappearingMessagesInChat: ephemeralExpiration });
          data = { success: true, setDisappearingChatMessages: true, ephemeralExpiration, chatId: targetJid };
          break;
        }

        case 'FORWARD_MESSAGES': {
          if (!chatId) throw new Error('chatId is required for FORWARD_MESSAGES');
          const targetJid = formatTargetJid(chatId);
          const msgIds = (req as any).messages || (idMessage ? [idMessage] : []);
          if (!Array.isArray(msgIds) || msgIds.length === 0) {
            throw new Error('messages array is required for FORWARD_MESSAGES');
          }

          const forwardedResults = [];
          for (const msgId of msgIds) {
            try {
              const log = await prisma.messageLog.findFirst({
                where: {
                  instanceId: req.instanceId,
                  OR: [{ id: String(msgId) }, { messageId: String(msgId) }],
                },
              });

              if (!log) {
                forwardedResults.push({ idMessage: String(msgId), status: 'failed', error: 'Message not found in instance history' });
                continue;
              }

              let msgContent: any = null;
              if (log.rawMessage) {
                try {
                  msgContent = JSON.parse(log.rawMessage);
                } catch (_) {}
              }

              if (!msgContent && log.content) {
                msgContent = { conversation: log.content };
              }

              if (!msgContent) {
                forwardedResults.push({ idMessage: String(msgId), status: 'failed', error: 'Cannot reconstruct message content' });
                continue;
              }

              const fromJid = log.direction === 'INBOUND' ? String(log.fromJid || '').split(' ')[0] : log.toJid;
              const sent = await sock.sendMessage(targetJid, {
                forward: {
                  key: {
                    remoteJid: fromJid,
                    id: log.messageId,
                    fromMe: log.direction === 'OUTBOUND',
                  },
                  message: msgContent,
                },
              });

              const newMsgId = sent?.key?.id || `fwd-${Date.now()}`;
              await prisma.messageLog.create({
                data: {
                  instanceId: req.instanceId,
                  messageId: newMsgId,
                  toJid: targetJid,
                  direction: 'OUTBOUND',
                  type: log.type,
                  status: 'SENT',
                  content: log.content,
                  mediaUrl: log.mediaUrl,
                  rawMessage: sent?.message ? JSON.stringify(sent.message) : log.rawMessage,
                },
              }).catch(() => null);

              forwardedResults.push({ idMessage: newMsgId, status: 'sent', originalMessageId: String(msgId) });
            } catch (fwdErr: any) {
              forwardedResults.push({ idMessage: String(msgId), status: 'failed', error: fwdErr.message || 'Forward failed' });
            }
          }

          data = { messages: forwardedResults };
          break;
        }

        default:
          throw new Error(`Unknown message control action: ${action}`);
      }

      await this.pubRedis.publish(
        responseChannel,
        JSON.stringify({
          requestId,
          instanceId,
          success: true,
          data,
        } satisfies MessageControlRpcResponse)
      );
    } catch (err: any) {
      const errMsg = err instanceof Error ? err.message : String(err);
      this.logger.error({ err, action, chatId, idMessage }, '[SessionManager] Message control RPC failed');
      await this.pubRedis.publish(
        responseChannel,
        JSON.stringify({
          requestId,
          instanceId,
          success: false,
          error: errMsg,
        } satisfies MessageControlRpcResponse)
      );
    }
  }

  private async handleProfileRpc(req: ProfileRpcRequest) {
    const { requestId, instanceId, action, url, status, chatId } = req;
    const responseChannel = `instance:rpc:response:${requestId}`;

    let sock = this.sessions.get(instanceId);
    if (!sock) {
      sock = (await this.initSession(instanceId)) || undefined;
    }

    if (!sock) {
      await this.pubRedis.publish(
        responseChannel,
        JSON.stringify({
          requestId,
          instanceId,
          success: false,
          error: `Instance ${instanceId} session is not active or available.`,
        } satisfies ProfileRpcResponse)
      );
      return;
    }

    try {
      let data: any = null;

      switch (action) {
        case 'SET_PROFILE_PICTURE': {
          if (!url) throw new Error('url parameter is required');
          const userJid = sock.user?.id ? sock.user.id.split(':')[0] + '@s.whatsapp.net' : null;
          if (!userJid) throw new Error('Socket user JID not found');

          await sock.updateProfilePicture(userJid, { url });
          data = { success: true, message: 'Profile picture updated successfully' };
          break;
        }

        case 'SET_PROFILE_STATUS': {
          if (!status) throw new Error('status parameter is required');
          await sock.updateProfileStatus(status);
          data = { success: true, message: 'Profile status updated successfully' };
          break;
        }

        case 'GET_CONTACT_INFO': {
          if (!chatId) throw new Error('chatId parameter is required');
          const trimmed = chatId.trim();
          let cleanNumber = trimmed.split('@')[0].replace(/\D/g, '');
          if (cleanNumber.startsWith('0') && cleanNumber.length === 11) {
            cleanNumber = `92${cleanNumber.substring(1)}`;
          }
          const targetJid = trimmed.endsWith('@g.us') ? trimmed : `${cleanNumber}@s.whatsapp.net`;

          let avatarUrl: string | null = null;
          try {
            avatarUrl = (await sock.profilePictureUrl(targetJid, 'image')) ?? null;
          } catch {
            avatarUrl = null;
          }

          let statusText: string | null = null;
          let statusSetAt: string | null = null;
          try {
            const statusData: any = await sock.fetchStatus(targetJid);
            if (statusData) {
              statusText = typeof statusData === 'string' ? statusData : (statusData.status ?? null);
              if (typeof statusData !== 'string' && statusData.setAt) {
                statusSetAt = new Date(statusData.setAt).toISOString();
              }
            }
          } catch {
            statusText = null;
          }

          let exists = false;
          let contactName: string | null = null;
          if (targetJid.endsWith('@g.us')) {
            try {
              const metadata = await sock.groupMetadata(targetJid);
              exists = true;
              contactName = metadata.subject || null;
            } catch {
              exists = false;
            }
          } else {
            try {
              const results = await sock.onWhatsApp(cleanNumber);
              if (results && results.length > 0 && results[0].exists) {
                exists = true;
                const resolvedJid = results[0].jid || targetJid;
                contactName =
                  (await this.redis.get(`contact:name:${instanceId}:${jidNormalizedUser(resolvedJid)}`)) ||
                  (await this.redis.get(`contact:name:${instanceId}:${jidNormalizedUser(targetJid)}`));
              }
            } catch {
              exists = false;
            }
          }

          data = {
            chatId: targetJid,
            exists,
            name: contactName,
            avatar: avatarUrl,
            about: statusText,
            aboutSetAt: statusSetAt,
          };
          break;
        }

        case 'GET_AVATAR': {
          if (!chatId) throw new Error('chatId parameter is required');
          const trimmed = chatId.trim();
          let cleanNumber = trimmed.split('@')[0].replace(/\D/g, '');
          if (cleanNumber.startsWith('0') && cleanNumber.length === 11) {
            cleanNumber = `92${cleanNumber.substring(1)}`;
          }
          const originalJid = /@(g\.us|lid|s\.whatsapp\.net|newsletter)$/.test(trimmed)
            ? trimmed.replace(/:\d+@/, '@')
            : `${cleanNumber}@s.whatsapp.net`;

          // 1. Channel / Newsletter Handling
          if (originalJid.endsWith('@newsletter')) {
            const cachedIdentity = await prisma.contactIdentity.findUnique({ where: { instanceId_jid: { instanceId, jid: originalJid } } });
            let newsletterName = (await this.redis.get(`contact:name:${instanceId}:${originalJid}`)) || cachedIdentity?.displayName || null;
            let avatarUrl = cachedIdentity?.avatarUrl && cachedIdentity.avatarFetchedAt && cachedIdentity.avatarFetchedAt.getTime() + 6 * 60 * 60 * 1000 > Date.now() ? cachedIdentity.avatarUrl : '';
            if (!avatarUrl && typeof (sock as any).newsletterMetadata === 'function') {
              try {
                const meta = await (sock as any).newsletterMetadata('jid', originalJid);
                if (meta) {
                  newsletterName = meta.name || meta.thread_metadata?.name?.text || newsletterName || null;
                  avatarUrl = meta.picture || meta.thread_metadata?.picture?.direct_path || '';
                  if (newsletterName) {
                    await this.redis.set(`contact:name:${instanceId}:${originalJid}`, newsletterName);
                  }
                }
              } catch (e) {
                this.logger.debug({ err: e, originalJid }, 'Failed to fetch newsletter metadata');
              }
            }
            await prisma.contactIdentity.upsert({
              where: { instanceId_jid: { instanceId, jid: originalJid } },
              create: { instanceId, jid: originalJid, displayName: newsletterName, avatarUrl: avatarUrl || null, avatarFetchedAt: new Date(), avatarExpiresAt: new Date(Date.now() + 6 * 60 * 60 * 1000) },
              update: { displayName: newsletterName, avatarUrl: avatarUrl || null, avatarFetchedAt: new Date(), avatarExpiresAt: new Date(Date.now() + 6 * 60 * 60 * 1000) },
            });
            data = {
              chatId: originalJid,
              urlAvatar: avatarUrl,
              name: newsletterName || 'WhatsApp Channel',
              phone: '',
            };
            break;
          }

          // 2. Group Handling
          if (originalJid.endsWith('@g.us')) {
            const cachedIdentity = await prisma.contactIdentity.findUnique({ where: { instanceId_jid: { instanceId, jid: originalJid } } });
            let groupName = (await this.redis.get(`contact:name:${instanceId}:${originalJid}`)) || cachedIdentity?.displayName || null;
            let avatarUrl = cachedIdentity?.avatarUrl && cachedIdentity.avatarFetchedAt && cachedIdentity.avatarFetchedAt.getTime() + 6 * 60 * 60 * 1000 > Date.now() ? cachedIdentity.avatarUrl : '';
            if (!groupName && typeof (sock as any).groupMetadata === 'function') {
              try {
                const meta = await (sock as any).groupMetadata(originalJid);
                groupName = meta?.subject || null;
                if (groupName) {
                  await this.redis.set(`contact:name:${instanceId}:${originalJid}`, groupName);
                }
              } catch {}
            }
            if (!avatarUrl) {
              try {
                avatarUrl = (await sock.profilePictureUrl(originalJid, 'image')) || '';
              } catch {}
            }
            await prisma.contactIdentity.upsert({
              where: { instanceId_jid: { instanceId, jid: originalJid } },
              create: { instanceId, jid: originalJid, displayName: groupName, avatarUrl: avatarUrl || null, avatarFetchedAt: new Date(), avatarExpiresAt: new Date(Date.now() + 6 * 60 * 60 * 1000) },
              update: { displayName: groupName, avatarUrl: avatarUrl || null, avatarFetchedAt: new Date(), avatarExpiresAt: new Date(Date.now() + 6 * 60 * 60 * 1000) },
            });
            data = {
              chatId: originalJid,
              urlAvatar: avatarUrl,
              name: groupName || 'WhatsApp Group',
              phone: '',
            };
            break;
          }

          // 3. User / LID Handling
          let mappedPhone = originalJid.endsWith('@lid')
            ? await this.redis.get(`map:lid_to_pn:${originalJid}`)
            : null;

          const persistedIdentity = await prisma.contactIdentity.findFirst({
            where: {
              instanceId,
              OR: [{ jid: originalJid }, { lid: originalJid }, { phoneJid: originalJid }],
            },
            orderBy: { updatedAt: 'desc' },
          });
          if (!mappedPhone && persistedIdentity?.phoneJid) {
            mappedPhone = persistedIdentity.phoneJid;
            await this.redis.set(`map:lid_to_pn:${originalJid}`, mappedPhone);
          }

          if (!mappedPhone && originalJid.endsWith('@lid') && typeof (sock as any)?.signalRepository?.lidToJid === 'function') {
            try {
              const resolved = await (sock as any).signalRepository.lidToJid(originalJid);
              if (resolved && !String(resolved).endsWith('@lid')) {
                mappedPhone = jidNormalizedUser(String(resolved));
                await this.redis.set(`map:lid_to_pn:${originalJid}`, mappedPhone);
                await this.redis.set(`map:pn_to_lid:${mappedPhone}`, originalJid);
              }
            } catch {}
          }

          if (!mappedPhone && originalJid.endsWith('@lid')) {
            const dbContact = await prisma.contact.findFirst({
              where: {
                instanceId,
                phone: { not: originalJid.split('@')[0] },
                conversations: { some: { chatJid: originalJid } },
              },
            });
            if (dbContact?.phone) {
              const digits = dbContact.phone.replace(/\D/g, '');
              const norm = digits.startsWith('0') && digits.length === 11 ? `92${digits.slice(1)}` : digits;
              if (norm) {
                mappedPhone = `${norm}@s.whatsapp.net`;
                await this.redis.set(`map:lid_to_pn:${originalJid}`, mappedPhone);
                await this.redis.set(`map:pn_to_lid:${mappedPhone}`, originalJid);
              }
            }
          }

          const targetJid = mappedPhone ? jidNormalizedUser(mappedPhone) : originalJid;
          let avatarUrl = '';
          const avatarFreshUntil = persistedIdentity?.avatarFetchedAt
            ? persistedIdentity.avatarFetchedAt.getTime() + 6 * 60 * 60 * 1000
            : 0;
          if (persistedIdentity?.avatarUrl && avatarFreshUntil > Date.now()) {
            avatarUrl = persistedIdentity.avatarUrl;
          } else {
            try {
              avatarUrl = (await sock.profilePictureUrl(targetJid, 'image')) || '';
            } catch {
              avatarUrl = '';
            }
          }
          let contactName =
            (await this.redis.get(`contact:name:${instanceId}:${originalJid}`)) ||
            (targetJid !== originalJid
              ? await this.redis.get(`contact:name:${instanceId}:${targetJid}`)
              : null) ||
            persistedIdentity?.displayName ||
            '';

          if (!contactName) {
            const dbC = await prisma.contact.findFirst({
              where: { instanceId, OR: [{ phone: targetJid.split('@')[0] }, { phone: originalJid.split('@')[0] }] },
            });
            if (dbC?.name) {
              contactName = dbC.name;
              await this.redis.set(`contact:name:${instanceId}:${originalJid}`, contactName);
            }
          }

          const identityData = {
            lid: originalJid.endsWith('@lid') ? originalJid : persistedIdentity?.lid || null,
            phoneJid: targetJid.endsWith('@s.whatsapp.net') ? targetJid : persistedIdentity?.phoneJid || null,
            displayName: contactName || persistedIdentity?.displayName || null,
            avatarUrl: avatarUrl || null,
            avatarFetchedAt: new Date(),
            avatarExpiresAt: new Date(Date.now() + 6 * 60 * 60 * 1000),
          };
          await prisma.contactIdentity.upsert({
            where: { instanceId_jid: { instanceId, jid: originalJid } },
            create: { instanceId, jid: originalJid, ...identityData },
            update: identityData,
          });

          data = {
            chatId: originalJid,
            urlAvatar: avatarUrl,
            name: contactName,
            phone: mappedPhone || (originalJid.endsWith('@s.whatsapp.net') ? originalJid.split('@')[0] : ''),
          };
          break;
        }

        default:
          throw new Error(`Unknown profile RPC action: ${action}`);
      }

      await this.pubRedis.publish(
        responseChannel,
        JSON.stringify({
          requestId,
          instanceId,
          success: true,
          data,
        } satisfies ProfileRpcResponse)
      );
    } catch (err: any) {
      const errMsg = err instanceof Error ? err.message : String(err);
      this.logger.error({ err, action, instanceId }, '[SessionManager] Profile RPC failed');
      await this.pubRedis.publish(
        responseChannel,
        JSON.stringify({
          requestId,
          instanceId,
          success: false,
          error: errMsg,
        } satisfies ProfileRpcResponse)
      );
    }
  }
}
