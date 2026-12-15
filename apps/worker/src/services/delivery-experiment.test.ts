import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DeliveryExperiment } from './delivery-experiment.js';
import { prisma } from '@gareen/database';

function setup() {
  const hashes = new Map<string, Record<string, string>>();
  const strings = new Map<string, string>();
  const redis = {
    hset: async (key: string, field: string, value: string) => { const hash = hashes.get(key) || {}; hash[field] = value; hashes.set(key, hash); },
    hgetall: async (key: string) => ({ ...(hashes.get(key) || {}) }),
    hdel: async (key: string, field: string) => { delete hashes.get(key)![field]; },
    get: async (key: string) => strings.get(key) || null,
    set: async (key: string, value: string) => { strings.set(key, value); },
  };
  const options = { instance: 'test-instance', phone: '923230284330' };
  return { redis, options, experiment: new DeliveryExperiment(redis as any, 'test-instance', options) };
}
const incoming = (id = 'test-1', jid = '923230284330@s.whatsapp.net') => ({
  message: { key: { id, remoteJid: jid, fromMe: false }, message: { conversation: 'single tick test' } }, attrs: {},
});

test('holds only incoming direct texts from the selected contact and instance', async () => {
  const { experiment, redis, options } = setup();
  assert.equal(await experiment.hold(incoming()), true);
  assert.equal(await experiment.hold(incoming('other', '923001234567@s.whatsapp.net')), false);
  assert.equal(await experiment.hold(incoming('group', '123@g.us')), false);
  const outgoing = incoming(); outgoing.message.key.fromMe = true;
  assert.equal(await experiment.hold(outgoing), false);
  assert.equal(await experiment.hold({ ...incoming(), type: 'peer_msg' }), false);
  assert.equal(await new DeliveryExperiment(redis as any, 'another-instance', options).hold(incoming()), false);
  assert.equal((await experiment.pendingForReply('923001234567@s.whatsapp.net')).length, 0);
});

test('LID sender with phone metadata can be held and released by phone reply', async () => {
  const { experiment } = setup();
  const input = incoming('lid-message', '12345@lid');
  input.attrs = { sender_pn: '923230284330@s.whatsapp.net' };
  assert.equal(await experiment.hold(input), true);
  const snapshot = await experiment.pendingForReply('923230284330@s.whatsapp.net');
  const calls: any[] = [];
  await experiment.release(snapshot, async (...args) => { calls.push(args); });
  assert.deepEqual(calls, [['12345@lid', undefined, ['lid-message'], undefined]]);
  assert.deepEqual(await experiment.pendingForReply('923230284330@s.whatsapp.net'), []);
});

test('held receipts survive service recreation; release only snapshots existing before reply', async () => {
  const { experiment, redis, options } = setup();
  await experiment.hold(incoming('first'));
  const restarted = new DeliveryExperiment(redis as any, 'test-instance', options);
  const snapshot = await restarted.pendingForReply('923230284330@s.whatsapp.net');
  await restarted.hold(incoming('arrived-after-reply-start'));
  await restarted.release(snapshot, async () => {});
  assert.deepEqual((await restarted.pendingForReply('923230284330@s.whatsapp.net')).map(x => x.id), ['arrived-after-reply-start']);
});

test('failed receipt send retains record for recovery', async () => {
  const { experiment } = setup();
  await experiment.hold(incoming());
  const snapshot = await experiment.pendingForReply('923230284330@s.whatsapp.net');
  await assert.rejects(experiment.release(snapshot, async () => { throw Error('offline'); }));
  assert.equal((await experiment.pendingForReply('923230284330@s.whatsapp.net')).length, 1);
});

test('saved instance setting holds multiple contacts and media; disabling drains pending receipts', async () => {
  const { redis } = setup();
  let enabled = true;
  const original = prisma.instance.findUnique;
  prisma.instance.findUnique = (async () => ({ holdDeliveryUntilReply: enabled, connectionType: 'BAILEYS' })) as any;
  try {
    const service = new DeliveryExperiment(redis as any, 'saved-instance');
    const first = incoming('first', '11111:20@lid');
    first.attrs = { sender_pn: '923230284330@s.whatsapp.net' };
    assert.equal(await service.hold(first), true);
    const media = { message: { key: { id: 'media', remoteJid: '923001234567@s.whatsapp.net', fromMe: false }, message: { imageMessage: { caption: 'test' } } }, attrs: {} };
    assert.equal(await service.hold(media), true);
    assert.equal(await service.hold(incoming('group', '123@g.us')), false);
    assert.deepEqual((await service.pendingForReply('923230284330@s.whatsapp.net')).map(x => x.id), ['first']);
    assert.deepEqual((await service.pendingForReply('11111@lid')).map(x => x.id), ['first']);
    assert.deepEqual((await service.pendingForReply('923001234567@s.whatsapp.net')).map(x => x.id), ['media']);
    await service.releaseIfDisabled(async () => { throw Error('must not release while enabled'); });
    enabled = false;
    assert.equal(await service.hold(incoming('disabled')), false);
    const released: string[] = [];
    await service.releaseIfDisabled(async (_jid, _participant, ids) => { released.push(...ids); });
    assert.deepEqual(released.sort(), ['first', 'media']);
    assert.deepEqual(await service.allPending(), []);
  } finally { prisma.instance.findUnique = original; }
});
