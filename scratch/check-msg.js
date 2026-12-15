const { PrismaClient } = require("@prisma/client");
const p = new PrismaClient();

async function main() {
  const logs = await p.messageLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 5
  });
  console.log("Recent logs:", JSON.stringify(logs, null, 2));
  await p.$disconnect();
}

main().catch(console.error);
