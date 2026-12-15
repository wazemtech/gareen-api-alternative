import { MessageType } from '@gareen/shared';

export interface DetectedMedia {
  type: MessageType;
  mimetype: string;
  extension: string;
}

export function detectMediaType(
  buffer: Buffer,
  fileName?: string,
  explicitType?: MessageType
): DetectedMedia {
  const ext = fileName ? fileName.split('.').pop()?.toLowerCase() || '' : '';

  // 1. Magic bytes sniffing
  const hex = buffer.slice(0, 8).toString('hex').toLowerCase();

  // JPEG: ff d8 ff
  if (hex.startsWith('ffd8ff')) {
    return { type: 'IMAGE', mimetype: 'image/jpeg', extension: 'jpg' };
  }
  // PNG: 89 50 4e 47
  if (hex.startsWith('89504e47')) {
    return { type: 'IMAGE', mimetype: 'image/png', extension: 'png' };
  }
  // GIF: 47 49 46 38
  if (hex.startsWith('47494638')) {
    return { type: 'IMAGE', mimetype: 'image/gif', extension: 'gif' };
  }
  // WEBP: 52 49 46 46 ... 57 45 42 50
  if (hex.startsWith('52494646') && buffer.slice(8, 12).toString() === 'WEBP') {
    return { type: 'IMAGE', mimetype: 'image/webp', extension: 'webp' };
  }
  // PDF: 25 50 44 46 (%PDF)
  if (hex.startsWith('25504446')) {
    return { type: 'DOCUMENT', mimetype: 'application/pdf', extension: 'pdf' };
  }
  // MP4 / M4V: ftyp box
  if (buffer.slice(4, 8).toString() === 'ftyp' || hex.includes('66747970')) {
    return { type: 'VIDEO', mimetype: 'video/mp4', extension: 'mp4' };
  }
  // OGG / Opus: 4f 67 67 53 (OggS)
  if (hex.startsWith('4f676753')) {
    return { type: 'VOICE', mimetype: 'audio/ogg; codecs=opus', extension: 'ogg' };
  }
  // MP3: 49 44 33 (ID3) or ff fb
  if (hex.startsWith('494433') || hex.startsWith('fffb')) {
    return { type: 'AUDIO', mimetype: 'audio/mpeg', extension: 'mp3' };
  }

  // 2. Fallback to extension matching
  if (['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(ext)) {
    return { type: 'IMAGE', mimetype: `image/${ext === 'jpg' ? 'jpeg' : ext}`, extension: ext };
  }
  if (['mp4', 'mov', 'avi', 'mkv'].includes(ext)) {
    return { type: 'VIDEO', mimetype: 'video/mp4', extension: ext };
  }
  if (['ogg', 'opus'].includes(ext)) {
    return { type: 'VOICE', mimetype: 'audio/ogg; codecs=opus', extension: ext };
  }
  if (['mp3', 'wav', 'm4a', 'aac'].includes(ext)) {
    return { type: 'AUDIO', mimetype: `audio/${ext}`, extension: ext };
  }
  if (['pdf'].includes(ext)) {
    return { type: 'DOCUMENT', mimetype: 'application/pdf', extension: 'pdf' };
  }
  if (['doc', 'docx'].includes(ext)) {
    return {
      type: 'DOCUMENT',
      mimetype: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      extension: ext,
    };
  }
  if (['xls', 'xlsx'].includes(ext)) {
    return {
      type: 'DOCUMENT',
      mimetype: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      extension: ext,
    };
  }

  // 3. Fallback based on explicitType
  if (explicitType === 'IMAGE') return { type: 'IMAGE', mimetype: 'image/jpeg', extension: 'jpg' };
  if (explicitType === 'VIDEO') return { type: 'VIDEO', mimetype: 'video/mp4', extension: 'mp4' };
  if (explicitType === 'AUDIO' || explicitType === 'VOICE') return { type: 'AUDIO', mimetype: 'audio/mpeg', extension: 'mp3' };

  return { type: 'DOCUMENT', mimetype: 'application/octet-stream', extension: ext || 'bin' };
}
