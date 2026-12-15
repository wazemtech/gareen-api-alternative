import { Redis } from 'ioredis';
import crypto from 'crypto';
import { GroupRpcRequest, GroupRpcResponse } from '@gareen/shared';

/**
 * Executes a WhatsApp Group RPC command across the Redis control plane to the Worker
 */
export async function executeGroupRpc(
  redis: Redis,
  req: Omit<GroupRpcRequest, 'requestId'>,
  timeoutMs = 25000
): Promise<GroupRpcResponse> {
  const requestId = crypto.randomUUID();
  const rpcSub = redis.duplicate();

  const rpcPromise = new Promise<GroupRpcResponse>((resolve, reject) => {
    const timer = setTimeout(() => {
      rpcSub.quit().catch(() => {});
      reject(new Error('Timeout waiting for WhatsApp worker group operation response'));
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
  });

  const fullRpcReq: GroupRpcRequest = {
    ...req,
    requestId,
  };

  await redis.publish('instance:rpc:requests', JSON.stringify(fullRpcReq));
  return await rpcPromise;
}
