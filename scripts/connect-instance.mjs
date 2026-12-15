import 'dotenv/config';
import { createRequire } from 'node:module';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

const require = createRequire(import.meta.url);
const qrRequire = createRequire(require.resolve('qrcode'));
const { PNG } = qrRequire('pngjs');
const prompts = createInterface({ input: stdin, output: stdout });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function showQr(dataUrl) {
  if (!dataUrl.startsWith('data:image/png;base64,')) throw new Error('Unexpected QR format');
  const png = PNG.sync.read(Buffer.from(dataUrl.split(',')[1], 'base64'));
  // The project generates QR PNGs with scale=8 and margin=2.
  const size = png.width / 8;
  if (!Number.isInteger(size)) throw new Error('Unexpected QR dimensions');
  const dark = (x, y) => y < size && png.data[((y * 8 + 4) * png.width + x * 8 + 4) * 4] < 128;
  for (let y = 0; y < size; y += 2) {
    let line = '';
    for (let x = 0; x < size; x++) {
      const top = dark(x, y), bottom = dark(x, y + 1);
      line += top ? (bottom ? '█' : '▀') : (bottom ? '▄' : ' ');
    }
    console.log('\x1b[30;107m' + line + '\x1b[0m');
  }
}

try {
  const base = (process.env.GAREEN_BASE_URL || `http://localhost:${process.env.GATEWAY_PORT || 4000}`).replace(/\/$/, '');
  const apiKey = process.env.GAREEN_API_KEY || (await prompts.question('Project API key (instances:manage scope): ')).trim();
  if (!apiKey) throw new Error('Project API key is required');
  async function api(path, method = 'GET', body) {
    const response = await fetch(base + path, {
      method, headers: { 'x-api-key': apiKey, 'Content-Type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(15000),
    });
    const json = await response.json();
    if (!response.ok || json.success === false) throw new Error(`API ${response.status}: ${JSON.stringify(json.error || json)}`);
    return json.data;
  }
  // Supply an existing instance ID to resume instead of creating another instance.
  let id = process.argv[2];
  if (!id) {
    const name = (await prompts.question('Instance name [Sticker Sender]: ')).trim() || 'Sticker Sender';
    const instance = await api('/api/v1/instances/', 'POST', { name, connectionType: 'BAILEYS' });
    id = instance.id;
  }
  console.log(`Instance ID: ${id}`);
  await api(`/api/v1/instances/${id}/qr`, 'POST');
  console.log('Waiting for QR. Open WhatsApp > Linked devices > Link a device.');
  let previousQr;
  const deadline = Date.now() + 5 * 60 * 1000;
  while (Date.now() < deadline) {
    const instance = await api(`/api/v1/instances/${id}`);
    if (instance.status === 'CONNECTED') {
      console.log(`CONNECTED: ${instance.phoneNumber || ''}\nInstance ID: ${id}`);
      break;
    }
    if (instance.qrCode && instance.qrCode !== previousQr) {
      previousQr = instance.qrCode;
      console.log('\nScan this QR (keep terminal wide enough):');
      showQr(previousQr);
    }
    if (Date.now() + 2000 >= deadline) throw new Error(`QR wait timed out. Resume: node scripts/connect-instance.mjs ${id}`);
    await sleep(2000);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally { prompts.close(); }
