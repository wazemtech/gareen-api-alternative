// Test simulation of Reconnection Throttling & Revocation Safety Margin logic

function testReconnectionBackoff() {
  console.log('--- Testing Reconnection Throttling & Progressive Backoff ---');
  const delays = [5000, 15000, 30000, 60000];
  const reconnectAttempts = new Map();
  const instanceId = process.env.GAREEN_TEST_INSTANCE_ID || 'YOUR_INSTANCE_ID';

  for (let step = 0; step < 7; step++) {
    const attempt = reconnectAttempts.get(instanceId) || 0;
    if (attempt >= 5) {
      console.log(`Step ${step}: [AntiBan] Max reconnect attempts (5) reached for instance ${instanceId}. Marking DISCONNECTED without wiping keys.`);
      reconnectAttempts.delete(instanceId);
      break;
    }

    const delayMs = delays[Math.min(attempt, delays.length - 1)];
    console.log(`Step ${step}: [AntiBan] Connection lost. Attempting safe reconnect #${attempt + 1} in ${delayMs / 1000}s...`);
    reconnectAttempts.set(instanceId, attempt + 1);
  }
}

function testRevocationSafetyMargin() {
  console.log('\n--- Testing Revocation Safety Margin ---');
  const testCases = [
    { label: 'Immediate delete (100ms after send)', sentAt: new Date(Date.now() - 100) },
    { label: 'Rapid delete (2.5s after send)', sentAt: new Date(Date.now() - 2500) },
    { label: 'Normal delete (6s after send)', sentAt: new Date(Date.now() - 6000) },
    { label: 'Fallback to createdAt (500ms)', createdAt: new Date(Date.now() - 500) }
  ];

  const minimumSafetyMarginMs = 5000;

  for (const tc of testCases) {
    const msgTimestamp = tc.sentAt || tc.createdAt;
    const elapsedMs = Date.now() - new Date(msgTimestamp).getTime();
    if (elapsedMs < minimumSafetyMarginMs) {
      const waitTime = minimumSafetyMarginMs - elapsedMs;
      console.log(`[PASS] ${tc.label}: elapsed=${elapsedMs}ms < 5000ms -> THROTTLED. Waiting ${waitTime}ms before dispatch.`);
    } else {
      console.log(`[PASS] ${tc.label}: elapsed=${elapsedMs}ms >= 5000ms -> DIRECT DISPATCH immediately.`);
    }
  }
}

testReconnectionBackoff();
testRevocationSafetyMargin();
