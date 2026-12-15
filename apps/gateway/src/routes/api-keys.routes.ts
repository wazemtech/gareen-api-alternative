import { FastifyPluginAsync } from 'fastify';
import crypto from 'crypto';
import { CreateApiKeySchema, ApiResponse } from '@gareen/shared';

export const apiKeysRoutes: FastifyPluginAsync = async (fastify) => {
  // Only authenticated dashboard users can manage API keys
  fastify.addHook('preHandler', fastify.authenticateDashboard);

  // List all API keys
  fastify.get('/', async (request, reply) => {
    const keys = await fastify.prisma.apiKey.findMany({
      where: { userId: request.user.id },
      select: {
        id: true,
        name: true,
        prefix: true,
        scopes: true,
        isActive: true,
        expiresAt: true,
        lastUsedAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return reply.send({
      success: true,
      data: keys,
    } satisfies ApiResponse);
  });

  // Generate a new API key
  fastify.post('/', async (request, reply) => {
    const parseResult = CreateApiKeySchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid API key parameters',
          details: parseResult.error.format(),
        },
      } satisfies ApiResponse);
    }

    const { name, scopes, expiresInDays } = parseResult.data;

    // Generate high-entropy 32-byte random key with readable prefix
    const randomSecret = crypto.randomBytes(32).toString('hex');
    const fullApiKey = `gk_live_${randomSecret}`;
    const prefix = fullApiKey.substring(0, 12);

    // Hash with SHA-256 for persistent database storage
    const keyHash = crypto.createHash('sha256').update(fullApiKey).digest('hex');

    const expiresAt = expiresInDays
      ? new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000)
      : null;

    const apiKey = await fastify.prisma.apiKey.create({
      data: {
        name,
        keyHash,
        prefix,
        scopes,
        expiresAt,
        userId: request.user.id,
      },
      select: {
        id: true,
        name: true,
        prefix: true,
        scopes: true,
        expiresAt: true,
        createdAt: true,
      },
    });

    return reply.status(201).send({
      success: true,
      message: 'API Key generated successfully. Save this key now; it will not be shown again.',
      data: {
        ...apiKey,
        apiKey: fullApiKey, // Only returned at generation time
      },
    } satisfies ApiResponse);
  });

  // Revoke an API key
  fastify.delete('/:id', async (request, reply) => {
    const { id } = request.params as { id: string };

    const apiKey = await fastify.prisma.apiKey.findFirst({
      where: { id, userId: request.user.id },
    });

    if (!apiKey) {
      return reply.status(404).send({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'API key not found',
        },
      } satisfies ApiResponse);
    }

    // Purge from Redis cache
    await fastify.redis.del(`cache:apikey:${apiKey.keyHash}`);

    // Mark inactive or delete
    await fastify.prisma.apiKey.delete({
      where: { id, userId: request.user.id },
    });

    return reply.send({
      success: true,
      message: 'API key successfully revoked',
    } satisfies ApiResponse);
  });
};
