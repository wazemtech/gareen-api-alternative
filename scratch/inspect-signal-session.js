const { PrismaClient } = require('@prisma/client');
const crypto = require('crypto');
const prisma = new PrismaClient();

const ENCRYPTION_KEY = process.env.ENCRYPTION_SECRET || process.env.SESSION_ENCRYPTION_KEY;
if (!ENCRYPTION_KEY) throw new Error('Set ENCRYPTION_SECRET or SESSION_ENCRYPTION_KEY');

function decryptBuffer(data, iv, authTag) {
  try {
    const key = crypto.createHash('sha256').update(ENCRYPTION_KEY).digest();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
    return JSON.parse(decrypted.toString('utf8'));
  } catch (err) {
    return { error: err.message };
  }
}

async function main() {
  const keys = await prisma.sessionAuthKey.findMany({
    where: {
      keyId: { in: ['session-YOUR_PHONE_NUMBER.0', 'session-YOUR_PHONE_NUMBER.5'] }
    }
  });

  for (const k of keys) {
    const val = decryptBuffer(k.data, k.iv, k.authTag);
    console.log(`=== Key: ${k.keyId} ===`);
    console.log('RegistrationId:', val.registrationId);
    console.log('IndexInfo:', val.indexInfo);
    console.log('PendingPreKey:', val.pendingPreKey);
    console.log('Chains count:', Object.keys(val._chains || {}).length);
    console.log('CurrentRatchet counter:', val.currentRatchet?.previousCounter);
  }

  await prisma.$disconnect();
}

main().catch(console.error);
