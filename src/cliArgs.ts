export type DesktopToolId =
  | 'merge'
  | 'split'
  | 'compress'
  | 'edit'
  | 'organize'
  | 'rotate'
  | 'pdf-to-images'
  | 'watermark'
  | 'page-numbers'
  | 'protect'
  | 'unlock'
  | 'viewer';

export const VALID_DESKTOP_ACTIONS = new Set<DesktopToolId>([
  'merge',
  'split',
  'compress',
  'edit',
  'organize',
  'rotate',
  'pdf-to-images',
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
  compress: 'compress',
  edit: 'edit',
  organize: 'organize',
  rotate: 'rotate',
  'pdf-to-images': 'pdf-to-images',
  'pdf-to-jpg': 'pdf-to-images',
  watermark: 'watermark',
  'page-numbers': 'page-numbers',
  protect: 'protect',
  unlock: 'unlock',
  'remove-password': 'unlock',
  viewer: 'viewer',
  view: 'viewer',
};

/**
 * Parses Electron process.argv (or second-instance argv) from Windows Explorer
 * context-menu invocations such as:
 *   FolioVault.exe --action=split "C:\Users\Alice\contract.pdf"
 *   FolioVault.exe --action merge "a.pdf" "b.pdf"
 *   FolioVault.exe "C:\Users\Alice\doc.pdf"
 */
export function parseDesktopLaunchArgs(argv: string[]): ParsedDesktopLaunch {
  let action: DesktopToolId = 'viewer';
  const filePaths: string[] = [];

  for (let i = 0; i < argv.length; i++) {
    const raw = argv[i];
    if (!raw) continue;

    if (raw.startsWith('--action=')) {
      const candidate = raw.slice('--action='.length).trim().toLowerCase();
      if (candidate in ACTION_ALIASES) {
        action = ACTION_ALIASES[candidate];
      }
      continue;
    }

    if (raw === '--action' && i + 1 < argv.length) {
      const candidate = argv[i + 1].trim().toLowerCase();
      if (candidate in ACTION_ALIASES) {
        action = ACTION_ALIASES[candidate];
      }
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
