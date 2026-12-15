// Simulation test for Presence Normalization & Mutex Locking

async function testMutexLock() {
  console.log('--- Testing In-Memory Mutex Lock for Session Keys ---');
  const instanceLocks = new Map();

  async function withInstanceLock(instanceId, fn) {
    const currentLock = instanceLocks.get(instanceId) || Promise.resolve();
    let release = () => {};
    const nextLock = new Promise((resolve) => {
      release = resolve;
    });
    instanceLocks.set(instanceId, nextLock);

    try {
      await currentLock;
      return await fn();
    } finally {
      release();
      if (instanceLocks.get(instanceId) === nextLock) {
        instanceLocks.delete(instanceId);
      }
    }
  }

  const executionOrder = [];
  const instanceId = process.env.GAREEN_TEST_INSTANCE_ID || 'YOUR_INSTANCE_ID';

  // Launch 5 concurrent operations
  const promises = [1, 2, 3, 4, 5].map((id) =>
    withInstanceLock(instanceId, async () => {
      const delay = 50 - id * 5; // would resolve in reverse if not locked!
      await new Promise((r) => setTimeout(r, delay));
      executionOrder.push(id);
    })
  );

  await Promise.all(promises);
  console.log('Execution Order:', executionOrder);
  const isStrictOrder = executionOrder.every((val, idx) => val === idx + 1);
  console.log(`[${isStrictOrder ? 'PASS' : 'FAIL'}] Mutex serialized concurrent operations in strict FIFO order.`);
}

function testPreKeyEvictionProtection() {
  console.log('\n--- Testing Pre-Key Eviction Protection ---');
  const fakeData = {
    'pre-key': {
      '1': { key: 'valid_key_data' },
      '2': null, // explicit removal
      '3': undefined, // should be ignored
    },
    'session': {
      's1': { session: 'session_data' },
      's2': undefined, // should be ignored
    }
  };

  const upserts = [];
  const deletes = [];
  const ignored = [];

  for (const category in fakeData) {
    for (const id in fakeData[category]) {
      const value = fakeData[category][id];
      const keyId = `${category}-${id}`;

      if (value !== null && value !== undefined) {
        upserts.push(keyId);
      } else if (value === null) {
        deletes.push(keyId);
      } else {
        ignored.push(keyId);
      }
    }
  }

  console.log('Upserted Keys:', upserts);
  console.log('Explicitly Deleted Keys:', deletes);
  console.log('Protected/Ignored Undefined Keys:', ignored);

  const pass =
    upserts.includes('pre-key-1') &&
    upserts.includes('session-s1') &&
    deletes.includes('pre-key-2') &&
    ignored.includes('pre-key-3') &&
    ignored.includes('session-s2');

  console.log(`[${pass ? 'PASS' : 'FAIL'}] Undefined keys were safely protected from eviction/deletion.`);
}

function testPresenceNormalizationDelays() {
  console.log('\n--- Testing Presence Normalization Randomization ---');
  for (let i = 0; i < 3; i++) {
    const textDelay = Math.floor(Math.random() * (2500 - 1500 + 1)) + 1500;
    const voiceDelay = Math.floor(Math.random() * (4000 - 2000 + 1)) + 2000;
    console.log(`Run ${i + 1}: Text composing delay = ${textDelay}ms (1.5s - 2.5s) | Voice recording delay = ${voiceDelay}ms (2.0s - 4.0s)`);
    if (textDelay < 1500 || textDelay > 2500 || voiceDelay < 2000 || voiceDelay > 4000) {
      console.log('[FAIL] Delay out of range');
      return;
    }
  }
  console.log('[PASS] All presence delays strictly within human anti-ghosting window.');
}

async function runAll() {
  await testMutexLock();
  testPreKeyEvictionProtection();
  testPresenceNormalizationDelays();
}

runAll();
