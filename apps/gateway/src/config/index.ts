import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });
dotenv.config();

const env = process.env.NODE_ENV || 'development';
const configuredJwtSecret = process.env.JWT_SECRET?.trim();
const configuredCorsOrigin = process.env.CORS_ORIGIN?.trim();
const configuredEncryptionKey =
  process.env.ENCRYPTION_SECRET?.trim() || process.env.SESSION_ENCRYPTION_KEY?.trim();

if (!configuredJwtSecret || configuredJwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be set to a unique secret of at least 32 characters');
}

if (!configuredEncryptionKey || configuredEncryptionKey.length < 32) {
  throw new Error('ENCRYPTION_SECRET or SESSION_ENCRYPTION_KEY must be set to at least 32 characters');
}

if (env === 'production' && (!configuredCorsOrigin || configuredCorsOrigin === '*')) {
  throw new Error('CORS_ORIGIN must be set to the dashboard origin in production');
}

export const config = {
  env,
  port: parseInt(process.env.GATEWAY_PORT || '4000', 10),
  host: process.env.GATEWAY_HOST || '0.0.0.0',
  corsOrigin: configuredCorsOrigin || 'http://localhost:3000',
  jwtSecret: configuredJwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  encryptionKey: configuredEncryptionKey,
  redis: {
    host: process.env.REDIS_HOST || '127.0.0.1',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
    db: parseInt(process.env.REDIS_DB || '0', 10),
  },
};
