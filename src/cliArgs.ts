export type DesktopToolId =
  | 'merge'
  | 'split'
  | 'extract-pages'
  | 'delete-pages'
  | 'compress'
  | 'repair'
  | 'pdf-to-pdfa'
  | 'edit'
  | 'sign'
  | 'fill-forms'
  | 'organize'
  | 'rotate'
  | 'crop'
  | 'pdf-to-jpg'
  | 'pdf-to-images'
  | 'pdf-to-word'
  | 'pdf-to-excel'
  | 'pdf-to-pptx'
  | 'redact'
  | 'compare'
  | 'watermark'
  | 'page-numbers'
  | 'protect'
  | 'unlock'
  | 'viewer';

export const VALID_DESKTOP_ACTIONS = new Set<DesktopToolId>([
  'merge',
  'split',
  'extract-pages',
  'delete-pages',
  'compress',
  'repair',
  'pdf-to-pdfa',
  'edit',
  'sign',
  'fill-forms',
  'organize',
  'rotate',
  'crop',
  'pdf-to-jpg',
  'pdf-to-images',
  'pdf-to-word',
  'pdf-to-excel',
  'pdf-to-pptx',
  'redact',
  'compare',
  'watermark',
  'page-numbers',
  'protect',
  'unlock',
  'viewer',
]);

export interface ParsedDesktopLaunch {
  action: DesktopToolId;
  filePaths: string[];
}

const ACTION_ALIASES: Record<string, DesktopToolId> = {
  merge: 'merge',
  split: 'split',
  'extract-pages': 'extract-pages',
  'delete-pages': 'delete-pages',
  compress: 'compress',
  repair: 'repair',
  'pdf-to-pdfa': 'pdf-to-pdfa',
  edit: 'edit',
  sign: 'sign',
  'fill-forms': 'fill-forms',
  organize: 'organize',
  rotate: 'rotate',
  crop: 'crop',
  'pdf-to-jpg': 'pdf-to-jpg',
  'pdf-to-images': 'pdf-to-images',
  'pdf-to-word': 'pdf-to-word',
  'pdf-to-excel': 'pdf-to-excel',
  'pdf-to-pptx': 'pdf-to-pptx',
  redact: 'redact',
  compare: 'compare',
  watermark: 'watermark',
  'page-numbers': 'page-numbers',
  protect: 'protect',
  unlock: 'unlock',
  'remove-password': 'unlock',
  viewer: 'viewer',
  view: 'viewer',
};

export function isDirectHeadlessAction(action: DesktopToolId): boolean {
  return action === 'pdf-to-jpg';
}

export function resolveDesktopAction(raw?: string | null): DesktopToolId {
  if (!raw) return 'viewer';
  const normalized = raw.trim().toLowerCase();
  return ACTION_ALIASES[normalized] ?? 'viewer';
}

/**
 * Parses `vaultpdf://open?action=split&file=/Users/alice/doc.pdf` URLs
 * used by macOS Finder Quick Actions and warm launches.
 */
export function parseDesktopProtocolUrl(
  rawUrl: string
): ParsedDesktopLaunch | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'vaultpdf:' && parsed.protocol !== 'foliovault:') return null;

    const action = resolveDesktopAction(parsed.searchParams.get('action'));
    const files = parsed.searchParams
      .getAll('file')
      .map((f) => f.trim())
      .filter((f) => f.toLowerCase().endsWith('.pdf'));

    return {
      action,
      filePaths: Array.from(new Set(files)),
    };
  } catch {
    return null;
  }
}

/**
 * Parses Electron process.argv (or second-instance argv) from Windows Explorer
 * context-menu invocations, macOS Finder args, or vaultpdf:// protocol URLs.
 */
export function parseDesktopLaunchArgs(argv: string[]): ParsedDesktopLaunch {
  // Check if a vaultpdf:// URL was passed on argv
  for (const raw of argv) {
    if (raw && (raw.startsWith('vaultpdf://') || raw.startsWith('foliovault://'))) {
      const urlLaunch = parseDesktopProtocolUrl(raw);
      if (urlLaunch) return urlLaunch;
    }
  }

  let action: DesktopToolId = 'viewer';
  const filePaths: string[] = [];

  for (let i = 0; i < argv.length; i++) {
    const raw = argv[i];
    if (!raw) continue;

    if (raw.startsWith('--action=')) {
      action = resolveDesktopAction(raw.slice('--action='.length));
      continue;
    }

    if (raw === '--action' && i + 1 < argv.length) {
      action = resolveDesktopAction(argv[i + 1]);
      i += 1;
      continue;
    }

    // Ignore Chromium/Electron internal flags or the executable path itself
    if (raw.startsWith('-')) continue;
    if (i === 0) continue;
    // When running unbundled via `electron . ...`, skip '.' or dist/main.js
    if (raw === '.' || raw.endsWith('main.js')) continue;

    if (raw.toLowerCase().endsWith('.pdf')) {
      filePaths.push(raw);
    }
  }

  return {
    action,
    filePaths: Array.from(new Set(filePaths)),
  };
}

export function getRouteForAction(action: DesktopToolId): string {
  switch (action) {
    case 'pdf-to-jpg':
    case 'pdf-to-images':
      return '/pdf-to-images';
    case 'page-numbers':
      return '/page-numbers';
    case 'unlock':
      return '/remove-password';
    default:
      return `/${action}`;
  }
}
