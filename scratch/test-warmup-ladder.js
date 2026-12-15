import { PrismaClient } from '@prisma/client';
import { Redis } from 'ioredis';
import { calculateWarmupTier } from '../apps/gateway/dist/utils/warmup-ladder.js';
import { WarmupGuardService } from '../apps/gateway/dist/services/warmup-guard.service.js';
import dotenv from 'dotenv';
dotenv.config();

const prisma = new PrismaClient();
const redis = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379', 10),
  password: process.env.REDIS_PASSWORD || undefined,
  db: parseInt(process.env.REDIS_DB || '0', 10),
});

async function main() {
  console.log('=== 1. Testing calculateWarmupTier Formula ===');
  const now = Date.now();

  const day1 = calculateWarmupTier(new Date(now - 2 * 3600 * 1000), false);
  console.log('Day 1 (2h old):', day1);
  if (day1.tier !== 'DAY_1' || day1.dailyLimit !== 50 || !day1.isThrottled) {
    throw new Error('Day 1 tier calculation failed');
  }

  const day2 = calculateWarmupTier(new Date(now - 36 * 3600 * 1000), false);
  console.log('Day 2 (36h old):', day2);
  if (day2.tier !== 'DAY_2_3' || day2.dailyLimit !== 150 || !day2.isThrottled) {
    throw new Error('Day 2-3 tier calculation failed');
  }

  const day5 = calculateWarmupTier(new Date(now - 100 * 3600 * 1000), false);
  console.log('Day 5 (100h old):', day5);
  if (day5.tier !== 'DAY_4_7' || day5.dailyLimit !== 500 || !day5.isThrottled) {
    throw new Error('Day 4-7 tier calculation failed');
  }

  const mature = calculateWarmupTier(new Date(now - 200 * 3600 * 1000), false);
  console.log('Mature (>7d old):', mature);
  if (mature.tier !== 'MATURE' || mature.dailyLimit !== Infinity || mature.isThrottled) {
    throw new Error('Mature tier calculation failed');
  }

  const optOut = calculateWarmupTier(new Date(now - 2 * 3600 * 1000), true);
  console.log('Opt-out (disableWarmupThrottle=true):', optOut);
  if (optOut.tier !== 'MATURE' || optOut.dailyLimit !== Infinity || optOut.isThrottled) {
    throw new Error('Opt-out tier calculation failed');
  }
  console.log('[PASS] All tier calculations accurate!\n');

  console.log('=== 2. Testing 50-Message Limit and 51st Rejection ===');
  // Find or create a mock user and instance
  let user = await prisma.user.findFirst();
  if (!user) {
    user = await prisma.user.create({
      data: {
        email: 'warmup_test@example.com',
        passwordHash: 'dummyhash',
        name: 'Warmup Test',
      },
    });
  }

  const testInstance = await prisma.instance.create({
    data: {
      name: 'Warmup-Test-Inst',
      userId: user.id,
      status: 'CONNECTED',
      connectedAt: new Date(), // Day 1
      disableWarmupThrottle: false,
    },
  });

  const todayUTC = new Date().toISOString().split('T')[0];
  const redisKey = `ratelimit:warmup:${testInstance.id}:${todayUTC}`;
  await redis.del(redisKey);

  // Mock fastify container for WarmupGuardService
  const mockFastify = {
    prisma,
    redis,
  };

  const guard = new WarmupGuardService(mockFastify);

  console.log(`Simulating 51 rapid message dispatches for instance ${testInstance.id}...`);

  let allowedCount = 0;
  let rejectedAt51 = false;
  let rejectionPayload = null;

  for (let i = 1; i <= 51; i++) {
    const res = await guard.checkAndIncrement(testInstance.id);
    if (res.allowed) {
      allowedCount++;
    } else {
      if (i === 51) {
        rejectedAt51 = true;
        rejectionPayload = {
          error: 'WarmupQuotaExceeded',
          message: `Account protection active: Daily warm-up limit reached for this instance (${res.currentUsage}/${res.limit} msgs sent). Quota resets at 00:00 UTC to protect account from Meta bans.`,
          tier: res.tierInfo.tier,
          limit: res.limit,
          currentUsage: res.currentUsage,
        };
      }
    }
  }

  console.log(`Allowed messages count: ${allowedCount} (expected: 50)`);
  console.log(`51st message rejected: ${rejectedAt51}`);
  console.log('51st rejection payload:', rejectionPayload);

  if (allowedCount !== 50 || !rejectedAt51) {
    throw new Error(`Warmup quota enforcement failed! Allowed: ${allowedCount}, Rejected at 51: ${rejectedAt51}`);
  }
  console.log('[PASS] Exactly 50 messages allowed, 51st rejected with WarmupQuotaExceeded!\n');

  console.log('=== 3. Testing Warmup Stats Diagnostic Endpoint Data ===');
  const stats = await guard.getWarmupStats(testInstance.id);
  console.log('Instance Warmup Stats:', stats);

  if (stats.tier !== 'DAY_1' || stats.usedToday !== 50 || stats.remainingToday !== 0 || stats.dailyLimit !== 50) {
    throw new Error('Stats payload mismatch');
  }
  console.log('[PASS] Warmup stats reporting 100% accurate!\n');

  // Clean up
  await redis.del(redisKey);
  await prisma.instance.delete({ where: { id: testInstance.id } });
  console.log('=== Test Cleaned up successfully ===');
}

main()
  .then(() => {
    console.log('\nAll Automated Warm-Up Engine tests PASSED!');
    process.exit(0);
  })
  .catch((err) => {
    console.error('\nTest Failed:', err);
    process.exit(1);
  });
