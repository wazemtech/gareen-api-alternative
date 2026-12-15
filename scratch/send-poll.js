const { Queue } = require("bullmq");
const Redis = require("ioredis");

async function main() {
  const connection = new Redis("redis://localhost:6379", { maxRetriesPerRequest: null });
  const outboundQueue = new Queue("outbound-messages", { connection });

  const messageId = `poll_${Date.now()}_test`;
  const instanceId = process.env.GAREEN_TEST_INSTANCE_ID || 'YOUR_INSTANCE_ID';
  const to = process.env.GAREEN_TEST_CHAT_ID || 'YOUR_PHONE_NUMBER@s.whatsapp.net';

  console.log("Adding POLL job to BullMQ queue...");
  await outboundQueue.add(`poll:${instanceId}:${messageId}`, {
    messageId,
    instanceId,
    to,
    type: "POLL",
    content: "Kia aaj pizza ki treat leni chahiye Yasir se ya nahi? 🍕",
    pollName: "Kia aaj pizza ki treat leni chahiye Yasir se ya nahi? 🍕",
    pollOptions: [
      "Han! Yasir se pochte hain 😄",
      "Nahi rehne do 🙅"
    ],
    selectableCount: 1,
    createdAt: new Date().toISOString()
  });

  console.log("POLL job added successfully!");
  await outboundQueue.close();
  await connection.quit();
}

main().catch(console.error);
