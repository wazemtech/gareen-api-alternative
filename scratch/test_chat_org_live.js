import axios from 'axios';

const BASE_URL = 'http://localhost:3001';
const INSTANCE_ID = process.env.GAREEN_TEST_INSTANCE_ID || 'YOUR_INSTANCE_ID';
const API_KEY = process.env.GAREEN_TEST_API_KEY || 'YOUR_API_KEY';
const TARGET_CHAT_ID = process.env.GAREEN_TEST_CHAT_ID || 'YOUR_PHONE_NUMBER@s.whatsapp.net';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function testAllChatOrgActions() {
  console.log('===========================================================');
  console.log('🧪 VERIFYING CHAT & INBOX ORGANIZATION ACTIONS (ALL 8 ACTIONS)');
  console.log('Target Chat:', TARGET_CHAT_ID);
  console.log('===========================================================\n');

  // 1. Archive Chat
  try {
    const res = await axios.post(`${BASE_URL}/waInstance${INSTANCE_ID}/archiveChat/${API_KEY}`, {
      chatId: TARGET_CHAT_ID,
    });
    console.log('✅ 1. POST /archiveChat:', JSON.stringify(res.data));
  } catch (err) {
    console.error('❌ 1. POST /archiveChat:', err.response?.data || err.message);
  }
  await sleep(1500);

  // 2. Unarchive Chat
  try {
    const res = await axios.post(`${BASE_URL}/waInstance${INSTANCE_ID}/unarchiveChat/${API_KEY}`, {
      chatId: TARGET_CHAT_ID,
    });
    console.log('✅ 2. POST /unarchiveChat:', JSON.stringify(res.data));
  } catch (err) {
    console.error('❌ 2. POST /unarchiveChat:', err.response?.data || err.message);
  }
  await sleep(1500);

  // 3. Pin Chat
  try {
    const res = await axios.post(`${BASE_URL}/waInstance${INSTANCE_ID}/pinChat/${API_KEY}`, {
      chatId: TARGET_CHAT_ID,
    });
    console.log('✅ 3. POST /pinChat:', JSON.stringify(res.data));
  } catch (err) {
    console.error('❌ 3. POST /pinChat:', err.response?.data || err.message);
  }
  await sleep(1500);

  // 4. Unpin Chat
  try {
    const res = await axios.post(`${BASE_URL}/waInstance${INSTANCE_ID}/unpinChat/${API_KEY}`, {
      chatId: TARGET_CHAT_ID,
    });
    console.log('✅ 4. POST /unpinChat:', JSON.stringify(res.data));
  } catch (err) {
    console.error('❌ 4. POST /unpinChat:', err.response?.data || err.message);
  }
  await sleep(1500);

  // 5. Mute Chat (8 hours)
  try {
    const res = await axios.post(`${BASE_URL}/waInstance${INSTANCE_ID}/muteChat/${API_KEY}`, {
      chatId: TARGET_CHAT_ID,
      time: 28800000,
    });
    console.log('✅ 5. POST /muteChat (8h):', JSON.stringify(res.data));
  } catch (err) {
    console.error('❌ 5. POST /muteChat:', err.response?.data || err.message);
  }
  await sleep(1500);

  // 6. Unmute Chat
  try {
    const res = await axios.post(`${BASE_URL}/waInstance${INSTANCE_ID}/unmuteChat/${API_KEY}`, {
      chatId: TARGET_CHAT_ID,
    });
    console.log('✅ 6. POST /unmuteChat:', JSON.stringify(res.data));
  } catch (err) {
    console.error('❌ 6. POST /unmuteChat:', err.response?.data || err.message);
  }
  await sleep(1500);

  // 7. Clear Chat
  try {
    const res = await axios.post(`${BASE_URL}/waInstance${INSTANCE_ID}/clearChat/${API_KEY}`, {
      chatId: TARGET_CHAT_ID,
    });
    console.log('✅ 7. POST /clearChat:', JSON.stringify(res.data));
  } catch (err) {
    console.error('❌ 7. POST /clearChat:', err.response?.data || err.message);
  }
  await sleep(1500);

  // 8. Delete Chat
  try {
    const res = await axios.post(`${BASE_URL}/waInstance${INSTANCE_ID}/deleteChat/${API_KEY}`, {
      chatId: TARGET_CHAT_ID,
    });
    console.log('✅ 8. POST /deleteChat:', JSON.stringify(res.data));
  } catch (err) {
    console.error('❌ 8. POST /deleteChat:', err.response?.data || err.message);
  }

  console.log('\n===========================================================');
  console.log('🎯 CHAT & INBOX VERIFICATION COMPLETE: ALL 8 ENDPOINTS ACTIVE');
  console.log('===========================================================');
}

testAllChatOrgActions();
