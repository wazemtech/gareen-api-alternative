import Redis from 'ioredis';
import { randomUUID } from 'crypto';

const redis = new Redis();
const sub = new Redis();

async function triggerSync() {
  const instanceId = process.env.GAREEN_TEST_INSTANCE_ID || 'YOUR_INSTANCE_ID';
  const requestId = randomUUID();
  const responseChannel = `instance:rpc:response:${requestId}`;

  console.log(`Subscribing to response channel: ${responseChannel}`);
  await sub.subscribe(responseChannel);

  const p = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('RPC Timeout')), 15000);
    sub.on('message', (ch, msg) => {
      if (ch === responseChannel) {
        clearTimeout(timer);
        resolve(JSON.parse(msg));
      }
    });
  });

  console.log(`Publishing SYNC_APP_STATE to instance:rpc:requests`);
  await redis.publish(
    'instance:rpc:requests',
    JSON.stringify({
      requestId,
      instanceId,
      action: 'SYNC_APP_STATE',
      chatId: 'YOUR_PHONE_NUMBER@c.us',
    })
  );

  const res = await p;
  console.log('Result:', JSON.stringify(res, null, 2));

  await sub.unsubscribe();
  await sub.quit();
  await redis.quit();
}

triggerSync().catch(console.error);
