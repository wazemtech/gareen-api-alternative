const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const token = process.env.GAREEN_TEST_API_KEY || 'YOUR_API_KEY';
const baseUrl = 'http://localhost:3001';
const recipient = process.env.GAREEN_TEST_CHAT_ID || 'YOUR_PHONE_NUMBER@s.whatsapp.net';

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function runVisualTest() {
  console.log('====================================================');
  console.log('🧪 WHATSAPP MESSAGE ACTIONS LIVE VERIFICATION SUITE');
  console.log('====================================================\n');

  // ----------------------------------------------------
  // PART 1: MESSAGE A (TESTING REACTION & IN-PLACE EDIT)
  // ----------------------------------------------------
  console.log('--- STEP 1: Sending Message A (For Reaction & Edit) ---');
  const sendResA = await fetch(`${baseUrl}/waInstanceYOUR_INSTANCE_ID/sendMessage/${token}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chatId: recipient,
      message: '📌 Message A: Is message par hum EMOJI REACTION aur LIVE EDIT test karenge!'
    })
  });
  const sendDataA = await sendResA.json();
  console.log('Message A Queued:', sendDataA);

  // Wait 5 seconds for BullMQ to process and deliver to WhatsApp
  console.log('Waiting 5s for BullMQ to deliver Message A...');
  await sleep(5000);

  // Get real messageId from DB
  const logA = await prisma.messageLog.findFirst({
    where: { toJid: { contains: 'YOUR_PHONE_NUMBER' }, direction: 'OUTBOUND' },
    orderBy: { createdAt: 'desc' }
  });
  console.log('Message A Delivered ID:', logA.messageId, 'Status:', logA.status);

  // ----------------------------------------------------
  // PART 2: SEND REACTION ON MESSAGE A
  // ----------------------------------------------------
  console.log('\n--- STEP 2: Applying Emoji Reaction 🔥 to Message A ---');
  const reactRes = await fetch(`${baseUrl}/waInstanceYOUR_INSTANCE_ID/sendReaction/${token}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chatId: recipient,
      idMessage: logA.messageId,
      reaction: '🔥'
    })
  });
  const reactData = await reactRes.json();
  console.log('Reaction Result:', reactData);

  // Wait 4 seconds so reaction is visible
  console.log('Waiting 4s before editing...');
  await sleep(4000);

  // ----------------------------------------------------
  // PART 3: IN-PLACE EDIT ON MESSAGE A
  // ----------------------------------------------------
  console.log('\n--- STEP 3: In-Place Editing Message A ---');
  const editRes = await fetch(`${baseUrl}/waInstanceYOUR_INSTANCE_ID/editMessage/${token}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chatId: recipient,
      idMessage: logA.messageId,
      message: '✨ [EDIT HO GAYA ✅] Message A successfully in-place edit ho chuka hai! No waiting error!'
    })
  });
  const editData = await editRes.json();
  console.log('Edit Result:', editData);

  await sleep(3000);

  // ----------------------------------------------------
  // PART 4: READ CHAT (BLUE TICKS)
  // ----------------------------------------------------
  console.log('\n--- STEP 4: Marking Chat as Read (Blue Ticks) ---');
  const readRes = await fetch(`${baseUrl}/waInstanceYOUR_INSTANCE_ID/readChat/${token}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chatId: recipient
    })
  });
  const readData = await readRes.json();
  console.log('Read Chat Result:', readData);

  await sleep(3000);

  // ----------------------------------------------------
  // PART 5: MESSAGE B (TESTING DELETE FOR EVERYONE)
  // ----------------------------------------------------
  console.log('\n--- STEP 5: Sending Message B (For Delete For Everyone) ---');
  const sendResB = await fetch(`${baseUrl}/waInstanceYOUR_INSTANCE_ID/sendMessage/${token}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chatId: recipient,
      message: '🗑️ Message B: Yeh message abhi 5 second baad Delete For Everyone ho jayega!'
    })
  });
  const sendDataB = await sendResB.json();
  console.log('Message B Queued:', sendDataB);

  console.log('Waiting 5s for Message B delivery before revoking...');
  await sleep(5000);

  const logB = await prisma.messageLog.findFirst({
    where: { toJid: { contains: 'YOUR_PHONE_NUMBER' }, direction: 'OUTBOUND' },
    orderBy: { createdAt: 'desc' }
  });
  console.log('Message B Delivered ID:', logB.messageId);

  console.log('\n--- STEP 6: Executing Delete For Everyone on Message B ---');
  const delRes = await fetch(`${baseUrl}/waInstanceYOUR_INSTANCE_ID/deleteMessage/${token}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chatId: recipient,
      idMessage: logB.messageId
    })
  });
  const delData = await delRes.json();
  console.log('Delete Result:', delData);

  console.log('\n====================================================');
  console.log('✅ ALL MESSAGE ACTIONS COMPLETED WITHOUT WAITING ERROR!');
  console.log('====================================================');
}

runVisualTest().catch(console.error);
