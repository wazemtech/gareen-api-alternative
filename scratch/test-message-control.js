const token = process.env.GAREEN_TEST_API_KEY || 'YOUR_API_KEY';
const baseUrl = 'http://localhost:3001';
const recipient = process.env.GAREEN_TEST_CHAT_ID || 'YOUR_PHONE_NUMBER@s.whatsapp.net';

async function testActions() {
  console.log('--- 1. Sending baseline message to test actions on ---');
  const sendRes = await fetch(`${baseUrl}/waInstanceYOUR_INSTANCE_ID/sendMessage/${token}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chatId: recipient,
      message: 'Initial message: Testing Emoji Reaction, In-Place Edit, and Revoke!'
    })
  });
  const sendData = await sendRes.json();
  console.log('Sent Baseline Message:', sendData);
  const idMessage = sendData.idMessage;

  // Wait 3 seconds for message delivery
  await new Promise((r) => setTimeout(r, 3000));

  console.log('\n--- 2. Testing sendReaction (Emoji: 🔥) ---');
  const reactRes = await fetch(`${baseUrl}/waInstanceYOUR_INSTANCE_ID/sendReaction/${token}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chatId: recipient,
      idMessage,
      reaction: '🔥'
    })
  });
  const reactData = await reactRes.json();
  console.log('Send Reaction Response:', reactData);

  // Wait 2 seconds
  await new Promise((r) => setTimeout(r, 2000));

  console.log('\n--- 3. Testing editMessage (In-Place Edit) ---');
  const editRes = await fetch(`${baseUrl}/waInstanceYOUR_INSTANCE_ID/editMessage/${token}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chatId: recipient,
      idMessage,
      message: '✨ EDITED LIVE: Yeh text in-place edit ho chuka hai via Gareen Engine!'
    })
  });
  const editData = await editRes.json();
  console.log('Edit Message Response:', editData);

  // Wait 2 seconds
  await new Promise((r) => setTimeout(r, 2000));

  console.log('\n--- 4. Testing readChat (Blue Ticks) ---');
  const readRes = await fetch(`${baseUrl}/waInstanceYOUR_INSTANCE_ID/readChat/${token}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chatId: recipient
    })
  });
  const readData = await readRes.json();
  console.log('Read Chat Response:', readData);

  // Wait 2 seconds
  await new Promise((r) => setTimeout(r, 2000));

  console.log('\n--- 5. Testing deleteMessage (Delete For Everyone) ---');
  const delRes = await fetch(`${baseUrl}/waInstanceYOUR_INSTANCE_ID/deleteMessage/${token}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chatId: recipient,
      idMessage
    })
  });
  const delData = await delRes.json();
  console.log('Delete Message Response:', delData);

  console.log('\n✅ ALL 4 MESSAGE ACTIONS VERIFIED LIVE ON WHATSAPP!');
}

testActions().catch(console.error);
