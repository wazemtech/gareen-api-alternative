import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { test } from 'node:test';
import Fastify from 'fastify';
import authPlugin, { scopeForPublicRoute } from '../plugins/auth.js';
import { greenApiCompatRoutes } from '../routes/green-api-compat.routes.js';

const token = 'test-only-api-key';
const keyHash = crypto.createHash('sha256').update(token).digest('hex');

type TestKey = {
  id: string;
  userId: string;
  scopes: string[];
  isActive: boolean;
  expiresAt: Date | null;
  lastUsedAt: Date | null;
};

async function createTestApp(options: { scopes?: string[]; isActive?: boolean; expiresAt?: Date | null } = {}) {
  const key: TestKey = {
    id: 'key-a',
    userId: 'user-a',
    scopes: options.scopes ?? ['all'],
    isActive: options.isActive ?? true,
    expiresAt: options.expiresAt ?? null,
    lastUsedAt: null,
  };
  const instances = [
    { id: 'instance-a', userId: 'user-a', status: 'CONNECTED', phoneNumber: null },
    { id: 'instance-b', userId: 'user-b', status: 'CONNECTED', phoneNumber: null },
  ];
  const instanceQueries: Array<{ id: string }> = [];
  const app = Fastify();
  app.decorate('prisma', {
    apiKey: {
      findFirst: async () => null,
      findUnique: async ({ where }: { where: { keyHash: string } }) => where.keyHash === keyHash ? key : null,
      updateMany: async ({ where, data }: {
        where: { id: string; isActive: boolean; scopes: { hasSome: string[] }; OR: Array<{ expiresAt: null | { gt: Date } }> };
        data: { lastUsedAt: Date };
      }) => {
        const valid = key.id === where.id && key.isActive &&
          (!key.expiresAt || key.expiresAt > data.lastUsedAt) &&
          key.scopes.some((scope) => where.scopes.hasSome.includes(scope));
        if (valid) key.lastUsedAt = data.lastUsedAt;
        return { count: valid ? 1 : 0 };
      },
    },
    instance: {
      findUnique: async ({ where }: { where: { id: string } }) => { instanceQueries.push(where); return instances.find(i => i.id === where.id) ?? null; },
      findFirst: async ({ where }: { where: { id: string; userId: string } }) => {
        instanceQueries.push(where);
        return instances.find((instance) => instance.id === where.id && instance.userId === where.userId) ?? null;
      },
    },
    messageLog: { findMany: async () => [] },
  } as any);
  await app.register(authPlugin);
  await app.register(greenApiCompatRoutes);
  app.get('/api/v1/instances/:id/messages', { preHandler: app.authenticateAny }, async () => ({ success: true }));
  app.post('/api/v1/instances/:id/messages/text', { preHandler: app.authenticateAny }, async () => ({ success: true }));
  await app.ready();
  return { app, key, instanceQueries };
}

test('valid Green API key resolves only the named owned instance and records use', async () => {
  const { app, key, instanceQueries } = await createTestApp({ scopes: ['instances:manage'] });
  try {
    const response = await app.inject({ method: 'GET', url: `/waInstanceinstance-a/getStateInstance/${token}` });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), { stateInstance: 'authorized' });
    assert.deepEqual(instanceQueries, [{ id: 'instance-a' }]);
    assert.ok(key.lastUsedAt instanceof Date);
  } finally { await app.close(); }
});

test('dashboard JWTs carry an expiration time', async () => {
  const { app } = await createTestApp();
  try {
    const token = app.jwt.sign({ id: 'user-a', email: 'user@example.test', role: 'USER' });
    const claims = app.jwt.decode<{ iat?: number; exp?: number }>(token);
    assert.ok(claims?.iat);
    assert.ok(claims?.exp);
    assert.ok(claims.exp > claims.iat);
  } finally { await app.close(); }
});

test('instance IDs and webhook secrets never authenticate as Green API tokens', async () => {
  const { app, instanceQueries } = await createTestApp();
  try {
    for (const invalidToken of ['instance-a', 'example-webhook-secret']) {
      const response = await app.inject({ method: 'GET', url: `/waInstanceinstance-a/getStateInstance/${invalidToken}` });
      assert.equal(response.statusCode, 401);
    }
    assert.ok(instanceQueries.every(query => query.id === 'instance-a'));
  } finally { await app.close(); }
});

test('inactive and expired Green API keys cannot authenticate the requested instance', async () => {
  for (const options of [
    { isActive: false },
    { expiresAt: new Date(Date.now() - 1000) },
  ]) {
    const { app, key, instanceQueries } = await createTestApp(options);
    try {
      const response = await app.inject({ method: 'GET', url: `/waInstanceinstance-a/getStateInstance/${token}` });
      assert.equal(response.statusCode, 403);
      assert.deepEqual(instanceQueries, [{ id: 'instance-a' }]);
      assert.equal(key.lastUsedAt, null);
    } finally { await app.close(); }
  }
});

test('scopes restrict Green API reads, sends, instance management, and webhook settings', async () => {
  const { app, key } = await createTestApp({ scopes: ['messages:read'] });
  try {
    const history = await app.inject({ method: 'GET', url: `/waInstanceinstance-a/lastIncomingMessages/${token}` });
    assert.equal(history.statusCode, 200);
    for (const action of [
      { method: 'POST' as const, name: 'sendMessage' },
      { method: 'GET' as const, name: 'getStateInstance' },
      { method: 'GET' as const, name: 'getSettings' },
    ]) {
      const response = await app.inject({ method: action.method, url: `/waInstanceinstance-a/${action.name}/${token}` });
      assert.equal(response.statusCode, 403, action.name);
    }
    assert.ok(key.lastUsedAt instanceof Date);
  } finally { await app.close(); }
});

test('a valid key cannot use another customer instance or a guessed instance alias', async () => {
  const { app, instanceQueries } = await createTestApp();
  try {
    for (const id of ['instance-b', 'some-numeric-alias']) {
      const response = await app.inject({ method: 'GET', url: `/waInstance${id}/getStateInstance/${token}` });
      assert.equal(response.statusCode, 404);
    }
    assert.deepEqual(instanceQueries, [
      { id: 'instance-b' },
      { id: 'some-numeric-alias' },
    ]);
  } finally { await app.close(); }
});

test('public routes require authentication and enforce read/send scopes', async () => {
  const { app } = await createTestApp({ scopes: ['messages:read'] });
  try {
    const noKey = await app.inject({ method: 'GET', url: '/api/v1/instances/instance-a/messages' });
    assert.equal(noKey.statusCode, 401);
    const read = await app.inject({ method: 'GET', url: '/api/v1/instances/instance-a/messages', headers: { 'x-api-key': token } });
    assert.equal(read.statusCode, 200);
    const send = await app.inject({ method: 'POST', url: '/api/v1/instances/instance-a/messages/text', headers: { 'x-api-key': token } });
    assert.equal(send.statusCode, 403);
    assert.equal(scopeForPublicRoute({ url: '/api/v1/instances/instance-a/webhooks/deliveries', method: 'GET' }), 'webhooks:manage');
  } finally { await app.close(); }
});
