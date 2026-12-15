import { FastifyPluginAsync } from 'fastify';
import crypto from 'crypto';
import { executeOperationsRpc } from '../services/operations-rpc.js';

type Body = Record<string, any>;
const cleanPhone = (value: unknown) => String(value || '').replace(/\D/g, '');

export const commerceRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticateAny);
  fastify.get('/catalogs', async (request) => ({ success: true, data: await fastify.prisma.productCatalog.findMany({ where: { userId: request.user.id }, include: { instance: { select: { id: true, name: true, connectionType: true } }, products: { orderBy: { createdAt: 'desc' } }, _count: { select: { orders: true } } }, orderBy: { createdAt: 'desc' } }) }));
  fastify.post('/catalogs', async (request, reply) => { const body = request.body as Body; if (body.instanceId && !await fastify.prisma.instance.findFirst({ where: { id: body.instanceId, userId: request.user.id } })) return reply.code(404).send({ success: false, error: { code: 'INSTANCE_NOT_FOUND', message: 'Instance not found' } }); return reply.code(201).send({ success: true, data: await fastify.prisma.productCatalog.create({ data: { userId: request.user.id, instanceId: body.instanceId || null, name: String(body.name), metaCatalogId: body.metaCatalogId || null, currency: String(body.currency || 'USD').toUpperCase() } }) }); });
  fastify.put('/catalogs/:id', async (request, reply) => { const { id } = request.params as any; const body = request.body as Body; const catalog = await fastify.prisma.productCatalog.findFirst({ where: { id, userId: request.user.id } }); if (!catalog) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Catalog not found' } }); return { success: true, data: await fastify.prisma.productCatalog.update({ where: { id }, data: { ...(body.name ? { name: String(body.name) } : {}), ...(body.metaCatalogId !== undefined ? { metaCatalogId: body.metaCatalogId || null } : {}), ...(body.currency ? { currency: String(body.currency).toUpperCase() } : {}) } }) }; });
  fastify.delete('/catalogs/:id', async (request) => { const { id } = request.params as any; const result = await fastify.prisma.productCatalog.deleteMany({ where: { id, userId: request.user.id } }); return { success: true, data: { deleted: result.count > 0 } }; });
  fastify.post('/catalogs/:id/products', async (request, reply) => { const { id } = request.params as any; const body = request.body as Body; const catalog = await fastify.prisma.productCatalog.findFirst({ where: { id, userId: request.user.id } }); if (!catalog) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Catalog not found' } }); const product = await fastify.prisma.product.create({ data: { catalogId: id, retailerId: String(body.retailerId), name: String(body.name), description: body.description || null, imageUrl: body.imageUrl || null, productUrl: body.productUrl || null, priceAmount1000: Math.round(Number(body.price) * 1000), currency: String(body.currency || catalog.currency).toUpperCase(), stock: body.stock == null ? null : Number(body.stock), isActive: body.isActive !== false } }); return reply.code(201).send({ success: true, data: product }); });
  fastify.put('/products/:id', async (request, reply) => { const { id } = request.params as any; const body = request.body as Body; const product = await fastify.prisma.product.findFirst({ where: { id, catalog: { userId: request.user.id } } }); if (!product) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Product not found' } }); return { success: true, data: await fastify.prisma.product.update({ where: { id }, data: { ...(body.name ? { name: String(body.name) } : {}), ...(body.description !== undefined ? { description: body.description || null } : {}), ...(body.imageUrl !== undefined ? { imageUrl: body.imageUrl || null } : {}), ...(body.productUrl !== undefined ? { productUrl: body.productUrl || null } : {}), ...(body.price !== undefined ? { priceAmount1000: Math.round(Number(body.price) * 1000) } : {}), ...(body.stock !== undefined ? { stock: body.stock == null ? null : Number(body.stock) } : {}), ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}) } }) }; });
  fastify.delete('/products/:id', async (request) => { const { id } = request.params as any; const product = await fastify.prisma.product.findFirst({ where: { id, catalog: { userId: request.user.id } } }); if (!product) return { success: true, data: { deleted: false } }; await fastify.prisma.product.delete({ where: { id } }); return { success: true, data: { deleted: true } }; });

  // Product collections/categories with optional native WhatsApp synchronization.
  fastify.get('/catalogs/:id/collections', async (request, reply) => {
    const { id } = request.params as Body;
    const catalog = await fastify.prisma.productCatalog.findFirst({ where: { id, userId: request.user.id } });
    if (!catalog) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Catalog not found' } });
    return { success: true, data: await fastify.prisma.productCollection.findMany({ where: { catalogId: id }, orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] }) };
  });

  fastify.post('/catalogs/:id/collections', async (request, reply) => {
    const { id } = request.params as Body; const body = request.body as Body;
    const catalog = await fastify.prisma.productCatalog.findFirst({ where: { id, userId: request.user.id }, include: { products: true } });
    if (!catalog) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Catalog not found' } });
    const requestedIds = Array.isArray(body.productIds) ? body.productIds.map(String) : [];
    const products = catalog.products.filter((product: any) => requestedIds.includes(product.id) || requestedIds.includes(product.retailerId));
    if (products.length !== requestedIds.length) return reply.code(400).send({ success: false, error: { code: 'INVALID_PRODUCTS', message: 'Every product must belong to this catalog' } });
    const collection = await fastify.prisma.productCollection.create({ data: { catalogId: id, name: String(body.name), productIds: products.map((p: any) => p.id), position: Number(body.position || 0), syncStatus: catalog.instanceId && body.syncNative !== false ? 'PENDING' : 'LOCAL' } });
    if (catalog.instanceId && body.syncNative !== false) {
      const result = await executeOperationsRpc(fastify.redis, { instanceId: catalog.instanceId, action: 'CATALOG_CREATE_COLLECTION', name: collection.name, productIds: products.map((p: any) => p.retailerId) });
      const remoteId = String((result.data as any)?.id || (result.data as any)?.collectionId || '');
      await fastify.prisma.productCollection.update({ where: { id: collection.id }, data: { remoteId: remoteId || null, syncStatus: result.success ? 'SYNCED' : 'FAILED', ...(result.success ? { lastSyncedAt: new Date() } : {}) } });
    }
    return reply.code(201).send({ success: true, data: await fastify.prisma.productCollection.findUnique({ where: { id: collection.id } }) });
  });

  fastify.put('/catalogs/:catalogId/collections/:collectionId', async (request, reply) => {
    const { catalogId, collectionId } = request.params as Body; const body = request.body as Body;
    const collection = await fastify.prisma.productCollection.findFirst({ where: { id: collectionId, catalogId, catalog: { userId: request.user.id } }, include: { catalog: { include: { products: true } } } });
    if (!collection) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Collection not found' } });
    const requestedIds = body.productIds === undefined ? collection.productIds : body.productIds.map(String);
    const products = collection.catalog.products.filter((product: any) => requestedIds.includes(product.id) || requestedIds.includes(product.retailerId));
    if (products.length !== requestedIds.length) return reply.code(400).send({ success: false, error: { code: 'INVALID_PRODUCTS', message: 'Every product must belong to this catalog' } });
    let syncStatus = collection.syncStatus;
    if (collection.catalog.instanceId && collection.remoteId && body.syncNative !== false) {
      const result = await executeOperationsRpc(fastify.redis, { instanceId: collection.catalog.instanceId, action: 'CATALOG_EDIT_COLLECTION', collectionId: collection.remoteId, name: String(body.name || collection.name), productIds: products.map((p: any) => p.retailerId) });
      syncStatus = result.success ? 'SYNCED' : 'FAILED';
    }
    return { success: true, data: await fastify.prisma.productCollection.update({ where: { id: collection.id }, data: { name: body.name === undefined ? collection.name : String(body.name), productIds: products.map((p: any) => p.id), position: body.position === undefined ? collection.position : Number(body.position), syncStatus, ...(syncStatus === 'SYNCED' ? { lastSyncedAt: new Date() } : {}) } }) };
  });

  fastify.delete('/catalogs/:catalogId/collections/:collectionId', async (request, reply) => {
    const { catalogId, collectionId } = request.params as Body;
    const collection = await fastify.prisma.productCollection.findFirst({ where: { id: collectionId, catalogId, catalog: { userId: request.user.id } }, include: { catalog: true } });
    if (!collection) return reply.code(404).send({ success: false });
    if (collection.catalog.instanceId && collection.remoteId) {
      const result = await executeOperationsRpc(fastify.redis, { instanceId: collection.catalog.instanceId, action: 'CATALOG_DELETE_COLLECTION', collectionId: collection.remoteId });
      if (!result.success) return reply.code(400).send({ success: false, error: { code: 'NATIVE_DELETE_FAILED', message: result.error } });
    }
    await fastify.prisma.productCollection.delete({ where: { id: collection.id } });
    return { success: true, data: { deleted: true } };
  });

  fastify.post('/catalogs/:id/collections/reorder', async (request, reply) => {
    const { id } = request.params as Body; const orderedIds = (request.body as Body).collectionIds?.map(String) || [];
    const catalog = await fastify.prisma.productCatalog.findFirst({ where: { id, userId: request.user.id }, include: { collections: true } });
    if (!catalog) return reply.code(404).send({ success: false });
    if (orderedIds.length !== catalog.collections.length || orderedIds.some((value: string) => !catalog.collections.some((item: any) => item.id === value))) return reply.code(400).send({ success: false, error: { code: 'INVALID_ORDER', message: 'collectionIds must include every collection exactly once' } });
    const remoteIds = orderedIds.map((value: string) => catalog.collections.find((item: any) => item.id === value)?.remoteId).filter(Boolean) as string[];
    if (catalog.instanceId && remoteIds.length === orderedIds.length) {
      const result = await executeOperationsRpc(fastify.redis, { instanceId: catalog.instanceId, action: 'CATALOG_REORDER_COLLECTIONS', collectionIds: remoteIds });
      if (!result.success) return reply.code(400).send({ success: false, error: { code: 'NATIVE_REORDER_FAILED', message: result.error } });
    }
    await fastify.prisma.$transaction(orderedIds.map((collectionId: string, position: number) => fastify.prisma.productCollection.update({ where: { id: collectionId }, data: { position } })));
    return { success: true, data: await fastify.prisma.productCollection.findMany({ where: { catalogId: id }, orderBy: { position: 'asc' } }) };
  });

  fastify.post('/catalogs/:id/sync/from-whatsapp', async (request, reply) => {
    const { id } = request.params as Body;
    const catalog = await fastify.prisma.productCatalog.findFirst({ where: { id, userId: request.user.id } });
    if (!catalog?.instanceId) return reply.code(400).send({ success: false, error: { code: 'INSTANCE_REQUIRED', message: 'Catalog must be connected to a linked-device instance' } });
    const [productsResult, collectionsResult] = await Promise.all([
      executeOperationsRpc(fastify.redis, { instanceId: catalog.instanceId, action: 'CATALOG_GET_PRODUCTS' }),
      executeOperationsRpc(fastify.redis, { instanceId: catalog.instanceId, action: 'CATALOG_GET_COLLECTIONS' }),
    ]);
    if (!productsResult.success) return reply.code(400).send({ success: false, error: { code: 'NATIVE_SYNC_FAILED', message: productsResult.error } });
    const remoteProducts = (Array.isArray(productsResult.data) ? productsResult.data : (productsResult.data as any)?.products || []) as any[];
    let imported = 0;
    for (const item of remoteProducts) {
      const retailerId = String(item.retailerId || item.retailer_id || item.id || ''); if (!retailerId) continue;
      await fastify.prisma.product.upsert({ where: { catalogId_retailerId: { catalogId: id, retailerId } }, create: { catalogId: id, retailerId, name: String(item.name || item.title || retailerId), description: item.description || null, imageUrl: item.imageUrl || item.image_url || null, productUrl: item.url || null, priceAmount1000: Number(item.priceAmount1000 || item.price_amount_1000 || 0), currency: String(item.currency || catalog.currency), stock: item.stock == null ? null : Number(item.stock), isActive: true }, update: { name: String(item.name || item.title || retailerId), description: item.description || null, imageUrl: item.imageUrl || item.image_url || null, priceAmount1000: Number(item.priceAmount1000 || item.price_amount_1000 || 0), stock: item.stock == null ? null : Number(item.stock) } }); imported += 1;
    }
    return { success: true, data: { productsImported: imported, remoteCollections: collectionsResult.success ? collectionsResult.data : [], collectionError: collectionsResult.error || null } };
  });

  fastify.post('/catalogs/:id/sync/to-whatsapp', async (request, reply) => {
    const { id } = request.params as Body;
    const catalog = await fastify.prisma.productCatalog.findFirst({ where: { id, userId: request.user.id }, include: { products: true } });
    if (!catalog?.instanceId) return reply.code(400).send({ success: false, error: { code: 'INSTANCE_REQUIRED', message: 'Catalog must be connected to a linked-device instance' } });
    const results = [];
    for (const product of catalog.products) {
      const result = await executeOperationsRpc(fastify.redis, { instanceId: catalog.instanceId, action: 'CATALOG_CREATE_PRODUCT', payload: { retailerId: product.retailerId, name: product.name, description: product.description, imageUrl: product.imageUrl, url: product.productUrl, priceAmount1000: product.priceAmount1000, currency: product.currency, stock: product.stock } });
      results.push({ productId: product.id, success: result.success, data: result.data, error: result.error });
    }
    return reply.code(results.some((item) => !item.success) ? 207 : 200).send({ success: results.every((item) => item.success), data: results });
  });

  fastify.post('/catalogs/:id/send-product', async (request, reply) => { const { id } = request.params as any; const body = request.body as Body; const catalog = await fastify.prisma.productCatalog.findFirst({ where: { id, userId: request.user.id }, include: { products: true } }); const product = catalog?.products.find((item) => item.id === body.productId || item.retailerId === body.retailerId); const instanceId = body.instanceId || catalog?.instanceId; if (!catalog || !product || !instanceId || !await fastify.prisma.instance.findFirst({ where: { id: instanceId, userId: request.user.id } })) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Catalog, product or instance not found' } }); const to = cleanPhone(body.to); const messageId = crypto.randomUUID(); await fastify.prisma.messageLog.create({ data: { instanceId, messageId, toJid: to, type: 'PRODUCT', content: body.body || product.name, mediaUrl: product.imageUrl, status: 'QUEUED' } }); await fastify.queues.outbound.add('send-product', { messageId, instanceId, to, type: 'PRODUCT', content: body.body || product.name, createdAt: new Date().toISOString(), metadata: { catalogId: catalog.metaCatalogId || catalog.id, productRetailerId: product.retailerId, product: { id: product.id, retailerId: product.retailerId, title: product.name, description: product.description, currencyCode: product.currency, priceAmount1000: product.priceAmount1000, imageUrl: product.imageUrl, productUrl: product.productUrl } } }, { jobId: messageId }); return reply.code(202).send({ success: true, data: { messageId } }); });
  fastify.post('/catalogs/:id/send-product-list', async (request, reply) => { const { id } = request.params as any; const body = request.body as Body; const catalog = await fastify.prisma.productCatalog.findFirst({ where: { id, userId: request.user.id }, include: { products: { where: { isActive: true } } } }); const instanceId = body.instanceId || catalog?.instanceId; if (!catalog || !instanceId || !await fastify.prisma.instance.findFirst({ where: { id: instanceId, userId: request.user.id } })) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Catalog or instance not found' } }); const selected = Array.isArray(body.productIds) && body.productIds.length ? catalog.products.filter((p) => body.productIds.includes(p.id) || body.productIds.includes(p.retailerId)) : catalog.products.slice(0, 30); const to = cleanPhone(body.to); const messageId = crypto.randomUUID(); const sections = [{ title: body.sectionTitle || catalog.name, product_items: selected.map((product) => ({ product_retailer_id: product.retailerId })) }]; await fastify.prisma.messageLog.create({ data: { instanceId, messageId, toJid: to, type: 'PRODUCT_LIST', content: body.body || `Browse ${catalog.name}`, status: 'QUEUED' } }); await fastify.queues.outbound.add('send-product-list', { messageId, instanceId, to, type: 'PRODUCT_LIST', content: body.body || `Browse ${catalog.name}`, createdAt: new Date().toISOString(), metadata: { catalogId: catalog.metaCatalogId || catalog.id, header: body.header || catalog.name, footer: body.footer, sections, products: selected } }, { jobId: messageId }); return reply.code(202).send({ success: true, data: { messageId, products: selected.length } }); });
  fastify.get('/orders', async (request) => {
    const query = request.query as Body;
    const instances = await fastify.prisma.instance.findMany({ where: { userId: request.user.id }, select: { id: true } });
    const orders = await fastify.prisma.productOrder.findMany({
      where: { instanceId: { in: instances.map((i) => i.id) }, ...(query.status ? { status: query.status } : {}) },
      include: { catalog: true, items: { include: { product: true } } },
      orderBy: { createdAt: 'desc' }, take: 500,
    });
    return { success: true, data: orders };
  });
  fastify.patch('/orders/:id', async (request, reply) => { const { id } = request.params as any; const body = request.body as Body; const order = await fastify.prisma.productOrder.findFirst({ where: { id, instance: { userId: request.user.id } } }); if (!order) return reply.code(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Order not found' } }); return { success: true, data: await fastify.prisma.productOrder.update({ where: { id }, data: { status: body.status } }) }; });
};
