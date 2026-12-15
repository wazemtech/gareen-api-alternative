import Redis from 'ioredis';
import { prisma } from '@gareen/database';

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
const instanceId = process.env.GAREEN_TEST_INSTANCE_ID || 'YOUR_INSTANCE_ID';
const phoneNumber = process.env.GAREEN_TEST_PHONE || 'YOUR_PHONE_NUMBER';

async function main() {
  console.log('1. Sending LOGOUT command to worker...');
  await redis.publish('instance:commands', JSON.stringify({
    action: 'LOGOUT',
    instanceId,
  }));

  // Wait 3 seconds for worker to process logout and clear keys
  await new Promise(r => setTimeout(r, 3000));

  const inst = await prisma.instance.findUnique({ where: { id: instanceId } });
  console.log('Instance status after logout:', inst?.status);

  console.log('2. Requesting pairing code via API Gateway...');
  const res = await fetch('http://localhost:3001/getPairingCode', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': process.env.GAREEN_TEST_API_KEY || 'YOUR_API_KEY'
    },
    body: JSON.stringify({
      phoneNumber,
      instanceId,
    })
  });

  const data = await res.json();
  console.log('Pairing Code Response:', JSON.stringify(data, null, 2));

  process.exit(0);
}

main().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
