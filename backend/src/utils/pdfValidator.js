import { createReadStream } from 'node:fs';

/**
 * Validates that a file or Buffer is a real PDF by checking its magic bytes.
 * The first 4–5 bytes of any valid PDF file are "%PDF-".
 *
 * @param {string|Buffer|Uint8Array} fileOrBuffer - Absolute path to file on disk, or in-memory Buffer.
 * @returns {Promise<boolean>} true if valid PDF, false otherwise.
 */
export async function isValidPdf(fileOrBuffer) {
  if (Buffer.isBuffer(fileOrBuffer) || fileOrBuffer instanceof Uint8Array) {
    if (fileOrBuffer.byteLength < 4) return false;
    const header = Buffer.from(fileOrBuffer.subarray(0, 5)).toString('ascii');
    return header.startsWith('%PDF');
  }

  if (typeof fileOrBuffer !== 'string' || !fileOrBuffer) {
    return false;
  }

  return new Promise((resolve) => {
    const stream = createReadStream(fileOrBuffer, { start: 0, end: 4 });
    const chunks = [];
    stream.on('data', (chunk) => chunks.push(chunk));
    stream.on('end', () => {
      const header = Buffer.concat(chunks).toString('ascii');
      resolve(header.startsWith('%PDF'));
    });
    stream.on('error', () => resolve(false));
  });
}
