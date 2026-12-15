import { buildApp } from './app.js';
import { config } from './config/index.js';

async function start() {
  try {
    const app = await buildApp();

    await app.listen({
      port: config.port,
      host: config.host,
    });

    console.log(`[Control Plane] Fastify Gateway listening at http://${config.host}:${config.port}`);
    console.log(`[Control Plane] Realtime Socket.io ready on path: /socket.io`);
  } catch (err) {
    console.error('Fatal error during Gateway startup:', err);
    process.exit(1);
  }
}

start();
