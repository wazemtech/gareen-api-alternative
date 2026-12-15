const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function check() {
  const recentLogs = await prisma.messageLog.findMany({
    where: {
      toJid: { contains: 'YOUR_PHONE_NUMBER' }
    },
    orderBy: { createdAt: 'desc' },
    take: 10
  });

  console.log("=== Recent 10 Messages to YOUR_PHONE_NUMBER ===");
  for (const log of recentLogs) {
    console.log({
      id: log.id,
      messageId: log.messageId,
      toJid: log.toJid,
      type: log.type,
      status: log.status,
      direction: log.direction,
      createdAt: log.createdAt,
      rawMessageLength: log.rawMessage ? log.rawMessage.length : null,
      rawMessageSnippet: log.rawMessage ? log.rawMessage.substring(0, 150) : null
    });
  }

  // Check auth keys for this recipient
  const authKeys = await prisma.sessionAuthKey.findMany({
    where: {
      keyId: { contains: 'YOUR_PHONE_NUMBER' }
    },
    select: { keyId: true, updatedAt: true }
  });
  console.log("=== Auth keys for YOUR_PHONE_NUMBER ===", authKeys);

  const lidKeys = await prisma.sessionAuthKey.findMany({
    where: {
      keyId: { contains: 'YOUR_PHONE_NUMBER' }
    },
    select: { keyId: true, updatedAt: true }
  });
  console.log("=== Auth keys for LID YOUR_PHONE_NUMBER ===", lidKeys);

  await prisma.$disconnect();
}

check().catch(console.error);
