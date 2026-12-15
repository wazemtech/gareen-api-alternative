import { PrekeyPrunerService, PruneOptions } from '../services/prekey-pruner.service.js';

let cleanupTimer: NodeJS.Timeout | null = null;
const CLEANUP_INTERVAL_MS = 12 * 60 * 60 * 1000; // Run every 12 hours
const INITIAL_DELAY_MS = 2 * 60 * 1000; // 2 minutes startup delay

/**
 * Starts the recurring background job for pruning stale pre-keys across all instances.
 */
export function startCleanupScheduler(options: PruneOptions = {}) {
  if (cleanupTimer) {
    return;
  }

  console.log(
    `[CleanupScheduler] Scheduled pre-key pruning job enabled (runs every 12h, initial run in ${INITIAL_DELAY_MS / 1000}s)`
  );

  // Initial run after delay
  const initialTimeout = setTimeout(async () => {
    try {
      await PrekeyPrunerService.pruneAllInstances(options);
    } catch (err) {
      console.error('[CleanupScheduler] Initial pre-key pruning cycle failed:', err);
    }

    // Recurring interval
    cleanupTimer = setInterval(async () => {
      try {
        await PrekeyPrunerService.pruneAllInstances(options);
      } catch (err) {
        console.error('[CleanupScheduler] Recurring pre-key pruning cycle failed:', err);
      }
    }, CLEANUP_INTERVAL_MS);
  }, INITIAL_DELAY_MS);

  // Allow process to exit cleanly if timer is active
  initialTimeout.unref();
}

/**
 * Stops the background scheduler on shutdown.
 */
export function stopCleanupScheduler() {
  if (cleanupTimer) {
    clearInterval(cleanupTimer);
    cleanupTimer = null;
    console.log('[CleanupScheduler] Pre-key cleanup scheduler stopped');
  }
}
