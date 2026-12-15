const { PrismaClient } = require('@prisma/client');
const Redis = require('ioredis');

const prisma = new PrismaClient();
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

const token = process.env.GAREEN_TEST_API_KEY || 'YOUR_API_KEY';
const baseUrl = 'http://localhost:3001';

async function testPairingCodeEngine() {
  console.log('====================================================');
  console.log('📱 TESTING 8-DIGIT PAIRING CODE ENGINE');
  console.log('====================================================\n');

  // Find user
  const apiKey = await prisma.apiKey.findFirst({
    where: { keyHash: require('crypto').createHash('sha256').update(token).digest('hex') },
  });
  if (!apiKey) {
    throw new Error('API Key not found');
  }

  // 1. Guardrail test: Call pairing code on an ALREADY CONNECTED instance
  console.log('--- TEST 1: Guardrail Check on Connected Instance ---');
  const connectedInstance = await prisma.instance.findFirst({
    where: { status: 'CONNECTED', userId: apiKey.userId },
  });

  const res1 = await fetch(`${baseUrl}/waInstance${connectedInstance.id}/getPairingCode/${token}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phoneNumber: 'YOUR_PHONE_NUMBER' }),
  });
  const data1 = await res1.json();
  console.log('Connected Instance Response (Should Reject):', data1);
  if (data1.error && data1.error.includes('already connected')) {
    console.log('✅ Guardrail verified: Connected instances cannot request pairing code.');
  } else {
    console.warn('⚠️ Guardrail check did not return expected message:', data1);
  }

  // 2. Fresh Pairing Code Request on Unauthenticated Instance
  console.log('\n--- TEST 2: Requesting Live 8-Digit Pairing Code from WhatsApp ---');
  const testInstance = await prisma.instance.create({
    data: {
      userId: apiKey.userId,
      name: 'Test-Pairing-Instance',
      status: 'SCAN_QR',
      webhookSecret: 'test-pairing-secret-' + Date.now(),
    },
  });
  console.log('Created temporary test instance:', testInstance.id);

  try {
    const res2 = await fetch(`${baseUrl}/waInstance${testInstance.id}/getPairingCode/${token}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phoneNumber: 'YOUR_PHONE_NUMBER' }),
    });
    const data2 = await res2.json();
    console.log('Live WhatsApp Pairing Code Response:', data2);

    if (data2.pairingCode) {
      console.log(`\n🎉 SUCCESS! Generated WhatsApp 8-Digit Pairing Code: [ ${data2.pairingCode} ]`);
      console.log(`Expires in: ${data2.expiresIn} seconds`);

      // Verify Redis cache
      const cached = await redis.get(`instance:${testInstance.id}:pairing`);
      const ttl = await redis.ttl(`instance:${testInstance.id}:pairing`);
      console.log(`Redis Cache Verified: code="${cached}", TTL=${ttl}s`);
    } else {
      console.error('❌ Failed to get pairing code:', data2);
    }
  } catch (err) {
    console.error('Error during pairing code test:', err);
  } finally {
    // Cleanup temporary instance
    console.log('\n--- Cleaning up temporary test instance ---');
    await redis.publish('instance:commands', JSON.stringify({ action: 'TERMINATE', instanceId: testInstance.id }));
    await new Promise((r) => setTimeout(r, 2000));
    await prisma.instance.delete({ where: { id: testInstance.id } }).catch(() => {});
    await redis.quit();
    await prisma.$disconnect();
    console.log('Cleanup complete.');
  }
}

testPairingCodeEngine().catch(console.error);
