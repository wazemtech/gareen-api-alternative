import assert from 'node:assert/strict';
import { test } from 'node:test';
import Fastify from 'fastify';
import fastifyJwt from '@fastify/jwt';
import { io, type Socket } from 'socket.io-client';
import socketioPlugin from '../src/plugins/socketio.js';

const ownedId = '11111111-1111-4111-8111-111111111111';
const foreignId = '22222222-2222-4222-8222-222222222222';

function waitForEvent<T>(socket: Socket, event: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), 2000);
    socket.once(event, (value: T) => {
      clearTimeout(timer);
      resolve(value);
    });
  });
}

test('Socket connections require JWT and instance ownership', async () => {
  const app = Fastify({ logger: false });
  await app.register(fastifyJwt, { secret: 'socket-test-secret-with-sufficient-entropy' });
  app.decorate('prisma', {
    instance: {
      findFirst: async ({ where }: { where: { id: string; userId: string } }) =>
        where.id === ownedId && where.userId === 'user-a'
          ? { status: 'SCAN_QR', phoneNumber: null, pushName: null }
          : null,
    },
  } as any);
  app.decorate('redis', {
    get: async (key: string) => key === `instance:${ownedId}:qr` ? 'owned-qr-value' : 'foreign-qr-value',
  } as any);
  await app.register(socketioPlugin);
  await app.listen({ host: '127.0.0.1', port: 0 });

  const address = app.server.address();
  assert.ok(address && typeof address !== 'string');
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const clients: Socket[] = [];

  const connect = (token?: string) => {
    const client = io(baseUrl, {
      path: '/socket.io',
      transports: ['websocket'],
      reconnection: false,
      timeout: 1500,
      auth: token ? { token } : {},
    });
    clients.push(client);
    return client;
  };

  try {
    const anonymous = connect();
    const anonymousError = await waitForEvent<Error>(anonymous, 'connect_error');
    assert.equal(anonymousError.message, 'UNAUTHORIZED');

    const client = connect(app.jwt.sign({ id: 'user-a', email: 'a@example.test', role: 'USER' }));
    await waitForEvent(client, 'connect');

    const rejection = waitForEvent<{ code: string }>(client, 'instance:subscription_error');
    client.emit('subscribe:instance', foreignId);
    assert.equal((await rejection).code, 'INSTANCE_NOT_FOUND');
    assert.equal(app.io.sockets.sockets.get(client.id!)?.rooms.has(`instance:${foreignId}`), false);

    const status = waitForEvent<{ instanceId: string }>(client, 'instance:status');
    const qr = waitForEvent<{ instanceId: string; qrCode: string }>(client, 'instance:qr');
    client.emit('subscribe:instance', ownedId);
    assert.equal((await status).instanceId, ownedId);
    const qrPayload = await qr;
    assert.equal(qrPayload.instanceId, ownedId);
    assert.equal(qrPayload.qrCode, 'owned-qr-value');
  } finally {
    for (const client of clients) client.disconnect();
    await app.close();
  }
});
