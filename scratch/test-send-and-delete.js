const { PrismaClient } = require("@prisma/client");
const p = new PrismaClient();

const BASE_URL = "http://127.0.0.1:3001/waInstanceYOUR_INSTANCE_ID";
const TOKEN = process.env.GAREEN_TEST_API_KEY || 'YOUR_API_KEY';
const CHAT_ID = process.env.GAREEN_TEST_CHAT_ID || 'YOUR_PHONE_NUMBER@s.whatsapp.net';

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  console.log("=== STEP 1: Sending New Text Message with Genuine Baileys ID ===");
  const textMsg = "🟢 LIVE PROTOCOL TEST: Yeh message WhatsApp ke real standard ID ke sath bheja gaya hai aur abhi Delete For Everyone hoga! Notice your screen...";
  
  const sendRes = await fetch(`${BASE_URL}/sendMessage/${TOKEN}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chatId: CHAT_ID,
      message: textMsg,
    }),
  });

  const sendData = await sendRes.json();
  console.log("Gateway Send Response:", JSON.stringify(sendData));
  const queueMsgId = sendData.idMessage;

  console.log("Waiting 6 seconds for Baileys to transmit and obtain real WhatsApp protocol ID...");
  await sleep(6000);

  // Check DB for the real WhatsApp ID
  const dbRecord = await p.messageLog.findFirst({
    where: { OR: [{ messageId: queueMsgId }, { id: queueMsgId }] },
  });
  console.log("\n=== DATABASE RECORD AFTER TRANSMISSION ===");
  console.log("Record ID:", dbRecord?.id);
  console.log("Status:", dbRecord?.status);
  console.log("Real WhatsApp Protocol Message ID in DB:", dbRecord?.messageId);
  console.log("Does it start with official WhatsApp 3EB0 prefix?:", dbRecord?.messageId?.startsWith("3EB0"));

  const realWhatsAppId = dbRecord?.messageId || queueMsgId;

  console.log("\n=== STEP 2: Triggering Delete For Everyone ===");
  console.log("Passing ID to /deleteMessage:", queueMsgId, "(alias will resolve to:", realWhatsAppId, ")");

  const delRes = await fetch(`${BASE_URL}/deleteMessage/${TOKEN}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chatId: CHAT_ID,
      idMessage: queueMsgId,
    }),
  });

  const delData = await delRes.json();
  console.log("Delete Endpoint Response:", JSON.stringify(delData, null, 2));

  // Check DB status after revoke
  const afterRecord = await p.messageLog.findFirst({
    where: { messageId: realWhatsAppId },
  });
  console.log("\n=== FINAL DB STATUS ===");
  console.log("ErrorMessage field:", afterRecord?.errorMessage);
  console.log("Updated at:", afterRecord?.updatedAt);

  await p.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await p.$disconnect();
});
