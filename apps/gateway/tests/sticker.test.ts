import { test } from 'node:test';
import assert from 'node:assert/strict';
import Fastify from 'fastify';
import { mediaRoutes } from '../src/routes/media.routes.js';
import { scopeForPublicRoute } from '../src/plugins/auth.js';

test('sticker endpoint queues STICKER and rejects invalid sources / unauthorized instances', async () => {
  const app = Fastify();
  const jobs: any[] = [];
  let owner = true;
  app.decorate('authenticateAny', async (request: any) => { request.user = { id: 'owner' }; });
  app.decorate('prisma', {
    instance: {
      findFirst: async ({ where }: any) => {
        assert.equal(where.userId, 'owner');
        return owner ? { status: 'CONNECTED', connectionType: 'BAILEYS' } : null;
      },
      findUnique: async () => ({ disableWarmupThrottle: true }),
    },
    messageLog: { create: async ({ data }: any) => { assert.equal(data.type, 'STICKER'); } },
  } as any);
  app.decorate('queues', { outbound: { add: async (_name: string, job: any) => jobs.push(job) } } as any);
  await app.register(mediaRoutes, { prefix: '/api/v1/instances' });
  try {
    const url = '/api/v1/instances/example/messages/sticker';
    const payload = { to: '923000000000', mediaBase64: Buffer.from('sample PNG').toString('base64') };
    assert.equal((await app.inject({ method: 'POST', url, payload })).statusCode, 202);
    assert.equal(jobs[0].type, 'STICKER');
    assert.equal(jobs[0].mediaBase64, payload.mediaBase64);
    assert.equal((await app.inject({ method: 'POST', url, payload: { ...payload, mediaUrl: 'https://example.com/a.png' } })).statusCode, 400);
    owner = false;
    assert.equal((await app.inject({ method: 'POST', url, payload })).statusCode, 404);
    assert.equal(jobs.length, 1);
    assert.equal(scopeForPublicRoute({ method: 'POST', url }), 'messages:send');
  } finally { await app.close(); }
});
