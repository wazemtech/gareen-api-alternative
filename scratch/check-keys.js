const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

async function main() {
  const instanceId = process.env.GAREEN_TEST_INSTANCE_ID || 'YOUR_INSTANCE_ID';
  const keys = await p.sessionAuthKey.findMany({
    where: { instanceId },
    select: { keyId: true, updatedAt: true }
  });

  console.log('Total keys in DB:', keys.length);

  const categories = {};
  keys.forEach(k => {
    const cat = k.keyId.split('-')[0];
    categories[cat] = (categories[cat] || 0) + 1;
  });
  console.log('Categories count:', categories);

  const sessions = keys.filter(k => k.keyId.startsWith('session-'));
  console.log('Sessions count:', sessions.length);
  console.log('Sessions list:', sessions);

  await p.$disconnect();
}

main().catch(console.error);
