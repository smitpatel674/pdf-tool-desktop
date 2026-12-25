# FolioVault — Desktop Wrapper (`desktop/`)

An Electron wrapper around the existing **FolioVault** React web app (`../frontend`) that adds **Windows Explorer right-click context-menu integration** while keeping **100% local PDF processing** (never uploading files to Vercel or any server).

## Architecture

1. **Windows Explorer Right-Click** → Launches `FolioVault.exe --action=<operation> "<selected-file.pdf>"` (or forwards to the already-open window via `app.requestSingleInstanceLock()`).
2. **Electron Main Process (`src/main.ts`)** → Validates the local `.pdf` path (`fileSecurity.ts`), reads bytes locally from disk (`fs.readFile`), and serves the built `frontend/dist` offline via the secure `app://foliovault` protocol (or `FOLIOVAULT_APP_URL` in dev).
3. **Context-Isolated Preload (`src/preload.cts`)** → Exposes `window.folioVaultDesktop` safely (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`).
4. **React App (`DesktopLaunchListener`)** → Receives the in-memory `Uint8Array` PDF buffer, inspects metadata locally, populates `stagedFiles` in memory, and navigates straight to the chosen tool (`/edit`, `/merge`, `/split`, `/compress`, etc.).

## Windows Context-Menu Commands Registered (`HKCU`, No Admin Required)

Right-clicking any `.pdf` file in Windows Explorer shows **FolioVault PDF Tools** with:
- Edit PDF (`--action=edit`)
- Merge PDF (`--action=merge`)
- Split PDF (`--action=split`)
- Compress PDF (`--action=compress`)
- Organize PDF (`--action=organize`)
- Rotate PDF (`--action=rotate`)
- PDF to JPG (`--action=pdf-to-jpg`) — converts directly to `.jpg` next to the PDF without opening the app window
- Add Watermark (`--action=watermark`)
- Add Page Numbers (`--action=page-numbers`)
- Protect PDF (`--action=protect`)
- Remove PDF Password (`--action=unlock`)
- Open in PDF Viewer (`--action=viewer`)

These are registered automatically by:
- The NSIS Windows installer ([`build/windows-context-menu.nsh`](build/windows-context-menu.nsh)), and
- Packaged Windows startup ([`src/contextMenuRegistry.ts`](src/contextMenuRegistry.ts)), or manually via [`scripts/register-context-menu.ps1`](scripts/register-context-menu.ps1).

## Commands

```bash
# Install Electron dependencies
npm install

# Run unit tests (CLI parsing, Windows registry specs, local file validation)
npm test

# Typecheck and build desktop main + preload
npm run build

# Run desktop wrapper against built ../frontend/dist
npm run dev

# Build Windows NSIS installer (.exe) with Explorer context-menu registration
npm run dist:win

# Build macOS Universal DMG (.dmg) on macOS
npm run dist:mac

# Install/Remove macOS Finder Quick Actions locally during dev
./scripts/install-mac-quick-actions.sh
./scripts/unregister-mac-quick-actions.sh
```

## Publishing Windows `.exe` & macOS `.dmg` Releases (GitHub Actions)

GitHub Actions automatically builds both installers using [`.github/workflows/build-windows.yml`](.github/workflows/build-windows.yml):

1. Open **`pdf-tool-desktop`** on GitHub → **Actions** → **Build Desktop Installers (Windows .exe & macOS .dmg)**.
2. Click **Run workflow** (or push a tag like `git tag v1.0.0 && git push origin v1.0.0`).
3. GitHub Actions checks out `pdf-tool-frontend` + `pdf-tool-desktop`, builds `frontend/dist`, packages `FolioVault-Setup-1.0.0.exe` (Windows) and `FolioVault-Mac-1.0.0.dmg` (macOS Universal), and publishes both to **Releases**.
