import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const inst = await prisma.instance.findFirst();
  console.log('Instance:', {
    id: inst?.id,
    name: inst?.name,
    status: inst?.status,
    phone: inst?.phoneNumber,
  });
  await prisma.$disconnect();
}

main();
