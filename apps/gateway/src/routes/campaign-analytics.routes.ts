import { FastifyPluginAsync } from 'fastify';

const pct = (value: number, base: number) => base ? Math.round((value / base) * 10000) / 100 : 0;
const average = (values: number[]) => values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : 0;

function csvCell(value: unknown): string {
  const text = value == null ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function recipientMetrics(recipients: any[]) {
  const sent = recipients.filter((r) => ['SENT', 'DELIVERED', 'READ', 'REPLIED'].includes(r.status)).length;
  const delivered = recipients.filter((r) => ['DELIVERED', 'READ', 'REPLIED'].includes(r.status)).length;
  const read = recipients.filter((r) => ['READ', 'REPLIED'].includes(r.status)).length;
  const replied = recipients.filter((r) => r.status === 'REPLIED').length;
  const failed = recipients.filter((r) => r.status === 'FAILED').length;
  const skipped = recipients.filter((r) => r.status === 'SKIPPED').length;
  const responseTimes = recipients.filter((r) => r.sentAt && r.repliedAt).map((r) => new Date(r.repliedAt).getTime() - new Date(r.sentAt).getTime()).filter((ms) => ms >= 0);
  return {
    total: recipients.length, sent, delivered, read, replied, failed, skipped,
    deliveryRate: pct(delivered, sent), readRate: pct(read, delivered || sent), replyRate: pct(replied, delivered || sent),
    averageResponseMs: average(responseTimes), averageResponseMinutes: Math.round(average(responseTimes) / 6000) / 10,
  };
}

function campaignRow(campaign: any) {
  const metrics = recipientMetrics(campaign.recipients);
  return { id: campaign.id, name: campaign.name, status: campaign.status, type: campaign.type, instanceId: campaign.instanceId, instanceName: campaign.instance.name, createdAt: campaign.createdAt, startedAt: campaign.startedAt, completedAt: campaign.completedAt, ...metrics };
}

function breakdown(campaigns: any[]) {
  const recipients = campaigns.flatMap((campaign) => campaign.recipients.map((recipient: any) => ({ ...recipient, campaign })));
  const failures = new Map<string, number>();
  for (const recipient of recipients.filter((r) => r.status === 'FAILED')) failures.set(recipient.error || 'Unknown error', (failures.get(recipient.error || 'Unknown error') || 0) + 1);

  const groupMap = new Map<string, any[]>();
  for (const recipient of recipients) {
    const groups = recipient.contact?.groupMembers?.map((member: any) => member.group) || [];
    if (!groups.length) groups.push({ id: 'ungrouped', name: 'Ungrouped' });
    for (const group of groups) groupMap.set(group.name, [...(groupMap.get(group.name) || []), recipient]);
  }

  const instanceMap = new Map<string, any[]>();
  for (const recipient of recipients) instanceMap.set(recipient.campaign.instance.name, [...(instanceMap.get(recipient.campaign.instance.name) || []), recipient]);

  const hourMap = new Map<string, any[]>();
  const dayMap = new Map<string, any[]>();
  for (const recipient of recipients) {
    const timestamp = recipient.sentAt || recipient.queuedAt || recipient.createdAt;
    const date = new Date(timestamp);
    const hour = `${String(date.getHours()).padStart(2, '0')}:00`;
    const day = date.toISOString().slice(0, 10);
    hourMap.set(hour, [...(hourMap.get(hour) || []), recipient]);
    dayMap.set(day, [...(dayMap.get(day) || []), recipient]);
  }

  return {
    failedNumbers: recipients.filter((r) => r.status === 'FAILED').map((r) => ({ campaignId: r.campaignId, campaignName: r.campaign.name, phone: r.phone, name: r.name, error: r.error || 'Unknown error', attempts: r.attempts })),
    failureBreakdown: [...failures].map(([error, count]) => ({ error, count })).sort((a, b) => b.count - a.count),
    byGroup: [...groupMap].map(([name, rows]) => ({ name, ...recipientMetrics(rows) })).sort((a, b) => b.total - a.total),
    byInstance: [...instanceMap].map(([name, rows]) => ({ name, ...recipientMetrics(rows) })).sort((a, b) => b.total - a.total),
    byHour: [...hourMap].map(([label, rows]) => ({ label, ...recipientMetrics(rows) })).sort((a, b) => a.label.localeCompare(b.label)),
    byDay: [...dayMap].map(([label, rows]) => ({ label, ...recipientMetrics(rows) })).sort((a, b) => a.label.localeCompare(b.label)),
  };
}

const campaignInclude = {
  instance: { select: { id: true, name: true } },
  recipients: { include: { contact: { include: { groupMembers: { include: { group: { select: { id: true, name: true } } } } } } } },
} as const;

export const campaignAnalyticsRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticateAny);

  fastify.get('/analytics/agents', async (request) => {
    const memberships = await fastify.prisma.teamMembership.findMany({ where: { accountOwnerId: request.user.id, isActive: true }, include: { member: { select: { id: true, name: true, email: true } } } });
    const owner = await fastify.prisma.user.findUnique({ where: { id: request.user.id }, select: { id: true, name: true, email: true } });
    const actors = [{ member: owner!, role: 'OWNER' }, ...memberships];
    const rows = await Promise.all(actors.map(async (actor: any) => {
      const sent = await fastify.prisma.messageLog.findMany({ where: { sentByUserId: actor.member.id, conversationId: { not: null } }, select: { conversationId: true, createdAt: true } });
      const conversationIds = [...new Set(sent.map((message) => message.conversationId).filter(Boolean))] as string[];
      const inbound = conversationIds.length ? await fastify.prisma.messageLog.findMany({ where: { conversationId: { in: conversationIds }, direction: 'INBOUND' }, select: { conversationId: true, createdAt: true }, orderBy: { createdAt: 'asc' } }) : [];
      const responseTimes = sent.flatMap((message) => {
        const prior = inbound.filter((entry) => entry.conversationId === message.conversationId && entry.createdAt <= message.createdAt).at(-1);
        return prior ? [message.createdAt.getTime() - prior.createdAt.getTime()] : [];
      });
      return {
        ...actor,
        assigned: await fastify.prisma.conversation.count({ where: { userId: request.user.id, assigneeId: actor.member.id } }),
        open: await fastify.prisma.conversation.count({ where: { userId: request.user.id, assigneeId: actor.member.id, status: 'OPEN' } }),
        resolved: await fastify.prisma.conversation.count({ where: { userId: request.user.id, assigneeId: actor.member.id, status: 'RESOLVED' } }),
        messagesSent: sent.length, handledChats: conversationIds.length,
        averageResponseMinutes: Math.round(average(responseTimes) / 6000) / 10,
      };
    }));
    return { success: true, data: rows };
  });

  fastify.get('/analytics/campaigns', async (request) => {
    const query = request.query as Record<string, string | undefined>;
    const campaigns = await fastify.prisma.campaign.findMany({
      where: { userId: request.user.id, ...(query.instanceId ? { instanceId: query.instanceId } : {}), ...(query.from || query.to ? { createdAt: { ...(query.from ? { gte: new Date(query.from) } : {}), ...(query.to ? { lte: new Date(query.to) } : {}) } } : {}) },
      include: campaignInclude,
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
    const rows = campaigns.map(campaignRow);
    const overall = recipientMetrics(campaigns.flatMap((campaign) => campaign.recipients));
    return { success: true, data: { overall: { campaigns: campaigns.length, ...overall }, campaigns: rows, ...breakdown(campaigns) } };
  });

  fastify.get('/analytics/campaigns/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const campaign = await fastify.prisma.campaign.findFirst({ where: { id, userId: request.user.id }, include: campaignInclude });
    if (!campaign) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Campaign not found' } });
    return { success: true, data: { campaign: campaignRow(campaign), ...breakdown([campaign]) } };
  });

  fastify.get('/analytics/campaigns/:id/export.csv', async (request, reply) => {
    const { id } = request.params as { id: string };
    const campaign = await fastify.prisma.campaign.findFirst({ where: { id, userId: request.user.id }, include: campaignInclude });
    if (!campaign) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Campaign not found' } });
    const headers = ['Campaign','Instance','Phone','Name','Groups','Status','Attempts','Error','Queued At','Sent At','Delivered At','Read At','Replied At','Response Minutes'];
    const lines = campaign.recipients.map((recipient) => {
      const responseMinutes = recipient.sentAt && recipient.repliedAt ? Math.round((recipient.repliedAt.getTime() - recipient.sentAt.getTime()) / 6000) / 10 : '';
      return [campaign.name, campaign.instance.name, recipient.phone, recipient.name, recipient.contact?.groupMembers.map((member) => member.group.name).join('|'), recipient.status, recipient.attempts, recipient.error, recipient.queuedAt?.toISOString(), recipient.sentAt?.toISOString(), recipient.deliveredAt?.toISOString(), recipient.readAt?.toISOString(), recipient.repliedAt?.toISOString(), responseMinutes].map(csvCell).join(',');
    });
    reply.header('Content-Type', 'text/csv; charset=utf-8');
    reply.header('Content-Disposition', `attachment; filename="campaign-${id}.csv"`);
    return `\uFEFF${headers.join(',')}\r\n${lines.join('\r\n')}`;
  });
};
