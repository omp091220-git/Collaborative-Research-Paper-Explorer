import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const STANDARD_FONTS_URL = fileURLToPath(
  new URL('../../node_modules/pdfjs-dist/standard_fonts/', import.meta.url)
);

const MAX_PDF_BYTES = 20 * 1024 * 1024;
const MAX_PDF_PAGES = 10;
const MAX_TEXT_CHARS = 12000;

/**
 * Resolves and reads a PDF buffer from local uploads, ImageKit URL, or arXiv ID.
 * Returns null if unavailable or invalid so callers can fall back gracefully.
 */
async function loadPaperPdfBuffer(paper, fetchImpl = fetch) {
  if (!paper) return null;

  // 1. Try local uploads/ path first (check both backend/uploads and repo-root/uploads)
  if (paper.file_path && typeof paper.file_path === 'string') {
    const cleanRel = paper.file_path.replace(/^[/\\]+/, '');
    const baseDirs = [
      path.join(REPO_ROOT, 'backend'),
      REPO_ROOT,
    ];
    for (const baseDir of baseDirs) {
      try {
        const uploadsDir = await fs.realpath(path.join(baseDir, 'uploads'));
        const candidate = path.resolve(baseDir, cleanRel);
        const actual = await fs.realpath(candidate);
        if (actual.startsWith(uploadsDir + path.sep)) {
          const stat = await fs.stat(actual);
          if (stat.size <= MAX_PDF_BYTES) {
            const buf = await fs.readFile(actual);
            if (buf.subarray(0, 5).toString() === '%PDF-') {
              return buf;
            }
          }
        }
      } catch {
        // Try next base directory or fall through to remote storage
      }
    }
  }

  // 2. Try ImageKit URL if stored remotely
  const remoteUrl =
    typeof paper.imagekit_url === 'string' && paper.imagekit_url.startsWith('https://ik.imagekit.io/')
      ? paper.imagekit_url
      : null;

  // 3. Or fixed arXiv PDF host
  const arxivUrl =
    !remoteUrl &&
    typeof paper.arxiv_id === 'string' &&
    /^(?:\d{4}\.\d{4,5}|[a-z-]+(?:\.[A-Z]{2})?\/\d{7})(?:v\d+)?$/.test(paper.arxiv_id)
      ? `https://arxiv.org/pdf/${paper.arxiv_id}.pdf`
      : null;

  const targetUrl = remoteUrl || arxivUrl;
  if (!targetUrl) return null;

  try {
    const res = await fetchImpl(targetUrl, { signal: AbortSignal.timeout(12000) });
    if (!res.ok) return null;
    const arrBuf = await res.arrayBuffer();
    if (arrBuf.byteLength > MAX_PDF_BYTES) return null;
    const buf = Buffer.from(arrBuf);
    if (buf.subarray(0, 5).toString() !== '%PDF-') return null;
    return buf;
  } catch {
    return null;
  }
}

/**
 * Extracts plain text from the first N pages of a paper's PDF using pdfjs-dist.
 */
export async function extractPdfTextForPaper(paper, fetchImpl = fetch) {
  const buffer = await loadPaperPdfBuffer(paper, fetchImpl);
  if (!buffer) return '';

  let doc = null;
  try {
    doc = await pdfjs.getDocument({
      data: new Uint8Array(buffer),
      isEvalSupported: false,
      standardFontDataUrl: STANDARD_FONTS_URL,
      verbosity: 0,
    }).promise;

    const pagesToRead = Math.min(doc.numPages, MAX_PDF_PAGES);
    const chunks = [];
    let totalLen = 0;

    for (let p = 1; p <= pagesToRead; p++) {
      const page = await doc.getPage(p);
      const tc = await page.getTextContent();
      const pageText = tc.items
        .map((item) => item.str || '')
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();

      if (pageText) {
        chunks.push(pageText);
        totalLen += pageText.length;
        if (totalLen >= MAX_TEXT_CHARS) break;
      }
    }

    return chunks.join('\n').slice(0, MAX_TEXT_CHARS);
  } catch {
    return '';
  } finally {
    if (doc) {
      await doc.destroy().catch(() => {});
    }
  }
}
