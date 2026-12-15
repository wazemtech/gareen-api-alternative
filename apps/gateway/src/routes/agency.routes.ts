import { FastifyPluginAsync } from 'fastify';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

type Body = Record<string, any>;
const slugify = (value: unknown) => String(value || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const agencyRoutes: FastifyPluginAsync = async (fastify) => {
  const dashboard = { preHandler: fastify.authenticateAny };

  fastify.get('/public/branding', async (request) => {
    const query = request.query as Body;
    const host = String(query.host || request.hostname || '').split(':')[0];
    const agency = await fastify.prisma.agency.findFirst({
      where: { OR: [{ customDomain: host }, ...(query.slug ? [{ slug: String(query.slug) }] : [])] },
      select: { name: true, slug: true, customDomain: true, logoUrl: true, faviconUrl: true, primaryColor: true, supportEmail: true, companyName: true, hidePlatformBranding: true },
    });
    return { success: true, data: agency || null };
  });

  fastify.get('/', dashboard, async (request) => ({ success: true, data: await fastify.prisma.agency.findMany({ where: { ownerId: request.user.id }, include: { _count: { select: { customers: true, subscriptions: true } } }, orderBy: { createdAt: 'desc' } }) }));
  fastify.post('/', dashboard, async (request, reply) => {
    const body = request.body as Body; const slug = slugify(body.slug || body.name);
    if (!body.name || !slug) return reply.code(400).send({ success: false, error: { code: 'INVALID_INPUT', message: 'Agency name is required' } });
    const agency = await fastify.prisma.agency.create({ data: { ownerId: request.user.id, name: String(body.name), slug, customDomain: body.customDomain || null, logoUrl: body.logoUrl || null, faviconUrl: body.faviconUrl || null, primaryColor: body.primaryColor || '#10b981', supportEmail: body.supportEmail || null, companyName: body.companyName || body.name, hidePlatformBranding: Boolean(body.hidePlatformBranding), planName: body.planName || 'AGENCY', instanceQuota: Number(body.instanceQuota || 25), monthlyMessageQuota: Number(body.monthlyMessageQuota || 100000), dailyPriceCents: Number(body.dailyPriceCents || 40) } });
    return reply.code(201).send({ success: true, data: agency });
  });
  fastify.patch('/:id', dashboard, async (request, reply) => {
    const { id } = request.params as { id: string }; const body = request.body as Body; const agency = await fastify.prisma.agency.findFirst({ where: { id, ownerId: request.user.id } });
    if (!agency) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Agency not found' } });
    return { success: true, data: await fastify.prisma.agency.update({ where: { id }, data: { ...(body.name !== undefined ? { name: String(body.name) } : {}), ...(body.slug ? { slug: slugify(body.slug) } : {}), ...(body.customDomain !== undefined ? { customDomain: body.customDomain || null } : {}), ...(body.logoUrl !== undefined ? { logoUrl: body.logoUrl || null } : {}), ...(body.faviconUrl !== undefined ? { faviconUrl: body.faviconUrl || null } : {}), ...(body.primaryColor ? { primaryColor: String(body.primaryColor) } : {}), ...(body.supportEmail !== undefined ? { supportEmail: body.supportEmail || null } : {}), ...(body.companyName !== undefined ? { companyName: body.companyName || null } : {}), ...(body.hidePlatformBranding !== undefined ? { hidePlatformBranding: Boolean(body.hidePlatformBranding) } : {}), ...(body.instanceQuota !== undefined ? { instanceQuota: Number(body.instanceQuota) } : {}), ...(body.monthlyMessageQuota !== undefined ? { monthlyMessageQuota: Number(body.monthlyMessageQuota) } : {}), ...(body.dailyPriceCents !== undefined ? { dailyPriceCents: Number(body.dailyPriceCents) } : {}) } }) };
  });

  fastify.get('/:id/customers', dashboard, async (request, reply) => {
    const { id } = request.params as any;
    if (!await fastify.prisma.agency.findFirst({ where: { id, ownerId: request.user.id } })) return reply.code(404).send({ success: false });
    const customers = await fastify.prisma.agencyCustomer.findMany({
      where: { agencyId: id },
      include: { user: { select: { id: true, name: true, email: true, createdAt: true, _count: { select: { instances: true } } } } },
      orderBy: { createdAt: 'desc' },
    });
    return { success: true, data: customers };
  });
  fastify.post('/:id/customers', dashboard, async (request, reply) => {
    const { id } = request.params as any; const body = request.body as Body; const agency = await fastify.prisma.agency.findFirst({ where: { id, ownerId: request.user.id }, include: { _count: { select: { customers: true } } } });
    if (!agency) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Agency not found' } });
    if (!body.email || !body.name || !body.password || String(body.password).length < 8) return reply.code(400).send({ success: false, error: { code: 'INVALID_INPUT', message: 'Name, email and an 8+ character password are required' } });
    let user = await fastify.prisma.user.findUnique({ where: { email: String(body.email).toLowerCase() } });
    if (!user) user = await fastify.prisma.user.create({ data: { name: String(body.name), email: String(body.email).toLowerCase(), passwordHash: await bcrypt.hash(String(body.password), 10) } });
    const customer = await fastify.prisma.agencyCustomer.upsert({ where: { agencyId_userId: { agencyId: id, userId: user.id } }, create: { agencyId: id, userId: user.id, companyName: body.companyName || null, instanceQuota: Number(body.instanceQuota || 3), monthlyMessageQuota: Number(body.monthlyMessageQuota || 10000) }, update: { companyName: body.companyName || null, instanceQuota: Number(body.instanceQuota || 3), monthlyMessageQuota: Number(body.monthlyMessageQuota || 10000), isActive: true } });
    return reply.code(201).send({ success: true, data: { ...customer, user: { id: user.id, name: user.name, email: user.email } } });
  });
  fastify.patch('/:agencyId/customers/:customerId', dashboard, async (request, reply) => { const { agencyId, customerId } = request.params as any; const body = request.body as Body; if (!await fastify.prisma.agency.findFirst({ where: { id: agencyId, ownerId: request.user.id } })) return reply.code(404).send({ success: false }); const updated = await fastify.prisma.agencyCustomer.updateMany({ where: { id: customerId, agencyId }, data: { ...(body.companyName !== undefined ? { companyName: body.companyName || null } : {}), ...(body.instanceQuota !== undefined ? { instanceQuota: Number(body.instanceQuota) } : {}), ...(body.monthlyMessageQuota !== undefined ? { monthlyMessageQuota: Number(body.monthlyMessageQuota) } : {}), ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}) } }); return { success: true, data: { updated: updated.count > 0 } }; });

  // Partner API: provision and manage linked-device instances inside a customer subaccount.
  fastify.get('/:agencyId/customers/:customerId/instances', dashboard, async (request, reply) => {
    const { agencyId, customerId } = request.params as any;
    const customer = await fastify.prisma.agencyCustomer.findFirst({ where: { id: customerId, agencyId, agency: { ownerId: request.user.id } } });
    if (!customer) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Customer subaccount not found' } });
    return { success: true, data: await fastify.prisma.instance.findMany({ where: { userId: customer.userId }, orderBy: { createdAt: 'desc' } }) };
  });
  fastify.post('/:agencyId/customers/:customerId/instances', dashboard, async (request, reply) => {
    const { agencyId, customerId } = request.params as any; const body = request.body as Body;
    const customer = await fastify.prisma.agencyCustomer.findFirst({ where: { id: customerId, agencyId, isActive: true, agency: { ownerId: request.user.id } }, include: { agency: true } });
    if (!customer) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Active customer subaccount not found' } });
    const [customerCount, agencyCount] = await Promise.all([fastify.prisma.instance.count({ where: { userId: customer.userId } }), fastify.prisma.instance.count({ where: { userId: { in: (await fastify.prisma.agencyCustomer.findMany({ where: { agencyId }, select: { userId: true } })).map((item) => item.userId) } } })]);
    if (customerCount >= customer.instanceQuota || agencyCount >= customer.agency.instanceQuota) return reply.code(403).send({ success: false, error: { code: 'INSTANCE_QUOTA_EXCEEDED', message: 'Customer or agency instance quota has been reached' } });
    const instance = await fastify.prisma.instance.create({ data: { userId: customer.userId, name: String(body.name || `Instance ${customerCount + 1}`), connectionType: 'BAILEYS', status: 'IDLE', webhookUrl: body.webhookUrl || null, webhookSecret: body.webhookSecret || null, proxyUrl: body.proxyUrl || null } });
    await fastify.redis.publish('instance:commands', JSON.stringify({ action: 'INIT', instanceId: instance.id }));
    return reply.code(201).send({ success: true, data: instance });
  });
  fastify.delete('/:agencyId/customers/:customerId/instances/:instanceId', dashboard, async (request, reply) => {
    const { agencyId, customerId, instanceId } = request.params as any;
    const customer = await fastify.prisma.agencyCustomer.findFirst({ where: { id: customerId, agencyId, agency: { ownerId: request.user.id } } });
    if (!customer || !await fastify.prisma.instance.findFirst({ where: { id: instanceId, userId: customer.userId } })) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Partner instance not found' } });
    await fastify.redis.publish('instance:commands', JSON.stringify({ action: 'TERMINATE', instanceId }));
    await fastify.prisma.instance.delete({ where: { id: instanceId } });
    return { success: true, data: { deleted: true } };
  });

  fastify.get('/:id/usage', dashboard, async (request, reply) => {
    const { id } = request.params as any; const agency = await fastify.prisma.agency.findFirst({ where: { id, ownerId: request.user.id }, include: { customers: true } }); if (!agency) return reply.code(404).send({ success: false });
    const userIds = agency.customers.map((item) => item.userId); const periodStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
    const [instances, messages, subscriptions] = await Promise.all([fastify.prisma.instance.count({ where: { userId: { in: userIds } } }), fastify.prisma.messageLog.count({ where: { instance: { userId: { in: userIds } }, createdAt: { gte: periodStart } } }), fastify.prisma.subscription.findMany({ where: { agencyId: id }, orderBy: { createdAt: 'desc' } })]);
    return { success: true, data: { customers: userIds.length, instances, messagesThisMonth: messages, instanceQuota: agency.instanceQuota, monthlyMessageQuota: agency.monthlyMessageQuota, estimatedDailyCostCents: instances * agency.dailyPriceCents, subscriptions } };
  });

  fastify.post('/:id/billing/checkout', dashboard, async (request, reply) => {
    const { id } = request.params as any; const body = request.body as Body; const agency = await fastify.prisma.agency.findFirst({ where: { id, ownerId: request.user.id } }); if (!agency) return reply.code(404).send({ success: false });
    const provider = String(body.provider || 'MANUAL').toUpperCase(); const amountCents = Number(body.amountCents || agency.dailyPriceCents * 30); const currency = String(body.currency || 'USD').toUpperCase();
    if (provider === 'STRIPE') {
      if (!process.env.STRIPE_SECRET_KEY) return reply.code(503).send({ success: false, error: { code: 'NOT_CONFIGURED', message: 'Stripe is not configured' } });
      const params = new URLSearchParams({ mode: 'subscription', success_url: String(body.successUrl), cancel_url: String(body.cancelUrl), 'line_items[0][price]': String(body.priceId || process.env.STRIPE_PRICE_ID), 'line_items[0][quantity]': '1', client_reference_id: id, 'metadata[agencyId]': id, 'metadata[userId]': request.user.id });
      const response = await fetch('https://api.stripe.com/v1/checkout/sessions', { method: 'POST', headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body: params }); const data = await response.json() as any; if (!response.ok) return reply.code(502).send({ success: false, error: { code: 'STRIPE_ERROR', message: data?.error?.message || 'Stripe checkout failed' } }); return { success: true, data: { provider, checkoutUrl: data.url, sessionId: data.id } };
    }
    if (provider === 'PAYPAL') {
      if (!process.env.PAYPAL_CLIENT_ID || !process.env.PAYPAL_CLIENT_SECRET || !process.env.PAYPAL_PLAN_ID) return reply.code(503).send({ success: false, error: { code: 'NOT_CONFIGURED', message: 'PayPal is not configured' } });
      const base = process.env.PAYPAL_BASE_URL || 'https://api-m.paypal.com'; const basic = Buffer.from(`${process.env.PAYPAL_CLIENT_ID}:${process.env.PAYPAL_CLIENT_SECRET}`).toString('base64'); const tokenRes = await fetch(`${base}/v1/oauth2/token`, { method: 'POST', headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=client_credentials' }); const token = await tokenRes.json() as any;
      const payRes = await fetch(`${base}/v1/billing/subscriptions`, { method: 'POST', headers: { Authorization: `Bearer ${token.access_token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ plan_id: body.planId || process.env.PAYPAL_PLAN_ID, custom_id: id, application_context: { return_url: body.successUrl, cancel_url: body.cancelUrl, brand_name: agency.companyName || agency.name } }) }); const data = await payRes.json() as any; if (!payRes.ok) return reply.code(502).send({ success: false, error: { code: 'PAYPAL_ERROR', message: data.message || 'PayPal checkout failed' } }); return { success: true, data: { provider, subscriptionId: data.id, checkoutUrl: data.links?.find((link: any) => link.rel === 'approve')?.href } };
    }
    if (provider === 'LOCAL') {
      if (!process.env.LOCAL_PAYMENT_URL || !process.env.LOCAL_PAYMENT_SECRET) return reply.code(503).send({ success: false, error: { code: 'NOT_CONFIGURED', message: 'Local payment gateway is not configured' } }); const reference = crypto.randomUUID(); const payload = `${reference}:${id}:${amountCents}:${currency}`; const signature = crypto.createHmac('sha256', process.env.LOCAL_PAYMENT_SECRET).update(payload).digest('hex'); const checkout = new URL(process.env.LOCAL_PAYMENT_URL); checkout.searchParams.set('reference', reference); checkout.searchParams.set('agencyId', id); checkout.searchParams.set('amount', String(amountCents)); checkout.searchParams.set('currency', currency); checkout.searchParams.set('signature', signature); return { success: true, data: { provider, checkoutUrl: checkout.toString(), reference } };
    }
    const subscription = await fastify.prisma.subscription.create({ data: { userId: request.user.id, agencyId: id, provider: 'MANUAL', status: 'ACTIVE', planName: body.planName || agency.planName, amountCents, currency, currentPeriodStart: new Date(), currentPeriodEnd: new Date(Date.now() + 30 * 86400000) } }); return reply.code(201).send({ success: true, data: subscription });
  });

  fastify.post('/billing/webhook/:provider', async (request, reply) => {
    const { provider: rawProvider } = request.params as any; const body = (request.body || {}) as Body; const provider = String(rawProvider).toUpperCase(); const supplied = String(request.headers['x-billing-webhook-secret'] || (request.query as Body).secret || '');
    if (!process.env.BILLING_WEBHOOK_SECRET || supplied !== process.env.BILLING_WEBHOOK_SECRET) return reply.code(401).send({ success: false });
    const eventId = String(body.id || body.eventId || crypto.randomUUID()); if (await fastify.prisma.billingTransaction.findUnique({ where: { providerEventId: eventId } })) return { success: true, duplicate: true };
    const object = body.data?.object || body.resource || body; const agencyId = object.metadata?.agencyId || object.custom_id || body.agencyId; const userId = object.metadata?.userId || body.userId; const subscriptionId = object.subscription || object.id; const paid = ['checkout.session.completed','invoice.paid','BILLING.SUBSCRIPTION.ACTIVATED','payment.completed','ACTIVE'].includes(String(body.type || body.event_type || body.status));
    await fastify.prisma.billingTransaction.create({ data: { agencyId: agencyId || null, provider: provider as any, providerEventId: eventId, type: String(body.type || body.event_type || 'payment'), amountCents: Number(body.amountCents || object.amount_total || 0), currency: String(body.currency || object.currency || 'USD').toUpperCase(), status: paid ? 'SUCCESS' : 'RECEIVED', payload: body } });
    if (agencyId && userId && subscriptionId) await fastify.prisma.subscription.upsert({ where: { providerSubscriptionId: String(subscriptionId) }, create: { userId, agencyId, provider: provider as any, status: paid ? 'ACTIVE' : 'TRIALING', planName: object.metadata?.planName || 'AGENCY', amountCents: Number(object.amount_total || 0), currency: String(object.currency || 'USD'), providerSubscriptionId: String(subscriptionId) }, update: { status: paid ? 'ACTIVE' : String(body.status || '').includes('CANCEL') ? 'CANCELLED' : 'PAST_DUE' } });
    return { success: true };
  });
};
