-- Additive and safe to re-run against an existing database.
ALTER TYPE "MessageType" ADD VALUE IF NOT EXISTS 'STICKER';
