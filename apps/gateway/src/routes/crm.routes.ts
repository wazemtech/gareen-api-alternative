import { FastifyPluginAsync } from 'fastify';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { config } from '../config/index.js';

type JsonBody = Record<string, any>;

const cleanPhone = (value: unknown) => String(value || '').replace(/\D/g, '');
const asArray = (value: unknown): string[] => Array.isArray(value) ? value.map(String) : [];
const unique = <T>(values: T[]) => [...new Set(values)];
const ok = (data: unknown, message?: string) => ({ success: true, ...(message ? { message } : {}), data });

function encryptSecret(value: string): string {
  const key = crypto.createHash('sha256').update(config.encryptionKey).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return `${iv.toString('hex')}:${cipher.getAuthTag().toString('hex')}:${encrypted.toString('hex')}`;
}

function decryptSecret(value: string): string {
  const [ivHex, tagHex, encryptedHex] = value.split(':');
  const key = crypto.createHash('sha256').update(config.encryptionKey).digest();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  return decipher.update(encryptedHex, 'hex', 'utf8') + decipher.final('utf8');
}

function safeActionUrl(value: string): string {
  const url = new URL(value);
  if (!['https:', ...(config.env === 'production' ? [] : ['http:'])].includes(url.protocol)) throw new Error('Tool endpoint must use HTTPS');
  const host = url.hostname.toLowerCase();
  if (config.env === 'production' && (host === 'localhost' || host === '127.0.0.1' || host === '::1' || /^10\.|^192\.168\.|^169\.254\.|^172\.(1[6-9]|2\d|3[01])\./.test(host))) throw new Error('Private network tool endpoints are disabled');
  return url.toString();
}

function chunkKnowledge(content: string, size = 1200, overlap = 180): string[] {
  const clean = content.replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
  if (!clean) return [];
  const chunks: string[] = [];
  let cursor = 0;
  while (cursor < clean.length) {
    let end = Math.min(clean.length, cursor + size);
    if (end < clean.length) {
      const boundary = Math.max(clean.lastIndexOf('\n', end), clean.lastIndexOf('. ', end));
      if (boundary > cursor + size / 2) end = boundary + 1;
    }
    chunks.push(clean.slice(cursor, end).trim());
    if (end >= clean.length) break;
    cursor = Math.max(cursor + 1, end - overlap);
  }
  return chunks.filter(Boolean);
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || a.length !== b.length) return 0;
  let dot = 0; let aa = 0; let bb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; aa += a[i] ** 2; bb += b[i] ** 2; }
  return aa && bb ? dot / (Math.sqrt(aa) * Math.sqrt(bb)) : 0;
}

async function embedTexts(provider: any, texts: string[]): Promise<number[][]> {
  if (!provider || !texts.length) return texts.map(() => []);
  const response = await fetch(`${String(provider.baseUrl).replace(/\/$/, '')}/embeddings`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${decryptSecret(provider.apiKeyEncrypted)}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: provider.embeddingModel || 'text-embedding-3-small', input: texts }),
  });
  if (!response.ok) throw new Error(`Embedding provider returned HTTP ${response.status}`);
  const data = await response.json() as any;
  return texts.map((_text, index) => data.data?.find((item: any) => item.index === index)?.embedding || data.data?.[index]?.embedding || []);
}

async function indexDocument(fastify: any, userId: string, documentId: string, providerId?: string) {
  const document = await fastify.prisma.knowledgeDocument.findFirst({ where: { id: documentId, knowledgeBase: { userId } } });
  if (!document) throw new Error('Knowledge document not found');
  const provider = providerId
    ? await fastify.prisma.aiProviderConfig.findFirst({ where: { id: providerId, userId } })
    : await fastify.prisma.aiProviderConfig.findFirst({ where: { userId, isDefault: true } });
  const chunks = chunkKnowledge(document.content);
  let embeddings = chunks.map(() => [] as number[]);
  if (provider && chunks.length) {
    try { embeddings = await embedTexts(provider, chunks); } catch { /* lexical chunks remain usable when embeddings are unavailable */ }
  }
  await fastify.prisma.$transaction([
    fastify.prisma.knowledgeChunk.deleteMany({ where: { documentId } }),
    ...chunks.map((content, chunkIndex) => fastify.prisma.knowledgeChunk.create({ data: { documentId, chunkIndex, content, embedding: embeddings[chunkIndex] || [], tokenEstimate: Math.ceil(content.length / 4) } })),
  ]);
  return { documentId, chunks: chunks.length, vectorized: embeddings.filter((item) => item.length).length, providerId: provider?.id || null };
}

function templateVariables(content: string): string[] {
  return unique([...content.matchAll(/{{\s*([\w.-]+)\s*}}/g)].map((match) => match[1]));
}

function renderTemplate(content: string, variables: JsonBody): string {
  return content.replace(/{{\s*([\w.-]+)\s*}}/g, (_match, key) => String(variables[key] ?? ''));
}

async function ownsInstance(fastify: any, userId: string, instanceId: string) {
  return fastify.prisma.instance.findFirst({ where: { id: instanceId, userId }, select: { id: true } });
}

