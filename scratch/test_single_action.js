import axios from 'axios';

const BASE_URL = 'http://localhost:3001';
const INSTANCE_ID = process.env.GAREEN_TEST_INSTANCE_ID || 'YOUR_INSTANCE_ID';
const API_KEY = process.env.GAREEN_TEST_API_KEY || 'YOUR_API_KEY';
const TARGET_CHAT_ID = process.env.GAREEN_TEST_CHAT_ID || 'YOUR_PHONE_NUMBER@s.whatsapp.net';

async function testClear() {
  try {
    console.log('Testing Green API clearChat...');
    const res = await axios.post(
      `${BASE_URL}/waInstance${INSTANCE_ID}/clearChat/${API_KEY}`,
      { chatId: TARGET_CHAT_ID },
      { timeout: 15000 }
    );
    console.log('Result clearChat:', res.data);
  } catch (err) {
    console.error('Error clearChat:', err.response?.data || err.message);
  }

  try {
    console.log('Testing Green API deleteChat...');
    const res = await axios.post(
      `${BASE_URL}/waInstance${INSTANCE_ID}/deleteChat/${API_KEY}`,
      { chatId: TARGET_CHAT_ID },
      { timeout: 15000 }
    );
    console.log('Result deleteChat:', res.data);
  } catch (err) {
    console.error('Error deleteChat:', err.response?.data || err.message);
  }
}

testClear();
