import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import installer from '@ffmpeg-installer/ffmpeg';
import { transcodeSticker } from './sticker-transcoder.js';

test('PNG becomes a 512x512 WebP sticker under 100 KB', async () => {
  const { stdout: png } = await promisify(execFile)(installer.path, [
    '-f', 'lavfi', '-i', 'color=c=red@0.5:s=320x180,format=rgba',
    '-frames:v', '1', '-f', 'image2pipe', '-vcodec', 'png', 'pipe:1',
  ], { encoding: 'buffer', maxBuffer: 4 * 1024 * 1024 });
  const sticker = await transcodeSticker(png);
  assert.equal(sticker.toString('ascii', 0, 4), 'RIFF');
  assert.equal(sticker.toString('ascii', 8, 12), 'WEBP');
  assert.ok(sticker.length <= 100 * 1024);
  // Transparent WebP uses the VP8X canvas header (24-bit dimensions minus one).
  assert.equal(sticker.toString('ascii', 12, 16), 'VP8X');
  assert.equal(sticker.readUIntLE(24, 3) + 1, 512);
  assert.equal(sticker.readUIntLE(27, 3) + 1, 512);
  assert.ok(sticker[20] & 0x10, 'alpha channel is preserved');
});

test('invalid image input fails rather than becoming a picture', async () => {
  await assert.rejects(transcodeSticker(Buffer.from('not an image')));
});
