import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const msgs = await prisma.messageLog.findMany({
    where: {
      toJid: { contains: 'YOUR_PHONE_NUMBER' }
    },
    take: 5,
    orderBy: { createdAt: 'desc' }
  });

  console.log('Latest Dispatched Messages:');
  for (const m of msgs) {
    console.log({
      id: m.messageId,
      type: m.type,
      status: m.status,
      content: m.content,
      error: m.errorMessage,
      createdAt: m.createdAt,
    });
  }
  await prisma.$disconnect();
}

main();
