import { Worker, Job } from 'bullmq';
import { OutboundMessageJob } from '@gareen/shared';
import { prisma } from '@gareen/database';
import { jidNormalizedUser } from '@whiskeysockets/baileys';
import { SessionManager } from '../sessions/session-manager.js';
import { config } from '../config/index.js';
import { transcodeAudioToOpusPtt } from '../utils/audio-transcoder.js';
import { transcodeSticker } from '../utils/sticker-transcoder.js';
import {
  buildQuickReplyButtons,
  buildCtaButtons,
  buildSectionedList,
} from '../utils/interactive-builder.js';
import { dispatchIntegrationEvent } from '../services/integration-dispatcher.js';
import { processMetaCloudJob } from '../services/meta-cloud-adapter.js';
import { dispatchFallbacks } from '../services/fallback-dispatcher.js';
import { DeliveryExperiment } from '../services/delivery-experiment.js';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const instanceTails = new Map<string, Promise<void>>();

async function runForInstance<T>(instanceId: string, task: () => Promise<T>): Promise<T> {
  const previous = instanceTails.get(instanceId) || Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  instanceTails.set(instanceId, current);
  await previous;
  try {
    return await task();
  } finally {
    release();
    if (instanceTails.get(instanceId) === current) instanceTails.delete(instanceId);
  }
}

function formatJid(recipient: string): string {
  if (recipient.includes('@g.us') || recipient.includes('@lid')) {
    return recipient;
  }
  const cleanNumber = recipient.split('@')[0].replace(/\D/g, '');
  if (cleanNumber.startsWith('0') && cleanNumber.length === 11) {
    return `92${cleanNumber.substring(1)}@s.whatsapp.net`;
  }
  return `${cleanNumber}@s.whatsapp.net`;
}

