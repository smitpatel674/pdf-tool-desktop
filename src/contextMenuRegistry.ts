import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { DesktopToolId } from './cliArgs.js';

const execFileAsync = promisify(execFile);

export interface ContextMenuItem {
  key: string;
  label: string;
  action: DesktopToolId;
}

export const WINDOWS_CONTEXT_MENU_ITEMS: ContextMenuItem[] = [
  { key: '01_edit', label: 'Edit PDF', action: 'edit' },
  { key: '02_merge', label: 'Merge PDF', action: 'merge' },
  { key: '03_split', label: 'Split PDF', action: 'split' },
  { key: '04_compress', label: 'Compress PDF', action: 'compress' },
  { key: '05_organize', label: 'Organize PDF', action: 'organize' },
  { key: '06_rotate', label: 'Rotate PDF', action: 'rotate' },
  { key: '07_pdf_to_images', label: 'PDF to JPG', action: 'pdf-to-jpg' },
  { key: '08_watermark', label: 'Add Watermark', action: 'watermark' },
  { key: '09_page_numbers', label: 'Add Page Numbers', action: 'page-numbers' },
  { key: '10_protect', label: 'Protect PDF', action: 'protect' },
  { key: '11_unlock', label: 'Remove PDF Password', action: 'unlock' },
  { key: '12_viewer', label: 'Open in PDF Viewer', action: 'viewer' },
];

export const PDF_SHELL_ROOT_KEY =
  'HKCU\\Software\\Classes\\SystemFileAssociations\\.pdf\\shell\\VaultPDF';
const LEGACY_SHELL_ROOT_KEY =
  'HKCU\\Software\\Classes\\SystemFileAssociations\\.pdf\\shell\\FolioVault';

export interface RegistryCommandSpec {
  keyPath: string;
  valueName: string;
  valueData: string;
}

/**
 * Generates Windows HKCU registry entries for a cascading Explorer context menu
 * under `.pdf` files without requiring administrator privileges.
 */
export function buildWindowsRegistrySpecs(
  exePath: string
): RegistryCommandSpec[] {
  const escapedExe = exePath.replace(/"/g, '\\"');
  const specs: RegistryCommandSpec[] = [
    {
      keyPath: PDF_SHELL_ROOT_KEY,
      valueName: 'MUIVerb',
      valueData: 'VaultPDF PDF Tools',
    },
    {
      keyPath: PDF_SHELL_ROOT_KEY,
      valueName: 'SubCommands',
      valueData: '',
    },
    {
      keyPath: PDF_SHELL_ROOT_KEY,
      valueName: 'Icon',
      valueData: `"${escapedExe}",0`,
    },
  ];

  for (const item of WINDOWS_CONTEXT_MENU_ITEMS) {
    const itemKey = `${PDF_SHELL_ROOT_KEY}\\shell\\${item.key}`;
    specs.push({
      keyPath: itemKey,
      valueName: 'MUIVerb',
      valueData: item.label,
    });
    specs.push({
      keyPath: itemKey,
      valueName: 'Icon',
      valueData: `"${escapedExe}",0`,
    });
    specs.push({
      keyPath: `${itemKey}\\command`,
      valueName: '',
      valueData: `"${escapedExe}" --action=${item.action} "%1"`,
    });
  }

  return specs;
}

/**
 * Registers Windows Explorer context-menu entries at runtime when running on Windows.
 */
export async function registerWindowsContextMenu(
  exePath: string
): Promise<void> {
  if (process.platform !== 'win32') return;
  await execFileAsync('reg.exe', ['delete', LEGACY_SHELL_ROOT_KEY, '/f']).catch(() => undefined);
  const specs = buildWindowsRegistrySpecs(exePath);
  for (const spec of specs) {
    const args = ['add', spec.keyPath];
    if (spec.valueName === '') {
      args.push('/ve');
    } else {
      args.push('/v', spec.valueName);
    }
    args.push('/t', 'REG_SZ', '/d', spec.valueData, '/f');
    await execFileAsync('reg.exe', args);
  }
}

export async function unregisterWindowsContextMenu(): Promise<void> {
  if (process.platform !== 'win32') return;
  await execFileAsync('reg.exe', ['delete', PDF_SHELL_ROOT_KEY, '/f']).catch(() => undefined);
  await execFileAsync('reg.exe', ['delete', LEGACY_SHELL_ROOT_KEY, '/f']).catch(() => undefined);
}
