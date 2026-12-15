import assert from 'node:assert/strict';
import test from 'node:test';
import Fastify from 'fastify';
import { messagesRoutes } from '../src/routes/messages.routes.js';
import { webhooksRoutes } from '../src/routes/webhooks.routes.js';
import { mediaRoutes } from '../src/routes/media.routes.js';
import { checkWhatsAppRoutes } from '../src/routes/check-whatsapp.routes.js';

const instances = [
  { id: 'own-instance', userId: 'user-a', status: 'CONNECTED', webhookUrl: 'https://example.test/hook' },
  { id: 'foreign-instance', userId: 'user-b', status: 'CONNECTED', webhookUrl: 'https://example.test/hook' },
];

async function makeApp() {
  const app = Fastify();
  const calls = { messageReads: 0, deliveryReads: 0, queued: 0, cacheReads: [] as string[] };

  app.decorate('authenticateAny', async (request, reply) => {
    const userId = request.headers['x-test-user'];
    if (typeof userId !== 'string') {
      reply.code(401).send({ success: false });
      return;
    }
    request.user = { id: userId, email: '', role: 'USER' };
  });
  app.decorate('prisma', {
    instance: {
      findFirst: async ({ where }: { where: { id?: string; userId: string; status?: string } }) =>
        instances.find((instance) =>
          instance.userId === where.userId &&
          (where.id === undefined || instance.id === where.id) &&
          (where.status === undefined || instance.status === where.status)
        ) ?? null,
    },
    messageLog: {
      findMany: async ({ where }: { where: { instanceId: string } }) => {
        calls.messageReads++;
        return [{ id: `message-for-${where.instanceId}`, instanceId: where.instanceId }];
      },
      count: async ({ where }: { where: { instanceId: string } }) => {
        calls.messageReads++;
        return where.instanceId === 'own-instance' ? 1 : 0;
      },
    },
    webhookDelivery: {
      findMany: async ({ where }: { where: { instanceId: string } }) => {
        calls.deliveryReads++;
        return [{ id: `delivery-for-${where.instanceId}`, instanceId: where.instanceId }];
      },
    },
  });
  app.decorate('queues', {
    inbound: { add: async () => { calls.queued++; } },
    outbound: { add: async () => { calls.queued++; } },
  });
  app.decorate('redis', {
    get: async (key: string) => {
      calls.cacheReads.push(key);
      if (key === 'wa:verified:foreign-instance:1234567890') {
        return JSON.stringify({ phoneNumber: '1234567890', existsWhatsapp: true, jid: '1234567890@s.whatsapp.net' });
      }
      return null;
    },
    duplicate: () => { throw new Error('A cache hit should not invoke the WhatsApp worker'); },
  });

  await app.register(messagesRoutes, { prefix: '/instances' });
  await app.register(webhooksRoutes, { prefix: '/instances' });
  await app.register(mediaRoutes, { prefix: '/instances' });
  await app.register(checkWhatsAppRoutes, { prefix: '/instances' });
  await app.ready();
  return { app, calls };
}

test('message history is visible only to the instance owner', async () => {
  const { app, calls } = await makeApp();
  try {
    const denied = await app.inject({ method: 'GET', url: '/instances/foreign-instance/messages', headers: { 'x-test-user': 'user-a' } });
    assert.equal(denied.statusCode, 404);
    assert.equal(calls.messageReads, 0);

    const allowed = await app.inject({ method: 'GET', url: '/instances/own-instance/messages', headers: { 'x-test-user': 'user-a' } });
    assert.equal(allowed.statusCode, 200);
    assert.equal(allowed.json().data.messages[0].instanceId, 'own-instance');
    assert.equal(calls.messageReads, 2);
  } finally {
    await app.close();
  }
});

test('webhook delivery logs and test actions are limited to the owner', async () => {
  const { app, calls } = await makeApp();
  try {
    const denied = await app.inject({ method: 'GET', url: '/instances/foreign-instance/webhooks/deliveries', headers: { 'x-test-user': 'user-a' } });
    assert.equal(denied.statusCode, 404);
    assert.equal(calls.deliveryReads, 0);

    const deniedTest = await app.inject({ method: 'POST', url: '/instances/foreign-instance/webhooks/test', headers: { 'x-test-user': 'user-a' } });
    assert.equal(deniedTest.statusCode, 404);
    assert.equal(calls.queued, 0);

    const allowed = await app.inject({ method: 'GET', url: '/instances/own-instance/webhooks/deliveries', headers: { 'x-test-user': 'user-a' } });
    assert.equal(allowed.statusCode, 200);
    assert.equal(allowed.json().data[0].instanceId, 'own-instance');
  } finally {
    await app.close();
  }
});

test('foreign instance IDs cannot queue preuploaded media or fall back to another instance', async () => {
  const { app, calls } = await makeApp();
  try {
    const media = await app.inject({
      method: 'POST',
      url: '/instances/foreign-instance/send-preuploaded',
      headers: { 'x-test-user': 'user-a' },
      payload: { to: '1234567890', mediaId: 'media-123' },
    });
    assert.equal(media.statusCode, 404);

    const poll = await app.inject({
      method: 'POST',
      url: '/instances/send-poll',
      headers: { 'x-test-user': 'user-a' },
      payload: { instanceId: 'foreign-instance', chatId: '1234567890', message: 'Pick one', options: ['A', 'B'] },
    });
    assert.equal(poll.statusCode, 404);
    assert.equal(calls.queued, 0);
  } finally {
    await app.close();
  }
});

test('WhatsApp lookup cache is isolated by instance', async () => {
  const { app, calls } = await makeApp();
  try {
    const denied = await app.inject({
      method: 'POST',
      url: '/instances/foreign-instance/check-whatsapp',
      headers: { 'x-test-user': 'user-a' },
      payload: { phoneNumber: '1234567890' },
    });
    assert.equal(denied.statusCode, 404);
    assert.deepEqual(calls.cacheReads, []);

    const allowed = await app.inject({
      method: 'POST',
      url: '/instances/foreign-instance/check-whatsapp',
      headers: { 'x-test-user': 'user-b' },
      payload: { phoneNumber: '1234567890' },
    });
    assert.equal(allowed.statusCode, 200);
    assert.equal(allowed.json().data.cached, true);
    assert.deepEqual(calls.cacheReads, ['wa:verified:foreign-instance:1234567890']);
  } finally {
    await app.close();
  }
});
