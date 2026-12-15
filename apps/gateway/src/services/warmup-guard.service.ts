// apps/gateway/src/services/warmup-guard.service.ts
import { FastifyInstance } from 'fastify';
import { calculateWarmupTier, WarmupTierInfo } from '../utils/warmup-ladder.js';

export class WarmupGuardService {
  constructor(private fastify: FastifyInstance) {}

  /**
   * Generates UTC date-based key: ratelimit:warmup:<instanceId>:YYYY-MM-DD
   */
  private getRedisKey(instanceId: string): string {
    const todayUTC = new Date().toISOString().split('T')[0];
    return `ratelimit:warmup:${instanceId}:${todayUTC}`;
  }

  /**
   * Check if the instance can send an outbound message right now
   */
  async checkAndIncrement(instanceId: string): Promise<{
    allowed: boolean;
    tierInfo: WarmupTierInfo;
    currentUsage: number;
    limit: number;
  }> {
    const instance = await this.fastify.prisma.instance.findUnique({
      where: { id: instanceId },
      select: { connectedAt: true, disableWarmupThrottle: true },
    });

    if (!instance) {
      throw new Error(`Instance not found: ${instanceId}`);
    }

    const tierInfo = calculateWarmupTier(instance.connectedAt, instance.disableWarmupThrottle);

    // Agar mature instance hai ya user ne disable kiya hua hai
    if (!tierInfo.isThrottled) {
      return { allowed: true, tierInfo, currentUsage: 0, limit: Infinity };
    }

    const key = this.getRedisKey(instanceId);

    // Atomic INCR in Redis
    const currentCount = await this.fastify.redis.incr(key);

    // Agar pehla message hai to 24 hours (86400s) ka expiry set karein
    if (currentCount === 1) {
      await this.fastify.redis.expire(key, 86400);
    }

    // Quota breach check
    if (currentCount > tierInfo.dailyLimit) {
      // Revert increment taake counter overflow na kare
      await this.fastify.redis.decr(key);
      return {
        allowed: false,
        tierInfo,
        currentUsage: currentCount - 1,
        limit: tierInfo.dailyLimit,
      };
    }

    return {
      allowed: true,
      tierInfo,
      currentUsage: currentCount,
      limit: tierInfo.dailyLimit,
    };
  }

  /**
   * Get remaining usage stats for dashboard / diagnostics
   */
  async getWarmupStats(instanceId: string) {
    const instance = await this.fastify.prisma.instance.findUnique({
      where: { id: instanceId },
      select: { connectedAt: true, disableWarmupThrottle: true },
    });
    if (!instance) return null;

    const tierInfo = calculateWarmupTier(instance.connectedAt, instance.disableWarmupThrottle);
    const key = this.getRedisKey(instanceId);
    const currentUsageStr = await this.fastify.redis.get(key);
    const currentUsage = currentUsageStr ? parseInt(currentUsageStr, 10) : 0;

    return {
      tier: tierInfo.tier,
      dailyLimit: tierInfo.dailyLimit === Infinity ? 'Unlimited' : tierInfo.dailyLimit,
      usedToday: currentUsage,
      remainingToday: tierInfo.dailyLimit === Infinity ? 'Unlimited' : Math.max(0, tierInfo.dailyLimit - currentUsage),
      accountAgeHours: Math.round(tierInfo.ageInHours * 10) / 10,
      isThrottled: tierInfo.isThrottled,
    };
  }
}
