import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { WINDOWS_CONTEXT_MENU_ITEMS } from './contextMenuRegistry.js';

export function getMacServicesDir(): string {
  return path.join(os.homedir(), 'Library', 'Services');
}

export function getMacWorkflowFolderName(label: string): string {
  const safe = label.replace(/[/\\:]/g, '-');
  return `VaultPDF - ${safe}.workflow`;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildMacWorkflowInfoPlist(menuLabel: string): string {
  const escaped = escapeXml(`VaultPDF: ${menuLabel}`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>NSServices</key>
  <array>
    <dict>
      <key>NSMenuItem</key>
      <dict>
        <key>default</key>
        <string>${escaped}</string>
      </dict>
      <key>NSMessage</key>
      <string>runWorkflowAsService</string>
      <key>NSSendFileTypes</key>
      <array>
        <string>com.adobe.pdf</string>
      </array>
    </dict>
  </array>
</dict>
</plist>
`;
}

export function buildMacWorkflowDocument(action: string): string {
  // Build a vaultpdf://open?action=...&file=... URL from selected Finder PDFs.
  // Use `open -g` for direct background conversions (pdf-to-jpg) so Finder keeps focus.
  const openFlags = action === 'pdf-to-jpg' ? '-g ' : '';
  const shellCommand = [
    `ACTION=${action}`,
    'ARGS="action=$ACTION"',
    'for f in "$@"; do',
    '  ENCODED=$(/usr/bin/python3 -c "import sys, urllib.parse; print(urllib.parse.quote(sys.argv[1], safe=\'\'))" "$f" 2>/dev/null || printf "%s" "$f")',
    '  ARGS="$ARGS&file=$ENCODED"',
    'done',
    `open ${openFlags}"vaultpdf://open?$ARGS"`,
  ].join('\n');

  const escapedCmd = escapeXml(shellCommand);

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>AMApplicationBuild</key>
  <string>523</string>
  <key>AMApplicationVersion</key>
  <string>2.10</string>
  <key>AMDocumentVersion</key>
  <string>2</string>
  <key>actions</key>
  <array>
    <dict>
      <key>action</key>
      <dict>
        <key>AMAccepts</key>
        <dict>
          <key>Container</key>
          <string>List</string>
          <key>Optional</key>
          <true/>
          <key>Types</key>
          <array>
            <string>com.apple.cocoa.path</string>
          </array>
        </dict>
        <key>AMActionVersion</key>
        <string>2.0.3</string>
        <key>AMApplication</key>
        <array>
          <string>Automator</string>
        </array>
        <key>AMCategory</key>
        <string>AMCategoryUtilities</string>
        <key>AMName</key>
        <string>Run Shell Script</string>
        <key>AMProvides</key>
        <dict>
          <key>Container</key>
          <string>List</string>
          <key>Types</key>
          <array>
            <string>com.apple.cocoa.string</string>
          </array>
        </dict>
        <key>ActionBundlePath</key>
        <string>/System/Library/Automator/Run Shell Script.action</string>
        <key>ActionName</key>
        <string>Run Shell Script</string>
        <key>ActionParameters</key>
        <dict>
          <key>COMMAND_STRING</key>
          <string>${escapedCmd}</string>
          <key>CheckedForUserDefaultShell</key>
          <true/>
          <key>inputMethod</key>
          <integer>1</integer>
          <key>shell</key>
          <string>/bin/zsh</string>
          <key>source</key>
          <string></string>
        </dict>
        <key>BundleIdentifier</key>
        <string>com.apple.RunShellScript</string>
        <key>CFBundleVersion</key>
        <string>2.0.3</string>
        <key>CanShowSelectedItemsWhenRun</key>
        <false/>
        <key>CanShowWhenRun</key>
        <false/>
        <key>Category</key>
        <array>
          <string>AMCategoryUtilities</string>
        </array>
        <key>Class Name</key>
        <string>RunShellScriptAction</string>
        <key>InputUUID</key>
        <string>7E2C59B2-4F8B-49A1-8E65-2C8E4B7F1101</string>
        <key>Keywords</key>
        <array>
          <string>Shell</string>
          <string>Script</string>
        </array>
        <key>OutputUUID</key>
        <string>7E2C59B2-4F8B-49A1-8E65-2C8E4B7F1102</string>
        <key>UUID</key>
        <string>7E2C59B2-4F8B-49A1-8E65-2C8E4B7F1103</string>
      </dict>
    </dict>
  </array>
  <key>connectors</key>
  <dict/>
  <key>workflowMetaData</key>
  <dict>
    <key>serviceApplicationBundleID</key>
    <string>com.apple.finder</string>
    <key>serviceApplicationPath</key>
    <string>/System/Library/CoreServices/Finder.app</string>
    <key>serviceInputTypeIdentifier</key>
    <string>com.apple.Automator.fileSystemObject.PDF</string>
    <key>serviceOutputTypeIdentifier</key>
    <string>com.apple.Automator.nothing</string>
    <key>serviceProcessesInput</key>
    <integer>0</integer>
    <key>workflowTypeIdentifier</key>
    <string>com.apple.Automator.servicesMenu</string>
  </dict>
</dict>
</plist>
`;
}

/**
 * Installs macOS Finder right-click Quick Actions under ~/Library/Services
 * so right-clicking PDFs in Finder exposes VaultPDF actions.
 */
export async function registerMacQuickActions(
  servicesDir: string = getMacServicesDir()
): Promise<void> {
  if (process.platform !== 'darwin' && servicesDir === getMacServicesDir()) {
    return;
  }

  await fs.mkdir(servicesDir, { recursive: true });
  const expectedFolders = new Set(
    WINDOWS_CONTEXT_MENU_ITEMS.map((item) => getMacWorkflowFolderName(item.label))
  );
  const existingEntries = await fs.readdir(servicesDir, { withFileTypes: true });
  for (const entry of existingEntries) {
    const isStaleVaultPdf =
      entry.name.startsWith('VaultPDF - ') &&
      entry.name.endsWith('.workflow') &&
      !expectedFolders.has(entry.name);
    const isLegacyNamed =
      entry.name.startsWith('FolioVault - ') && entry.name.endsWith('.workflow');
    if (isStaleVaultPdf || isLegacyNamed) {
      await fs.rm(path.join(servicesDir, entry.name), {
        recursive: true,
        force: true,
      });
    }
  }

  for (const item of WINDOWS_CONTEXT_MENU_ITEMS) {
    const wfDir = path.join(servicesDir, getMacWorkflowFolderName(item.label));
    const contentsDir = path.join(wfDir, 'Contents');
    await fs.mkdir(contentsDir, { recursive: true });
    await fs.writeFile(
      path.join(contentsDir, 'Info.plist'),
      buildMacWorkflowInfoPlist(item.label),
      'utf8'
    );
    await fs.writeFile(
      path.join(contentsDir, 'document.wflow'),
      buildMacWorkflowDocument(item.action),
      'utf8'
    );
  }
}

export async function unregisterMacQuickActions(
  servicesDir: string = getMacServicesDir()
): Promise<void> {
  for (const item of WINDOWS_CONTEXT_MENU_ITEMS) {
    const wfDir = path.join(servicesDir, getMacWorkflowFolderName(item.label));
    await fs.rm(wfDir, { recursive: true, force: true });
  }
}
