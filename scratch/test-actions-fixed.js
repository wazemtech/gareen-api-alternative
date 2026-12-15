/**
 * FIXED TEST SCRIPT v2 - React + Edit + Delete For Everyone
 *
 * FIX: Gateway QUEUED record ka messageId (queue UUID) DB mein store hota hai
 * Worker process ke baad messageId OVERWRITE ho jaata hai real WA ID se.
 * Isliye hum ab "id" column (prisma UUID) use karke track karein.
 * 
 * Strategy: sendMessage ke baad turant DB mein QUEUED record dhundho
 * (by content+direction+time), tab uski primary "id" pakdo.
 * Phir poll karo jab tak us "id" ka messageId SENT status mein real WA ID ban jaye.
 */
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

const token = process.env.GAREEN_TEST_API_KEY || 'YOUR_API_KEY';
const baseUrl = "http://localhost:3001";
const recipient = process.env.GAREEN_TEST_CHAT_ID || 'YOUR_PHONE_NUMBER@s.whatsapp.net';

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function sendAndWaitForRealWaId(text) {
  // Step 1: Send message -> get queue ID from API
  const res = await fetch(baseUrl + "/waInstanceYOUR_INSTANCE_ID/sendMessage/" + token, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chatId: recipient, message: text }),
  });
  const data = await res.json();
  const queueId = data.idMessage;
  console.log("  Queue UUID:", queueId);

  // Step 2: Poll DB using queueId - gateway inserts with this as messageId initially
  // Then worker updates messageId to real WA ID.
  // We find by queueId first to get prisma primary "id", then poll that row.
  
  let dbRow = null;
  const findDeadline = Date.now() + 10000;
  while (Date.now() < findDeadline) {
    await sleep(300);
    dbRow = await prisma.messageLog.findFirst({
      where: { messageId: queueId },
    });
    if (dbRow) break;
  }

  if (!dbRow) {
    throw new Error("DB mein QUEUED record nahi mila for queueId: " + queueId);
  }

  const primaryId = dbRow.id;
  console.log("  DB primary id:", primaryId, "- status:", dbRow.status);

  // Step 3: Poll by primary "id" until status = SENT (means worker processed it, messageId updated to real WA ID)
  const sentDeadline = Date.now() + 30000;
  let sentRow = null;
  while (Date.now() < sentDeadline) {
    await sleep(600);
    sentRow = await prisma.messageLog.findUnique({
      where: { id: primaryId },
    });
    if (sentRow && sentRow.status === "SENT") break;
    sentRow = null;
  }

  if (!sentRow) {
    // Last check - get whatever status we have
    sentRow = await prisma.messageLog.findUnique({ where: { id: primaryId } });
    console.log("  WARNING: Did not reach SENT status. Current:", sentRow?.status, "messageId:", sentRow?.messageId);
    if (!sentRow) throw new Error("Row disappeared from DB!");
  }

  const realWaId = sentRow.messageId;
  console.log("  Real WA ID:", realWaId, " Status:", sentRow.status);
  return realWaId;
}

async function runTest() {
  console.log("=================================================");
  console.log("FIXED TEST v2: Real WA ID se React + Edit + Delete");
  console.log("=================================================\n");

  // ─ PART A: Message A → Reaction + Edit ─────────────────────────────
  console.log("STEP 1: Sending Message A (for Reaction + Edit)...");
  const realIdA = await sendAndWaitForRealWaId(
    "Test Message: Is par sirf 1 reaction aana chahiye (No waiting error test)!"
  );

  console.log("\nSTEP 2: Sending Emoji Reaction 🔥 on Message A...");
  const reactRes = await fetch(baseUrl + "/waInstanceYOUR_INSTANCE_ID/sendReaction/" + token, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chatId: recipient, idMessage: realIdA, reaction: "🔥" }),
  });
  const reactData = await reactRes.json();
  console.log("  Reaction API Response:", JSON.stringify(reactData));
  await sleep(3000);

  console.log("\nSTEP 3: In-Place Editing Message A...");
  const editRes = await fetch(baseUrl + "/waInstanceYOUR_INSTANCE_ID/editMessage/" + token, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chatId: recipient,
      idMessage: realIdA,
      message: "[EDITED] Yeh message successfully in-place edit ho gaya!",
    }),
  });
  const editData = await editRes.json();
  console.log("  Edit API Response:", JSON.stringify(editData));
  await sleep(3000);

  // ─ PART B: Message B → Delete For Everyone ─────────────────────────
  console.log("\nSTEP 4: Sending Message B (for Delete For Everyone)...");
  const realIdB = await sendAndWaitForRealWaId(
    "Delete Test: Yeh message abhi 6 second baad Delete For Everyone hoga!"
  );

  console.log("\nSTEP 5: Waiting 6 seconds before deleting...");
  await sleep(6000);

  console.log("\nSTEP 6: Deleting Message B For Everyone...");
  const delRes = await fetch(baseUrl + "/waInstanceYOUR_INSTANCE_ID/deleteMessage/" + token, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chatId: recipient, idMessage: realIdB }),
  });
  const delData = await delRes.json();
  console.log("  Delete API Response:", JSON.stringify(delData));

  console.log("\n=================================================");
  console.log("TEST COMPLETE - Ab WhatsApp check karo:");
  console.log("  1. Message A par 🔥 reaction aya?");
  console.log("  2. Message A [EDITED] dikha?");
  console.log("  3. Message B 'This message was deleted' dikha?");
  console.log("=================================================");
  await prisma.$disconnect();
}

runTest().catch(async (err) => {
  console.error("TEST FAILED:", err.message);
  await prisma.$disconnect();
  process.exit(1);
});
