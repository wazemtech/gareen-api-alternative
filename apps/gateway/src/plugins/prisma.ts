import { FastifyPluginAsync } from 'fastify';
import fp from 'fastify-plugin';
import { prisma, PrismaClient } from '@gareen/database';

declare module 'fastify' {
  interface FastifyInstance {
    prisma: PrismaClient;
  }
}

const prismaPlugin: FastifyPluginAsync = async (fastify) => {
  await prisma.$connect();
  fastify.decorate('prisma', prisma);

  fastify.addHook('onClose', async (server) => {
    await server.prisma.$disconnect();
  });
};

export default fp(prismaPlugin, { name: 'prisma' });