export const crmRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticateAny);

  // Contacts and segments
  fastify.get('/contacts', async (request) => {
    const query = request.query as JsonBody;
    const search = String(query.search || '').trim();
    const tags = query.tags ? String(query.tags).split(',').filter(Boolean) : [];
    const contacts = await fastify.prisma.contact.findMany({
      where: {
        userId: request.user.id,
        ...(query.instanceId ? { instanceId: String(query.instanceId) } : {}),
        ...(query.groupId ? { groupMembers: { some: { groupId: String(query.groupId) } } } : {}),
        ...(tags.length ? { tags: { hasEvery: tags } } : {}),
        ...(query.optedOut !== undefined ? { isOptedOut: String(query.optedOut) === 'true' } : {}),
        ...(search ? { OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { phone: { contains: cleanPhone(search) || search } },
          { email: { contains: search, mode: 'insensitive' } },
          { company: { contains: search, mode: 'insensitive' } },
        ] } : {}),
      },
      include: { groupMembers: { include: { group: true } } },
      orderBy: { updatedAt: 'desc' },
      take: Math.min(Number(query.limit) || 500, 2000),
    });
    return ok(contacts);
  });

  fastify.post('/contacts', async (request, reply) => {
    const body = request.body as JsonBody;
    const phone = cleanPhone(body.phone);
    if (phone.length < 7) return reply.code(400).send({ success: false, error: { code: 'INVALID_PHONE', message: 'A valid phone number is required' } });
    if (body.instanceId && !await ownsInstance(fastify, request.user.id, String(body.instanceId))) return reply.code(404).send({ success: false, error: { code: 'INSTANCE_NOT_FOUND', message: 'Instance not found' } });
    const contact = await fastify.prisma.contact.create({ data: {
      userId: request.user.id, instanceId: body.instanceId || null, phone,
      name: body.name || null, email: body.email || null, company: body.company || null,
      tags: asArray(body.tags), notes: body.notes || null, customFields: body.customFields || undefined,
      isOptedOut: Boolean(body.isOptedOut), optedOutAt: body.isOptedOut ? new Date() : null,
    }});
    return reply.code(201).send(ok(contact));
  });

  fastify.put('/contacts/:id', async (request, reply) => {
    const { id } = request.params as { id: string }; const body = request.body as JsonBody;
    const current = await fastify.prisma.contact.findFirst({ where: { id, userId: request.user.id } });
    if (!current) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Contact not found' } });
    const isOptedOut = body.isOptedOut === undefined ? current.isOptedOut : Boolean(body.isOptedOut);
    const contact = await fastify.prisma.contact.update({ where: { id }, data: {
      ...(body.phone !== undefined ? { phone: cleanPhone(body.phone) } : {}),
      ...(body.name !== undefined ? { name: body.name || null } : {}),
      ...(body.email !== undefined ? { email: body.email || null } : {}),
      ...(body.company !== undefined ? { company: body.company || null } : {}),
      ...(body.tags !== undefined ? { tags: asArray(body.tags) } : {}),
      ...(body.notes !== undefined ? { notes: body.notes || null } : {}),
      ...(body.customFields !== undefined ? { customFields: body.customFields } : {}),
      isOptedOut, optedOutAt: isOptedOut ? (current.optedOutAt || new Date()) : null,
    }});
    return ok(contact);
  });

  fastify.delete('/contacts/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const result = await fastify.prisma.contact.deleteMany({ where: { id, userId: request.user.id } });
    if (!result.count) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Contact not found' } });
    return ok({ deleted: true });
  });

  fastify.post('/contacts/import', async (request) => {
    const body = request.body as JsonBody; const rows = Array.isArray(body.rows) ? body.rows : [];
    const instanceId = body.instanceId || null;
    if (instanceId && !await ownsInstance(fastify, request.user.id, String(instanceId))) {
      return { success: false, error: { code: 'INSTANCE_NOT_FOUND', message: 'Instance not found' } };
    }
    let created = 0; let updated = 0; let skipped = 0;
    for (const row of rows.slice(0, 10000)) {
      const phone = cleanPhone(row.phone || row.number || row.mobile);
      if (phone.length < 7) { skipped++; continue; }
      const existing = await fastify.prisma.contact.findFirst({ where: { userId: request.user.id, instanceId, phone } });
      const data = { name: row.name || null, email: row.email || null, company: row.company || null,
        tags: asArray(row.tags || (typeof row.tag === 'string' ? row.tag.split(',') : [])),
        notes: row.notes || null, customFields: row.customFields || undefined };
      if (existing) { await fastify.prisma.contact.update({ where: { id: existing.id }, data: { ...data, tags: unique([...existing.tags, ...data.tags]) } }); updated++; }
      else { await fastify.prisma.contact.create({ data: { userId: request.user.id, instanceId, phone, ...data } }); created++; }
    }
    return ok({ created, updated, skipped, total: rows.length });
  });

  fastify.post('/contacts/merge', async (request, reply) => {
    const body = request.body as JsonBody; const sourceIds = asArray(body.sourceIds).filter((id) => id !== body.targetId);
    const contacts = await fastify.prisma.contact.findMany({ where: { userId: request.user.id, id: { in: [String(body.targetId), ...sourceIds] } } });
    const target = contacts.find((c: any) => c.id === body.targetId);
    if (!target) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Target contact not found' } });
    const sources = contacts.filter((c: any) => c.id !== target.id);
    await fastify.prisma.$transaction(async (tx: any) => {
      await tx.contact.update({ where: { id: target.id }, data: {
        name: target.name || sources.find((c: any) => c.name)?.name,
        email: target.email || sources.find((c: any) => c.email)?.email,
        company: target.company || sources.find((c: any) => c.company)?.company,
        notes: [target.notes, ...sources.map((c: any) => c.notes)].filter(Boolean).join('\n\n'),
        tags: unique([...(target.tags || []), ...sources.flatMap((c: any) => c.tags || [])]),
        messageCount: target.messageCount + sources.reduce((sum: number, c: any) => sum + c.messageCount, 0),
      }});
      await tx.campaignRecipient.updateMany({ where: { contactId: { in: sources.map((c: any) => c.id) } }, data: { contactId: target.id } });
      await tx.conversation.updateMany({ where: { contactId: { in: sources.map((c: any) => c.id) } }, data: { contactId: target.id } });
      await tx.contact.deleteMany({ where: { id: { in: sources.map((c: any) => c.id) } } });
    });
    return ok(await fastify.prisma.contact.findUnique({ where: { id: target.id } }));
  });

  fastify.post('/contacts/bulk', async (request) => {
    const body = request.body as JsonBody; const ids = asArray(body.ids);
    const selected = await fastify.prisma.contact.findMany({ where: { userId: request.user.id, id: { in: ids } } });
    if (body.action === 'delete') await fastify.prisma.contact.deleteMany({ where: { id: { in: selected.map((c: any) => c.id) } } });
    if (body.action === 'optout' || body.action === 'optin') await fastify.prisma.contact.updateMany({ where: { id: { in: selected.map((c: any) => c.id) } }, data: { isOptedOut: body.action === 'optout', optedOutAt: body.action === 'optout' ? new Date() : null } });
    if (body.action === 'tags') for (const contact of selected) await fastify.prisma.contact.update({ where: { id: contact.id }, data: { tags: unique([...contact.tags, ...asArray(body.tags)]) } });
    if (body.action === 'group' && body.groupId) {
      const group = await fastify.prisma.contactGroup.findFirst({ where: { id: body.groupId, userId: request.user.id } });
      if (group) await fastify.prisma.contactGroupMember.createMany({ data: selected.map((c: any) => ({ groupId: group.id, contactId: c.id })), skipDuplicates: true });
    }
    return ok({ affected: selected.length });
  });

  fastify.get('/groups', async (request) => ok(await fastify.prisma.contactGroup.findMany({ where: { userId: request.user.id }, include: { _count: { select: { members: true } } }, orderBy: { name: 'asc' } })));
  fastify.post('/groups', async (request, reply) => { const b = request.body as JsonBody; const owned = await fastify.prisma.contact.findMany({ where: { userId: request.user.id, id: { in: asArray(b.contactIds) } }, select: { id: true } }); return reply.code(201).send(ok(await fastify.prisma.contactGroup.create({ data: { userId: request.user.id, name: String(b.name), description: b.description || null, members: owned.length ? { create: owned.map((contact: any) => ({ contactId: contact.id })) } : undefined } }))); });
  fastify.delete('/groups/:id', async (request) => { const { id } = request.params as any; const result = await fastify.prisma.contactGroup.deleteMany({ where: { id, userId: request.user.id } }); return ok({ deleted: result.count > 0 }); });

  // Reusable templates, versions and previews
  fastify.get('/templates', async (request) => ok(await fastify.prisma.messageTemplate.findMany({ where: { userId: request.user.id }, orderBy: { updatedAt: 'desc' } })));
  fastify.post('/templates', async (request, reply) => {
    const b = request.body as JsonBody; const content = String(b.content || '');
    const item = await fastify.prisma.messageTemplate.create({ data: { userId: request.user.id, name: String(b.name), category: b.category || 'General', type: b.type || 'TEXT', content, mediaUrl: b.mediaUrl || null, fileName: b.fileName || null, interactiveData: b.interactiveData || undefined, variables: asArray(b.variables).length ? asArray(b.variables) : templateVariables(content), language: b.language || 'en', isQuickReply: Boolean(b.isQuickReply), wabaStatus: b.wabaStatus || 'NOT_SUBMITTED' } });
    return reply.code(201).send(ok(item));
  });
  fastify.put('/templates/:id', async (request, reply) => {
    const { id } = request.params as any; const b = request.body as JsonBody;
    const current = await fastify.prisma.messageTemplate.findFirst({ where: { id, userId: request.user.id } });
    if (!current) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Template not found' } });
    await fastify.prisma.messageTemplate.create({ data: { userId: current.userId, parentId: current.parentId || current.id, name: current.name, category: current.category, type: current.type, content: current.content, mediaUrl: current.mediaUrl, fileName: current.fileName, interactiveData: current.interactiveData || undefined, variables: current.variables, language: current.language, version: current.version, isQuickReply: current.isQuickReply, wabaStatus: current.wabaStatus } });
    const content = b.content === undefined ? current.content : String(b.content);
    return ok(await fastify.prisma.messageTemplate.update({ where: { id }, data: {
      ...(b.name !== undefined ? { name: String(b.name) } : {}), ...(b.category !== undefined ? { category: String(b.category) } : {}),
      ...(b.type !== undefined ? { type: b.type } : {}), content,
      ...(b.mediaUrl !== undefined ? { mediaUrl: b.mediaUrl || null } : {}), ...(b.fileName !== undefined ? { fileName: b.fileName || null } : {}),
      ...(b.interactiveData !== undefined ? { interactiveData: b.interactiveData } : {}), variables: b.variables ? asArray(b.variables) : templateVariables(content),
      ...(b.language !== undefined ? { language: String(b.language) } : {}), ...(b.isQuickReply !== undefined ? { isQuickReply: Boolean(b.isQuickReply) } : {}),
      ...(b.wabaStatus !== undefined ? { wabaStatus: String(b.wabaStatus) } : {}), version: { increment: 1 }, parentId: current.parentId,
    } }));
  });
  fastify.delete('/templates/:id', async (request) => { const { id } = request.params as any; const result = await fastify.prisma.messageTemplate.deleteMany({ where: { id, userId: request.user.id } }); return ok({ deleted: result.count > 0 }); });
  fastify.post('/templates/:id/duplicate', async (request, reply) => { const { id } = request.params as any; const source = await fastify.prisma.messageTemplate.findFirst({ where: { id, userId: request.user.id } }); if (!source) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Template not found' } }); return reply.code(201).send(ok(await fastify.prisma.messageTemplate.create({ data: { userId: source.userId, name: `${source.name} Copy`, category: source.category, type: source.type, content: source.content, mediaUrl: source.mediaUrl, fileName: source.fileName, interactiveData: source.interactiveData || undefined, variables: source.variables, language: source.language, isQuickReply: source.isQuickReply, wabaStatus: source.wabaStatus, parentId: null, version: 1 } }))); });
  fastify.get('/templates/:id/history', async (request) => { const { id } = request.params as any; return ok(await fastify.prisma.messageTemplate.findMany({ where: { userId: request.user.id, OR: [{ id }, { parentId: id }] }, orderBy: { createdAt: 'desc' } })); });
  fastify.post('/templates/:id/preview', async (request, reply) => { const { id } = request.params as any; const template = await fastify.prisma.messageTemplate.findFirst({ where: { id, userId: request.user.id } }); if (!template) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Template not found' } }); return ok({ ...template, rendered: renderTemplate(template.content, (request.body as JsonBody)?.variables || {}) }); });

  // Campaign lifecycle
  fastify.get('/campaigns', async (request) => ok(await fastify.prisma.campaign.findMany({ where: { userId: request.user.id }, include: { instance: { select: { id: true, name: true } }, template: { select: { id: true, name: true } } }, orderBy: { createdAt: 'desc' } })));
  fastify.get('/campaigns/:id', async (request, reply) => { const { id } = request.params as any; const item = await fastify.prisma.campaign.findFirst({ where: { id, userId: request.user.id }, include: { recipients: { orderBy: { createdAt: 'asc' } } } }); return item ? ok(item) : reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Campaign not found' } }); });
  fastify.post('/campaigns', async (request, reply) => {
    const b = request.body as JsonBody; if (!await ownsInstance(fastify, request.user.id, String(b.instanceId))) return reply.code(404).send({ success: false, error: { code: 'INSTANCE_NOT_FOUND', message: 'Instance not found' } });
    const template = b.templateId ? await fastify.prisma.messageTemplate.findFirst({ where: { id: b.templateId, userId: request.user.id } }) : null;
    const contactWhere: any = { userId: request.user.id, isOptedOut: false, ...(asArray(b.contactIds).length ? { id: { in: asArray(b.contactIds) } } : {}), ...(asArray(b.groupIds).length ? { groupMembers: { some: { groupId: { in: asArray(b.groupIds) } } } } : {}) };
    const contacts = (asArray(b.contactIds).length || asArray(b.groupIds).length || b.allContacts) ? await fastify.prisma.contact.findMany({ where: contactWhere }) : [];
    const recipients = unique([...contacts.map((c: any) => c.phone), ...asArray(b.recipients).map(cleanPhone)].filter((p) => p.length >= 7));
    const contactByPhone = new Map(contacts.map((c: any) => [c.phone, c]));
    const optionValues = typeof b.options === 'string' ? b.options.split(',').map((v: string) => v.trim()).filter(Boolean) : [];
    const generatedInteractive = b.type === 'POLL' ? { name: String(b.content || 'Poll'), values: optionValues, selectableCount: 1 }
      : b.type === 'BUTTON' ? { body: String(b.content || ''), buttons: optionValues.map((buttonText: string, index: number) => ({ buttonId: `button-${index + 1}`, buttonText })) }
      : b.type === 'LIST' ? { body: String(b.content || ''), buttonText: 'Choose', sections: [{ title: 'Options', rows: optionValues.map((title: string, index: number) => ({ rowId: `row-${index + 1}`, title })) }] }
      : undefined;
    const campaign = await fastify.prisma.campaign.create({ data: { userId: request.user.id, instanceId: String(b.instanceId), templateId: template?.id || null, name: String(b.name), type: b.type || template?.type || 'TEXT', content: String(b.content ?? template?.content ?? ''), mediaUrl: b.mediaUrl ?? template?.mediaUrl ?? null, fileName: b.fileName ?? template?.fileName ?? null, interactiveData: b.interactiveData ?? generatedInteractive ?? template?.interactiveData ?? undefined, speedPerMinute: Math.max(1, Math.min(Number(b.speedPerMinute) || 15, 120)), scheduledAt: b.scheduledAt ? new Date(b.scheduledAt) : null, totalRecipients: recipients.length, recipients: { create: recipients.map((phone) => { const c: any = contactByPhone.get(phone); return { phone, contactId: c?.id || null, name: c?.name || null, variables: { name: c?.name || '', company: c?.company || '', phone, ...(c?.customFields as any || {}) } }; }) } } });
    return reply.code(201).send(ok(campaign));
  });
  const findCampaign = (id: string, userId: string) => fastify.prisma.campaign.findFirst({ where: { id, userId } });
  fastify.post('/campaigns/:id/launch', async (request, reply) => { const { id } = request.params as any; const item = await findCampaign(id, request.user.id); if (!item) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Campaign not found' } }); const runAt = item.scheduledAt && item.scheduledAt > new Date() ? item.scheduledAt : new Date(); await fastify.prisma.campaign.update({ where: { id }, data: { status: runAt > new Date() ? 'SCHEDULED' : 'RUNNING', scheduledAt: runAt } }); await fastify.queues.campaigns.add('dispatch', { campaignId: id }, { jobId: `campaign-${id}`, delay: Math.max(0, runAt.getTime() - Date.now()) }); return ok({ id, status: runAt > new Date() ? 'SCHEDULED' : 'RUNNING', scheduledAt: runAt }); });
  fastify.post('/campaigns/:id/pause', async (request, reply) => { const { id } = request.params as any; const item = await findCampaign(id, request.user.id); if (!item) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Campaign not found' } }); await fastify.prisma.campaign.update({ where: { id }, data: { status: 'PAUSED' } }); const job = await fastify.queues.campaigns.getJob(`campaign-${id}`); if (job) await job.remove().catch(() => undefined); return ok({ id, status: 'PAUSED' }); });
  fastify.post('/campaigns/:id/resume', async (request, reply) => { const { id } = request.params as any; const item = await findCampaign(id, request.user.id); if (!item) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Campaign not found' } }); await fastify.prisma.campaign.update({ where: { id }, data: { status: 'RUNNING', scheduledAt: new Date() } }); await fastify.queues.campaigns.add('dispatch', { campaignId: id }, { jobId: `campaign-${id}-${Date.now()}` }); return ok({ id, status: 'RUNNING' }); });
  fastify.post('/campaigns/:id/retry-failed', async (request, reply) => { const { id } = request.params as any; const item = await findCampaign(id, request.user.id); if (!item) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Campaign not found' } }); const changed = await fastify.prisma.campaignRecipient.updateMany({ where: { campaignId: id, status: 'FAILED' }, data: { status: 'PENDING', error: null } }); await fastify.prisma.campaign.update({ where: { id }, data: { status: 'RUNNING', failedCount: { decrement: Math.min(item.failedCount, changed.count) } } }); await fastify.queues.campaigns.add('dispatch', { campaignId: id }, { jobId: `campaign-retry-${id}-${Date.now()}` }); return ok({ retried: changed.count }); });
  fastify.post('/campaigns/:id/duplicate', async (request, reply) => { const { id } = request.params as any; const source = await fastify.prisma.campaign.findFirst({ where: { id, userId: request.user.id }, include: { recipients: true } }); if (!source) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Campaign not found' } }); const copy = await fastify.prisma.campaign.create({ data: { userId: source.userId, instanceId: source.instanceId, templateId: source.templateId, name: `${source.name} Copy`, type: source.type, content: source.content, mediaUrl: source.mediaUrl, fileName: source.fileName, interactiveData: source.interactiveData || undefined, speedPerMinute: source.speedPerMinute, totalRecipients: source.recipients.length, recipients: { create: source.recipients.map((r: any) => ({ phone: r.phone, name: r.name, contactId: r.contactId, variables: r.variables || undefined })) } } }); return reply.code(201).send(ok(copy)); });
  fastify.post('/campaigns/:id/test', async (request, reply) => { const { id } = request.params as any; const b = request.body as JsonBody; const campaign = await findCampaign(id, request.user.id); if (!campaign) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Campaign not found' } }); const phone = cleanPhone(b.phone); const messageId = crypto.randomUUID(); const content = renderTemplate(campaign.content, b.variables || { name: 'Test Contact', company: 'Test Company', phone }); await fastify.prisma.messageLog.create({ data: { instanceId: campaign.instanceId, messageId, toJid: phone, type: campaign.type === 'LIST' ? 'TEMPLATE' : campaign.type, content, mediaUrl: campaign.mediaUrl, status: 'QUEUED' } }); await fastify.queues.outbound.add('campaign-test', { messageId, instanceId: campaign.instanceId, to: phone, type: campaign.type === 'LIST' ? 'TEMPLATE' : campaign.type, content, mediaUrl: campaign.mediaUrl || undefined, fileName: campaign.fileName || undefined, interactiveType: campaign.type === 'LIST' ? 'LIST' : campaign.type === 'BUTTON' ? 'BUTTONS' : undefined, interactiveData: campaign.interactiveData as any, createdAt: new Date().toISOString(), metadata: { testCampaignId: id } }, { jobId: messageId }); return ok({ messageId }); });

  // Automation rules, providers and knowledge base
  fastify.get('/automations', async (request) => ok(await fastify.prisma.automationRule.findMany({ where: { userId: request.user.id }, include: { aiProvider: { select: { id: true, name: true, model: true } }, knowledgeBase: { select: { id: true, name: true } }, _count: { select: { runs: true } } }, orderBy: { priority: 'asc' } })));
  fastify.post('/automations', async (request, reply) => {
    const b = request.body as JsonBody;
    if (!await ownsInstance(fastify, request.user.id, String(b.instanceId))) return reply.code(404).send({ success: false, error: { code: 'INSTANCE_NOT_FOUND', message: 'Instance not found' } });
    const toolIds = asArray(b.toolIds);
    const [provider, knowledgeBase, template, tools] = await Promise.all([
      b.aiProviderId ? fastify.prisma.aiProviderConfig.findFirst({ where: { id: b.aiProviderId, userId: request.user.id } }) : null,
      b.knowledgeBaseId ? fastify.prisma.knowledgeBase.findFirst({ where: { id: b.knowledgeBaseId, userId: request.user.id } }) : null,
      b.templateId ? fastify.prisma.messageTemplate.findFirst({ where: { id: b.templateId, userId: request.user.id } }) : null,
      fastify.prisma.agentTool.findMany({ where: { id: { in: toolIds }, userId: request.user.id, enabled: true }, select: { id: true } }),
    ]);
    if ((b.aiProviderId && !provider) || (b.knowledgeBaseId && !knowledgeBase) || (b.templateId && !template) || tools.length !== toolIds.length) return reply.code(400).send({ success: false, error: { code: 'INVALID_RELATION', message: 'Provider, knowledge base, template or tool does not belong to this account' } });
    return reply.code(201).send(ok(await fastify.prisma.automationRule.create({ data: { userId: request.user.id, instanceId: b.instanceId, name: String(b.name), type: b.type, enabled: b.enabled !== false, priority: Number(b.priority) || 100, keywords: asArray(b.keywords), responseText: b.responseText || null, systemPrompt: b.systemPrompt || null, businessHours: b.businessHours || undefined, webhookUrl: b.webhookUrl || null, handoffOnMatch: Boolean(b.handoffOnMatch), replyOnceHours: Number(b.replyOnceHours) || 0, toolIds, aiProviderId: provider?.id || null, knowledgeBaseId: knowledgeBase?.id || null, templateId: template?.id || null } })));
  });
  fastify.put('/automations/:id', async (request, reply) => { const { id } = request.params as any; const current = await fastify.prisma.automationRule.findFirst({ where: { id, userId: request.user.id } }); if (!current) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Automation not found' } }); const b = request.body as JsonBody; const toolIds = b.toolIds === undefined ? undefined : asArray(b.toolIds); if (toolIds) { const count = await fastify.prisma.agentTool.count({ where: { id: { in: toolIds }, userId: request.user.id } }); if (count !== toolIds.length) return reply.code(400).send({ success: false, error: { code: 'INVALID_TOOL', message: 'One or more tools do not belong to this account' } }); } return ok(await fastify.prisma.automationRule.update({ where: { id }, data: {
    ...(b.name !== undefined ? { name: String(b.name) } : {}), ...(b.type !== undefined ? { type: b.type } : {}), ...(b.enabled !== undefined ? { enabled: Boolean(b.enabled) } : {}),
    ...(b.priority !== undefined ? { priority: Number(b.priority) } : {}), ...(b.keywords !== undefined ? { keywords: asArray(b.keywords) } : {}),
    ...(b.responseText !== undefined ? { responseText: b.responseText || null } : {}), ...(b.systemPrompt !== undefined ? { systemPrompt: b.systemPrompt || null } : {}),
    ...(b.businessHours !== undefined ? { businessHours: b.businessHours } : {}), ...(b.webhookUrl !== undefined ? { webhookUrl: b.webhookUrl || null } : {}),
    ...(b.handoffOnMatch !== undefined ? { handoffOnMatch: Boolean(b.handoffOnMatch) } : {}), ...(b.replyOnceHours !== undefined ? { replyOnceHours: Number(b.replyOnceHours) } : {}),
    ...(toolIds !== undefined ? { toolIds } : {}),
  } })); });
  fastify.delete('/automations/:id', async (request) => { const { id } = request.params as any; const result = await fastify.prisma.automationRule.deleteMany({ where: { id, userId: request.user.id } }); return ok({ deleted: result.count > 0 }); });
  fastify.get('/automations/:id/runs', async (request) => { const { id } = request.params as any; return ok(await fastify.prisma.automationRun.findMany({ where: { automation: { id, userId: request.user.id } }, orderBy: { createdAt: 'desc' }, take: 200 })); });
  fastify.get('/ai-providers', async (request) => ok(await fastify.prisma.aiProviderConfig.findMany({ where: { userId: request.user.id }, select: { id: true, name: true, provider: true, model: true, embeddingModel: true, baseUrl: true, isDefault: true, createdAt: true, updatedAt: true } })));
  fastify.post('/ai-providers', async (request, reply) => { const b = request.body as JsonBody; if (b.isDefault) await fastify.prisma.aiProviderConfig.updateMany({ where: { userId: request.user.id }, data: { isDefault: false } }); const item = await fastify.prisma.aiProviderConfig.create({ data: { userId: request.user.id, name: String(b.name), provider: b.provider || 'openai-compatible', model: String(b.model), embeddingModel: b.embeddingModel || 'text-embedding-3-small', baseUrl: b.baseUrl || 'https://api.openai.com/v1', apiKeyEncrypted: encryptSecret(String(b.apiKey)), isDefault: Boolean(b.isDefault) } }); return reply.code(201).send(ok({ ...item, apiKeyEncrypted: undefined })); });
  fastify.delete('/ai-providers/:id', async (request) => { const { id } = request.params as any; const result = await fastify.prisma.aiProviderConfig.deleteMany({ where: { id, userId: request.user.id } }); return ok({ deleted: result.count > 0 }); });
  fastify.get('/knowledge-bases', async (request) => ok(await fastify.prisma.knowledgeBase.findMany({ where: { userId: request.user.id }, include: { documents: { include: { _count: { select: { chunks: true } } } } }, orderBy: { updatedAt: 'desc' } })));
  fastify.post('/knowledge-bases', async (request, reply) => { const b = request.body as JsonBody; const kb = await fastify.prisma.knowledgeBase.create({ data: { userId: request.user.id, name: String(b.name), description: b.description || null, documents: { create: (Array.isArray(b.documents) ? b.documents : []).map((d: any) => ({ title: String(d.title), content: String(d.content), sourceUrl: d.sourceUrl || null })) } }, include: { documents: true } }); const indexed = await Promise.all(kb.documents.map((document: any) => indexDocument(fastify, request.user.id, document.id, b.aiProviderId))); return reply.code(201).send(ok({ ...kb, indexing: indexed })); });
  fastify.post('/knowledge-bases/:id/documents', async (request, reply) => { const { id } = request.params as any; const b = request.body as JsonBody; const kb = await fastify.prisma.knowledgeBase.findFirst({ where: { id, userId: request.user.id } }); if (!kb) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Knowledge base not found' } }); const document = await fastify.prisma.knowledgeDocument.create({ data: { knowledgeBaseId: id, title: String(b.title), content: String(b.content), sourceUrl: b.sourceUrl || null } }); return reply.code(201).send(ok({ ...document, indexing: await indexDocument(fastify, request.user.id, document.id, b.aiProviderId) })); });
  fastify.post('/knowledge-bases/:id/index', async (request, reply) => { const { id } = request.params as any; const b = request.body as JsonBody; const kb = await fastify.prisma.knowledgeBase.findFirst({ where: { id, userId: request.user.id }, include: { documents: true } }); if (!kb) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Knowledge base not found' } }); return ok(await Promise.all(kb.documents.map((document: any) => indexDocument(fastify, request.user.id, document.id, b.aiProviderId)))); });
  fastify.post('/knowledge-bases/:id/search', async (request, reply) => { const { id } = request.params as any; const b = request.body as JsonBody; const kb = await fastify.prisma.knowledgeBase.findFirst({ where: { id, userId: request.user.id }, include: { documents: { include: { chunks: true } } } }); if (!kb) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Knowledge base not found' } }); const provider = b.aiProviderId ? await fastify.prisma.aiProviderConfig.findFirst({ where: { id: b.aiProviderId, userId: request.user.id } }) : await fastify.prisma.aiProviderConfig.findFirst({ where: { userId: request.user.id, isDefault: true } }); let vector: number[] = []; if (provider) try { [vector] = await embedTexts(provider, [String(b.query || '')]); } catch {} const terms = String(b.query || '').toLowerCase().split(/\W+/).filter((term) => term.length > 2); const results = kb.documents.flatMap((document: any) => document.chunks.map((chunk: any) => ({ documentId: document.id, title: document.title, content: chunk.content, score: vector.length && chunk.embedding.length ? cosineSimilarity(vector, chunk.embedding) : terms.filter((term) => chunk.content.toLowerCase().includes(term)).length / Math.max(terms.length, 1) }))).sort((a: any, z: any) => z.score - a.score).slice(0, Math.min(Number(b.limit || 6), 20)); return ok(results); });
  fastify.delete('/knowledge-bases/:id', async (request) => { const { id } = request.params as any; const result = await fastify.prisma.knowledgeBase.deleteMany({ where: { id, userId: request.user.id } }); return ok({ deleted: result.count > 0 }); });

  fastify.get('/agent-tools', async (request) => ok((await fastify.prisma.agentTool.findMany({ where: { userId: request.user.id }, orderBy: { createdAt: 'desc' } })).map(({ headersEncrypted, ...tool }: any) => ({ ...tool, hasHeaders: Boolean(headersEncrypted) }))));
  fastify.post('/agent-tools', async (request, reply) => { const b = request.body as JsonBody; const name = String(b.name || '').trim(); if (!/^[A-Za-z0-9_-]{1,64}$/.test(name)) return reply.code(400).send({ success: false, error: { code: 'INVALID_NAME', message: 'Tool name may contain letters, numbers, underscore and dash' } }); let endpointUrl: string; try { endpointUrl = safeActionUrl(String(b.endpointUrl)); } catch (error) { return reply.code(400).send({ success: false, error: { code: 'INVALID_URL', message: error instanceof Error ? error.message : 'Invalid URL' } }); } const tool = await fastify.prisma.agentTool.create({ data: { userId: request.user.id, name, description: String(b.description || name), endpointUrl, method: String(b.method || 'POST').toUpperCase(), inputSchema: b.inputSchema || { type: 'object', properties: {} }, headersEncrypted: b.headers ? encryptSecret(JSON.stringify(b.headers)) : null, timeoutMs: Math.min(30000, Math.max(1000, Number(b.timeoutMs || 15000))), enabled: b.enabled !== false } }); const { headersEncrypted, ...safe } = tool; return reply.code(201).send(ok({ ...safe, hasHeaders: Boolean(headersEncrypted) })); });
  fastify.patch('/agent-tools/:id', async (request, reply) => { const { id } = request.params as any; const b = request.body as JsonBody; const tool = await fastify.prisma.agentTool.findFirst({ where: { id, userId: request.user.id } }); if (!tool) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Tool not found' } }); let endpointUrl: string | undefined; if (b.endpointUrl) try { endpointUrl = safeActionUrl(String(b.endpointUrl)); } catch (error) { return reply.code(400).send({ success: false, error: { code: 'INVALID_URL', message: error instanceof Error ? error.message : 'Invalid URL' } }); } const updated = await fastify.prisma.agentTool.update({ where: { id }, data: { ...(b.description !== undefined ? { description: String(b.description) } : {}), ...(endpointUrl ? { endpointUrl } : {}), ...(b.method ? { method: String(b.method).toUpperCase() } : {}), ...(b.inputSchema ? { inputSchema: b.inputSchema } : {}), ...(b.headers ? { headersEncrypted: encryptSecret(JSON.stringify(b.headers)) } : {}), ...(b.enabled !== undefined ? { enabled: Boolean(b.enabled) } : {}), ...(b.timeoutMs !== undefined ? { timeoutMs: Math.min(30000, Math.max(1000, Number(b.timeoutMs))) } : {}) } }); const { headersEncrypted, ...safe } = updated; return ok({ ...safe, hasHeaders: Boolean(headersEncrypted) }); });
  fastify.delete('/agent-tools/:id', async (request) => { const { id } = request.params as any; const result = await fastify.prisma.agentTool.deleteMany({ where: { id, userId: request.user.id } }); return ok({ deleted: result.count > 0 }); });

  // Shared team inbox
  fastify.get('/conversations', async (request) => {
    const q = request.query as JsonBody;
    const rawConversations = await fastify.prisma.conversation.findMany({
      where: {
        userId: request.user.id,
        ...(q.instanceId ? { instanceId: String(q.instanceId) } : {}),
        ...(q.status ? { status: q.status } : {}),
        ...(q.assigneeId ? { assigneeId: String(q.assigneeId) } : {}),
      },
      include: {
        contact: true,
        assignee: { select: { id: true, name: true, email: true } },
        notes: {
          include: { user: { select: { id: true, name: true } } },
          orderBy: { createdAt: 'desc' },
          take: 5,
        },
      },
      orderBy: { lastMessageAt: 'desc' },
      take: 500,
    });

    const mapped = await Promise.all(
      rawConversations.map(async (c) => {
        let chatJid = c.chatJid;
        let contact = c.contact;
        if (chatJid.endsWith('@lid')) {
          const mappedPhone = await fastify.redis.get(`map:lid_to_pn:${chatJid}`);
          if (mappedPhone) {
            chatJid = mappedPhone;
            const cleanDigits = mappedPhone.split('@')[0].replace(/\D/g, '');
            if (contact) {
              contact = { ...contact, phone: cleanDigits };
            }
          }
        }
        return { ...c, chatJid, contact };
      })
    );
    return ok(mapped);
  });

  fastify.get('/conversations/:id/messages', async (request, reply) => {
    const { id } = request.params as any;
    const conversation = await fastify.prisma.conversation.findFirst({ where: { id, userId: request.user.id } });
    if (!conversation) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Conversation not found' } });
    const chatJid = conversation.chatJid;
    const mappedPhone = chatJid.endsWith('@lid') ? await fastify.redis.get(`map:lid_to_pn:${chatJid}`) : null;
    const searchTargets = [chatJid.split('@')[0]];
    if (mappedPhone) searchTargets.push(mappedPhone.split('@')[0]);

    const messages = await fastify.prisma.messageLog.findMany({
      where: {
        instanceId: conversation.instanceId,
        OR: [
          { conversationId: id },
          ...searchTargets.map((t) => ({ toJid: { contains: t } })),
          ...searchTargets.map((t) => ({ fromJid: { contains: t } })),
        ],
      },
      orderBy: { createdAt: 'asc' },
      take: 1000,
    });

    // Resolve any raw LID in message results
    const mappedMessages = await Promise.all(
      messages.map(async (msg) => {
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

    return ok(mappedMessages);
  });
  fastify.patch('/conversations/:id', async (request, reply) => {
    const { id } = request.params as any; const b = request.body as JsonBody;
    const current = await fastify.prisma.conversation.findFirst({ where: { id, userId: request.user.id } });
    if (!current) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Conversation not found' } });
    if (b.assigneeId && b.assigneeId !== request.user.id) {
      const member = await fastify.prisma.teamMembership.findFirst({ where: { accountOwnerId: request.user.id, memberId: b.assigneeId, isActive: true } });
      if (!member) return reply.code(400).send({ success: false, error: { code: 'INVALID_ASSIGNEE', message: 'Assignee is not an active member of this account' } });
    }
    return ok(await fastify.prisma.conversation.update({ where: { id }, data: { ...(b.status ? { status: b.status } : {}), ...(b.priority ? { priority: b.priority } : {}), ...(b.assigneeId !== undefined ? { assigneeId: b.assigneeId || null } : {}), ...(b.tags ? { tags: asArray(b.tags) } : {}), ...(b.aiEnabled !== undefined ? { aiEnabled: Boolean(b.aiEnabled) } : {}) } }));
  });
  fastify.post('/conversations/:id/notes', async (request, reply) => { const { id } = request.params as any; const b = request.body as JsonBody; const conversation = await fastify.prisma.conversation.findFirst({ where: { id, userId: request.user.id } }); if (!conversation) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Conversation not found' } }); return reply.code(201).send(ok(await fastify.prisma.conversationNote.create({ data: { conversationId: id, userId: request.user.actorId || request.user.id, body: String(b.body) } }))); });
  fastify.post('/conversations/:id/lock', async (request, reply) => { const { id } = request.params as any; const actorId = request.user.actorId || request.user.id; const now = new Date(); const expires = new Date(Date.now() + 120000); const changed = await fastify.prisma.conversation.updateMany({ where: { id, userId: request.user.id, OR: [{ lockExpiresAt: null }, { lockExpiresAt: { lt: now } }, { lockUserId: actorId }] }, data: { lockUserId: actorId, lockExpiresAt: expires } }); if (!changed.count) return reply.code(409).send({ success: false, error: { code: 'CONVERSATION_LOCKED', message: 'Another agent is replying to this conversation' } }); return ok({ locked: true, expiresAt: expires }); });
  fastify.delete('/conversations/:id/lock', async (request) => { const { id } = request.params as any; const actorId = request.user.actorId || request.user.id; await fastify.prisma.conversation.updateMany({ where: { id, userId: request.user.id, lockUserId: actorId }, data: { lockUserId: null, lockExpiresAt: null } }); return ok({ locked: false }); });
  fastify.post('/conversations/:id/presence', async (request, reply) => { const { id } = request.params as any; const b = request.body as JsonBody; const conversation = await fastify.prisma.conversation.findFirst({ where: { id, userId: request.user.id } }); if (!conversation) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Conversation not found' } }); const actorId = request.user.actorId || request.user.id; const actor = await fastify.prisma.user.findUnique({ where: { id: actorId }, select: { id: true, name: true } }); const payload = { userId: actorId, name: actor?.name || request.user.email, state: b.state === 'typing' ? 'typing' : 'online', expiresAt: Date.now() + 15000 }; await fastify.redis.hset(`crm:presence:${id}`, actorId, JSON.stringify(payload)); await fastify.redis.expire(`crm:presence:${id}`, 30); await fastify.redis.publish('instance:events', JSON.stringify({ instanceId: conversation.instanceId, event: 'crm:presence', data: { conversationId: id, ...payload } })); return ok(payload); });
  fastify.get('/conversations/:id/presence', async (request, reply) => { const { id } = request.params as any; const conversation = await fastify.prisma.conversation.findFirst({ where: { id, userId: request.user.id } }); if (!conversation) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Conversation not found' } }); const values = await fastify.redis.hgetall(`crm:presence:${id}`); const now = Date.now(); const entries = Object.entries(values).flatMap(([userId, raw]) => { try { const item = JSON.parse(raw); if (item.expiresAt > now) return [item]; fastify.redis.hdel(`crm:presence:${id}`, userId).catch(() => undefined); } catch {} return []; }); return ok(entries); });
  fastify.post('/conversations/:id/send', async (request, reply) => { const { id } = request.params as any; const b = request.body as JsonBody; const actorId = request.user.actorId || request.user.id; const conversation = await fastify.prisma.conversation.findFirst({ where: { id, userId: request.user.id } }); if (!conversation) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Conversation not found' } }); if (conversation.lockUserId && conversation.lockUserId !== actorId && conversation.lockExpiresAt && conversation.lockExpiresAt > new Date()) return reply.code(409).send({ success: false, error: { code: 'CONVERSATION_LOCKED', message: 'Another agent is replying to this conversation' } }); const messageId = crypto.randomUUID(); const content = String(b.content || ''); await fastify.prisma.messageLog.create({ data: { instanceId: conversation.instanceId, conversationId: id, sentByUserId: actorId, messageId, toJid: conversation.chatJid, type: b.type || 'TEXT', content, mediaUrl: b.mediaUrl || null, status: 'QUEUED' } }); await fastify.prisma.conversation.update({ where: { id }, data: { status: 'OPEN', assigneeId: conversation.assigneeId || actorId, lastMessageAt: new Date(), lockUserId: null, lockExpiresAt: null } }); await fastify.queues.outbound.add('inbox-send', { messageId, instanceId: conversation.instanceId, to: conversation.chatJid, type: b.type || 'TEXT', content, mediaUrl: b.mediaUrl, fileName: b.fileName, createdAt: new Date().toISOString(), metadata: { conversationId: id, sentByUserId: actorId } }, { jobId: messageId }); return reply.code(202).send(ok({ messageId })); });

  // Team management and supervisor metrics
  fastify.get('/team', async (request) => { const owner = await fastify.prisma.user.findUnique({ where: { id: request.user.id }, select: { id: true, name: true, email: true } }); const memberships = await fastify.prisma.teamMembership.findMany({ where: { accountOwnerId: request.user.id }, include: { member: { select: { id: true, name: true, email: true } } }, orderBy: { createdAt: 'asc' } }); return ok([{ id: `owner-${owner?.id}`, role: 'OWNER', isActive: true, member: owner }, ...memberships]); });
  fastify.post('/team', async (request, reply) => { const b = request.body as JsonBody; if (!['OWNER', 'ADMIN', 'API_CLIENT'].includes(request.user.role)) return reply.code(403).send({ success: false, error: { code: 'FORBIDDEN', message: 'Only owners and admins can add team members' } }); const email = String(b.email).toLowerCase(); let member = await fastify.prisma.user.findUnique({ where: { email } }); if (!member) { if (!b.password || String(b.password).length < 8) return reply.code(400).send({ success: false, error: { code: 'PASSWORD_REQUIRED', message: 'A password of at least 8 characters is required for a new member' } }); member = await fastify.prisma.user.create({ data: { email, name: String(b.name || email.split('@')[0]), passwordHash: await bcrypt.hash(String(b.password), 10), role: 'USER' } }); } if (member.id === request.user.id) return reply.code(400).send({ success: false, error: { code: 'INVALID_MEMBER', message: 'Account owner is already on the team' } }); const membership = await fastify.prisma.teamMembership.upsert({ where: { accountOwnerId_memberId: { accountOwnerId: request.user.id, memberId: member.id } }, create: { accountOwnerId: request.user.id, memberId: member.id, role: b.role || 'AGENT' }, update: { role: b.role || 'AGENT', isActive: true }, include: { member: { select: { id: true, name: true, email: true } } } }); return reply.code(201).send(ok(membership)); });
  fastify.patch('/team/:id', async (request, reply) => { const { id } = request.params as any; if (!['OWNER', 'ADMIN', 'API_CLIENT'].includes(request.user.role)) return reply.code(403).send({ success: false, error: { code: 'FORBIDDEN', message: 'Only owners and admins can manage team members' } }); const b = request.body as JsonBody; const result = await fastify.prisma.teamMembership.updateMany({ where: { id, accountOwnerId: request.user.id }, data: { ...(b.role ? { role: b.role } : {}), ...(b.isActive !== undefined ? { isActive: Boolean(b.isActive) } : {}) } }); return ok({ updated: result.count > 0 }); });
  fastify.get('/team/performance', async (request) => { const members = await fastify.prisma.teamMembership.findMany({ where: { accountOwnerId: request.user.id, isActive: true }, include: { member: { select: { id: true, name: true, email: true } } } }); const rows = await Promise.all([{ member: { id: request.user.id, name: 'Owner', email: request.user.email }, role: 'OWNER' }, ...members].map(async (m: any) => ({ ...m, assigned: await fastify.prisma.conversation.count({ where: { userId: request.user.id, assigneeId: m.member.id } }), open: await fastify.prisma.conversation.count({ where: { userId: request.user.id, assigneeId: m.member.id, status: 'OPEN' } }), resolved: await fastify.prisma.conversation.count({ where: { userId: request.user.id, assigneeId: m.member.id, status: 'RESOLVED' } }), messagesSent: await fastify.prisma.messageLog.count({ where: { sentByUserId: m.member.id } }) }))); return ok(rows); });
};
