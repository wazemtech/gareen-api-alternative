import { FastifyPluginAsync } from 'fastify';
import fp from 'fastify-plugin';
import { Server as SocketIOServer } from 'socket.io';
import { config } from '../config/index.js';
import type { AuthenticatedUser } from './auth.js';

declare module 'fastify' {
  interface FastifyInstance {
    io: SocketIOServer;
  }
}

const socketioPlugin: FastifyPluginAsync = async (fastify) => {
  const io = new SocketIOServer(fastify.server, {
    cors: {
      origin: config.corsOrigin,
      methods: ['GET', 'POST'],
      credentials: true,
    },
    path: '/socket.io',
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (typeof token !== 'string' || !token) {
      next(new Error('UNAUTHORIZED'));
      return;
    }

    try {
      const user = fastify.jwt.verify<AuthenticatedUser>(token);
      if (!user.id) {
        next(new Error('UNAUTHORIZED'));
        return;
      }
      socket.data.userId = user.id;
      next();
    } catch {
      next(new Error('UNAUTHORIZED'));
    }
  });

  io.on('connection', (socket) => {
    fastify.log.info({ socketId: socket.id }, 'Socket client connected');

    // Allow client to subscribe to a specific instance's QR/status stream
    socket.on('subscribe:instance', async (instanceId: string) => {
      if (typeof instanceId !== 'string' || !instanceId || instanceId.length > 128) {
        socket.emit('instance:subscription_error', { code: 'INVALID_INSTANCE' });
        return;
      }

      // Instantly deliver cached QR and current status if available
      try {
        const instance = await fastify.prisma.instance.findFirst({
          where: { id: instanceId, userId: socket.data.userId },
          select: { status: true, phoneNumber: true, pushName: true },
        });

        if (!instance) {
          socket.emit('instance:subscription_error', { code: 'INSTANCE_NOT_FOUND', instanceId });
          return;
        }

        await socket.join(`instance:${instanceId}`);
        fastify.log.info({ socketId: socket.id, instanceId }, 'Subscribed to instance room');

        socket.emit('instance:status', {
          instanceId,
          status: instance.status,
          phoneNumber: instance.phoneNumber,
          pushName: instance.pushName,
          timestamp: new Date().toISOString(),
        });

        const cachedQr = await fastify.redis.get(`instance:${instanceId}:qr`);
        if (cachedQr) {
          socket.emit('instance:qr', {
            instanceId,
            qrCode: cachedQr,
            status: 'SCAN_QR',
            timestamp: new Date().toISOString(),
          });
        }
      } catch (err) {
        fastify.log.error({ err }, 'Error dispatching initial state on subscribe');
      }
    });

    socket.on('unsubscribe:instance', (instanceId: string) => {
      socket.leave(`instance:${instanceId}`);
    });

    socket.on('disconnect', () => {
      fastify.log.info({ socketId: socket.id }, 'Socket client disconnected');
    });
  });

  fastify.decorate('io', io);

  fastify.addHook('onClose', async () => {
    await io.close();
  });
};

export default fp(socketioPlugin, { name: 'socketio' });
