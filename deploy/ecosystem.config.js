/**
 * PM2 Process Management Configuration
 * Use for bare-metal / VPS production hosting without Docker
 *
 * Usage:
 *   pm2 start deploy/ecosystem.config.js
 *   pm2 restart deploy/ecosystem.config.js
 *   pm2 stop deploy/ecosystem.config.js
 *   pm2 logs
 */

module.exports = {
  apps: [
    {
      name: 'gareen-gateway',
      script: './apps/gateway/dist/server.js',
      instances: 1, // Or 'max' with cluster mode behind reverse proxy
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        GATEWAY_PORT: 4000,
        GATEWAY_HOST: '0.0.0.0',
      },
      error_file: './logs/gateway-err.log',
      out_file: './logs/gateway-out.log',
      time: true,
    },
    {
      name: 'gareen-worker',
      script: './apps/worker/dist/index.js',
      instances: 1, // Single dedicated orchestrator process handling isolated threads
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '2G',
      env: {
        NODE_ENV: 'production',
        OUTBOUND_JITTER_MIN_MS: 2000,
        OUTBOUND_JITTER_MAX_MS: 5000,
        WORKER_CONCURRENCY: 5,
      },
      error_file: './logs/worker-err.log',
      out_file: './logs/worker-out.log',
      time: true,
    },
    {
      name: 'gareen-web',
      script: 'node_modules/next/dist/bin/next',
      args: 'start apps/web -p 3000',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
      },
      error_file: './logs/web-err.log',
      out_file: './logs/web-out.log',
      time: true,
    },
  ],
};
