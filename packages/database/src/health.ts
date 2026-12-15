import { prisma } from './client.js';

export interface InstanceHealthResult {
  instanceId: string;
  score: number;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  metrics: {
    sentCount: number;
    failedCount: number;
    deliveredCount: number;
    readCount: number;
    optedOutCount: number;
    contactCount: number;
    disconnectCount: number;
    failureRate: number;
    deliveryRate: number;
    readRate: number;
    optOutRate: number;
  };
  factors: Array<{ code: string; penalty: number; value: number | string }>;
  recommendations: string[];
  settings: {
    autoPauseRiskyCampaigns: boolean;
    minimumCampaignHealth: number;
    contactDailySendLimit: number;
  };
}

const ratio = (part: number, total: number) => total > 0 ? part / total : 0;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export async function calculateInstanceHealth(instanceId: string, persist = true): Promise<InstanceHealthResult> {
  const instance = await prisma.instance.findUnique({
    where: { id: instanceId },
    select: {
      id: true, userId: true, status: true, autoPauseRiskyCampaigns: true,
      minimumCampaignHealth: true, contactDailySendLimit: true,
    },
  });
  if (!instance) throw new Error('Instance not found');

  const since = new Date(Date.now() - 7 * 86_400_000);
  const [sentCount, failedCount, deliveredCount, readCount, contactCount, optedOutCount, disconnectCount] = await Promise.all([
    prisma.messageLog.count({ where: { instanceId, direction: 'OUTBOUND', createdAt: { gte: since }, status: { in: ['SENT', 'DELIVERED', 'READ', 'FAILED'] } } }),
    prisma.messageLog.count({ where: { instanceId, direction: 'OUTBOUND', createdAt: { gte: since }, status: 'FAILED' } }),
    prisma.messageLog.count({ where: { instanceId, direction: 'OUTBOUND', createdAt: { gte: since }, status: { in: ['DELIVERED', 'READ'] } } }),
    prisma.messageLog.count({ where: { instanceId, direction: 'OUTBOUND', createdAt: { gte: since }, status: 'READ' } }),
    prisma.contact.count({ where: { userId: instance.userId, OR: [{ instanceId }, { instanceId: null }] } }),
    prisma.contact.count({ where: { userId: instance.userId, OR: [{ instanceId }, { instanceId: null }], isOptedOut: true } }),
    prisma.instanceStateEvent.count({ where: { instanceId, occurredAt: { gte: since }, status: { in: ['DISCONNECTED', 'LOGGED_OUT'] } } }),
  ]);

  const failureRate = ratio(failedCount, sentCount);
  const deliveryRate = ratio(deliveredCount, Math.max(1, sentCount - failedCount));
  const readRate = ratio(readCount, deliveredCount);
  const optOutRate = ratio(optedOutCount, contactCount);
  const factors: InstanceHealthResult['factors'] = [];
  const recommendations: string[] = [];
  let score = 100;

  const failurePenalty = Math.round(clamp(failureRate * 120, 0, 40));
  if (failurePenalty) { score -= failurePenalty; factors.push({ code: 'MESSAGE_FAILURES', penalty: failurePenalty, value: failureRate }); recommendations.push('Failed numbers clean karein aur repeated retries band karein.'); }
  const optOutPenalty = Math.round(clamp(optOutRate * 150, 0, 25));
  if (optOutPenalty) { score -= optOutPenalty; factors.push({ code: 'OPT_OUT_RATE', penalty: optOutPenalty, value: optOutRate }); recommendations.push('Sirf opted-in contacts ko campaigns bhejein.'); }
  const disconnectPenalty = Math.min(15, disconnectCount * 3);
  if (disconnectPenalty) { score -= disconnectPenalty; factors.push({ code: 'CONNECTION_INSTABILITY', penalty: disconnectPenalty, value: disconnectCount }); recommendations.push('Instance connection aur linked phone health inspect karein.'); }
  if (sentCount >= 20 && deliveryRate < 0.7) {
    const penalty = Math.round(clamp((0.7 - deliveryRate) * 30, 0, 10));
    score -= penalty; factors.push({ code: 'LOW_DELIVERY', penalty, value: deliveryRate }); recommendations.push('Campaign speed kam karein aur unreachable contacts remove karein.');
  }
  if (instance.status !== 'CONNECTED') {
    score -= 20; factors.push({ code: 'INSTANCE_OFFLINE', penalty: 20, value: instance.status }); recommendations.push('Campaign start karne se pehle instance reconnect karein.');
  }

  score = clamp(Math.round(score), 0, 100);
  const riskLevel: InstanceHealthResult['riskLevel'] = score >= 80 ? 'LOW' : score >= 60 ? 'MEDIUM' : score >= 40 ? 'HIGH' : 'CRITICAL';
  const result: InstanceHealthResult = {
    instanceId, score, riskLevel,
    metrics: { sentCount, failedCount, deliveredCount, readCount, optedOutCount, contactCount, disconnectCount, failureRate, deliveryRate, readRate, optOutRate },
    factors, recommendations: [...new Set(recommendations)],
    settings: {
      autoPauseRiskyCampaigns: instance.autoPauseRiskyCampaigns,
      minimumCampaignHealth: instance.minimumCampaignHealth,
      contactDailySendLimit: instance.contactDailySendLimit,
    },
  };

  if (persist) await prisma.instanceHealthSnapshot.create({ data: {
    instanceId, score, riskLevel, sentCount, failedCount, deliveredCount, readCount,
    optedOutCount, disconnectCount, factors, recommendations: result.recommendations,
  } });
  return result;
}

