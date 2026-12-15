import { Redis } from 'ioredis';
import crypto from 'crypto';
import { PrekeyPruneResult, SessionHealthCheckResult } from '@gareen/shared';

/**
 * Queries the live WhatsApp session health & WebSocket readyState from Worker via Redis RPC
 */
export async function executeSessionHealthRpc(
  redis: Redis,
  instanceId: string,
  timeoutMs = 8000
): Promise<{ success: boolean; data?: SessionHealthCheckResult; error?: string }> {
  const requestId = crypto.randomUUID();
  const rpcSub = redis.duplicate();

  const rpcPromise = new Promise<{ success: boolean; data?: SessionHealthCheckResult; error?: string }>(
    (resolve, reject) => {
      const timer = setTimeout(() => {
        rpcSub.quit().catch(() => {});
        reject(new Error('Timeout waiting for worker session health response'));
      }, timeoutMs);

      rpcSub.subscribe(`instance:rpc:response:${requestId}`, (err) => {
        if (err) {
          clearTimeout(timer);
          rpcSub.quit().catch(() => {});
          reject(err);
        }
      });

      rpcSub.on('message', (_channel, message) => {
        clearTimeout(timer);
        rpcSub.quit().catch(() => {});
        try {
          resolve(JSON.parse(message));
        } catch (e) {
          reject(e);
        }
      });
    }
  );

  await redis.publish(
    'instance:rpc:requests',
    JSON.stringify({
      action: 'GET_HEALTH',
      requestId,
      instanceId,
    })
  );

  return await rpcPromise;
}

/**
 * Triggers on-demand pre-key database pruning for an instance via Redis RPC
 */
export async function executePrekeyPruneRpc(
  redis: Redis,
  instanceId: string,
  options?: { minAgeDays?: number; keepLatestCount?: number },
  timeoutMs = 30000
): Promise<{ success: boolean; data?: PrekeyPruneResult; error?: string }> {
  const requestId = crypto.randomUUID();
  const rpcSub = redis.duplicate();

  const rpcPromise = new Promise<{ success: boolean; data?: PrekeyPruneResult; error?: string }>(
    (resolve, reject) => {
      const timer = setTimeout(() => {
        rpcSub.quit().catch(() => {});
        reject(new Error('Timeout waiting for worker pre-key pruning response'));
      }, timeoutMs);

      rpcSub.subscribe(`instance:rpc:response:${requestId}`, (err) => {
        if (err) {
          clearTimeout(timer);
          rpcSub.quit().catch(() => {});
          reject(err);
        }
      });

      rpcSub.on('message', (_channel, message) => {
        clearTimeout(timer);
        rpcSub.quit().catch(() => {});
        try {
          resolve(JSON.parse(message));
        } catch (e) {
          reject(e);
        }
      });
    }
  );

  await redis.publish(
    'instance:rpc:requests',
    JSON.stringify({
      action: 'PRUNE_PREKEYS',
      requestId,
      instanceId,
      options,
    })
  );

  return await rpcPromise;
}
