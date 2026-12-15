// apps/gateway/src/utils/warmup-ladder.ts

export interface WarmupTierInfo {
  tier: 'DAY_1' | 'DAY_2_3' | 'DAY_4_7' | 'MATURE';
  dailyLimit: number;
  ageInHours: number;
  isThrottled: boolean;
}

export function calculateWarmupTier(connectedAt: Date | null, disableWarmup: boolean): WarmupTierInfo {
  if (disableWarmup || !connectedAt) {
    return { tier: 'MATURE', dailyLimit: Infinity, ageInHours: 999, isThrottled: false };
  }

  const ageMs = Date.now() - new Date(connectedAt).getTime();
  const ageInHours = ageMs / (1000 * 60 * 60);

  // Day 1: 0 - 24 Hours
  if (ageInHours < 24) {
    return { tier: 'DAY_1', dailyLimit: 50, ageInHours, isThrottled: true };
  }
  // Day 2 to 3: 24 - 72 Hours
  if (ageInHours < 72) {
    return { tier: 'DAY_2_3', dailyLimit: 150, ageInHours, isThrottled: true };
  }
  // Day 4 to 7: 72 - 168 Hours
  if (ageInHours < 168) {
    return { tier: 'DAY_4_7', dailyLimit: 500, ageInHours, isThrottled: true };
  }
  // Mature (> 7 Days)
  return { tier: 'MATURE', dailyLimit: Infinity, ageInHours, isThrottled: false };
}
