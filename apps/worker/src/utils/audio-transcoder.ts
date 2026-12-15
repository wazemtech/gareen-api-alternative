import ffmpeg from 'fluent-ffmpeg';
import ffmpegInstaller from '@ffmpeg-installer/ffmpeg';
import axios from 'axios';
import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';

ffmpeg.setFfmpegPath(ffmpegInstaller.path);

export interface TranscodeResult {
  buffer: Buffer;
  waveform: Uint8Array;
}

function generateWaveform(buffer: Buffer): Uint8Array {
  const points = 64;
  const waveform = new Uint8Array(points);
  if (buffer.length < points) {
    for (let i = 0; i < points; i++) {
      waveform[i] = Math.floor(Math.random() * 40) + 20;
    }
    return waveform;
  }

  const step = Math.floor(buffer.length / points);
  for (let i = 0; i < points; i++) {
    const sample = Math.abs(buffer.readInt8(i * step));
    waveform[i] = Math.min(100, Math.max(5, Math.floor((sample / 128) * 100)));
  }
  return waveform;
}

export async function transcodeAudioToOpusPtt(
  input: string | Buffer
): Promise<TranscodeResult> {
  const tempDir = os.tmpdir();
  const id = crypto.randomBytes(6).toString('hex');
  const tempInput = path.join(tempDir, `audio_in_${id}`);
  const tempOutput = path.join(tempDir, `audio_out_${id}.ogg`);

  try {
    if (typeof input === 'string') {
      if (input.startsWith('http://') || input.startsWith('https://')) {
        const res = await axios.get(input, { responseType: 'arraybuffer', timeout: 30000 });
        await fs.promises.writeFile(tempInput, Buffer.from(res.data));
      } else {
        await fs.promises.copyFile(input, tempInput);
      }
    } else {
      await fs.promises.writeFile(tempInput, input);
    }

    await new Promise<void>((resolve, reject) => {
      ffmpeg(tempInput)
        .toFormat('ogg')
        .audioCodec('libopus')
        .audioChannels(1)
        .audioFrequency(48000)
        .audioBitrate('48k')
        .outputOptions(['-avoid_negative_ts make_zero'])
        .on('error', (err) => reject(err))
        .on('end', () => resolve())
        .save(tempOutput);
    });

    const oggBuffer = await fs.promises.readFile(tempOutput);
    return {
      buffer: oggBuffer,
      waveform: generateWaveform(oggBuffer),
    };
  } finally {
    fs.promises.unlink(tempInput).catch(() => {});
    fs.promises.unlink(tempOutput).catch(() => {});
  }
}