export function startOutboundWorker(): Worker<OutboundMessageJob> {
  const sessionManager = SessionManager.getInstance();

  const worker = new Worker<OutboundMessageJob>(
    'outbound-messages',
    async (job: Job<OutboundMessageJob>) => {
      return runForInstance(job.data.instanceId, async () => {
      const {
        instanceId,
        to,
        type,
        content,
        mediaUrl,
        mediaBase64,
        caption,
        fileName,
        mimetype,
        ptt,
        mediaId: jobMediaId,
        messageId,
      } = job.data;

      const owner = await prisma.instance.findUnique({ where: { id: instanceId }, select: { userId: true } });
      if (owner) {
        const membership = await prisma.agencyCustomer.findFirst({ where: { userId: owner.userId }, orderBy: { createdAt: 'asc' } });
        if (membership) {
          if (!membership.isActive) throw new Error('Reseller subaccount is disabled');
          const periodStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
          const usage = await prisma.messageLog.count({ where: { instance: { userId: owner.userId }, direction: 'OUTBOUND', createdAt: { gte: periodStart } } });
          if (usage >= membership.monthlyMessageQuota) {
            await sessionManager.emitOperationalEvent(instanceId, 'plan.warning', { instanceId, code: 'MONTHLY_MESSAGE_QUOTA_EXCEEDED', usage, quota: membership.monthlyMessageQuota, timestamp: new Date().toISOString() }, messageId);
            throw new Error('Monthly reseller message quota exceeded');
          }
        }
      }

      // Official Meta Cloud instances share the same queue and delivery lifecycle.
      try {
        if (await processMetaCloudJob(job.data)) return;
      } catch (error) {
        if (job.attemptsMade + 1 >= Number(job.opts.attempts || 1)) {
          try { await dispatchFallbacks(job.data, error instanceof Error ? error.message : String(error)); } catch { /* Fallback must not hide the original failure. */ }
        }
        throw error;
      }

      // 🛡️ ANTI-BAN: Check 60-Second Quarantine / Warm-up Gate
      const redis = sessionManager.getRedis();
      const pauseStartedAt = Date.now();
      while (await redis.exists(`queue:paused:${instanceId}`)) {
        if (Date.now() - pauseStartedAt > 86_400_000) {
          throw new Error('Instance queue remained paused for more than 24 hours');
        }
        await sleep(1000);
      }
      const isWarmingUp = await redis.get(`instance:warmup:${instanceId}`);
      if (isWarmingUp) {
        const ttl = await redis.ttl(`instance:warmup:${instanceId}`);
        if (ttl > 0) {
          console.log(`[AntiBan] Job delayed. Instance ${instanceId} is warming up. Remaining: ${ttl}s`);
          // Do not fail job; wait safely until quarantine ends before dispatching
          await sleep((ttl + 2) * 1000);
        }
      }

      // 1. Randomized jitter delay (3000ms - 6000ms for interactive, 2000ms - 4000ms for regular)
      const isInteractive = type === 'BUTTON' || type === 'TEMPLATE';
      const minJitter = isInteractive ? 3000 : (config.jitter.minMs || 2000);
      const maxJitter = isInteractive ? 6000 : (config.jitter.maxMs || 4000);
      const jitterDelay = Math.floor(Math.random() * (maxJitter - minJitter + 1)) + minJitter;

      await sleep(jitterDelay);

      // 2. Fetch or restore active socket session
      let sock = sessionManager.getSession(instanceId);
      if (!sock) {
        sock = (await sessionManager.initSession(instanceId)) || undefined;
      }

      if (!sock) {
        throw new Error(`Instance session ${instanceId} is unavailable or disconnected.`);
      }

      // 1. Destination JID: Always strictly maintain standard @s.whatsapp.net for 1-on-1 chats
      // (Rewriting to @lid breaks mobile E2EE Signal session synchronization)
      const jid = formatJid(to);

      // 🛡️ E2EE Session Pre-Key Assertion
      // Ensures Baileys verifies Signal session validity and retrieves fresh pre-keys if needed
      try {
        if (typeof (sock as any).assertSessions === 'function') {
          await (sock as any).assertSessions([jid], false);
        }
      } catch {
        // Assertion is opportunistic, continue
      }

      try {
        await prisma.messageLog.updateMany({
          where: { messageId },
          data: { status: 'PROCESSING', attempts: { increment: 1 } },
        });

        // 🛡️ ANTI-BAN Step 5: Presence Normalization (Contextual Presence Lifecycle)
        // Never broadcast static 'available' (online). Real humans only show typing/recording right before sending.
        const isVoice = type === 'VOICE' || Boolean(ptt);
        const stillWarming = await redis.get(`instance:warmup:${instanceId}`);

        if (!stillWarming) {
          try {
            if (isVoice) {
              // Voice PTT: 'recording' with 2000ms - 4000ms randomized human delay
              await sock.sendPresenceUpdate('recording', jid);
              const recordingDelay = Math.floor(Math.random() * (4000 - 2000 + 1)) + 2000;
              await sleep(recordingDelay);
            } else {
              // Text / Interactive / Media: 'composing' with 1500ms - 2500ms randomized human delay
              await sock.sendPresenceUpdate('composing', jid);
              const typingDelay = Math.floor(Math.random() * (2500 - 1500 + 1)) + 1500;
              await sleep(typingDelay);
            }
          } catch {
            // Presence failures should not abort message delivery
          }
        }

        const deliveryExperiment = new DeliveryExperiment(redis, instanceId);
        const heldBeforeReply = await deliveryExperiment.pendingForReply(jid);

        // 3. Dispatch based on payload type
        let sentMsg: any = undefined;

        if (job.data.metadata?.isStatus) {
          const statusJidList = ((job.data.metadata.statusJidList as string[]) || []).map(formatJid);
          const statusOptions = { statusJidList } as any;
          if (type === 'IMAGE' && mediaUrl) sentMsg = await sock.sendMessage('status@broadcast', { image: { url: mediaUrl }, caption: caption || content || '' }, statusOptions);
          else if (type === 'VIDEO' && mediaUrl) sentMsg = await sock.sendMessage('status@broadcast', { video: { url: mediaUrl }, caption: caption || content || '' }, statusOptions);
          else if ((type === 'VOICE' || type === 'AUDIO') && mediaUrl) sentMsg = await sock.sendMessage('status@broadcast', { audio: { url: mediaUrl }, mimetype: mimetype || 'audio/mpeg', ptt: true } as any, statusOptions);
          else {
            const color = String(job.data.metadata.backgroundColor || '').replace('#', '');
            const backgroundColor = color ? Number.parseInt(color.length === 6 ? `ff${color}` : color, 16) : undefined;
            sentMsg = await sock.sendMessage('status@broadcast', { text: content, ...(backgroundColor ? { backgroundColor } : {}), ...(job.data.metadata.font != null ? { font: Number(job.data.metadata.font) } : {}) } as any, statusOptions);
          }
        } else if (job.data.metadata?.forwardMessageId) {
          const sourceId = String(job.data.metadata.forwardMessageId);
          const source = await prisma.messageLog.findFirst({ where: { instanceId, OR: [{ id: sourceId }, { messageId: sourceId }] } });
          if (!source?.rawMessage) throw new Error('Source message is unavailable for forwarding');
          const original = JSON.parse(source.rawMessage);
          const forwarded = { ...original, contextInfo: { ...(original.contextInfo || {}), isForwarded: true, forwardingScore: Number(original.contextInfo?.forwardingScore || 0) + 1 } };
          const forwardedId = sock.generateMessageTag();
          await sock.relayMessage(jid, forwarded, { messageId: forwardedId });
          sentMsg = { key: { id: forwardedId }, message: forwarded };
        } else if (jobMediaId) {
          // A. Broadcast using pre-uploaded WhatsApp CDN pointer (mediaId)
          const cachedPointer = await redis.get(`wa:media:${jobMediaId}`);
          if (!cachedPointer) {
            throw new Error(`Pre-uploaded media with ID "${jobMediaId}" not found in cache or expired.`);
          }
          const cachedMedia = JSON.parse(cachedPointer);
          if (cachedMedia.instanceId && cachedMedia.instanceId !== instanceId) {
            throw new Error('Pre-uploaded media belongs to a different instance.');
          }
          const mediaMsg = cachedMedia.preparedMessage || cachedMedia;
          if (caption) {
            if (mediaMsg.imageMessage) mediaMsg.imageMessage.caption = caption;
            if (mediaMsg.videoMessage) mediaMsg.videoMessage.caption = caption;
            if (mediaMsg.documentMessage) mediaMsg.documentMessage.caption = caption;
          }
          sentMsg = await sock.relayMessage(jid, mediaMsg, { messageId: sock.generateMessageTag() });
        } else if (type === 'STICKER') {
          if (!mediaBase64 && !mediaUrl) throw new Error('Sticker media is required');
          const sticker = await transcodeSticker(mediaBase64 ? Buffer.from(mediaBase64, 'base64') : mediaUrl!);
          sentMsg = await sock.sendMessage(jid, { sticker, mimetype: 'image/webp' });
          if (!sentMsg?.message?.stickerMessage) throw new Error('Sticker send did not produce stickerMessage');
        } else if (type === 'VOICE' || ptt) {
          // B. Push-To-Talk (PTT) Voice Note (WhatsApp-compliant OGG Opus)
          const sourceAudio = mediaBase64 ? Buffer.from(mediaBase64, 'base64') : (mediaUrl || content);
          const transcoded = await transcodeAudioToOpusPtt(sourceAudio);

          sentMsg = await sock.sendMessage(jid, {
            audio: transcoded.buffer,
            mimetype: 'audio/ogg; codecs=opus',
            ptt: true,
            waveform: Buffer.from(transcoded.waveform),
          } as any);
        } else if (type === 'IMAGE' && mediaUrl) {
          // C. Image
          sentMsg = await sock.sendMessage(jid, {
            image: { url: mediaUrl },
            caption: caption || content || '',
          });
        } else if (type === 'VIDEO' && mediaUrl) {
          // D. Video
          sentMsg = await sock.sendMessage(jid, {
            video: { url: mediaUrl },
            caption: caption || content || '',
          });
        } else if (type === 'AUDIO' && mediaUrl) {
          // E. Standard Audio
          sentMsg = await sock.sendMessage(jid, {
            audio: { url: mediaUrl },
            mimetype: mimetype || 'audio/mp4',
          });
        } else if (type === 'DOCUMENT' && mediaUrl) {
          // F. Document / PDF
          sentMsg = await sock.sendMessage(jid, {
            document: { url: mediaUrl },
            fileName: fileName || 'document.pdf',
            mimetype: mimetype || 'application/pdf',
            caption: caption || '',
          });
        } else if (type === 'POLL') {
          // G1. WhatsApp Polls
          const rawPoll = job.data.pollData || job.data.payload || (job.data as any);
          const name = rawPoll.name || rawPoll.message || job.data.content || 'Poll';
          const rawValues = rawPoll.values || rawPoll.options || rawPoll.pollOptions || ['Option 1', 'Option 2'];
          const values = rawValues.map((opt: any) => (typeof opt === 'string' ? opt : (opt.optionName || String(opt))));
          const selectableCount = rawPoll.selectableCount !== undefined ? rawPoll.selectableCount : (rawPoll.multipleAnswers ? 0 : 1);

          sentMsg = await sock.sendMessage(jid, {
            poll: {
              name,
              values,
              selectableCount,
            },
          });
        } else if (type === 'LOCATION') {
          // G2. WhatsApp Location Pin
          const loc = job.data.locationData || job.data.payload || (job.data as any);
          const degreesLatitude = Number(loc.degreesLatitude ?? loc.latitude ?? 0);
          const degreesLongitude = Number(loc.degreesLongitude ?? loc.longitude ?? 0);
          const name = loc.name || loc.nameLocation || undefined;
          const address = loc.address || undefined;

          sentMsg = await sock.sendMessage(jid, {
            location: {
              degreesLatitude,
              degreesLongitude,
              name,
              address,
            },
          });
        } else if (type === 'CONTACT') {
          // G3. WhatsApp Contact / vCard 3.0
          const c = job.data.contactData || job.data.payload?.contact || job.data.payload || (job.data as any).contact || (job.data as any);
          const phoneContact = String(c.phoneContact || c.phone || '').trim();
          const cleanPhone = phoneContact.replace(/\D/g, '');
          const firstName = c.firstName || c.name || 'Contact';
          const lastName = c.lastName || '';
          const company = c.company || '';
          const fullName = `${firstName} ${lastName}`.trim();

          // RFC 2426 compliant vCard 3.0 string
          const vcard =
            'BEGIN:VCARD\n' +
            'VERSION:3.0\n' +
            `FN:${fullName}\n` +
            (company ? `ORG:${company};\n` : '') +
            `TEL;type=CELL;type=VOICE;waid=${cleanPhone}:+${cleanPhone}\n` +
            'END:VCARD';

          sentMsg = await sock.sendMessage(jid, {
            contacts: {
              displayName: fullName,
              contacts: [{ vcard }],
            },
          });
        } else if (type === 'PRODUCT') {
          const product = (job.data.metadata?.product || {}) as Record<string, any>;
          sentMsg = await sock.sendMessage(jid, {
            product: {
              productImage: product.imageUrl ? { url: product.imageUrl } : undefined,
              productId: product.retailerId || product.id,
              title: product.title || content || 'Product',
              description: product.description || '',
              currencyCode: product.currencyCode || 'USD',
              priceAmount1000: Number(product.priceAmount1000 || 0),
              retailerId: product.retailerId || product.id,
              url: product.productUrl || undefined,
            },
            businessOwnerJid: jidNormalizedUser(sock.user?.id),
          } as any);
        } else if (type === 'PRODUCT_LIST') {
          const products = ((job.data.metadata?.products || []) as Array<Record<string, any>>).map((product) => ({
            productId: product.retailerId || product.id,
          }));
          sentMsg = await sock.sendMessage(jid, {
            productList: {
              title: String(job.data.metadata?.header || 'Products'),
              description: content || 'Browse our products',
              products,
              businessOwnerJid: jidNormalizedUser(sock.user?.id),
            },
          } as any);
        } else if (type === 'BUTTON' || type === 'TEMPLATE') {
          // G. Interactive Buttons, CTA Actions, or Sectioned List Menus
          const { interactiveType, interactiveData } = job.data;
          const userJid = jidNormalizedUser(sock.user?.id);
          let waMessage: any;

          if (interactiveType === 'BUTTONS') {
            waMessage = await buildQuickReplyButtons(
              jid,
              userJid,
              interactiveData?.body || content,
              interactiveData?.footer,
              interactiveData?.header,
              interactiveData?.buttons
            );
          } else if (interactiveType === 'CTA') {
            waMessage = await buildCtaButtons(
              jid,
              userJid,
              interactiveData?.body || content,
              interactiveData?.footer,
              interactiveData?.header,
              interactiveData?.actions
            );
          } else if (interactiveType === 'LIST') {
            waMessage = await buildSectionedList(
              jid,
              userJid,
              interactiveData?.header || interactiveData?.title || 'Menu',
              interactiveData?.body || content,
              interactiveData?.footer,
              interactiveData?.buttonText || 'Select an Option',
              interactiveData?.sections
            );
          } else {
            waMessage = await buildQuickReplyButtons(
              jid,
              userJid,
              content,
              interactiveData?.footer,
              interactiveData?.header,
              interactiveData?.buttons
            );
          }

          const isPrivate = !jid.endsWith('@g.us');
          const additionalNodes: any[] = [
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
          ];

          if (isPrivate) {
            additionalNodes.push({
              tag: 'bot',
              attrs: { biz_bot: '1' },
            });
          }

          await sock.relayMessage(jid, waMessage.message!, {
            messageId: waMessage.key.id || sock.generateMessageTag(),
            additionalNodes,
          });
          sentMsg = waMessage;
        } else {
          // H. Text message - do not pass messageId override so Baileys generates standard WhatsApp-compliant ID (3EB0...)
          const mentionJids = (job.data.mentions || []).map(formatJid);
          let quoted: any = undefined;
          if (job.data.replyToMessageId) {
            const resolvedReplyId =
              (await redis.get(`msg:alias:${job.data.replyToMessageId}`)) || job.data.replyToMessageId;
            const quotedLog = await prisma.messageLog.findFirst({
              where: { instanceId, messageId: resolvedReplyId },
            });
            if (quotedLog) {
              let quotedMessage: any;
              try {
                quotedMessage = quotedLog.rawMessage ? JSON.parse(quotedLog.rawMessage) : undefined;
              } catch {
                quotedMessage = undefined;
              }
              quoted = {
                key: {
                  id: quotedLog.messageId,
                  remoteJid: jid,
                  fromMe: quotedLog.direction === 'OUTBOUND',
                  ...(jid.endsWith('@g.us') && quotedLog.fromJid
                    ? { participant: formatJid(quotedLog.fromJid) }
                    : {}),
                },
                message: quotedMessage || { conversation: quotedLog.content || '' },
              };
            }
          }
          sentMsg = await sock.sendMessage(
            jid,
            { text: content, ...(mentionJids.length ? { mentions: mentionJids } : {}) },
            quoted ? { quoted } : undefined
          );
        }

        const finalMessageId = sentMsg?.key?.id || messageId;
        const rawMessage = sentMsg?.message ? JSON.stringify(sentMsg.message) : null;

        if (sentMsg?.key?.id && heldBeforeReply.length) {
          try {
            await deliveryExperiment.release(heldBeforeReply, (...args) => sock!.sendReceipt(...args));
          } catch (error) {
            // A receipt failure must never retry an already-sent reply.
            console.warn('[DeliveryExperiment] Reply sent; receipt release remains pending', error instanceof Error ? error.message : 'unknown error');
          }
        }

        // Cache message for retry requests and map queue alias (7 days TTL)
        if (finalMessageId && sentMsg?.message) {
          await redis.set(`msg:${finalMessageId}`, JSON.stringify(sentMsg.message), 'EX', 604800);
        }
        if (messageId && finalMessageId && messageId !== finalMessageId) {
          // Map initial queued ID to official WhatsApp protocol ID
          await redis.set(`msg:alias:${messageId}`, finalMessageId, 'EX', 604800);
        }

        // Reset presence status to 'paused'
        try {
          await sock.sendPresenceUpdate('paused', jid);
        } catch {
          // Ignore
        }

        // 4. Update status to SENT, synchronize real WhatsApp protocol ID and store full rawMessage
        await prisma.messageLog.updateMany({
          where: { messageId },
          data: {
            status: 'SENT',
            sentAt: new Date(),
            messageId: finalMessageId,
            ...(rawMessage ? { rawMessage } : {}),
          },
        });

        const campaignRecipientId = job.data.metadata?.campaignRecipientId as string | undefined;
        const campaignId = job.data.metadata?.campaignId as string | undefined;
        if (campaignRecipientId && campaignId) {
          const transitioned = await prisma.campaignRecipient.updateMany({
            where: { id: campaignRecipientId, status: { notIn: ['SENT', 'DELIVERED', 'READ', 'REPLIED'] } },
            data: { status: 'SENT', sentAt: new Date(), messageId: finalMessageId, error: null },
          });
          if (transitioned.count) await prisma.campaign.update({ where: { id: campaignId }, data: { sentCount: { increment: 1 } } });
        }
        const conversationId = job.data.metadata?.conversationId as string | undefined;
        if (conversationId) {
          await prisma.conversation.updateMany({ where: { id: conversationId }, data: { lastMessageAt: new Date() } });
        }
        const statusPostId = job.data.metadata?.statusPostId as string | undefined;
        if (statusPostId) await prisma.statusPost.updateMany({ where: { id: statusPostId }, data: { status: 'PUBLISHED', publishedAt: new Date(), messageId: finalMessageId, error: null } });
        const owner = await prisma.instance.findUnique({ where: { id: instanceId }, select: { userId: true } });
        if (owner) await dispatchIntegrationEvent(owner.userId, instanceId, 'message.sent', {
          instanceId, messageId: finalMessageId, queueMessageId: messageId, to: jid, type, content,
          campaignId: campaignId || null, conversationId: conversationId || null,
          summary: `Message sent to ${jid}`,
        });

        try {
          const redis = sessionManager.getRedis();
          await redis.publish(
            'instance:events',
            JSON.stringify({
              instanceId,
              event: 'message:status_update',
              data: {
                messageId,
                protocolMessageId: finalMessageId,
                instanceId,
                status: 'SENT',
                to: jid,
                sentAt: new Date().toISOString(),
              },
            })
          );
        } catch {
          // Ignore pub errors
        }
      } catch (err: unknown) {
        // Reset presence to 'paused' on error so device never gets stuck in composing/recording
        try {
          await sock?.sendPresenceUpdate('paused', jid);
        } catch {
          // Ignore
        }

        const errorMessage = err instanceof Error ? err.message : String(err);
        await prisma.messageLog.updateMany({
          where: { messageId },
          data: {
            status: 'FAILED',
            errorMessage,
          },
        });

        const campaignRecipientId = job.data.metadata?.campaignRecipientId as string | undefined;
        const campaignId = job.data.metadata?.campaignId as string | undefined;
        const maxAttempts = Number(job.opts.attempts || 1);
        if (job.attemptsMade + 1 >= maxAttempts) {
          try { await dispatchFallbacks(job.data, errorMessage); } catch { /* Fallback must not hide the WhatsApp failure. */ }
        }
        if (campaignRecipientId && campaignId && job.attemptsMade + 1 >= maxAttempts) {
          const transitioned = await prisma.campaignRecipient.updateMany({
            where: { id: campaignRecipientId, status: { not: 'FAILED' } },
            data: { status: 'FAILED', error: errorMessage },
          });
          if (transitioned.count) await prisma.campaign.update({ where: { id: campaignId }, data: { failedCount: { increment: 1 } } });
        }
        const statusPostId = job.data.metadata?.statusPostId as string | undefined;
        if (statusPostId && job.attemptsMade + 1 >= maxAttempts) await prisma.statusPost.updateMany({ where: { id: statusPostId }, data: { status: 'FAILED', error: errorMessage } });

        try {
          const redis = sessionManager.getRedis();
          await redis.publish(
            'instance:events',
            JSON.stringify({
              instanceId,
              event: 'message:status_update',
              data: {
                messageId,
                instanceId,
                status: 'FAILED',
                errorMessage,
              },
            })
          );
        } catch {
          // Ignore pub errors
        }
        throw err; // Allow BullMQ to handle retry attempts
      }
      });
    },
    {
      connection: {
        host: config.redis.host,
        port: config.redis.port,
        password: config.redis.password,
        db: config.redis.db,
      },
      concurrency: Math.max(1, config.workerConcurrency),
    }
  );

  worker.on('completed', (job) => {
    console.log(`[OutboundWorker] Job ${job.id} completed successfully for instance ${job.data.instanceId}`);
  });

  worker.on('failed', (job, err) => {
    console.error(`[OutboundWorker] Job ${job?.id} failed:`, err.message);
  });

  return worker;
}
