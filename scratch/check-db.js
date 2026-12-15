const { PrismaClient } = require("@prisma/client");
const p = new PrismaClient();
async function run() {
  const msgs = await p.messageLog.findMany({ orderBy: { createdAt: 'desc' }, take: 2 });
  console.log("Latest msgs:", JSON.stringify(msgs, null, 2));
  await p.$disconnect();
}
run().catch(console.error);
