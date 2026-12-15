import { Queue, Worker, Job } from 'bullmq';
import { calculateInstanceHealth, prisma } from '@gareen/database';
import { CampaignDispatchJob, OutboundMessageJob } from '@gareen/shared';
import { config } from '../config/index.js';
import crypto from 'crypto';
import { dispatchIntegrationEvent } from '../services/integration-dispatcher.js';

const connection = {
  host: config.redis.host,
  port: config.redis.port,
  password: config.redis.password,
  db: config.redis.db,
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function render(content: string, variables: Record<string, unknown>): string {
  return content.replace(/{{\s*([\w.-]+)\s*}}/g, (_match, key) => String(variables[key] ?? ''));
}

export function startCampaignWorker(): { worker: Worker<CampaignDispatchJob>; outbound: Queue<OutboundMessageJob> } {
  const outbound = new Queue<OutboundMessageJob>('outbound-messages', { connection });
  const worker = new Worker<CampaignDispatchJob>('campaign-dispatch', async (job: Job<CampaignDispatchJob>) => {
    const campaign = await prisma.campaign.findUnique({
      where: { id: job.data.campaignId },
      include: { recipients: { where: { status: 'PENDING' }, orderBy: { createdAt: 'asc' }, include: { contact: true } } },
    });
    if (!campaign || ['CANCELLED', 'COMPLETED', 'PAUSED'].includes(campaign.status)) return;

    const health = await calculateInstanceHealth(campaign.instanceId, true);
    if (health.settings.autoPauseRiskyCampaigns && health.score < health.settings.minimumCampaignHealth) {
      const protectionReason = `Account health ${health.score}/100 (${health.riskLevel}) is below campaign threshold ${health.settings.minimumCampaignHealth}`;
      await prisma.$transaction([
        prisma.campaign.update({ where: { id: campaign.id }, data: { status: 'PAUSED', healthScoreAtLaunch: health.score, protectionReason } }),
        prisma.eventJournal.create({ data: { instanceId: campaign.instanceId, eventType: 'campaign.protection_paused', payload: { campaignId: campaign.id, score: health.score, riskLevel: health.riskLevel, threshold: health.settings.minimumCampaignHealth, factors: health.factors } } }),
      ]);
      await dispatchIntegrationEvent(campaign.userId, campaign.instanceId, 'campaign.protection_paused', { campaignId: campaign.id, score: health.score, riskLevel: health.riskLevel, reason: protectionReason });
      return;
    }

    await prisma.campaign.update({ where: { id: campaign.id }, data: { status: 'RUNNING', startedAt: campaign.startedAt || new Date(), healthScoreAtLaunch: health.score, protectionReason: null } });
    const interval = Math.max(500, Math.ceil(60000 / Math.max(1, campaign.speedPerMinute)));

    for (let index = 0; index < campaign.recipients.length; index++) {
      const recipient = campaign.recipients[index];
      const current = await prisma.campaign.findUnique({ where: { id: campaign.id }, select: { status: true } });
      if (!current || current.status === 'CANCELLED') break;
      if (current.status === 'PAUSED') return;

      if (recipient.contact?.isOptedOut) {
        await prisma.$transaction([
          prisma.campaignRecipient.update({ where: { id: recipient.id }, data: { status: 'SKIPPED', error: 'Contact opted out' } }),
          prisma.campaign.update({ where: { id: campaign.id }, data: { skippedCount: { increment: 1 } } }),
        ]);
        continue;
      }

      const startOfDay = new Date(); startOfDay.setUTCHours(0, 0, 0, 0);
      const messagesToday = await prisma.messageLog.count({ where: {
        instanceId: campaign.instanceId,
        direction: 'OUTBOUND',
        toJid: { contains: recipient.phone },
        createdAt: { gte: startOfDay },
        status: { not: 'FAILED' },
      } });
      if (messagesToday >= health.settings.contactDailySendLimit) {
        await prisma.$transaction([
          prisma.campaignRecipient.update({ where: { id: recipient.id }, data: { status: 'SKIPPED', error: `Daily contact frequency cap reached (${health.settings.contactDailySendLimit})` } }),
          prisma.campaign.update({ where: { id: campaign.id }, data: { skippedCount: { increment: 1 } } }),
        ]);
        continue;
      }

      const variables = {
        name: recipient.name || recipient.contact?.name || '',
        company: recipient.contact?.company || '',
        phone: recipient.phone,
        ...((recipient.contact?.customFields as Record<string, unknown>) || {}),
        ...((recipient.variables as Record<string, unknown>) || {}),
      };
      const messageId = crypto.randomUUID();
      const content = render(campaign.content, variables);
      const messageType = campaign.type === 'LIST' ? 'TEMPLATE' : campaign.type;

      await prisma.$transaction([
        prisma.messageLog.create({ data: {
          instanceId: campaign.instanceId,
          messageId,
          toJid: recipient.phone,
          type: messageType,
          status: 'QUEUED',
          content,
          mediaUrl: campaign.mediaUrl,
          campaignRecipientId: recipient.id,
        } }),
        prisma.campaignRecipient.update({ where: { id: recipient.id }, data: { status: 'QUEUED', messageId, queuedAt: new Date(), attempts: { increment: 1 } } }),
        prisma.campaign.update({ where: { id: campaign.id }, data: { queuedCount: { increment: 1 } } }),
      ]);

      await outbound.add('campaign-message', {
        messageId,
        instanceId: campaign.instanceId,
        to: recipient.phone,
        type: messageType,
        content,
        mediaUrl: campaign.mediaUrl || undefined,
        caption: content,
        fileName: campaign.fileName || undefined,
        interactiveType: campaign.type === 'LIST' ? 'LIST' : campaign.type === 'BUTTON' ? 'BUTTONS' : undefined,
        interactiveData: campaign.interactiveData as any,
        pollData: campaign.type === 'POLL' ? campaign.interactiveData as any : undefined,
        metadata: { campaignId: campaign.id, campaignRecipientId: recipient.id },
        createdAt: new Date().toISOString(),
      }, { jobId: messageId, attempts: 3, backoff: { type: 'exponential', delay: 3000 } });

      if (index < campaign.recipients.length - 1) await sleep(interval);
    }

    const remaining = await prisma.campaignRecipient.count({ where: { campaignId: campaign.id, status: 'PENDING' } });
    const latest = await prisma.campaign.findUnique({ where: { id: campaign.id }, select: { status: true } });
    if (!remaining && latest?.status === 'RUNNING') {
      await prisma.campaign.update({ where: { id: campaign.id }, data: { status: 'COMPLETED', completedAt: new Date() } });
      const metrics = await prisma.campaign.findUnique({ where: { id: campaign.id }, select: { id: true, name: true, totalRecipients: true, sentCount: true, deliveredCount: true, readCount: true, repliedCount: true, failedCount: true, skippedCount: true } });
      await dispatchIntegrationEvent(campaign.userId, campaign.instanceId, 'campaign.completed', { ...metrics, instanceId: campaign.instanceId, summary: `Campaign ${campaign.name} completed` });
    }
  }, { connection, concurrency: 10 });

  worker.on('failed', async (job, error) => {
    if (job?.data.campaignId) await prisma.campaign.updateMany({ where: { id: job.data.campaignId, status: 'RUNNING' }, data: { status: 'FAILED' } });
    console.error(`[CampaignWorker] ${job?.data.campaignId || 'unknown'} failed:`, error.message);
  });
  return { worker, outbound };
}
