import { chatLabelsRoutes } from './routes/chat-labels.routes.js';
import Fastify, { FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { config } from './config/index.js';
import prismaPlugin from './plugins/prisma.js';
import redisPlugin from './plugins/redis.js';
import queuesPlugin from './plugins/queues.js';
import socketioPlugin from './plugins/socketio.js';
import authPlugin from './plugins/auth.js';
import { authRoutes } from './routes/auth.routes.js';
import { instancesRoutes } from './routes/instances.routes.js';
import { messagesRoutes } from './routes/messages.routes.js';
import { apiKeysRoutes } from './routes/api-keys.routes.js';
import { webhooksRoutes } from './routes/webhooks.routes.js';
import { checkWhatsAppRoutes } from './routes/check-whatsapp.routes.js';
import { mediaRoutes } from './routes/media.routes.js';
import { interactiveRoutes } from './routes/interactive.routes.js';
import { analyticsRoutes } from './routes/analytics.routes.js';
import { groupsRoutes } from './routes/groups.routes.js';
import { messageControlRoutes } from './routes/message-control.routes.js';
import { greenApiCompatRoutes } from './routes/green-api-compat.routes.js';
import { crmRoutes } from './routes/crm.routes.js';
import { integrationsRoutes } from './routes/integrations.routes.js';
import { campaignAnalyticsRoutes } from './routes/campaign-analytics.routes.js';
import { statusRoutes } from './routes/status.routes.js';
import { historyRoutes } from './routes/history.routes.js';
import { flowsRoutes } from './routes/flows.routes.js';
import { commerceRoutes } from './routes/commerce.routes.js';
import { metaRoutes } from './routes/meta.routes.js';
import { agencyRoutes } from './routes/agency.routes.js';
import { channelsRoutes } from './routes/channels.routes.js';
import { operationsRoutes } from './routes/operations.routes.js';
import { developerRoutes } from './routes/developer.routes.js';
import { mcpRoutes } from './routes/mcp.routes.js';
import { accountHealthRoutes } from './routes/account-health.routes.js';
import multipart from '@fastify/multipart';
import { Redis } from 'ioredis';

function safeLogUrl(url: string | undefined): string | undefined {
  if (!url) return url;
  const path = url.split('?')[0];
  return path.replace(/(\/waInstance[^/]+\/[^/]+\/)[^/]+\/?$/i, '$1[REDACTED]');
}

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: config.env === 'development' ? 'info' : 'warn',
      serializers: {
        req(request) {
          return {
            method: request.method,
            url: safeLogUrl(request.url),
            hostname: request.hostname,
            remoteAddress: request.ip,
            remotePort: request.socket?.remotePort,
          };
        },
      },
    },
  });

  // Security headers & CORS
  await app.register(helmet, {
    contentSecurityPolicy: false, // Allows flexible dashboard integration
  });

  await app.register(cors, {
    origin: config.corsOrigin,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-api-key'],
  });

  // API Rate Limiter
  await app.register(rateLimit, {
    max: 100,
    timeWindow: '1 minute',
  });

  // Core Plugins
  await app.register(prismaPlugin);
  await app.register(redisPlugin);
  await app.register(queuesPlugin);
  await app.register(authPlugin);
  await app.register(socketioPlugin);
  await app.register(multipart, {
    limits: {
      fileSize: 100 * 1024 * 1024, // 100MB max
    },
  });

  // Health check
  app.get('/health', async () => ({
    status: 'ok',
    service: 'gareen-api-gateway',
    timestamp: new Date().toISOString(),
  }));

  await app.register(chatLabelsRoutes, { prefix: '/api/v1/instances' });

  // API Routes
  await app.register(authRoutes, { prefix: '/api/v1/auth' });
  await app.register(instancesRoutes, { prefix: '/api/v1/instances' });
  await app.register(messagesRoutes, { prefix: '/api/v1/instances' });
  await app.register(messagesRoutes, { prefix: '/api/v1/messages' });
  await app.register(apiKeysRoutes, { prefix: '/api/v1/api-keys' });
  await app.register(webhooksRoutes, { prefix: '/api/v1/instances' });
  await app.register(checkWhatsAppRoutes, { prefix: '/api/v1/instances' });
  await app.register(checkWhatsAppRoutes, { prefix: '/api/v1' });
  await app.register(mediaRoutes, { prefix: '/api/v1/instances' });
  await app.register(mediaRoutes, { prefix: '/api/v1' });
  await app.register(interactiveRoutes, { prefix: '/api/v1/instances' });
  await app.register(interactiveRoutes, { prefix: '/api/v1' });
  await app.register(analyticsRoutes, { prefix: '/api/v1/analytics' });
  await app.register(crmRoutes, { prefix: '/api/v1/crm' });
  await app.register(integrationsRoutes, { prefix: '/api/v1/crm' });
  await app.register(campaignAnalyticsRoutes, { prefix: '/api/v1/crm' });
  await app.register(flowsRoutes, { prefix: '/api/v1/crm' });
  await app.register(statusRoutes, { prefix: '/api/v1' });
  await app.register(historyRoutes, { prefix: '/api/v1' });
  await app.register(commerceRoutes, { prefix: '/api/v1/commerce' });
  await app.register(metaRoutes, { prefix: '/api/v1/meta' });
  await app.register(agencyRoutes, { prefix: '/api/v1/agencies' });
  await app.register(channelsRoutes, { prefix: '/api/v1/channels' });
  await app.register(operationsRoutes, { prefix: '/api/v1/operations' });
  await app.register(developerRoutes, { prefix: '/api/v1/developer' });
  await app.register(mcpRoutes, { prefix: '/api/v1/mcp' });
  await app.register(accountHealthRoutes, { prefix: '/api/v1/health' });
  await app.register(groupsRoutes, { prefix: '/api/v1/instances' });
  await app.register(groupsRoutes, { prefix: '/api/v1' });
  await app.register(messageControlRoutes, { prefix: '/api/v1/instances' });
  await app.register(messageControlRoutes, { prefix: '/api/v1' });
  await app.register(messageControlRoutes); // Root level support: /pinChat, /muteChat, /archiveChat, etc.

  // Green API Drop-in Compatibility Layer (Zero-Code SDK Support)
  // Handles /waInstance:idInstance/:method/:token routes natively
  await app.register(greenApiCompatRoutes);

  // Redis Subscriber for Realtime WebSocket streaming
  // Worker publishes events -> Gateway broadcasts to subscribed Socket.io clients
  const subRedis = new Redis({
    host: config.redis.host,
    port: config.redis.port,
    password: config.redis.password,
    db: config.redis.db,
    lazyConnect: true,
  });

  try {
    await subRedis.connect();
    await subRedis.subscribe('instance:events');
  } catch (subErr) {
    app.log.warn('Redis sub client will connect in background');
  }

  subRedis.on('message', (_channel, message) => {
    try {
      const payload = JSON.parse(message);
      const { instanceId, event, data } = payload;
      if (instanceId && app.io) {
        app.io.to(`instance:${instanceId}`).emit(event, data);
      }
    } catch (parseError) {
      app.log.error(parseError, 'Error parsing Redis pub/sub event');
    }
  });

  app.addHook('onClose', async () => {
    await subRedis.quit();
  });

  return app;
}
