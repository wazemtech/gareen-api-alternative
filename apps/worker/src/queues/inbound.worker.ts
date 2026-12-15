import { Worker, Job } from 'bullmq';
import axios from 'axios';
import crypto from 'crypto';
import { InboundWebhookJob } from '@gareen/shared';
import { prisma } from '@gareen/database';
import { config } from '../config/index.js';

export function startInboundWorker(): Worker<InboundWebhookJob> {
  const worker = new Worker<InboundWebhookJob>(
    'inbound-webhooks',
    async (job: Job<InboundWebhookJob>) => {
      const { instanceId, event, data, webhookUrl, webhookSecret, timestamp } = job.data;

      const payload = {
        event,
        instanceId,
        timestamp,
        data,
      };

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'User-Agent': 'Gareen-Webhook-Dispatcher/1.0',
      };

      if (webhookSecret) {
        const signature = crypto
          .createHmac('sha256', webhookSecret)
          .update(JSON.stringify(payload))
          .digest('hex');
        headers['X-Gareen-Signature'] = `sha256=${signature}`;
      }

      let deliveryRecord = job.data.deliveryId
        ? await prisma.webhookDelivery.findUnique({ where: { id: job.data.deliveryId } })
        : null;

      if (!deliveryRecord) {
        deliveryRecord = await prisma.webhookDelivery.create({
          data: {
            instanceId,
            event,
            url: webhookUrl,
            payload: JSON.parse(JSON.stringify(payload)),
            status: 'PENDING',
            attempts: 0,
          },
        });
        await job.updateData({ ...job.data, deliveryId: deliveryRecord.id });
      }

      try {
        const response = await axios.post(webhookUrl, payload, {
          headers,
          timeout: 10000,
        });

        await prisma.webhookDelivery.update({
          where: { id: deliveryRecord.id },
          data: {
            status: 'SUCCESS',
            statusCode: response.status,
            attempts: { increment: 1 },
            lastError: null,
            nextRetryAt: null,
          },
        });
      } catch (err: unknown) {
        let statusCode: number | undefined;
        let errorMessage: string;

        if (axios.isAxiosError(err)) {
          statusCode = err.response?.status;
          errorMessage = err.message || 'Axios HTTP dispatch error';
        } else {
          errorMessage = err instanceof Error ? err.message : String(err);
        }

        await prisma.webhookDelivery.update({
          where: { id: deliveryRecord.id },
          data: {
            status: 'FAILED',
            statusCode,
            lastError: errorMessage,
            attempts: { increment: 1 },
            nextRetryAt: new Date(Date.now() + Math.pow(2, job.attemptsMade) * 1000),
          },
        });

        throw err; // Trigger BullMQ backoff retry
      }
    },
    {
      connection: {
        host: config.redis.host,
        port: config.redis.port,
        password: config.redis.password,
        db: config.redis.db,
      },
      concurrency: 10,
    }
  );

  worker.on('completed', (job) => {
    console.log(`[InboundWorker] Webhook delivery ${job.id} dispatched successfully`);
  });

  worker.on('failed', (job, err) => {
    console.error(`[InboundWorker] Webhook delivery ${job?.id} failed attempt:`, err.message);
  });

  return worker;
}
