import axios from 'axios';

const BASE_URL = 'http://localhost:3001';
const INSTANCE_ID = process.env.GAREEN_TEST_INSTANCE_ID || 'YOUR_INSTANCE_ID';
const API_KEY = process.env.GAREEN_TEST_API_KEY || 'YOUR_API_KEY';
const TARGET_PHONE = process.env.GAREEN_TEST_PHONE || 'YOUR_PHONE_NUMBER';

async function runTests() {
  console.log('--- 1. Testing Standard Get Contact Info (/api/v1/instances/:id/contacts/info) ---');
  try {
    const res1 = await axios.post(
      `${BASE_URL}/api/v1/instances/${INSTANCE_ID}/contacts/info`,
      { chatId: TARGET_PHONE },
      { headers: { 'X-API-Key': API_KEY } }
    );
    console.log('Result 1 (Standard Contact Info):', JSON.stringify(res1.data, null, 2));
  } catch (err) {
    console.error('Test 1 failed:', err.response?.data || err.message);
  }

  console.log('\n--- 2. Testing Green API Drop-in Get Contact Info (/getContactInfo) ---');
  try {
    const res2 = await axios.post(
      `${BASE_URL}/waInstance${INSTANCE_ID}/getContactInfo/${API_KEY}`,
      { chatId: 'YOUR_PHONE_NUMBER@c.us' }
    );
    console.log('Result 2 (Green API Contact Info):', JSON.stringify(res2.data, null, 2));
  } catch (err) {
    console.error('Test 2 failed:', err.response?.data || err.message);
  }

  console.log('\n--- 3. Testing Standard Set Profile Status/About (/api/v1/instances/:id/profile/status) ---');
  try {
    const newStatus = `Gareen API ⚡ Engine Active (${new Date().toLocaleTimeString()})`;
    const res3 = await axios.post(
      `${BASE_URL}/api/v1/instances/${INSTANCE_ID}/profile/status`,
      { status: newStatus },
      { headers: { 'X-API-Key': API_KEY } }
    );
    console.log('Result 3 (Standard Set Profile Status):', JSON.stringify(res3.data, null, 2));
  } catch (err) {
    console.error('Test 3 failed:', err.response?.data || err.message);
  }

  console.log('\n--- 4. Testing Green API Drop-in Set Profile Status (/setProfileStatus) ---');
  try {
    const newStatusGreen = `Green API Compatible 🚀 (${new Date().toLocaleTimeString()})`;
    const res4 = await axios.post(
      `${BASE_URL}/waInstance${INSTANCE_ID}/setProfileStatus/${API_KEY}`,
      { status: newStatusGreen }
    );
    console.log('Result 4 (Green API Set Profile Status):', JSON.stringify(res4.data, null, 2));
  } catch (err) {
    console.error('Test 4 failed:', err.response?.data || err.message);
  }

  console.log('\n--- 5. Testing Standard Set Profile Picture (/api/v1/instances/:id/profile/picture) ---');
  try {
    const imageUrl = 'https://httpbin.org/image/png';
    const res5 = await axios.post(
      `${BASE_URL}/api/v1/instances/${INSTANCE_ID}/profile/picture`,
      { url: imageUrl },
      { headers: { 'X-API-Key': API_KEY } }
    );
    console.log('Result 5 (Standard Set Profile Picture):', JSON.stringify(res5.data, null, 2));
  } catch (err) {
    console.error('Test 5 failed:', err.response?.data || err.message);
  }

  console.log('\n--- 6. Testing Green API Drop-in Set Profile Picture (/setProfilePicture) ---');
  try {
    const imageUrl = 'https://httpbin.org/image/png';
    const res6 = await axios.post(
      `${BASE_URL}/waInstance${INSTANCE_ID}/setProfilePicture/${API_KEY}`,
      { urlFile: imageUrl }
    );
    console.log('Result 6 (Green API Set Profile Picture):', JSON.stringify(res6.data, null, 2));
  } catch (err) {
    console.error('Test 6 failed:', err.response?.data || err.message);
  }
}

runTests();
