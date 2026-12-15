import { prisma } from '@gareen/database';
import { decryptData } from '../auth/crypto.js';
import { PrekeyPruneResult } from '@gareen/shared';

export interface PruneOptions {
  /**
   * Minimum age in days before a pre-key can be pruned. Default: 7 days.
   */
  minAgeDays?: number;
  /**
   * Number of most recent pre-keys to preserve at all times. Default: 100.
   */
  keepLatestCount?: number;
}

export class PrekeyPrunerService {
  /**
   * Safely prunes stale one-time pre-keys for a single WhatsApp instance.
   * STRICT GUARDRAILS:
   * 1. NEVER touches creds, signed-pre-key-*, session-*, sender-key-*, or app-state-*
   * 2. ONLY purges numeric pre-key-* with IDs < (creds.firstUnuploadedPreKeyId - keepLatestCount)
   * 3. ONLY purges records older than minAgeDays (default: 7 days)
   * 4. Deletes in chunks of 100 to avoid table-level locks
   */
  public static async pruneInstancePrekeys(
    instanceId: string,
    options: PruneOptions = {}
  ): Promise<PrekeyPruneResult> {
    const startTime = Date.now();
    const minAgeDays = options.minAgeDays ?? 7;
    const keepLatestCount = options.keepLatestCount ?? 100;

    // 1. Fetch encrypted creds to determine current pre-key sequence
    const credsRow = await prisma.sessionAuthKey.findUnique({
      where: {
        instanceId_keyId: {
          instanceId,
          keyId: 'creds',
        },
      },
    });

    if (!credsRow) {
      return {
        instanceId,
        totalPrekeysFound: 0,
        deletedCount: 0,
        keptCount: 0,
        durationMs: Date.now() - startTime,
        timestamp: new Date().toISOString(),
      };
    }

    let nextPreKeyId = 0;
    let firstUnuploadedPreKeyId = 0;

    try {
      const decrypted = decryptData({
        ciphertext: credsRow.data,
        iv: credsRow.iv,
        authTag: credsRow.authTag,
      });
      const creds = JSON.parse(decrypted);
      nextPreKeyId = Number(creds.nextPreKeyId) || 0;
      firstUnuploadedPreKeyId = Number(creds.firstUnuploadedPreKeyId) || nextPreKeyId;
    } catch (err) {
      console.error(`[PrekeyPruner] Failed to decrypt creds for instance ${instanceId}. Aborting pruning for safety.`);
      return {
        instanceId,
        totalPrekeysFound: 0,
        deletedCount: 0,
        keptCount: 0,
        durationMs: Date.now() - startTime,
        timestamp: new Date().toISOString(),
      };
    }

    // Reference boundary: Keep at least `keepLatestCount` pre-keys behind the current sequence
    const referenceId = Math.max(firstUnuploadedPreKeyId, nextPreKeyId);
    const safeMaxPreKeyId = Math.max(0, referenceId - keepLatestCount);

    // Date cutoff: only keys created/updated before this date can be deleted
    const cutoffDate = new Date(Date.now() - minAgeDays * 24 * 60 * 60 * 1000);

    // 2. Query all pre-keys for this instance
    const allPrekeys = await prisma.sessionAuthKey.findMany({
      where: {
        instanceId,
        keyId: { startsWith: 'pre-key-' },
      },
      select: {
        id: true,
        keyId: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    const totalFound = allPrekeys.length;

    // If total pre-keys is already within the safe keep threshold, do nothing
    if (totalFound <= keepLatestCount || safeMaxPreKeyId <= 0) {
      return {
        instanceId,
        totalPrekeysFound: totalFound,
        deletedCount: 0,
        keptCount: totalFound,
        durationMs: Date.now() - startTime,
        timestamp: new Date().toISOString(),
      };
    }

    // 3. Filter strictly eligible pre-keys
    const eligibleIds: string[] = [];
    const deletedIdNumbers: number[] = [];

    for (const key of allPrekeys) {
      const match = key.keyId.match(/^pre-key-(\d+)$/);
      if (!match) continue; // Skip non-numeric or unexpected key formats

      const numId = parseInt(match[1], 10);
      const isOlderThanCutoff = key.createdAt < cutoffDate;
      const isBelowSafeSequence = numId < safeMaxPreKeyId;

      if (isOlderThanCutoff && isBelowSafeSequence) {
        eligibleIds.push(key.id);
        deletedIdNumbers.push(numId);
      }
    }

    // 4. Batch delete in chunks of 100
    const CHUNK_SIZE = 100;
    let deletedCount = 0;

    for (let i = 0; i < eligibleIds.length; i += CHUNK_SIZE) {
      const chunk = eligibleIds.slice(i, i + CHUNK_SIZE);
      const res = await prisma.sessionAuthKey.deleteMany({
        where: {
          id: { in: chunk },
        },
      });
      deletedCount += res.count;
    }

    const durationMs = Date.now() - startTime;
    const keptCount = totalFound - deletedCount;

    if (deletedCount > 0) {
      deletedIdNumbers.sort((a, b) => a - b);
      console.log(
        `[PrekeyPruner] Instance ${instanceId}: Purged ${deletedCount} stale pre-keys (ID range: ${deletedIdNumbers[0]}..${deletedIdNumbers[deletedIdNumbers.length - 1]}). Kept ${keptCount} pre-keys. Took ${durationMs}ms.`
      );
    }

    return {
      instanceId,
      totalPrekeysFound: totalFound,
      deletedCount,
      keptCount,
      oldestDeletedId: deletedIdNumbers.length ? deletedIdNumbers[0] : undefined,
      newestDeletedId: deletedIdNumbers.length ? deletedIdNumbers[deletedIdNumbers.length - 1] : undefined,
      durationMs,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Iterates across all registered instances and prunes stale pre-keys.
   */
  public static async pruneAllInstances(options: PruneOptions = {}): Promise<PrekeyPruneResult[]> {
    const instances = await prisma.instance.findMany({
      select: { id: true, name: true },
    });

    console.log(`[PrekeyPruner] Starting scheduled pre-key pruning for ${instances.length} instance(s)...`);
    const results: PrekeyPruneResult[] = [];

    for (const inst of instances) {
      try {
        const res = await PrekeyPrunerService.pruneInstancePrekeys(inst.id, options);
        results.push(res);
      } catch (err) {
        console.error(`[PrekeyPruner] Error pruning pre-keys for instance ${inst.name} (${inst.id}):`, err);
      }
    }

    const totalDeleted = results.reduce((acc, r) => acc + r.deletedCount, 0);
    console.log(`[PrekeyPruner] Pruning cycle complete. Total pre-keys purged across cluster: ${totalDeleted}`);
    return results;
  }
}
