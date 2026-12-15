import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

dotenv.config();

const mode = process.argv[2];
if (mode !== '--prepare' && mode !== '--apply') {
  console.error('Usage: node scripts/rotate-session-encryption.mjs --prepare|--apply');
  process.exit(2);
}

const oldSecret = process.env.OLD_SESSION_SECRET
  || process.env.ENCRYPTION_SECRET
  || process.env.SESSION_ENCRYPTION_KEY;
const newSecret = process.env.NEW_SESSION_SECRET;
const repeatedBlock = (secret) =>
  secret.length === 64 && secret.slice(0, 16).repeat(4) === secret;

if (!oldSecret || oldSecret.length < 32) {
  throw new Error('The existing session secret is missing or too short');
}
if (mode === '--apply' && (
  !newSecret ||
  newSecret.length < 32 ||
  repeatedBlock(newSecret) ||
  newSecret === oldSecret ||
  newSecret === process.env.JWT_SECRET
)) {
  throw new Error('NEW_SESSION_SECRET must be a different random value of at least 32 characters');
}

const deriveKey = (secret) => crypto.createHash('sha256').update(secret).digest();
const decrypt = (row, key) => {
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(row.iv, 'hex'));
  decipher.setAuthTag(Buffer.from(row.authTag, 'hex'));
  return Buffer.concat([
    decipher.update(Buffer.from(row.data, 'hex')),
    decipher.final(),
  ]);
};
const encrypt = (plaintext, key) => {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return {
    data: data.toString('hex'),
    iv: iv.toString('hex'),
    authTag: cipher.getAuthTag().toString('hex'),
  };
};

const prisma = new PrismaClient();
try {
  const rows = await prisma.sessionAuthKey.findMany({
    select: { id: true, instanceId: true, keyId: true, data: true, iv: true, authTag: true },
    orderBy: { id: 'asc' },
  });
  const oldKey = deriveKey(oldSecret);

  const backupDir = path.resolve('private-backups');
  await fs.mkdir(backupDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(backupDir, `session-auth-keys-${stamp}-before-rotation.json`);
  await fs.writeFile(
    backupPath,
    JSON.stringify({ createdAt: new Date().toISOString(), rows }),
    { flag: 'wx', mode: 0o600 },
  );
  const plaintexts = rows.map((row) => decrypt(row, oldKey));
  console.log(`Validated ${rows.length} encrypted session rows. Private backup: ${backupPath}`);

  if (mode === '--apply') {
    const newKey = deriveKey(newSecret);
    const replacements = plaintexts.map((plaintext) => encrypt(plaintext, newKey));

    await prisma.$transaction(async (tx) => {
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const updated = await tx.sessionAuthKey.updateMany({
          where: { id: row.id, data: row.data, iv: row.iv, authTag: row.authTag },
          data: replacements[i],
        });
        if (updated.count !== 1) {
          throw new Error('A session changed during rotation; the transaction was rolled back');
        }
      }

      const checkRows = await tx.sessionAuthKey.findMany({
        where: { id: { in: rows.map((row) => row.id) } },
        select: { id: true, data: true, iv: true, authTag: true },
      });
      if (checkRows.length !== rows.length) {
        throw new Error('Session row count changed during verification');
      }
      const expected = new Map(rows.map((row, i) => [
        row.id,
        crypto.createHash('sha256').update(plaintexts[i]).digest('hex'),
      ]));
      for (const row of checkRows) {
        const actual = crypto.createHash('sha256').update(decrypt(row, newKey)).digest('hex');
        if (actual !== expected.get(row.id)) {
          throw new Error('Rotated session verification failed');
        }
      }
    }, { timeout: 120_000 });

    console.log(`Rotated and verified ${rows.length} encrypted session rows. Update ENCRYPTION_SECRET before starting the worker.`);
  }
} finally {
  await prisma.$disconnect();
}
