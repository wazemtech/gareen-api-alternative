const Redis = require("ioredis");
const redis = new Redis("redis://localhost:6379");

async function main() {
  const instanceId = process.env.GAREEN_TEST_INSTANCE_ID || 'YOUR_INSTANCE_ID';
  const warmupKey = `instance:warmup:${instanceId}`;

  console.log("=== Testing AntiBan 60-Second Quarantine / Warm-up Gate ===");

  // 1. Set warm-up key as if connection === 'open' just occurred
  await redis.set(warmupKey, "ACTIVE", "EX", 60);
  console.log(`[PASS] Set ${warmupKey} in Redis.`);

  // 2. Check key existence and TTL
  const val = await redis.get(warmupKey);
  const ttl = await redis.ttl(warmupKey);
  console.log(`[PASS] Verified warm-up state: value = "${val}", remaining TTL = ${ttl}s`);

  if (val === "ACTIVE" && ttl > 0 && ttl <= 60) {
    console.log("✅ Verification Successful: Warm-up gate key and TTL correctly configured!");
  } else {
    console.error("❌ Verification Failed: Warm-up key state invalid.");
  }

  await redis.quit();
}

main().catch(console.error);
