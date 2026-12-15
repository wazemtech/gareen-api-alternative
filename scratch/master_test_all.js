import axios from 'axios';

const BASE_URL = 'http://localhost:3001';
const INSTANCE_ID = process.env.GAREEN_TEST_INSTANCE_ID || 'YOUR_INSTANCE_ID';
const API_KEY = process.env.GAREEN_TEST_API_KEY || 'YOUR_API_KEY';
const TARGET_PHONE = process.env.GAREEN_TEST_PHONE || 'YOUR_PHONE_NUMBER';
const TARGET_CHAT_ID = process.env.GAREEN_TEST_CHAT_ID || 'YOUR_PHONE_NUMBER@s.whatsapp.net';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function runMasterSuite() {
  console.log('========================================================');
  console.log('🚀 GAREEN ENGINE — MASTER VERIFICATION TEST SUITE');
  console.log('Target Phone:', TARGET_PHONE);
  console.log('Connected Bot Instance:', INSTANCE_ID);
  console.log('========================================================\n');

  // --- PART 1: OUTBOUND MESSAGE TYPES ---
  console.log('>>> [PART 1] OUTBOUND MESSAGE TYPES DISPATCH <<<');
  
  // 1.1 Poll
  try {
    console.log('1.1 Sending WhatsApp Poll...');
    const pollRes = await axios.post(
      `${BASE_URL}/api/v1/messages/send-poll`,
      {
        instanceId: INSTANCE_ID,
        chatId: TARGET_PHONE,
        message: '⚡ Antigravity Poll: Kya live WhatsApp tests pass hue?',
        options: ['100% Pass ✅', 'Kuch issue hai ❌', 'Super fast delivery 🚀'],
        selectableCount: 1,
      },
      { headers: { 'X-API-Key': API_KEY } }
    );
    console.log('  -> Poll Result:', JSON.stringify(pollRes.data));
  } catch (err) {
    console.error('  -> Poll Error:', err.response?.data || err.message);
  }

  await sleep(3000);

  // 1.2 Location Pin
  try {
    console.log('1.2 Sending Location Pin...');
    const locRes = await axios.post(
      `${BASE_URL}/api/v1/messages/send-location`,
      {
        instanceId: INSTANCE_ID,
        chatId: TARGET_PHONE,
        latitude: 24.8607,
        longitude: 67.0011,
        nameLocation: 'Gareen Engine HQ',
        address: 'Karachi, Pakistan',
      },
      { headers: { 'X-API-Key': API_KEY } }
    );
    console.log('  -> Location Result:', JSON.stringify(locRes.data));
  } catch (err) {
    console.error('  -> Location Error:', err.response?.data || err.message);
  }

  await sleep(3000);

  // 1.3 Contact Card
  try {
    console.log('1.3 Sending Contact Card (vCard)...');
    const contactRes = await axios.post(
      `${BASE_URL}/api/v1/messages/send-contact`,
      {
        instanceId: INSTANCE_ID,
        chatId: TARGET_PHONE,
        contact: {
          firstName: 'Waseem',
          lastName: 'Akram (VIP)',
          company: 'Gareen Tech Systems',
          phoneContact: 'YOUR_PHONE_NUMBER',
        },
      },
      { headers: { 'X-API-Key': API_KEY } }
    );
    console.log('  -> Contact Result:', JSON.stringify(contactRes.data));
  } catch (err) {
    console.error('  -> Contact Error:', err.response?.data || err.message);
  }

  await sleep(3000);

  // --- PART 2: ACCOUNT & PROFILE MANAGEMENT ---
  console.log('\n>>> [PART 2] ACCOUNT & PROFILE MANAGEMENT <<<');

  // 2.1 Get Contact Info
  try {
    console.log('2.1 Testing Get Contact Info (/getContactInfo)...');
    const infoRes = await axios.post(
      `${BASE_URL}/waInstance${INSTANCE_ID}/getContactInfo/${API_KEY}`,
      { chatId: TARGET_CHAT_ID }
    );
    console.log('  -> Contact Info Result:', JSON.stringify(infoRes.data));
  } catch (err) {
    console.error('  -> Contact Info Error:', err.response?.data || err.message);
  }

  await sleep(2000);

  // 2.2 Set Profile Status (About)
  try {
    const newBio = `Gareen Engine Active ⚡ [${new Date().toLocaleTimeString()}]`;
    console.log(`2.2 Testing Set Profile Status ("${newBio}")...`);
    const statusRes = await axios.post(
      `${BASE_URL}/waInstance${INSTANCE_ID}/setProfileStatus/${API_KEY}`,
      { status: newBio }
    );
    console.log('  -> Set Status Result:', JSON.stringify(statusRes.data));
  } catch (err) {
    console.error('  -> Set Status Error:', err.response?.data || err.message);
  }

  await sleep(2000);

  // 2.3 Set Profile Picture
  try {
    const imgUrl = 'https://httpbin.org/image/png';
    console.log('2.3 Testing Set Profile Picture (DP)...');
    const dpRes = await axios.post(
      `${BASE_URL}/waInstance${INSTANCE_ID}/setProfilePicture/${API_KEY}`,
      { urlFile: imgUrl }
    );
    console.log('  -> Set DP Result:', JSON.stringify(dpRes.data));
  } catch (err) {
    console.error('  -> Set DP Error:', err.response?.data || err.message);
  }

  await sleep(3000);

  // --- PART 3: CHAT & INBOX ACTIONS ---
  console.log('\n>>> [PART 3] CHAT & INBOX ORGANIZATION ACTIONS <<<');

  // 3.1 Archive
  try {
    console.log('3.1 Testing Archive Chat...');
    const archRes = await axios.post(
      `${BASE_URL}/waInstance${INSTANCE_ID}/archiveChat/${API_KEY}`,
      { chatId: TARGET_CHAT_ID }
    );
    console.log('  -> Archive Result:', JSON.stringify(archRes.data));
  } catch (err) {
    console.error('  -> Archive Error:', err.response?.data || err.message);
  }

  await sleep(2000);

  // 3.2 Unarchive
  try {
    console.log('3.2 Testing Unarchive Chat...');
    const unarchRes = await axios.post(
      `${BASE_URL}/waInstance${INSTANCE_ID}/unarchiveChat/${API_KEY}`,
      { chatId: TARGET_CHAT_ID }
    );
    console.log('  -> Unarchive Result:', JSON.stringify(unarchRes.data));
  } catch (err) {
    console.error('  -> Unarchive Error:', err.response?.data || err.message);
  }

  await sleep(2000);

  // 3.3 Pin
  try {
    console.log('3.3 Testing Pin Chat...');
    const pinRes = await axios.post(
      `${BASE_URL}/waInstance${INSTANCE_ID}/pinChat/${API_KEY}`,
      { chatId: TARGET_CHAT_ID }
    );
    console.log('  -> Pin Result:', JSON.stringify(pinRes.data));
  } catch (err) {
    console.error('  -> Pin Error:', err.response?.data || err.message);
  }

  await sleep(2000);

  // 3.4 Unpin
  try {
    console.log('3.4 Testing Unpin Chat...');
    const unpinRes = await axios.post(
      `${BASE_URL}/waInstance${INSTANCE_ID}/unpinChat/${API_KEY}`,
      { chatId: TARGET_CHAT_ID }
    );
    console.log('  -> Unpin Result:', JSON.stringify(unpinRes.data));
  } catch (err) {
    console.error('  -> Unpin Error:', err.response?.data || err.message);
  }

  await sleep(2000);

  // 3.5 Mute (8 hours)
  try {
    console.log('3.5 Testing Mute Chat (8 hours)...');
    const muteRes = await axios.post(
      `${BASE_URL}/waInstance${INSTANCE_ID}/muteChat/${API_KEY}`,
      { chatId: TARGET_CHAT_ID, time: 28800000 }
    );
    console.log('  -> Mute Result:', JSON.stringify(muteRes.data));
  } catch (err) {
    console.error('  -> Mute Error:', err.response?.data || err.message);
  }

  await sleep(2000);

  // 3.6 Unmute
  try {
    console.log('3.6 Testing Unmute Chat...');
    const unmuteRes = await axios.post(
      `${BASE_URL}/waInstance${INSTANCE_ID}/unmuteChat/${API_KEY}`,
      { chatId: TARGET_CHAT_ID }
    );
    console.log('  -> Unmute Result:', JSON.stringify(unmuteRes.data));
  } catch (err) {
    console.error('  -> Unmute Error:', err.response?.data || err.message);
  }

  console.log('\n========================================================');
  console.log('🎉 ALL MASTER TESTS COMPLETE!');
  console.log('========================================================');
}

runMasterSuite();
