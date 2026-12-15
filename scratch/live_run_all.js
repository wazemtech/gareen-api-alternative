import axios from 'axios';

const API_KEY = process.env.GAREEN_TEST_API_KEY || 'YOUR_API_KEY';
const INSTANCE_ID = process.env.GAREEN_TEST_INSTANCE_ID || 'YOUR_INSTANCE_ID';
const TARGET_CHAT = process.env.GAREEN_TEST_CHAT_ID || 'YOUR_PHONE_NUMBER@s.whatsapp.net';
const BASE_URL = 'http://localhost:3001';

const http = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Content-Type': 'application/json',
    'x-api-key': API_KEY,
  },
  validateStatus: () => true, // capture all status codes
});

async function runLiveDemos() {
  console.log('===============================================================');
  console.log('🚀 LIVE COMMANDS EXECUTION: ALL IMPLEMENTED FEATURES');
  console.log(`Target Phone: ${TARGET_CHAT}`);
  console.log('===============================================================\n');

  // -------------------------------------------------------------
  // 1. OUTBOUND: WHATSAPP POLL
  // -------------------------------------------------------------
  console.log('📊 1. Sending WhatsApp Poll (/sendPoll)...');
  const pollRes = await http.post('/sendPoll', {
    chatId: TARGET_CHAT,
    message: 'Gareen Engine - Aapko konsa feature sab se zaroori laga?',
    options: ['Interactive Polls', 'Live Location Pin', 'vCard Contact Cards', 'Full Inbox Controls'],
    multipleAnswers: false,
  });
  console.log(`HTTP Status: ${pollRes.status}`);
  console.log('Response:', JSON.stringify(pollRes.data, null, 2));
  console.log('---------------------------------------------------------------\n');

  // -------------------------------------------------------------
  // 2. OUTBOUND: LIVE LOCATION PIN
  // -------------------------------------------------------------
  console.log('📍 2. Sending Location Pin (/sendLocation)...');
  const locRes = await http.post('/sendLocation', {
    chatId: TARGET_CHAT,
    latitude: 24.8607,
    longitude: 67.0011,
    nameLocation: 'Addiz Tech Innovation Hub',
    address: 'Karachi, Sindh, Pakistan',
  });
  console.log(`HTTP Status: ${locRes.status}`);
  console.log('Response:', JSON.stringify(locRes.data, null, 2));
  console.log('---------------------------------------------------------------\n');

  // -------------------------------------------------------------
  // 3. OUTBOUND: CONTACT CARD (vCard)
  // -------------------------------------------------------------
  console.log('👤 3. Sending Contact Card vCard (/sendContact)...');
  const contactRes = await http.post('/sendContact', {
    chatId: TARGET_CHAT,
    contact: {
      phoneContact: 'YOUR_PHONE_NUMBER',
      firstName: 'Waseem',
      lastName: 'Tech Lead',
      company: 'Addiz Tech Solutions',
    },
  });
  console.log(`HTTP Status: ${contactRes.status}`);
  console.log('Response:', JSON.stringify(contactRes.data, null, 2));
  console.log('---------------------------------------------------------------\n');

  // -------------------------------------------------------------
  // 4. ACCOUNT: GET CONTACT INFO
  // -------------------------------------------------------------
  console.log('🔍 4. Fetching Contact Info (/getContactInfo)...');
  const infoRes = await http.post('/getContactInfo', {
    chatId: TARGET_CHAT,
  });
  console.log(`HTTP Status: ${infoRes.status}`);
  console.log('Response:', JSON.stringify(infoRes.data, null, 2));
  console.log('---------------------------------------------------------------\n');

  // -------------------------------------------------------------
  // 5. ACCOUNT: SET PROFILE STATUS (ABOUT / BIO)
  // -------------------------------------------------------------
  console.log('✍️ 5. Setting Profile Status Bio (/setProfileStatus)...');
  const bioRes = await http.post('/setProfileStatus', {
    status: `Gareen Engine Active • Live Test at ${new Date().toLocaleTimeString()}`,
  });
  console.log(`HTTP Status: ${bioRes.status}`);
  console.log('Response:', JSON.stringify(bioRes.data, null, 2));
  console.log('---------------------------------------------------------------\n');

  // -------------------------------------------------------------
  // 6. CHAT ACTIONS: PIN CHAT
  // -------------------------------------------------------------
  console.log('📌 6. Testing Pin Chat (/pinChat)...');
  const pinRes = await http.post('/pinChat', {
    chatId: TARGET_CHAT,
  });
  console.log(`HTTP Status: ${pinRes.status}`);
  console.log('Response:', JSON.stringify(pinRes.data, null, 2));
  console.log('---------------------------------------------------------------\n');

  // -------------------------------------------------------------
  // 7. CHAT ACTIONS: MUTE CHAT
  // -------------------------------------------------------------
  console.log('🔇 7. Testing Mute Chat (/muteChat - 8 hours)...');
  const muteRes = await http.post('/muteChat', {
    chatId: TARGET_CHAT,
    time: 8 * 60 * 60 * 1000,
  });
  console.log(`HTTP Status: ${muteRes.status}`);
  console.log('Response:', JSON.stringify(muteRes.data, null, 2));
  console.log('---------------------------------------------------------------\n');

  // -------------------------------------------------------------
  // 8. CHAT ACTIONS: ARCHIVE CHAT
  // -------------------------------------------------------------
  console.log('📦 8. Testing Archive Chat (/archiveChat)...');
  const archiveRes = await http.post('/archiveChat', {
    chatId: TARGET_CHAT,
  });
  console.log(`HTTP Status: ${archiveRes.status}`);
  console.log('Response:', JSON.stringify(archiveRes.data, null, 2));
  console.log('===============================================================');
}

runLiveDemos().catch(console.error);
