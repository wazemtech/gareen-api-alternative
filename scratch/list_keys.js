import { prisma } from '@gareen/database';

async function main() {
  const keys = await prisma.sessionAuthKey.findMany({
    where: { instanceId: 'YOUR_INSTANCE_ID' },
    select: { keyId: true }
  });
  console.log('Total keys:', keys.length);
  console.log(keys.map(k => k.keyId));
  await prisma.$disconnect();
}

main();
