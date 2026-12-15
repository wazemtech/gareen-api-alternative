import {
  AuthenticationCreds,
  AuthenticationState,
  SignalDataTypeMap,
  initAuthCreds,
  BufferJSON,
  makeCacheableSignalKeyStore,
  addTransactionCapability,
  proto,
} from '@whiskeysockets/baileys';
import NodeCache from 'node-cache';
import { prisma } from '@gareen/database';
import { encryptData, decryptData } from './crypto.js';

// 🛡️ ANTI-BAN Step 6: In-Memory Mutex Lock Queue per instance
// Serializes concurrent auth state mutations to prevent Signal Ratchet pre-key race conditions and 401 desync
const instanceLocks = new Map<string, Promise<void>>();

async function withInstanceLock<T>(instanceId: string, fn: () => Promise<T>): Promise<T> {
  const currentLock = instanceLocks.get(instanceId) || Promise.resolve();
  let release: () => void = () => {};
  const nextLock = new Promise<void>((resolve) => {
    release = resolve;
  });
  instanceLocks.set(instanceId, nextLock);

  try {
    await currentLock;
    return await fn();
  } finally {
    release();
    if (instanceLocks.get(instanceId) === nextLock) {
      instanceLocks.delete(instanceId);
    }
  }
}

export async function usePrismaAuthState(
  instanceId: string,
  logger?: any
): Promise<{
  state: AuthenticationState;
  saveCreds: () => Promise<void>;
}> {
  // 1. Fetch or initialize credentials
  const existingCredsRow = await prisma.sessionAuthKey.findUnique({
    where: {
      instanceId_keyId: {
        instanceId,
        keyId: 'creds',
      },
    },
  });

  let creds: AuthenticationCreds;

  if (existingCredsRow) {
    try {
      const decrypted = decryptData({
        ciphertext: existingCredsRow.data,
        iv: existingCredsRow.iv,
        authTag: existingCredsRow.authTag,
      });
      creds = JSON.parse(decrypted, BufferJSON.reviver);
    } catch (err) {
      console.error(`[AuthAdapter] Failed to decrypt creds for instance ${instanceId}. Reinitializing.`);
      creds = initAuthCreds();
    }
  } else {
    creds = initAuthCreds();
  }

  // 2. Persist credentials helper wrapped with instance mutex lock
  const saveCreds = async () => {
    return withInstanceLock(instanceId, async () => {
      const serialized = JSON.stringify(creds, BufferJSON.replacer);
      const encrypted = encryptData(serialized);

      await prisma.sessionAuthKey.upsert({
        where: {
          instanceId_keyId: {
            instanceId,
            keyId: 'creds',
          },
        },
        update: {
          data: encrypted.ciphertext,
          iv: encrypted.iv,
          authTag: encrypted.authTag,
        },
        create: {
          instanceId,
          keyId: 'creds',
          data: encrypted.ciphertext,
          iv: encrypted.iv,
          authTag: encrypted.authTag,
        },
      });
    });
  };

  // Signal cache with 120s TTL to prevent memory vs DB drift while maintaining high performance
  const signalCache = new NodeCache({
    stdTTL: 120,
    useClones: false,
    deleteOnExpire: true,
  });

  // 3. Multi-device Signal key store with atomic mutations & eviction protection
  const keys = {
    get: async <T extends keyof SignalDataTypeMap>(
      type: T,
      ids: string[]
    ): Promise<{ [key: string]: SignalDataTypeMap[T] }> => {
      const result: { [key: string]: SignalDataTypeMap[T] } = {};

      const keyIds = ids.map((id) => `${type}-${id}`);

      const rows = await prisma.sessionAuthKey.findMany({
        where: {
          instanceId,
          keyId: { in: keyIds },
        },
      });

      for (const row of rows) {
        try {
          const decrypted = decryptData({
            ciphertext: row.data,
            iv: row.iv,
            authTag: row.authTag,
          });
          const id = row.keyId.replace(`${type}-`, '');
          result[id] = JSON.parse(decrypted, BufferJSON.reviver);
        } catch (err) {
          console.error(`[AuthAdapter] Failed to decrypt key ${row.keyId} for ${instanceId}:`, err);
        }
      }

      return result;
    },

    set: async (data: Record<string, Record<string, unknown | null>>): Promise<void> => {
      return withInstanceLock(instanceId, async () => {
        const mutations: any[] = [];

        for (const category in data) {
          for (const id in data[category]) {
            const value = data[category][id];
            const keyId = `${category}-${id}`;

            // 🛡️ ANTI-BAN Step 6: Pre-Key Eviction Protection
            // Only update when value is defined and non-null.
            // Only delete when value is strictly null (explicit removal action).
            // If value is undefined, do NOT touch or overwrite existing record!
            if (value !== null && value !== undefined) {
              const serialized = JSON.stringify(value, BufferJSON.replacer);
              const encrypted = encryptData(serialized);

              mutations.push(
                prisma.sessionAuthKey.upsert({
                  where: {
                    instanceId_keyId: {
                      instanceId,
                      keyId,
                    },
                  },
                  update: {
                    data: encrypted.ciphertext,
                    iv: encrypted.iv,
                    authTag: encrypted.authTag,
                  },
                  create: {
                    instanceId,
                    keyId,
                    data: encrypted.ciphertext,
                    iv: encrypted.iv,
                    authTag: encrypted.authTag,
                  },
                })
              );
            } else if (value === null) {
              // Explicit removal action requested strictly with null
              mutations.push(
                prisma.sessionAuthKey.deleteMany({
                  where: {
                    instanceId,
                    keyId,
                  },
                })
              );

              // Evict from cache to prevent stale reads
              signalCache.del(`${category}.${id}`);
            }
          }
        }

        if (mutations.length > 0) {
          await prisma.$transaction(mutations);
        }
      });
    },
  };

  return {
    state: {
      creds,
      keys: makeCacheableSignalKeyStore(keys, logger, signalCache as any),
    },
    saveCreds,
  };
}
