import { PrismaClient } from '@gareen/database';
import { decryptData } from '../apps/worker/dist/auth/crypto.js';
import { BufferJSON } from '@whiskeysockets/baileys';

const prisma = new PrismaClient();

async function check() {
  const inst = await prisma.instance.findFirst({ where: { phoneNumber: 'YOUR_PHONE_NUMBER' } });
  if (!inst) {
    console.log('No instance found');
    return;
  }
  console.log('Instance:', inst.id, inst.phoneNumber, inst.status);

  const credsKey = await prisma.sessionAuthKey.findFirst({
    where: { instanceId: inst.id, keyId: 'creds' }
  });
  if (credsKey) {
    const decrypted = decryptData({
      ciphertext: credsKey.data,
      iv: credsKey.iv,
      authTag: credsKey.authTag,
    });
    const creds = JSON.parse(decrypted, BufferJSON.reviver);
    console.log('myAppStateKeyId:', creds.myAppStateKeyId);
    console.log('me:', creds.me);
    console.log('accountSyncCounter:', creds.accountSyncCounter);
  }

  const appKeys = await prisma.sessionAuthKey.findMany({
    where: {
      instanceId: inst.id,
      keyId: { startsWith: 'app-state' }
    }
  });
  console.log('app-state keys count:', appKeys.length);
  for (const k of appKeys) {
    console.log('  keyId:', k.keyId);
  }

  await prisma.$disconnect();
}

check().catch(console.error);
