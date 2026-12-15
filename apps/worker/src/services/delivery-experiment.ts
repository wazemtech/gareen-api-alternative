import { jidNormalizedUser } from '@whiskeysockets/baileys';
import type { Redis } from 'ioredis';
import { prisma } from '@gareen/database';

export interface HeldDelivery {
  id: string;
  jid: string;
  participant?: string;
  heldAt: string;
  text?: string;
  phoneJid?: string;
}

export class DeliveryExperiment {
  private readonly key: string;
  private readonly enabled: boolean;
  private readonly phone: string;
  private readonly legacy: boolean;

  constructor(private redis: Redis, private instanceId: string, options?: { instance: string; phone: string }) {
    this.legacy = !!options;
    this.phone = options?.phone.replace(/\D/g, '') || '';
    this.enabled = !!options && options.instance === instanceId && /^\d{10,15}$/.test(this.phone);
    this.key = options ? `experiment:delivery:${instanceId}:${this.phone}` : `delivery:held:${instanceId}`;
  }

  private async isEnabled(): Promise<boolean> {
    if (this.legacy) return this.enabled;
    const instance = await prisma.instance.findUnique({ where: { id: this.instanceId }, select: { holdDeliveryUntilReply: true, connectionType: true } });
    return !!instance?.holdDeliveryUntilReply && instance.connectionType === 'BAILEYS';
  }

  async allPending(): Promise<HeldDelivery[]> {
    return Object.values(await this.redis.hgetall(this.key)).map(value => JSON.parse(value));
  }

  async releaseIfDisabled(sendReceipt: (jid: string, participant: string | undefined, ids: string[], type?: any) => Promise<unknown>): Promise<void> {
    if (!await this.isEnabled()) await this.release(await this.allPending(), sendReceipt);
  }

  private async matches(jid: string): Promise<boolean> {
    const normalized = jidNormalizedUser(jid);
    if (!normalized.endsWith('@s.whatsapp.net') && !normalized.endsWith('@lid')) return false;
    if (normalized.endsWith('@s.whatsapp.net')) return normalized.split('@')[0] === this.phone;
    const alias = await this.redis.get(`map:pn_to_lid:${this.phone}@s.whatsapp.net`);
    return Boolean(alias && jidNormalizedUser(alias) === normalized);
  }

  // Only regular text messages from the explicitly selected test contact qualify.
  async hold(input: { message: any; attrs: Record<string, string>; participant?: string; type?: string }): Promise<boolean> {
    if (input.message.key?.fromMe || !input.message.key?.id || !await this.isEnabled()) return false;
    const jid = input.message.key.remoteJid || '';
    if (!jid.endsWith('@lid') && !jid.endsWith('@s.whatsapp.net')) return false;
    if (input.type !== undefined && input.type !== 'inactive') return false;
    let message = input.message.message;
    while (message?.ephemeralMessage?.message || message?.viewOnceMessage?.message) {
      message = message.ephemeralMessage?.message || message.viewOnceMessage.message;
    }
    if (!message || message.protocolMessage || message.senderKeyDistributionMessage && Object.keys(message).length === 1) return false;
    if (this.legacy && typeof message?.conversation !== 'string' && typeof message?.extendedTextMessage?.text !== 'string') return false;
    const senderPn = input.attrs.sender_pn || input.message.key.senderPn || input.message.key.remoteJidAlt;
    const directMatch = senderPn && jidNormalizedUser(senderPn) === `${this.phone}@s.whatsapp.net`;
    if (this.legacy && !directMatch && !await this.matches(jid)) return false;
    const record: HeldDelivery = { id: input.message.key.id, jid, participant: input.participant, heldAt: new Date().toISOString(), phoneJid: senderPn ? jidNormalizedUser(senderPn) : undefined };
    // Keep receipts across worker restarts. No TTL: never silently discard a hold.
    await this.redis.hset(this.key, record.id, JSON.stringify(record));
    if (this.legacy && jid.endsWith('@lid')) await this.redis.set(`map:pn_to_lid:${this.phone}@s.whatsapp.net`, jid, 'EX', 2592000);
    console.log(`[DeliveryExperiment] HELD instance=${this.instanceId} id=${record.id}`);
    return true;
  }

  async pendingForReply(jid: string): Promise<HeldDelivery[]> {
    if (this.legacy && (!this.enabled || !await this.matches(jid))) return [];
    const records = await this.allPending();
    if (this.legacy) return records;
    const target = jidNormalizedUser(jid);
    return records.filter(record => jidNormalizedUser(record.jid) === target || record.phoneJid === target);

  }

  async release(records: HeldDelivery[], sendReceipt: (jid: string, participant: string | undefined, ids: string[], type?: any) => Promise<unknown>): Promise<void> {
    for (const record of records) {
      // A normal delivery receipt, not a read/blue-tick receipt.
      await sendReceipt(record.jid, record.participant, [record.id], undefined);
      await this.redis.hdel(this.key, record.id);
      console.log(`[DeliveryExperiment] RELEASED instance=${this.instanceId} id=${record.id}`);
    }
  }
}
