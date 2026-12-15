import crypto from 'crypto';
import { Redis } from 'ioredis';
import type { OperationsRpcAction, OperationsRpcResponse } from '@gareen/shared';

export async function executeOperationsRpc(
  redis: Redis,
  input: { instanceId: string; action: OperationsRpcAction; [key: string]: unknown },
  timeoutMs = 45_000
): Promise<OperationsRpcResponse> {
  const requestId = crypto.randomUUID();
  const channel = `instance:rpc:response:${requestId}`;
  const subscriber = redis.duplicate();
  await subscriber.subscribe(channel);

  try {
    const response = new Promise<OperationsRpcResponse>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Worker operation timed out')), timeoutMs);
      subscriber.once('message', (_channel, raw) => {
        clearTimeout(timer);
        try { resolve(JSON.parse(raw)); }
        catch (error) { reject(error); }
      });
    });
    await redis.publish('instance:rpc:requests', JSON.stringify({ ...input, requestId }));
    return await response;
  } finally {
    await subscriber.quit().catch(() => undefined);
  }
}
