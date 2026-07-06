import * as fs from 'fs';
import * as zlib from 'zlib';
import { createInterface } from 'readline';

export interface FastqRead {
  header: string;
  sequence: string;
  quality: string;
}

function isGzipBuffer(buffer: Buffer): boolean {
  return buffer[0] === 0x1f && buffer[1] === 0x8b;
}

function qualToPhred(char: string): number {
  return char.charCodeAt(0) - 33;
}

export async function parseFastqFile(
  filePath: string,
  onProgress?: (progress: number) => void
): Promise<FastqRead[]> {
  const reads: FastqRead[] = [];
  const stats = fs.statSync(filePath);
  const totalSize = stats.size;

  let bytesRead = 0;
  let isGzipped = false;

  const headBuf = Buffer.alloc(2);
  const fd = fs.openSync(filePath, 'r');
  fs.readSync(fd, headBuf, 0, 2, 0);
  fs.closeSync(fd);

  if (isGzipBuffer(headBuf)) {
    isGzipped = true;
  }

  return new Promise((resolve, reject) => {
    let stream: NodeJS.ReadableStream;

    if (isGzipped) {
      stream = fs.createReadStream(filePath).pipe(zlib.createGunzip());
    } else {
      stream = fs.createReadStream(filePath);
    }

    let buffer = '';
    let lineCount = 0;
    let currentRead: Partial<FastqRead> = {};

    stream.on('data', (chunk: string | Buffer) => {
      bytesRead += chunk.length;
      if (onProgress && totalSize > 0) {
        onProgress(Math.min((bytesRead / totalSize) * 100, 100));
      }

      buffer += chunk.toString('utf-8');
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;

        lineCount++;
        const lineInRead = ((lineCount - 1) % 4);

        if (lineInRead === 0) {
          currentRead = { header: trimmed };
        } else if (lineInRead === 1) {
          currentRead.sequence = trimmed;
        } else if (lineInRead === 3) {
          currentRead.quality = trimmed;
          reads.push(currentRead as FastqRead);
          currentRead = {};
        }
      }
    });

    stream.on('end', () => {
      if (buffer.trim() && lineCount % 4 === 3) {
        currentRead.quality = buffer.trim();
        reads.push(currentRead as FastqRead);
      }
      resolve(reads);
    });

    stream.on('error', (err) => {
      reject(new Error(`Failed to read file: ${err.message}`));
    });
  });
}