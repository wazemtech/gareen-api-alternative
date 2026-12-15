import crypto from 'crypto';
import { FastifyPluginAsync } from 'fastify';

type Json = Record<string, any>;
const tools = [
  { name: 'send_whatsapp_message', description: 'Send a WhatsApp text message from an owned instance.', inputSchema: { type: 'object', required: ['instanceId', 'to', 'message'], properties: { instanceId: { type: 'string' }, to: { type: 'string' }, message: { type: 'string' } } } },
  { name: 'schedule_followup', description: 'Schedule a WhatsApp follow-up message.', inputSchema: { type: 'object', required: ['instanceId', 'to', 'message', 'scheduledAt'], properties: { instanceId: { type: 'string' }, to: { type: 'string' }, message: { type: 'string' }, scheduledAt: { type: 'string' } } } },
  { name: 'search_messages', description: 'Search message history in an owned instance.', inputSchema: { type: 'object', required: ['instanceId'], properties: { instanceId: { type: 'string' }, query: { type: 'string' }, limit: { type: 'number' } } } },
  { name: 'list_contacts', description: 'List CRM contacts for an owned instance.', inputSchema: { type: 'object', required: ['instanceId'], properties: { instanceId: { type: 'string' }, limit: { type: 'number' } } } },
  { name: 'list_groups', description: 'List synchronized WhatsApp groups.', inputSchema: { type: 'object', required: ['instanceId'], properties: { instanceId: { type: 'string' } } } },
  { name: 'get_order', description: 'Get a commerce order by ID.', inputSchema: { type: 'object', required: ['orderId'], properties: { orderId: { type: 'string' } } } },
  { name: 'conversation_summary', description: 'Return a compact transcript for AI summarization.', inputSchema: { type: 'object', required: ['instanceId', 'chatId'], properties: { instanceId: { type: 'string' }, chatId: { type: 'string' }, limit: { type: 'number' } } } },
  { name: 'launch_campaign', description: 'Launch a prepared campaign. Requires approved=true.', inputSchema: { type: 'object', required: ['campaignId', 'approved'], properties: { campaignId: { type: 'string' }, approved: { type: 'boolean' } } } },
];

export const mcpRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticateAny);
  fastify.post('/', async (request, reply) => {
    const rpc = request.body as Json; const id = rpc.id ?? null;
    const ok = (result: unknown) => reply.send({ jsonrpc: '2.0', id, result });
    const fail = (code: number, message: string, data?: unknown) => reply.send({ jsonrpc: '2.0', id, error: { code, message, data } });
    if (rpc.method === 'initialize') return ok({ protocolVersion: '2025-03-26', capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'gareen-engine', version: '1.1.0' } });
    if (rpc.method === 'notifications/initialized') return reply.code(202).send();
    if (rpc.method === 'ping') return ok({});
    if (rpc.method === 'tools/list') return ok({ tools });
    if (rpc.method !== 'tools/call') return fail(-32601, 'Method not found');
    const name = String(rpc.params?.name || ''); const args = rpc.params?.arguments || {};
    const text = (value: unknown) => ok({ content: [{ type: 'text', text: JSON.stringify(value) }] });
    try {
      const instanceId = args.instanceId ? String(args.instanceId) : null;
      const instance = instanceId ? await fastify.prisma.instance.findFirst({ where: { id: instanceId, userId: request.user.id } }) : null;
      if (instanceId && !instance) throw new Error('Instance not found or not owned by this account');
      if (name === 'send_whatsapp_message' || name === 'schedule_followup') {
        const messageId = crypto.randomUUID(); const to = String(args.to).replace(/\D/g, ''); const content = String(args.message || '');
        if (to.length < 7 || !content) throw new Error('Valid to and message arguments are required');
        const delay = name === 'schedule_followup' ? Math.max(0, new Date(args.scheduledAt).getTime() - Date.now()) : 0;
        await fastify.prisma.messageLog.create({ data: { instanceId: instance!.id, messageId, toJid: to, type: 'TEXT', content, status: 'QUEUED' } });
        await fastify.queues.outbound.add(name, { messageId, instanceId: instance!.id, to, type: 'TEXT', content, createdAt: new Date().toISOString(), metadata: { source: 'MCP' } }, { jobId: messageId, delay });
        return text({ messageId, queued: true, scheduledAt: delay ? new Date(Date.now() + delay).toISOString() : null });
      }
      if (name === 'search_messages') {
        const query = String(args.query || ''); const rows = await fastify.prisma.messageLog.findMany({ where: { instanceId: instance!.id, ...(query ? { content: { contains: query, mode: 'insensitive' } } : {}) }, orderBy: { createdAt: 'desc' }, take: Math.min(Number(args.limit || 50), 200) }); return text(rows);
      }
      if (name === 'list_contacts') return text(await fastify.prisma.contact.findMany({ where: { userId: request.user.id, instanceId: instance!.id }, orderBy: { updatedAt: 'desc' }, take: Math.min(Number(args.limit || 100), 500) }));
      if (name === 'list_groups') { const values = await fastify.redis.hgetall(`instance:${instance!.id}:contacts`); return text(Object.values(values).flatMap((raw: string) => { try { const item = JSON.parse(raw); return item.type === 'group' || item.id?.includes('@g.us') ? [item] : []; } catch { return []; } })); }
      if (name === 'get_order') { const order = await fastify.prisma.productOrder.findFirst({ where: { id: String(args.orderId), instance: { userId: request.user.id } }, include: { items: true, catalog: true } }); if (!order) throw new Error('Order not found'); return text(order); }
      if (name === 'conversation_summary') { const digits = String(args.chatId).split('@')[0].replace(/\D/g, ''); const rows = await fastify.prisma.messageLog.findMany({ where: { instanceId: instance!.id, OR: [{ toJid: { contains: digits } }, { fromJid: { contains: digits } }] }, orderBy: { createdAt: 'desc' }, take: Math.min(Number(args.limit || 50), 200) }); return text({ chatId: args.chatId, messages: rows.reverse().map((row: any) => ({ role: row.direction === 'INBOUND' ? 'customer' : 'business', at: row.createdAt, text: row.content || `[${row.type}]` })) }); }
      if (name === 'launch_campaign') { if (args.approved !== true) throw new Error('Human approval is required: set approved=true'); const campaign = await fastify.prisma.campaign.findFirst({ where: { id: String(args.campaignId), userId: request.user.id } }); if (!campaign) throw new Error('Campaign not found'); if (!['DRAFT', 'PAUSED', 'SCHEDULED'].includes(campaign.status)) throw new Error(`Campaign cannot launch from ${campaign.status}`); await fastify.prisma.campaign.update({ where: { id: campaign.id }, data: { status: 'RUNNING', startedAt: new Date() } }); await fastify.queues.campaigns.add('mcp-launch', { campaignId: campaign.id }, { jobId: `campaign-${campaign.id}-${Date.now()}` }); return text({ campaignId: campaign.id, launched: true }); }
      return fail(-32602, `Unknown tool: ${name}`);
    } catch (error) { return fail(-32000, error instanceof Error ? error.message : String(error)); }
  });
};
