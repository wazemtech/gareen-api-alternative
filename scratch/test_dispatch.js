import axios from 'axios';

const API_BASE = 'http://localhost:3001/api/v1';
const API_KEY = process.env.GAREEN_TEST_API_KEY || 'YOUR_API_KEY';
const INSTANCE_ID = process.env.GAREEN_TEST_INSTANCE_ID || 'YOUR_INSTANCE_ID';
const TARGET_PHONE = process.env.GAREEN_TEST_PHONE || 'YOUR_PHONE_NUMBER';

async function testAll() {
  const headers = {
    'Content-Type': 'application/json',
    'X-API-Key': API_KEY,
  };

  console.log('🚀 Step 1: Testing WhatsApp Poll...');
  try {
    const pollRes = await axios.post(`${API_BASE}/messages/send-poll`, {
      instanceId: INSTANCE_ID,
      chatId: TARGET_PHONE,
      message: '⚡ Gareen Engine Poll: Kya WhatsApp Poll theek deliver hua?',
      options: ['Haan 100% OK hai 👍', 'Super Fast 🚀', 'Nahi Issue Hai ❌'],
      multipleAnswers: false,
    }, { headers });
    console.log('✅ Poll Response:', pollRes.data);
  } catch (err) {
    console.error('❌ Poll Error:', err.response?.data || err.message);
  }

  // Wait 4 seconds between sends for natural anti-ban pacing
  await new Promise(r => setTimeout(r, 4000));

  console.log('\n🚀 Step 2: Testing Location Pin...');
  try {
    const locRes = await axios.post(`${API_BASE}/messages/send-location`, {
      instanceId: INSTANCE_ID,
      chatId: TARGET_PHONE,
      latitude: 24.8607,
      longitude: 67.0011,
      name: 'Gareen Engine Headquarters',
      address: 'Shahrah-e-Faisal, Karachi, Pakistan',
    }, { headers });
    console.log('✅ Location Response:', locRes.data);
  } catch (err) {
    console.error('❌ Location Error:', err.response?.data || err.message);
  }

  await new Promise(r => setTimeout(r, 4000));

  console.log('\n🚀 Step 3: Testing Contact Card (vCard)...');
  try {
    const contactRes = await axios.post(`${API_BASE}/messages/send-contact`, {
      instanceId: INSTANCE_ID,
      chatId: TARGET_PHONE,
      contact: {
        phoneContact: 'YOUR_PHONE_NUMBER',
        firstName: 'Waseem',
        lastName: 'Akram',
        company: 'Gareen Engine & AI',
      },
    }, { headers });
    console.log('✅ Contact Response:', contactRes.data);
  } catch (err) {
    console.error('❌ Contact Error:', err.response?.data || err.message);
  }
}

testAll();
