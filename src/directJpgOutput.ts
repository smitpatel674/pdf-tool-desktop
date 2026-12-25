import { constants as fsConstants } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Builds the default `.jpg` filename for direct PDF-to-JPG conversion.
 * Single-page PDFs become `<name>.jpg`; multi-page PDFs become `<name>_page-1.jpg`, etc.
 */
export function buildDirectJpgFilename(
  pdfPath: string,
  pageNumber: number,
  totalPages: number
): string {
  const rawBase = path.basename(pdfPath, path.extname(pdfPath)).trim() || 'document';
  const safeBase = rawBase.replace(/[<>:"/\\|?*\u0000-\u001F]/g, '_');
  if (totalPages <= 1) {
    return `${safeBase}.jpg`;
  }
  return `${safeBase}_page-${pageNumber}.jpg`;
}

/**
 * Picks a non-colliding `.jpg` output path inside `outputDir` so existing files
 * next to the source PDF are never overwritten.
 */
export async function resolveUniqueJpgPath(
  outputDir: string,
  desiredFilename: string
): Promise<string> {
  const safeName = path.basename(desiredFilename);
  const ext = path.extname(safeName) || '.jpg';
  const stem = path.basename(safeName, ext) || 'page';

  for (let attempt = 0; attempt < 10000; attempt++) {
    const candidateName =
      attempt === 0 ? `${stem}${ext}` : `${stem} (${attempt})${ext}`;
    const candidatePath = path.resolve(outputDir, candidateName);
    const insideDir =
      candidatePath.startsWith(path.resolve(outputDir) + path.sep);
    if (!insideDir) {
      throw new Error('Resolved output path escaped target directory.');
    }

    try {
      await fs.access(candidatePath, fsConstants.F_OK);
    } catch {
      return candidatePath;
    }
  }

  throw new Error('Could not find an available output filename for JPG export.');
}

/**
 * Writes JPG bytes exclusively creating a new file cleanly inside the target directory.
 */
export async function writeDirectJpgFile(
  sourcePdfPath: string,
  pageNumber: number,
  totalPages: number,
  jpgBytes: Uint8Array
): Promise<string> {
  const outputDir = path.dirname(path.resolve(sourcePdfPath));
  const desiredName = buildDirectJpgFilename(sourcePdfPath, pageNumber, totalPages);
  const targetPath = await resolveUniqueJpgPath(outputDir, desiredName);
  await fs.writeFile(targetPath, jpgBytes);
  return targetPath;
}
