const { PrismaClient } = require('@prisma/client');
const crypto = require('crypto');
const prisma = new PrismaClient();

const encryptionKey = process.env.ENCRYPTION_SECRET || process.env.SESSION_ENCRYPTION_KEY;
if (!encryptionKey) throw new Error('Set ENCRYPTION_SECRET or SESSION_ENCRYPTION_KEY');

function getEncryptionKey() {
  return crypto.createHash('sha256').update(encryptionKey).digest();
}

function decryptData(encrypted) {
  const key = getEncryptionKey();
  const iv = Buffer.from(encrypted.iv, 'hex');
  const authTag = Buffer.from(encrypted.authTag, 'hex');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  let decrypted = decipher.update(encrypted.ciphertext, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

async function main() {
  const credsRow = await prisma.sessionAuthKey.findFirst({ where: { keyId: 'creds' } });
  if (credsRow) {
    const raw = decryptData({ ciphertext: credsRow.data, iv: credsRow.iv, authTag: credsRow.authTag });
    const creds = JSON.parse(raw);
    console.log('Creds keys:', Object.keys(creds));
    console.log('nextPreKeyId:', creds.nextPreKeyId);
    console.log('firstUnuploadedPreKeyId:', creds.firstUnuploadedPreKeyId);
    console.log('registered:', creds.registered);
    console.log('processedHistoryMessages:', creds.processedHistoryMessages ? creds.processedHistoryMessages.length : 0);
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
