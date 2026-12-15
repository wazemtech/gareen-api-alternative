const { PrismaClient } = require('@prisma/client');
const Redis = require('ioredis');

const prisma = new PrismaClient();
const redis = new Redis('redis://localhost:6379');

async function main() {
  console.log("--- Resetting E2EE Sessions for YOUR_PHONE_NUMBER ---");

  // 1. Delete stale session keys from Postgres
  const deletedPhoneKeys = await prisma.sessionAuthKey.deleteMany({
    where: {
      keyId: { contains: 'YOUR_PHONE_NUMBER' }
    }
  });
  console.log(`Deleted ${deletedPhoneKeys.count} session_auth_keys matching YOUR_PHONE_NUMBER`);

  const deletedLidKeys = await prisma.sessionAuthKey.deleteMany({
    where: {
      keyId: { contains: 'YOUR_PHONE_NUMBER' }
    }
  });
  console.log(`Deleted ${deletedLidKeys.count} session_auth_keys matching YOUR_PHONE_NUMBER`);

  // 2. Clear Redis map keys
  const keys = await redis.keys('*YOUR_PHONE_NUMBER*');
  const lidKeys = await redis.keys('*YOUR_PHONE_NUMBER*');
  const allKeys = [...keys, ...lidKeys];
  if (allKeys.length > 0) {
    await redis.del(...allKeys);
    console.log(`Cleared ${allKeys.length} Redis cache keys`);
  }

  console.log("Recipient sessions cleanly reset! Baileys will perform fresh PreKey handshake on next dispatch.");

  await prisma.$disconnect();
  redis.disconnect();
}

main().catch(console.error);
