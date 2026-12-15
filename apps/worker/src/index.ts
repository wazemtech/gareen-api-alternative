import { SessionManager } from './sessions/session-manager.js';
import { startOutboundWorker } from './queues/outbound.worker.js';
import { startInboundWorker } from './queues/inbound.worker.js';
import { startCampaignWorker } from './queues/campaign.worker.js';
import { startCleanupScheduler, stopCleanupScheduler } from './jobs/cleanup-scheduler.js';
import { prisma } from '@gareen/database';

async function bootstrap() {
  console.log('====================================================');
  console.log('🚀 Starting WhatsApp Protocol Engine (Worker Service)');
  console.log('====================================================');

  try {
    // 1. Ensure DB connection
    await prisma.$connect();
    console.log('✅ PostgreSQL connected');

    // 2. Initialize Session Manager singleton (with lock heartbeat and zombie watchdog)
    const sessionManager = SessionManager.getInstance();
    console.log('✅ Baileys Session Manager, Lock Heartbeat & Socket Watchdog initialized');

    // 3. Start BullMQ Queue Workers
    const outboundWorker = startOutboundWorker();
    console.log('✅ Outbound Message Worker active (Concurrency 1 per instance, 2–5s jitter)');

    const inboundWorker = startInboundWorker();
    console.log('✅ Inbound Webhook Dispatch Worker active (Exponential backoff)');

    const campaignRuntime = startCampaignWorker();
    console.log('✅ Campaign Scheduler active (per-campaign speed and opt-out controls)');

    // 4. Start Background Pre-key Database Pruning Scheduler
    startCleanupScheduler({ minAgeDays: 7, keepLatestCount: 100 });
    console.log('✅ Background Pre-key Database Pruner & Cleanup Scheduler active');

    // 5. Auto-resume previously CONNECTED instances
    const activeInstances = await prisma.instance.findMany({
      where: {
        status: { in: ['CONNECTED', 'SCAN_QR', 'CONNECTING'] },
      },
    });

    console.log(`[Worker] Found ${activeInstances.length} previously active instances to resume.`);
    for (const inst of activeInstances) {
      sessionManager.initSession(inst.id).catch((err) => {
        console.error(`Failed to auto-resume instance ${inst.id}:`, err);
      });
    }

    // Graceful shutdown handling
    const shutdown = async (signal: string) => {
      console.log(`\nReceived ${signal}. Shutting down worker services gracefully...`);
      stopCleanupScheduler();
      await sessionManager.cleanupAllLocks();
      await outboundWorker.close();
      await inboundWorker.close();
      await campaignRuntime.worker.close();
      await campaignRuntime.outbound.close();
      await prisma.$disconnect();
      process.exit(0);
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));

    process.on('unhandledRejection', (reason) => {
      console.warn('[Worker] Handled unhandledRejection:', reason);
    });

    process.on('uncaughtException', (err) => {
      console.warn('[Worker] Handled uncaughtException:', err);
    });
  } catch (error) {
    console.error('Fatal worker startup error:', error);
    process.exit(1);
  }
}

bootstrap();
