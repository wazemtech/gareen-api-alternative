import axios from 'axios';

const BASE_URL = 'http://localhost:3001';
const INSTANCE_ID = process.env.GAREEN_TEST_INSTANCE_ID || 'YOUR_INSTANCE_ID';
const API_KEY = process.env.GAREEN_TEST_API_KEY || 'YOUR_API_KEY';
const TARGET_PHONE = process.env.GAREEN_TEST_PHONE || 'YOUR_PHONE_NUMBER';
const TARGET_CHAT_ID = process.env.GAREEN_TEST_CHAT_ID || 'YOUR_PHONE_NUMBER@s.whatsapp.net';

async function runChatTests() {
  console.log('=== CHAT & INBOX ORGANIZATION ACTIONS TEST SUITE ===\n');

  // --- 1. ARCHIVE / UNARCHIVE (Standard & Green API) ---
  console.log('--- 1. Testing Standard POST /api/v1/chats/archive (archive: true) ---');
  try {
    const res = await axios.post(
      `${BASE_URL}/api/v1/chats/archive`,
      { instanceId: INSTANCE_ID, chatId: TARGET_PHONE, archive: true },
      { headers: { 'X-API-Key': API_KEY } }
    );
    console.log('PASS 1:', JSON.stringify(res.data));
  } catch (err) {
    console.error('FAIL 1:', err.response?.data || err.message);
  }

  console.log('\n--- 2. Testing Green API Drop-in POST /unarchiveChat ---');
  try {
    const res = await axios.post(
      `${BASE_URL}/waInstance${INSTANCE_ID}/unarchiveChat/${API_KEY}`,
      { chatId: TARGET_CHAT_ID }
    );
    console.log('PASS 2:', JSON.stringify(res.data));
  } catch (err) {
    console.error('FAIL 2:', err.response?.data || err.message);
  }

  // --- 2. PIN / UNPIN (Standard & Green API) ---
  console.log('\n--- 3. Testing Standard POST /api/v1/chats/pin (pin: true) ---');
  try {
    const res = await axios.post(
      `${BASE_URL}/api/v1/chats/pin`,
      { instanceId: INSTANCE_ID, chatId: TARGET_PHONE, pin: true },
      { headers: { 'X-API-Key': API_KEY } }
    );
    console.log('PASS 3:', JSON.stringify(res.data));
  } catch (err) {
    console.error('FAIL 3:', err.response?.data || err.message);
  }

  console.log('\n--- 4. Testing Green API Drop-in POST /unpinChat ---');
  try {
    const res = await axios.post(
      `${BASE_URL}/waInstance${INSTANCE_ID}/unpinChat/${API_KEY}`,
      { chatId: TARGET_CHAT_ID }
    );
    console.log('PASS 4:', JSON.stringify(res.data));
  } catch (err) {
    console.error('FAIL 4:', err.response?.data || err.message);
  }

  // --- 3. MUTE / UNMUTE (Standard & Green API) ---
  console.log('\n--- 5. Testing Standard POST /api/v1/chats/mute (time: 8 hours) ---');
  try {
    const res = await axios.post(
      `${BASE_URL}/api/v1/chats/mute`,
      { instanceId: INSTANCE_ID, chatId: TARGET_PHONE, time: 28800000 },
      { headers: { 'X-API-Key': API_KEY } }
    );
    console.log('PASS 5:', JSON.stringify(res.data));
  } catch (err) {
    console.error('FAIL 5:', err.response?.data || err.message);
  }

  console.log('\n--- 6. Testing Green API Drop-in POST /unmuteChat ---');
  try {
    const res = await axios.post(
      `${BASE_URL}/waInstance${INSTANCE_ID}/unmuteChat/${API_KEY}`,
      { chatId: TARGET_CHAT_ID }
    );
    console.log('PASS 6:', JSON.stringify(res.data));
  } catch (err) {
    console.error('FAIL 6:', err.response?.data || err.message);
  }

  // --- 4. CLEAR CHAT (Standard & Green API) ---
  console.log('\n--- 7. Testing Standard POST /api/v1/chats/clear ---');
  try {
    const res = await axios.post(
      `${BASE_URL}/api/v1/chats/clear`,
      { instanceId: INSTANCE_ID, chatId: TARGET_PHONE },
      { headers: { 'X-API-Key': API_KEY } }
    );
    console.log('PASS 7:', JSON.stringify(res.data));
  } catch (err) {
    console.error('FAIL 7:', err.response?.data || err.message);
  }

  console.log('\n--- 8. Testing Green API Drop-in POST /clearChat ---');
  try {
    const res = await axios.post(
      `${BASE_URL}/waInstance${INSTANCE_ID}/clearChat/${API_KEY}`,
      { chatId: TARGET_CHAT_ID }
    );
    console.log('PASS 8:', JSON.stringify(res.data));
  } catch (err) {
    console.error('FAIL 8:', err.response?.data || err.message);
  }

  // --- 5. DELETE CHAT (Green API) ---
  console.log('\n--- 9. Testing Green API Drop-in POST /deleteChat ---');
  try {
    const res = await axios.post(
      `${BASE_URL}/waInstance${INSTANCE_ID}/deleteChat/${API_KEY}`,
      { chatId: TARGET_CHAT_ID }
    );
    console.log('PASS 9:', JSON.stringify(res.data));
  } catch (err) {
    console.error('FAIL 9:', err.response?.data || err.message);
  }
}

runChatTests();
