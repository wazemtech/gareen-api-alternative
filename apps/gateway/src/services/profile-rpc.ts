import { FastifyInstance } from 'fastify';
import { randomUUID } from 'crypto';
import { ProfileRpcAction, ProfileRpcRequest, ProfileRpcResponse } from '@gareen/shared';

export async function executeProfileRpc(
  fastify: FastifyInstance,
  instanceId: string,
  action: ProfileRpcAction,
  payload: { url?: string; status?: string; chatId?: string },
  timeoutMs = 20000
): Promise<any> {
  const requestId = randomUUID();
  const rpcSub = fastify.redis.duplicate();

  const rpcPromise = new Promise<any>((resolve, reject) => {
    const timer = setTimeout(() => {
      rpcSub.quit().catch(() => {});
      reject(new Error(`Profile RPC operation timed out after ${timeoutMs}ms`));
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
        const parsed: ProfileRpcResponse = JSON.parse(message);
        if (parsed.error || !parsed.success) {
          reject(new Error(parsed.error || 'Profile RPC operation failed'));
        } else {
          resolve(parsed.data);
        }
      } catch (e) {
        reject(e);
      }
    });
  });

  const fullRpcReq: ProfileRpcRequest = {
    requestId,
    instanceId,
    action,
    url: payload.url,
    status: payload.status,
    chatId: payload.chatId,
  };

  await fastify.redis.publish('instance:rpc:requests', JSON.stringify(fullRpcReq));
  return await rpcPromise;
}
