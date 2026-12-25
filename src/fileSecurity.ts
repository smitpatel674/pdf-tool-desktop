import fs from 'node:fs/promises';
import path from 'node:path';

export const MAX_LOCAL_PDF_BYTES = 150 * 1024 * 1024; // 150 MB

export interface LocalPdfPayload {
  name: string;
  path: string;
  bytes: Uint8Array;
}

export function hasPdfMagicHeader(bytes: Uint8Array): boolean {
  if (bytes.length < 5) return false;
  const limit = Math.min(bytes.length - 5, 1024);
  for (let i = 0; i <= limit; i++) {
    if (
      bytes[i] === 0x25 &&
      bytes[i + 1] === 0x50 &&
      bytes[i + 2] === 0x44 &&
      bytes[i + 3] === 0x46 &&
      bytes[i + 4] === 0x2d
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Safely reads a local PDF file path passed by OS context menu / file association
 * after validating extension, regular-file status, size limit, and %PDF- signature.
 */
export async function readValidatedLocalPdf(
  inputPath: string
): Promise<LocalPdfPayload> {
  const resolved = path.resolve(inputPath);
  if (!resolved.toLowerCase().endsWith('.pdf')) {
    throw new Error(`Unsupported file extension: ${path.basename(resolved)}`);
  }

  const stat = await fs.stat(resolved);
  if (!stat.isFile()) {
    throw new Error(`Path is not a regular file: ${resolved}`);
  }
  if (stat.size === 0) {
    throw new Error(`PDF file is empty: ${path.basename(resolved)}`);
  }
  if (stat.size > MAX_LOCAL_PDF_BYTES) {
    throw new Error(
      `PDF exceeds 150 MB limit: ${path.basename(resolved)}`
    );
  }

  const buffer = await fs.readFile(resolved);
  const bytes = new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  if (!hasPdfMagicHeader(bytes)) {
    throw new Error(
      `Invalid PDF header (%PDF- missing): ${path.basename(resolved)}`
    );
  }

  return {
    name: path.basename(resolved),
    path: resolved,
    bytes,
  };
}
