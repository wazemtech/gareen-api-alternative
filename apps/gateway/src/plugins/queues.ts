import { FastifyPluginAsync } from 'fastify';
import fp from 'fastify-plugin';
import { Queue } from 'bullmq';
import { OutboundMessageJob, InboundWebhookJob, CampaignDispatchJob } from '@gareen/shared';
import { config } from '../config/index.js';

declare module 'fastify' {
  interface FastifyInstance {
    queues: {
      outbound: Queue<OutboundMessageJob>;
      outboundMessages: Queue<OutboundMessageJob>;
      inbound: Queue<InboundWebhookJob>;
      campaigns: Queue<CampaignDispatchJob>;
    };
  }
}

const queuesPlugin: FastifyPluginAsync = async (fastify) => {
  const connection = {
    host: config.redis.host,
    port: config.redis.port,
    password: config.redis.password,
    db: config.redis.db,
  };

  const outboundQueue = new Queue<OutboundMessageJob>('outbound-messages', {
    connection,
    defaultJobOptions: {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 3000,
      },
      removeOnComplete: { count: 1000 },
      removeOnFail: { count: 5000 },
    },
  });

  const inboundQueue = new Queue<InboundWebhookJob>('inbound-webhooks', {
    connection,
    defaultJobOptions: {
      attempts: 5,
      backoff: {
        type: 'exponential',
        delay: 2000,
      },
      removeOnComplete: { count: 1000 },
      removeOnFail: { count: 5000 },
    },
  });

  const campaignQueue = new Queue<CampaignDispatchJob>('campaign-dispatch', {
    connection,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 5000 },
      removeOnComplete: { count: 500 },
      removeOnFail: { count: 1000 },
    },
  });

  fastify.decorate('queues', {
    outbound: outboundQueue,
    outboundMessages: outboundQueue,
    inbound: inboundQueue,
    campaigns: campaignQueue,
  });

  fastify.addHook('onClose', async () => {
    await outboundQueue.close();
    await inboundQueue.close();
    await campaignQueue.close();
  });
};

export default fp(queuesPlugin, { name: 'queues' });
