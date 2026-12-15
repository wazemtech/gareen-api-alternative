import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  try {
    await prisma.$executeRawUnsafe('ALTER TYPE "MessageType" ADD VALUE IF NOT EXISTS \'POLL\';');
    console.log('✅ PostgreSQL enum "MessageType" updated with "POLL"');
  } catch (err) {
    console.error('Error updating enum:', err.message);
  } finally {
    await prisma.$disconnect();
  }
}

main();
