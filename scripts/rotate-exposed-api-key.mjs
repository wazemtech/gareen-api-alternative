import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

dotenv.config();

const exposedHash = process.env.EXPOSED_API_KEY_HASH;
if (!exposedHash || !/^[a-f0-9]{64}$/i.test(exposedHash)) {
  throw new Error('Set EXPOSED_API_KEY_HASH to the SHA-256 hash of the exposed key');
}

const prisma = new PrismaClient();
try {
  const old = await prisma.apiKey.findUnique({
    where: { keyHash: exposedHash.toLowerCase() },
    select: { id: true, name: true, userId: true, scopes: true, expiresAt: true, isActive: true },
  });
  if (!old || !old.isActive) {
    throw new Error('The exposed key is not active in this database');
  }

  const replacement = `gk_live_${crypto.randomBytes(32).toString('hex')}`;
  const replacementHash = crypto.createHash('sha256').update(replacement).digest('hex');
  const backupDir = path.resolve('private-backups');
  await fs.mkdir(backupDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const keyPath = path.join(backupDir, `replacement-api-key-${stamp}.txt`);
  await fs.writeFile(
    keyPath,
    `Replacement API key (shown only here): ${replacement}\nStore it in your secret manager and remove this file when no longer needed.\n`,
    { flag: 'wx', mode: 0o600 },
  );

  try {
    await prisma.$transaction(async (tx) => {
      const revoked = await tx.apiKey.updateMany({
        where: { id: old.id, isActive: true },
        data: { isActive: false },
      });
      if (revoked.count !== 1) {
        throw new Error('The old key changed before rotation completed');
      }
      await tx.apiKey.create({
        data: {
          name: `${old.name} (rotated)`,
          keyHash: replacementHash,
          prefix: replacement.slice(0, 12),
          scopes: old.scopes,
          expiresAt: old.expiresAt,
          userId: old.userId,
        },
      });
    });
  } catch (error) {
    await fs.unlink(keyPath);
    throw error;
  }

  const [revoked, active] = await Promise.all([
    prisma.apiKey.findUnique({ where: { id: old.id }, select: { isActive: true } }),
    prisma.apiKey.findUnique({ where: { keyHash: replacementHash }, select: { isActive: true } }),
  ]);
  if (revoked?.isActive !== false || active?.isActive !== true) {
    throw new Error('Post-rotation API key verification failed; inspect the database and private key file');
  }
  console.log(`Exposed API key revoked and replacement verified. Private key file: ${keyPath}`);
} finally {
  await prisma.$disconnect();
}
