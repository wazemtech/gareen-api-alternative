const http = require('http');

async function triggerSync() {
  console.log('🔄 Initiating WhatsApp Full Companion Sync...');
  
  const loginData = JSON.stringify({ email: 'waseemgaming40@gmail.com', password: 'waseemgaming40@gmail.com' });
  const loginRes = await new Promise((resolve, reject) => {
    const req = http.request({
      hostname: 'localhost',
      port: 3001,
      path: '/api/v1/auth/login',
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': loginData.length }
    }, (res) => {
      let b = '';
      res.on('data', c => b += c);
      res.on('end', () => resolve(JSON.parse(b)));
    });
    req.on('error', reject);
    req.write(loginData);
    req.end();
  });

  if (!loginRes?.data?.token) {
    console.error('❌ Failed to authenticate:', loginRes);
    process.exit(1);
  }

  const token = loginRes.data.token;
  const instanceId = 'b9f1fffc-a329-42c0-bb99-530530cb9e52';
  const syncPayload = JSON.stringify({ type: 'FULL' });

  const syncRes = await new Promise((resolve, reject) => {
    const req = http.request({
      hostname: 'localhost',
      port: 3001,
      path: `/api/v1/operations/instances/${instanceId}/sync`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + token,
        'Content-Length': Buffer.byteLength(syncPayload)
      }
    }, (res) => {
      let b = '';
      res.on('data', c => b += c);
      res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(b) }));
    });
    req.on('error', reject);
    req.write(syncPayload);
    req.end();
  });

  if (syncRes.status === 202 || syncRes.status === 200) {
    console.log('✅ Sync request successfully sent to WhatsApp phone!');
    console.log('📱 Phone collections requested:', syncRes.body?.data?.metadata?.sentRequests || 5);
    console.log('ℹ️  Phone par WhatsApp app open rakhein taake sync packet receive ho sake.');
  } else {
    console.error('❌ Sync failed:', syncRes.body);
  }
}

triggerSync().catch(err => {
  console.error('Error:', err.message);
  process.exit(1);
});
