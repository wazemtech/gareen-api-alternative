import ffmpeg from 'fluent-ffmpeg';
import installer from '@ffmpeg-installer/ffmpeg';
import axios from 'axios';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Static stickers: preserve transparency, fit the complete image into 512x512.
export async function transcodeSticker(input: Buffer | string): Promise<Buffer> {
  const bytes = typeof input === 'string'
    ? Buffer.from((await axios.get(input, { responseType: 'arraybuffer', timeout: 30000, maxContentLength: 20 * 1024 * 1024 })).data)
    : input;
  if (!bytes.length || bytes.length > 20 * 1024 * 1024) throw new Error('Sticker input must be between 1 byte and 20 MB');
  const dir = await mkdtemp(join(tmpdir(), 'gareen-sticker-'));
  try {
    const source = join(dir, 'source');
    const target = join(dir, 'sticker.webp');
    await writeFile(source, bytes);
    for (const quality of [80, 60, 40, 20]) {
      await new Promise<void>((resolve, reject) => {
        ffmpeg(source).setFfmpegPath(installer.path)
          .videoFilters("scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=rgba")
          .videoCodec('libwebp').outputOptions(['-frames:v 1', '-quality ' + quality, '-compression_level 6', '-an', '-y'])
          .format('webp').on('end', () => resolve()).on('error', reject).save(target);
      });
      const result = await readFile(target);
      if (result.length <= 100 * 1024) return result;
    }
    throw new Error('Sticker exceeds 100 KB after compression');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
