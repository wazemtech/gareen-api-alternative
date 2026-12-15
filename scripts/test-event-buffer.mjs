import { test } from 'node:test';
import assert from 'node:assert/strict';
await import('@whiskeysockets/baileys');
const { makeEventBuffer } = await import('../node_modules/@whiskeysockets/baileys/lib/Utils/event-buffer.js');
const logger = { debug() {}, trace() {} };

test('live incoming events flush after a buffered operation', async () => {
  const ev = makeEventBuffer(logger);
  const received = [];
  ev.on('messages.upsert', event => received.push(...event.messages));
  const upsert = ev.createBufferedFunction(async () => {
    ev.emit('messages.upsert', { type: 'notify', messages: [{ key: { id: 'live', remoteJid: '1@s.whatsapp.net' }, message: { conversation: 'test' } }] });
  });
  await upsert();
  assert.equal(received.length, 1);
  assert.equal(ev.isBuffering(), false);
});

test('history sync retains ownership and flushes only when explicitly requested', async () => {
  const ev = makeEventBuffer(logger);
  let received = 0;
  ev.on('messages.upsert', () => received++);
  ev.buffer();
  await ev.createBufferedFunction(async () => {
    ev.emit('messages.upsert', { type: 'notify', messages: [{ key: { id: 'history', remoteJid: '1@s.whatsapp.net' }, message: { conversation: 'test' } }] });
  })();
  assert.equal(received, 0);
  assert.equal(ev.isBuffering(), true);
  ev.flush();
  assert.equal(received, 1);
});

test('nested operations release at the outer boundary, including on failure', async () => {
  const ev = makeEventBuffer(logger);
  const inner = ev.createBufferedFunction(async () => {});
  await assert.rejects(ev.createBufferedFunction(async () => {
    await inner();
    assert.equal(ev.isBuffering(), true);
    throw Error('work failed');
  })());
  assert.equal(ev.isBuffering(), false);
});
