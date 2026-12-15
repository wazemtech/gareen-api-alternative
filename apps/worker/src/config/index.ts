import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });
dotenv.config();

const env = process.env.NODE_ENV || 'development';
const configuredEncryptionKey =
  process.env.ENCRYPTION_SECRET?.trim() || process.env.SESSION_ENCRYPTION_KEY?.trim();

if (
  !configuredEncryptionKey ||
  configuredEncryptionKey.length < 32 ||
  (configuredEncryptionKey.length === 64 &&
    configuredEncryptionKey.slice(0, 16).repeat(4) === configuredEncryptionKey)
) {
  throw new Error('ENCRYPTION_SECRET or SESSION_ENCRYPTION_KEY must be a unique secret of at least 32 characters');
}

export const config = {
  env,
  redis: {
    host: process.env.REDIS_HOST || '127.0.0.1',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
    db: parseInt(process.env.REDIS_DB || '0', 10),
  },
  encryptionKey: configuredEncryptionKey,
  jitter: {
    minMs: parseInt(process.env.OUTBOUND_JITTER_MIN_MS || '2000', 10),
    maxMs: parseInt(process.env.OUTBOUND_JITTER_MAX_MS || '4000', 10),
  },
  workerConcurrency: parseInt(process.env.WORKER_CONCURRENCY || '5', 10),
};
