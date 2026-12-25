import { describe, it, expect, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  getRouteForAction,
  isDirectHeadlessAction,
  parseDesktopLaunchArgs,
  parseDesktopProtocolUrl,
} from '../cliArgs.js';
import {
  buildWindowsRegistrySpecs,
  PDF_SHELL_ROOT_KEY,
  WINDOWS_CONTEXT_MENU_ITEMS,
} from '../contextMenuRegistry.js';
import {
  buildDirectJpgFilename,
  resolveUniqueJpgPath,
  writeDirectJpgFile,
} from '../directJpgOutput.js';
import { readValidatedLocalPdf } from '../fileSecurity.js';
import {
  buildMacWorkflowDocument,
  getMacWorkflowFolderName,
  registerMacQuickActions,
  unregisterMacQuickActions,
} from '../macQuickActions.js';

describe('FolioVault Desktop Wrapper', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'foliovault-desktop-'));

  afterAll(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('parses Windows context-menu CLI arguments accurately', () => {
    const parsed = parseDesktopLaunchArgs([
      'C:\\Program Files\\FolioVault\\FolioVault.exe',
      '--action=split',
      'C:\\Users\\Alice\\Documents\\contract.pdf',
    ]);
    expect(parsed.action).toBe('split');
    expect(parsed.filePaths).toEqual([
      'C:\\Users\\Alice\\Documents\\contract.pdf',
    ]);
    expect(getRouteForAction(parsed.action)).toBe('/split');
  });

  it('supports multiple PDFs for merge and defaults bare PDF open to viewer', () => {
    const mergeParsed = parseDesktopLaunchArgs([
      'FolioVault.exe',
      '--action',
      'merge',
      'a.pdf',
      'b.pdf',
    ]);
    expect(mergeParsed.action).toBe('merge');
    expect(mergeParsed.filePaths).toEqual(['a.pdf', 'b.pdf']);

    const bareParsed = parseDesktopLaunchArgs(['FolioVault.exe', 'doc.pdf']);
    expect(bareParsed.action).toBe('viewer');
    expect(bareParsed.filePaths).toEqual(['doc.pdf']);
    expect(getRouteForAction('unlock')).toBe('/remove-password');
  });

  it('generates valid Windows HKCU context-menu registry specs for all PDF operations', () => {
    const specs = buildWindowsRegistrySpecs('C:\\Apps\\FolioVault\\FolioVault.exe');
    const rootVerb = specs.find(
      (s) => s.keyPath === PDF_SHELL_ROOT_KEY && s.valueName === 'MUIVerb'
    );
    expect(rootVerb?.valueData).toBe('FolioVault PDF Tools');

    const splitCmd = specs.find((s) =>
      s.keyPath.endsWith('03_split\\command')
    );
    expect(splitCmd?.valueData).toBe(
      '"C:\\Apps\\FolioVault\\FolioVault.exe" --action=split "%1"'
    );
    // 3 root entries + 3 entries per menu item
    expect(specs).toHaveLength(3 + WINDOWS_CONTEXT_MENU_ITEMS.length * 3);
  });

  it('validates and reads local PDF files while rejecting non-PDFs and invalid headers', async () => {
    const validPdf = path.join(tmpDir, 'valid.pdf');
    fs.writeFileSync(validPdf, '%PDF-1.7\n1 0 obj\n<<>>\nendobj\n');

    const result = await readValidatedLocalPdf(validPdf);
    expect(result.name).toBe('valid.pdf');
    expect(result.bytes.byteLength).toBeGreaterThan(10);

    const fakePdf = path.join(tmpDir, 'fake.pdf');
    fs.writeFileSync(fakePdf, 'not a pdf file');
    await expect(readValidatedLocalPdf(fakePdf)).rejects.toThrow(/Invalid PDF header/);

    const txtFile = path.join(tmpDir, 'notes.txt');
    fs.writeFileSync(txtFile, '%PDF-1.7');
    await expect(readValidatedLocalPdf(txtFile)).rejects.toThrow(/Unsupported file extension/);
  });

  it('parses foliovault:// protocol URLs for macOS Finder Quick Actions', () => {
    const parsed = parseDesktopProtocolUrl(
      'foliovault://open?action=merge&file=%2FUsers%2Falice%2Fa.pdf&file=%2FUsers%2Falice%2Fb.pdf'
    );
    expect(parsed).toEqual({
      action: 'merge',
      filePaths: ['/Users/alice/a.pdf', '/Users/alice/b.pdf'],
    });
  });

  it('creates and removes macOS Finder Quick Action .workflow bundles', async () => {
    const servicesDir = path.join(tmpDir, 'Services');
    await registerMacQuickActions(servicesDir);

    const splitPlist = path.join(
      servicesDir,
      getMacWorkflowFolderName('Split PDF'),
      'Contents',
      'Info.plist'
    );
    const splitDoc = path.join(
      servicesDir,
      getMacWorkflowFolderName('Split PDF'),
      'Contents',
      'document.wflow'
    );
    expect(fs.existsSync(splitPlist)).toBe(true);
    const xml = fs.readFileSync(splitDoc, 'utf8');
    expect(xml).toContain('ACTION=split');
    expect(xml).toContain('&amp;file=$ENCODED');
    expect(xml).not.toContain('&amp;amp;');
    expect(xml).toContain('foliovault://open?');

    await unregisterMacQuickActions(servicesDir);
    expect(fs.existsSync(splitPlist)).toBe(false);
  });

  it('routes pdf-to-jpg to direct headless conversion and launches macOS Finder quietly with open -g', async () => {
    const cli = parseDesktopLaunchArgs([
      'FolioVault.exe',
      '--action=pdf-to-jpg',
      'C:\\Docs\\invoice.pdf',
    ]);
    expect(cli.action).toBe('pdf-to-jpg');
    expect(isDirectHeadlessAction(cli.action)).toBe(true);
    expect(isDirectHeadlessAction('split')).toBe(false);

    const urlParsed = parseDesktopProtocolUrl(
      'foliovault://open?action=pdf-to-jpg&file=%2FUsers%2Falice%2Finvoice.pdf'
    );
    expect(urlParsed).toEqual({
      action: 'pdf-to-jpg',
      filePaths: ['/Users/alice/invoice.pdf'],
    });

    const specs = buildWindowsRegistrySpecs('C:\\Apps\\FolioVault\\FolioVault.exe');
    const jpgCmd = specs.find((s) =>
      s.keyPath.endsWith('07_pdf_to_images\\command')
    );
    expect(jpgCmd?.valueData).toBe(
      '"C:\\Apps\\FolioVault\\FolioVault.exe" --action=pdf-to-jpg "%1"'
    );

    const macXml = buildMacWorkflowDocument('pdf-to-jpg');
    expect(macXml).toContain('open -g &quot;foliovault://open?$ARGS&quot;');

    // Also verifies stale legacy "PDF to JPG - PNG" workflow is pruned cleanly on re-register
    const servicesDir = path.join(tmpDir, 'ServicesCleanup');
    const legacyWf = path.join(servicesDir, 'FolioVault - PDF to JPG - PNG.workflow');
    fs.mkdirSync(path.join(legacyWf, 'Contents'), { recursive: true });
    await registerMacQuickActions(servicesDir);
    expect(fs.existsSync(legacyWf)).toBe(false);
    expect(
      fs.existsSync(
        path.join(servicesDir, getMacWorkflowFolderName('PDF to JPG'), 'Contents', 'document.wflow')
      )
    ).toBe(true);
  });

  it('writes direct JPG outputs next to the source PDF without overwriting existing images', async () => {
    expect(buildDirectJpgFilename('/tmp/doc.pdf', 1, 1)).toBe('doc.jpg');
    expect(buildDirectJpgFilename('/tmp/doc.pdf', 2, 5)).toBe('doc_page-2.jpg');

    const outDir = path.join(tmpDir, 'direct-jpg');
    fs.mkdirSync(outDir, { recursive: true });
    const srcPdf = path.join(outDir, 'sample.pdf');
    fs.writeFileSync(srcPdf, '%PDF-1.7\n');

    const first = await writeDirectJpgFile(srcPdf, 1, 1, new Uint8Array([0xff, 0xd8, 0xff]));
    const second = await writeDirectJpgFile(srcPdf, 1, 1, new Uint8Array([0xff, 0xd8, 0xff]));
    expect(path.basename(first)).toBe('sample.jpg');
    expect(path.basename(second)).toBe('sample (1).jpg');
    expect(await resolveUniqueJpgPath(outDir, 'sample.jpg')).toBe(
      path.join(outDir, 'sample (2).jpg')
    );
  });

  it('compares semver versions and selects trusted macOS .dmg release assets only when newer', async () => {
    const { compareSemver, selectMacDmgAsset } = await import('../updater.js');

    expect(compareSemver('1.0.1', '1.0.0')).toBe(1);
    expect(compareSemver('v1.2.0', '1.1.9')).toBe(1);
    expect(compareSemver('1.0.0', 'v1.0.0')).toBe(0);
    expect(compareSemver('1.0.0', '1.0.2')).toBe(-1);

    const payload = {
      tag_name: 'v1.1.0',
      html_url: 'https://github.com/smitpatel674/pdf-tool-desktop/releases/tag/v1.1.0',
      draft: false,
      prerelease: false,
      assets: [
        {
          name: 'FolioVault-Setup.exe',
          browser_download_url:
            'https://github.com/smitpatel674/pdf-tool-desktop/releases/download/v1.1.0/FolioVault-Setup.exe',
        },
        {
          name: 'FolioVault-Mac.dmg',
          browser_download_url:
            'https://github.com/smitpatel674/pdf-tool-desktop/releases/download/v1.1.0/FolioVault-Mac.dmg',
        },
      ],
    };

    const match = selectMacDmgAsset(payload, '1.0.0');
    expect(match).toEqual({
      version: '1.1.0',
      downloadUrl:
        'https://github.com/smitpatel674/pdf-tool-desktop/releases/download/v1.1.0/FolioVault-Mac.dmg',
      releaseUrl:
        'https://github.com/smitpatel674/pdf-tool-desktop/releases/tag/v1.1.0',
    });

    // Equal or older version -> null
    expect(selectMacDmgAsset(payload, '1.1.0')).toBeNull();
    expect(selectMacDmgAsset(payload, '2.0.0')).toBeNull();

    // Untrusted external URL -> rejected cleanly
    expect(
      selectMacDmgAsset(
        {
          ...payload,
          assets: [
            {
              name: 'FolioVault-Mac.dmg',
              browser_download_url: 'https://evil.example.com/FolioVault-Mac.dmg',
            },
          ],
        },
        '1.0.0'
      )
    ).toBeNull();
  });
});
