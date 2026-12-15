import { Redis } from 'ioredis';
import crypto from 'crypto';

export interface DownloadMediaRpcResponse {
  requestId: string;
  success: boolean;
  data?: {
    base64: string;
    mimetype: string;
    fileName: string;
  };
  error?: string;
}

export async function executeDownloadMediaRpc(
  redis: Redis,
  instanceId: string,
  messageId: string,
  timeoutMs = 30000
): Promise<DownloadMediaRpcResponse> {
  const requestId = crypto.randomUUID();
  const rpcSub = redis.duplicate();
  const channel = `instance:rpc:response:${requestId}`;

  // 1. Await subscription first to eliminate race condition
  await rpcSub.subscribe(channel);

  const rpcPromise = new Promise<DownloadMediaRpcResponse>((resolve, reject) => {
    const timer = setTimeout(() => {
      rpcSub.unsubscribe(channel).catch(() => {});
      rpcSub.quit().catch(() => {});
      reject(new Error('Timeout waiting for WhatsApp worker media decryption response'));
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

  await redis.publish(
    'instance:rpc:requests',
    JSON.stringify({
      action: 'DOWNLOAD_MEDIA',
      requestId,
      instanceId,
      messageId,
    })
  );

  return await rpcPromise;
}
