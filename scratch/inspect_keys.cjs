const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const allKeys = await prisma.sessionAuthKey.findMany({
    select: { keyId: true, createdAt: true, updatedAt: true }
  });
  
  const categories = {};
  for (const k of allKeys) {
    const prefix = k.keyId.split('-')[0];
    categories[prefix] = (categories[prefix] || 0) + 1;
  }
  console.log('Key count by prefix:', categories);
  
  const preKeys = allKeys.filter(k => k.keyId.startsWith('pre-key-'));
  console.log('Total pre-keys:', preKeys.length);
  if (preKeys.length > 0) {
    const ids = preKeys.map(k => parseInt(k.keyId.replace('pre-key-', ''), 10)).sort((a,b) => a - b);
    console.log(`Pre-key ID range: min=${ids[0]}, max=${ids[ids.length - 1]}`);
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
