require('dotenv').config();
const fs = require('node:fs');
const { PrismaClient } = require('@prisma/client');
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const manifest = process.argv[2];
const journalPath = manifest + '.results.json';
const client = new PrismaClient({ log: [] });
async function main() {
  const files = JSON.parse(fs.readFileSync(manifest, 'utf8'));
  const records = fs.existsSync(journalPath) ? JSON.parse(fs.readFileSync(journalPath, 'utf8')) : [];
  const save = () => fs.writeFileSync(journalPath, JSON.stringify(records, null, 2));
  for (const file of files) if (!records.some(record => record.file === file && record.verified) && !fs.existsSync(file)) throw Error('Missing file: ' + file);
  const base = 'http://localhost:' + (process.env.GATEWAY_PORT || 3001);
  const login = await fetch(base + '/api/v1/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: process.env.BATCH_EMAIL, password: process.env.BATCH_PASSWORD }) });
  const auth = await login.json();
  if (!login.ok || !auth.data?.token) throw Error('Login failed');
  const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + auth.data.token };
  const response = await fetch(base + '/api/v1/instances/', { headers });
  const instances = (await response.json()).data.filter(x => x.status === 'CONNECTED' && x.connectionType === 'BAILEYS');
  if (instances.length !== 1) throw Error('Expected exactly one connected instance');
  const instanceId = instances[0].id;
  for (const file of files) {
    let record = records.find(x => x.file === file);
    if (record?.verified) continue;
    if (!record) {
      const result = await fetch(`${base}/api/v1/instances/${instanceId}/messages/sticker`, { method: 'POST', headers, body: JSON.stringify({ to: '923230284330', mediaBase64: fs.readFileSync(file).toString('base64') }) });
      const queued = await result.json();
      if (!result.ok) throw Error('Queue rejected: ' + JSON.stringify(queued));
      const row = await client.messageLog.findFirstOrThrow({ where: { instanceId, messageId: queued.data.messageId } });
      record = { file, rowId: row.id, queuedMessageId: queued.data.messageId, status: 'QUEUED' };
      records.push(record); save();
    }
    const deadline = Date.now() + 180000;
    while (Date.now() < deadline) {
      const row = await client.messageLog.findUniqueOrThrow({ where: { id: record.rowId } });
      if (row.status === 'FAILED') { record.status = row.status; record.error = row.errorMessage; save(); throw Error('Sticker failed: ' + record.error); }
      if (['SENT', 'DELIVERED', 'READ'].includes(row.status)) {
        const raw = JSON.parse(row.rawMessage || '{}');
        record.status = row.status; record.messageId = row.messageId;
        record.verified = !!raw.stickerMessage && !raw.imageMessage;
        save();
        if (!record.verified) throw Error('Sticker payload verification failed');
        console.log(`${records.filter(x => x.verified).length}/${files.length} verified: ${file.split('\\').pop()} (${row.status})`);
        break;
      }
      await pause(1500);
    }
    if (!record.verified) throw Error('Status timeout; resume with same manifest to avoid duplicate sending');
  }
  console.log('COMPLETE: ' + records.filter(x => x.verified).length + ' verified stickers');
}
main().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => client.$disconnect());
