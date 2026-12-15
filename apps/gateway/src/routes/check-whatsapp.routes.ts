import { FastifyPluginAsync } from 'fastify';
import crypto from 'crypto';
import {
  CheckWhatsAppSchema,
  CheckWhatsAppInput,
  WhatsAppNumberCheckResult,
  CheckWhatsAppRpcRequest,
  CheckWhatsAppRpcResponse,
  ApiResponse,
} from '@gareen/shared';

function normalizeNumber(num: string): { original: string; clean: string; jid: string } {
  let clean = num.replace(/\D/g, '');
  if (clean.startsWith('0') && clean.length === 11) {
    clean = '92' + clean.substring(1);
  }
  return {
    original: num,
    clean,
    jid: `${clean}@s.whatsapp.net`,
  };
}

export const checkWhatsAppRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticateAny);

  // Check WhatsApp endpoint handler
  const handleCheck = async (
    instanceId: string,
    body: CheckWhatsAppInput,
    userId: string
  ) => {
    // 1. Verify instance ownership and connected status
    const instance = await fastify.prisma.instance.findFirst({
      where: { id: instanceId, userId },
    });

    if (!instance) {
      throw { statusCode: 404, code: 'NOT_FOUND', message: 'Instance not found' };
    }

    if (instance.status !== 'CONNECTED') {
      throw {
        statusCode: 400,
        code: 'INSTANCE_NOT_CONNECTED',
        message: `Instance must be in CONNECTED status to check numbers. Current status: "${instance.status}"`,
      };
    }

    // 2. Normalize numbers list
    const rawNumbers: string[] = [];
    if (body.phoneNumber) {
      // Support comma-separated or single
      body.phoneNumber.split(',').forEach((n) => {
        const trimmed = n.trim();
        if (trimmed) rawNumbers.push(trimmed);
      });
    }
    if (body.phoneNumbers && Array.isArray(body.phoneNumbers)) {
      body.phoneNumbers.forEach((n) => {
        const trimmed = n.trim();
        if (trimmed) rawNumbers.push(trimmed);
      });
    }

    const uniqueNumbers = Array.from(new Set(rawNumbers));
    const normalizedMap = new Map<string, ReturnType<typeof normalizeNumber>>();
    for (const num of uniqueNumbers) {
      normalizedMap.set(num, normalizeNumber(num));
    }

    const results: WhatsAppNumberCheckResult[] = [];
    const uncachedNumbers: string[] = [];

    // 3. Fast-Path: Check Redis Cache (24h TTL)
    for (const [rawNum, norm] of normalizedMap.entries()) {
      const cacheKey = `wa:verified:${instanceId}:${norm.clean}`;
      const cached = await fastify.redis.get(cacheKey);

      if (cached) {
        try {
          const parsed = JSON.parse(cached) as WhatsAppNumberCheckResult;
          results.push({
            ...parsed,
            phoneNumber: rawNum,
            cached: true,
          });
        } catch {
          uncachedNumbers.push(rawNum);
        }
      } else {
        uncachedNumbers.push(rawNum);
      }
    }

    // 4. Query WhatsApp socket via Redis RPC if there are uncached numbers
    if (uncachedNumbers.length > 0) {
      const requestId = crypto.randomUUID();
      const rpcSub = fastify.redis.duplicate();

      const rpcPromise = new Promise<CheckWhatsAppRpcResponse>((resolve, reject) => {
        const timeout = setTimeout(() => {
          rpcSub.quit().catch(() => {});
          reject(new Error('Timeout waiting for WhatsApp worker directory response'));
        }, 15000);

        rpcSub.subscribe(`instance:rpc:response:${requestId}`, (err) => {
          if (err) {
            clearTimeout(timeout);
            rpcSub.quit().catch(() => {});
            reject(err);
          }
        });

        rpcSub.on('message', (_channel, message) => {
          clearTimeout(timeout);
          rpcSub.quit().catch(() => {});
          try {
            resolve(JSON.parse(message));
          } catch (e) {
            reject(e);
          }
        });
      });

      const rpcReq: CheckWhatsAppRpcRequest = {
        requestId,
        instanceId,
        numbers: uncachedNumbers,
        getProfilePic: Boolean(body.getProfilePic),
      };

      await fastify.redis.publish('instance:rpc:requests', JSON.stringify(rpcReq));
      const rpcRes = await rpcPromise;

      if (rpcRes.error) {
        throw { statusCode: 500, code: 'WORKER_ERROR', message: rpcRes.error };
      }

      // 5. Cache results in Redis (24h for active numbers, 12h for non-existent)
      for (const res of rpcRes.results) {
        const norm = normalizedMap.get(res.phoneNumber) || normalizeNumber(res.phoneNumber);
        const cacheKey = `wa:verified:${instanceId}:${norm.clean}`;
        const ttl = res.existsWhatsapp ? 86400 : 43200;

        await fastify.redis.set(cacheKey, JSON.stringify(res), 'EX', ttl);
        results.push(res);
      }
    }

    return results;
  };

  // Endpoint 1: Instance-specific route: POST /api/v1/instances/:id/check-whatsapp
  fastify.post('/:id/check-whatsapp', async (request, reply) => {
    const { id } = request.params as { id: string };
    const parseResult = CheckWhatsAppSchema.safeParse(request.body);

    if (!parseResult.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parseResult.error.errors[0]?.message || 'Invalid parameters',
          details: parseResult.error.errors,
        },
      } satisfies ApiResponse);
    }

    try {
      const results = await handleCheck(id, parseResult.data, request.user.id);

      // If requested a single phone number, provide convenient Green API single-object response
      if (parseResult.data.phoneNumber && !parseResult.data.phoneNumbers) {
        const single = results[0] || {
          phoneNumber: parseResult.data.phoneNumber,
          existsWhatsapp: false,
          jid: null,
          cached: false,
        };
        return reply.send({
          success: true,
          data: single,
        } satisfies ApiResponse);
      }

      return reply.send({
        success: true,
        data: results,
      } satisfies ApiResponse);
    } catch (err: any) {
      const statusCode = err.statusCode || 500;
      return reply.status(statusCode).send({
        success: false,
        error: {
          code: err.code || 'INTERNAL_ERROR',
          message: err.message || 'Failed to check WhatsApp number',
        },
      } satisfies ApiResponse);
    }
  });

  // Endpoint 2: Unified Green API route: POST /api/v1/checkWhatsapp
  fastify.post('/checkWhatsapp', async (request, reply) => {
    const parseResult = CheckWhatsAppSchema.safeParse(request.body);

    if (!parseResult.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parseResult.error.errors[0]?.message || 'Invalid parameters',
          details: parseResult.error.errors,
        },
      } satisfies ApiResponse);
    }

    let instanceId = parseResult.data.instanceId;

    // If instanceId is not specified, automatically select user's first CONNECTED instance
    if (!instanceId) {
      const activeInstance = await fastify.prisma.instance.findFirst({
        where: { userId: request.user.id, status: 'CONNECTED' },
        orderBy: { updatedAt: 'desc' },
      });

      if (!activeInstance) {
        return reply.status(400).send({
          success: false,
          error: {
            code: 'NO_ACTIVE_INSTANCE',
            message: 'No active connected WhatsApp instance found for your account. Please specify "instanceId" or connect an instance.',
          },
        } satisfies ApiResponse);
      }
      instanceId = activeInstance.id;
    }

    try {
      const results = await handleCheck(instanceId, parseResult.data, request.user.id);

      if (parseResult.data.phoneNumber && !parseResult.data.phoneNumbers) {
        const single = results[0] || {
          phoneNumber: parseResult.data.phoneNumber,
          existsWhatsapp: false,
          jid: null,
          cached: false,
        };
        // Green API format includes existsWhatsapp, jid, profilePicUrl
        return reply.send({
          existsWhatsapp: single.existsWhatsapp,
          jid: single.jid,
          profilePicUrl: single.profilePicUrl || null,
          cached: single.cached || false,
        });
      }

      return reply.send({
        success: true,
        data: results,
      } satisfies ApiResponse);
    } catch (err: any) {
      const statusCode = err.statusCode || 500;
      return reply.status(statusCode).send({
        success: false,
        error: {
          code: err.code || 'INTERNAL_ERROR',
          message: err.message || 'Failed to check WhatsApp number',
        },
      } satisfies ApiResponse);
    }
  });
};
