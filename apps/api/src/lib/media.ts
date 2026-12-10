import fs from 'node:fs';
import path from 'node:path';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { paths } from '../env';

const MIME: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
};

function contentType(file: string): string {
  return MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
}

/** Serve a file from DATA_DIR/media with HTTP Range support (mp4 scrubbing). */
export function serveMedia(rawRel: string, req: FastifyRequest, reply: FastifyReply): void {
  let rel: string;
  try {
    rel = decodeURIComponent(rawRel ?? '');
  } catch {
    reply.code(400).send({ error: { code: 'bad_request', message: 'Invalid media path' } });
    return;
  }

  rel = rel.replace(/^\/+/, '');
  const abs = path.resolve(paths.media, rel);

  // Confine to the media directory.
  if (abs !== paths.media && !abs.startsWith(paths.media + path.sep)) {
    reply.code(403).send({ error: { code: 'forbidden', message: 'Path escapes media directory' } });
    return;
  }

  let stat: fs.Stats;
  try {
    stat = fs.statSync(abs);
  } catch {
    reply.code(404).send({ error: { code: 'not_found', message: 'Media not found' } });
    return;
  }

  if (!stat.isFile()) {
    reply.code(404).send({ error: { code: 'not_found', message: 'Media not found' } });
    return;
  }

  const type = contentType(abs);
  const size = stat.size;
  const range = req.headers.range;

  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (!match) {
      reply
        .code(416)
        .header('Content-Range', `bytes */${size}`)
        .send({ error: { code: 'invalid_range', message: 'Invalid Range header' } });
      return;
    }
    const startRaw = match[1];
    const endRaw = match[2];
    let start: number;
    let end: number;

    if (startRaw === '' && endRaw !== '') {
      // suffix range: last N bytes
      const suffix = Number(endRaw);
      start = Math.max(0, size - suffix);
      end = size - 1;
    } else {
      start = startRaw === '' ? 0 : Number(startRaw);
      end = endRaw === '' ? size - 1 : Number(endRaw);
    }

    if (
      Number.isNaN(start) ||
      Number.isNaN(end) ||
      start < 0 ||
      end >= size ||
      start > end
    ) {
      reply
        .code(416)
        .header('Content-Range', `bytes */${size}`)
        .send({ error: { code: 'invalid_range', message: 'Requested range not satisfiable' } });
      return;
    }

    reply.hijack();
    reply.raw.writeHead(206, {
      'Accept-Ranges': 'bytes',
      'Content-Type': type,
      'Content-Length': String(end - start + 1),
      'Content-Range': `bytes ${start}-${end}/${size}`,
    });
    const stream = fs.createReadStream(abs, { start, end });
    stream.on('error', () => {
      try {
        reply.raw.destroy();
      } catch {
        /* ignore */
      }
    });
    stream.pipe(reply.raw);
    return;
  }

  reply.hijack();
  reply.raw.writeHead(200, {
    'Accept-Ranges': 'bytes',
    'Content-Type': type,
    'Content-Length': String(size),
  });
  const stream = fs.createReadStream(abs);
  stream.on('error', () => {
    try {
      reply.raw.destroy();
    } catch {
      /* ignore */
    }
  });
  stream.pipe(reply.raw);
}
