import { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify';
import fp from 'fastify-plugin';
import fastifyJwt from '@fastify/jwt';
import crypto from 'crypto';
import { config } from '../config/index.js';
import { ApiKeyScope } from '@gareen/shared';

export interface AuthenticatedUser {
  id: string;
  actorId?: string;
  email: string;
  role: string;
}

export type ApiKeyVerification =
  | { ok: true; keyId: string; userId: string }
  | { ok: false; statusCode: 401 | 403; code: string; message: string };

declare module 'fastify' {
  interface FastifyInstance {
    authenticateDashboard: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    authenticateApiKey: (requiredScope?: ApiKeyScope) => (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    authenticateAny: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    verifyApiKey: (rawApiKey: unknown, requiredScope: ApiKeyScope) => Promise<ApiKeyVerification>;
  }
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: AuthenticatedUser;
    user: AuthenticatedUser;
  }
}

// Unknown public routes require an unrestricted key. New routes cannot silently inherit a narrower scope.
export function scopeForPublicRoute(request: Pick<FastifyRequest, 'url' | 'method'>): ApiKeyScope {
  const path = request.url.split('?')[0].replace(/\/$/, '').toLowerCase();
  const method = request.method.toUpperCase();

  if (path.startsWith('/api/v1/analytics')) return 'messages:read';
  if (path.includes('/webhooks/')) return 'webhooks:manage';

  if (
    path.endsWith('/group-data') || path.endsWith('/invite-link') ||
    path.endsWith('/contacts/info') ||
    (method === 'GET' && path.endsWith('/messages'))
  ) return 'messages:read';

  if (/\/(?:check-whatsapp|checkwhatsapp|getgroupdata|getgroupinvitelink|getcontactinfo)$/i.test(path)) {
    return 'messages:read';
  }

  if (
    /\/(?:send|send-poll|send-location|send-contact|send-file-by-url|send-voice|upload-file|send-preuploaded|sendfilebyurl|sendvoice|uploadfile|sendbuttons|sendctabuttons|sendlist|sendreaction|deletemessage|editmessage|readchat|archivechat|unarchivechat|pinchat|unpinchat|mutechat|unmutechat|clearchat|deletechat|send-reaction|delete-message|edit-message|read-chat)$/i.test(path) ||
    /\/(?:messages\/(?:text|media|sticker|poll|location|contact|interactive-buttons|cta-buttons|interactive-list)|chats\/(?:archive|pin|mute|clear|delete))$/.test(path)
  ) return 'messages:send';

  if (path.startsWith('/api/v1/messages') && method === 'POST') return 'messages:send';
  if (path.startsWith('/api/v1/instances') && /\/messages$/.test(path)) {
    return method === 'GET' ? 'messages:read' : 'messages:send';
  }
  if (/\/(?:creategroup|addgroupparticipant|removegroupparticipant|setgroupadmin|removegroupadmin|leavegroup|getpairingcode)$/.test(path)) {
    return 'instances:manage';
  }
  if (path.startsWith('/api/v1/instances')) return 'instances:manage';

  return 'all';
}

const authPlugin: FastifyPluginAsync = async (fastify) => {
  await fastify.register(fastifyJwt, {
    secret: config.jwtSecret,
    sign: { expiresIn: config.jwtExpiresIn },
  });

  // 1. Dashboard JWT authentication hook
  fastify.decorate('authenticateDashboard', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await request.jwtVerify();
    } catch (err) {
      reply.status(401).send({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Invalid or expired JWT session token',
        },
      });
    }
  });

  fastify.decorate('verifyApiKey', async (rawApiKey: unknown, requiredScope: ApiKeyScope): Promise<ApiKeyVerification> => {
    if (typeof rawApiKey !== 'string' || !rawApiKey) {
      return { ok: false, statusCode: 401, code: 'API_KEY_REQUIRED', message: 'A valid API key is required' };
    }

    const keyHash = crypto.createHash('sha256').update(rawApiKey).digest('hex');
    // Read current database state on every request so revocation takes effect immediately.
    const apiKey = await fastify.prisma.apiKey.findUnique({
      where: { keyHash },
      select: { id: true, userId: true, scopes: true, isActive: true, expiresAt: true },
    });

    if (!apiKey) {
      return { ok: false, statusCode: 401, code: 'INVALID_API_KEY', message: 'The provided API key is invalid' };
    }
    if (!apiKey.isActive) {
      return { ok: false, statusCode: 403, code: 'API_KEY_INACTIVE', message: 'This API key has been deactivated' };
    }

    const now = new Date();
    if (apiKey.expiresAt && apiKey.expiresAt <= now) {
      return { ok: false, statusCode: 403, code: 'API_KEY_EXPIRED', message: 'This API key has expired' };
    }

    const acceptedScopes = requiredScope === 'all' ? ['all'] : ['all', requiredScope];
    if (!apiKey.scopes.some((scope) => acceptedScopes.includes(scope))) {
      return { ok: false, statusCode: 403, code: 'INSUFFICIENT_PERMISSIONS', message: `API key lacks the required scope: ${requiredScope}` };
    }

    // Recheck validity during the write to avoid accepting a key revoked while this request was in flight.
    const refreshed = await fastify.prisma.apiKey.updateMany({
      where: {
        id: apiKey.id,
        isActive: true,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        scopes: { hasSome: acceptedScopes },
      },
      data: { lastUsedAt: now },
    });
    if (refreshed.count !== 1) {
      return { ok: false, statusCode: 403, code: 'INVALID_API_KEY', message: 'This API key is no longer valid' };
    }

    return { ok: true, keyId: apiKey.id, userId: apiKey.userId };
  });

  fastify.decorate(
    'authenticateApiKey',
    (requiredScope: ApiKeyScope = 'all') =>
      async (request: FastifyRequest, reply: FastifyReply) => {
        const result = await fastify.verifyApiKey(request.headers['x-api-key'], requiredScope);
        if (!result.ok) {
          reply.status(result.statusCode).send({
            success: false,
            error: { code: result.code, message: result.message },
          });
          return;
        }

        request.user = { id: result.userId, actorId: result.userId, email: '', role: 'API_CLIENT' };
      }
  );

  fastify.decorate('authenticateAny', async (request: FastifyRequest, reply: FastifyReply) => {
    if (request.headers['x-api-key'] !== undefined) {
      return fastify.authenticateApiKey(scopeForPublicRoute(request))(request, reply);
    }
    return fastify.authenticateDashboard(request, reply);
  });
};

export default fp(authPlugin, { name: 'auth' });
