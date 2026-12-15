import { Redis } from 'ioredis';
import crypto from 'crypto';
import { MessageControlRpcRequest, MessageControlRpcResponse } from '@gareen/shared';

/**
 * Executes a WhatsApp Message Control or Pairing Code RPC command across Redis
 */
export async function executeMessageControlRpc(
  redis: Redis,
  req: Omit<MessageControlRpcRequest, 'requestId'>,
  timeoutMs = 25000
): Promise<MessageControlRpcResponse> {
  const requestId = crypto.randomUUID();
  const rpcSub = redis.duplicate();

  const channel = `instance:rpc:response:${requestId}`;
  await rpcSub.subscribe(channel);

  const rpcPromise = new Promise<MessageControlRpcResponse>((resolve, reject) => {
    const timer = setTimeout(() => {
      rpcSub.unsubscribe(channel).catch(() => {});
      rpcSub.quit().catch(() => {});
      reject(new Error('Timeout waiting for WhatsApp worker message control response'));
    }, timeoutMs);

    rpcSub.on('message', (_channel, message) => {
      clearTimeout(timer);
      rpcSub.unsubscribe(channel).catch(() => {});
      rpcSub.quit().catch(() => {});
      try {
        resolve(JSON.parse(message));
      } catch (e) {
        reject(e);
      }
    });
  });

  const fullRpcReq: MessageControlRpcRequest = {
    ...req,
    requestId,
  };

  await redis.publish('instance:rpc:requests', JSON.stringify(fullRpcReq));
  return await rpcPromise;
}

/**
 * Dispatches a Chat Organization RPC command (archive, pin, mute, clear, delete)
 */
export async function executeChatModifyRpc(
  fastifyOrRedis: any,
  instanceId: string,
  action: 'ARCHIVE_CHAT' | 'PIN_CHAT' | 'MUTE_CHAT' | 'CLEAR_CHAT' | 'DELETE_CHAT',
  payload: { chatId: string; archive?: boolean; pin?: boolean; time?: number | null },
  timeoutMs = 20000
): Promise<any> {
  const redis: Redis = fastifyOrRedis.redis || fastifyOrRedis;
  const res = await executeMessageControlRpc(
    redis,
    {
      instanceId,
      action,
      chatId: payload.chatId,
      archive: payload.archive,
      pin: payload.pin,
      time: payload.time,
    },
    timeoutMs
  );

  if (!res.success) {
    throw new Error(res.error || `Chat action ${action} failed`);
  }

  return res.data;
}

