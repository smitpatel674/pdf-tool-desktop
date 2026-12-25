import { app, BrowserWindow, ipcMain, net, protocol } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { getRouteForAction, parseDesktopLaunchArgs } from './cliArgs.js';
import {
  registerWindowsContextMenu,
  unregisterWindowsContextMenu,
} from './contextMenuRegistry.js';
import {
  readValidatedLocalPdf,
  type LocalPdfPayload,
} from './fileSecurity.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface DesktopLaunchPayload {
  action: string;
  route: string;
  files: LocalPdfPayload[];
  errors: string[];
}

// Register custom secure scheme before app.ready so BrowserRouter & Web Workers work offline.
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
    },
  },
]);

let mainWindow: BrowserWindow | null = null;
let pendingLaunch: DesktopLaunchPayload | null = null;

function resolveFrontendDistDir(): string {
  const packagedDist = path.join(process.resourcesPath, 'frontend-dist');
  if (fs.existsSync(path.join(packagedDist, 'index.html'))) {
    return packagedDist;
  }
  return path.resolve(__dirname, '../../frontend/dist');
}

async function buildPayloadFromArgv(
  argv: string[]
): Promise<DesktopLaunchPayload | null> {
  const parsed = parseDesktopLaunchArgs(argv);
  if (parsed.filePaths.length === 0 && parsed.action === 'viewer') {
    return null;
  }

  const files: LocalPdfPayload[] = [];
  const errors: string[] = [];

  for (const filePath of parsed.filePaths) {
    try {
      const payload = await readValidatedLocalPdf(filePath);
      files.push(payload);
    } catch (err) {
      errors.push(
        err instanceof Error ? err.message : `Failed to read ${filePath}`
      );
    }
  }

  return {
    action: parsed.action,
    route: getRouteForAction(parsed.action),
    files,
    errors,
  };
}

function dispatchLaunchPayload(payload: DesktopLaunchPayload | null): void {
  if (!payload) return;
  pendingLaunch = payload;
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
    mainWindow.webContents.send('foliovault:launch-action', payload);
  }
}

function registerLocalFrontendProtocol(distDir: string): void {
  protocol.handle('app', async (request) => {
    const url = new URL(request.url);
    let relPath = decodeURIComponent(url.pathname);
    if (relPath === '/' || relPath === '') {
      relPath = '/index.html';
    }

    const candidate = path.resolve(distDir, `.${relPath}`);
    const safeInsideDist =
      candidate === distDir || candidate.startsWith(distDir + path.sep);

    const targetPath =
      safeInsideDist &&
      fs.existsSync(candidate) &&
      fs.statSync(candidate).isFile()
        ? candidate
        : path.join(distDir, 'index.html');

    return net.fetch(pathToFileURL(targetPath).toString());
  });
}

async function createMainWindow(): Promise<void> {
  const distDir = resolveFrontendDistDir();

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 960,
    minHeight: 640,
    title: 'FolioVault — Privacy-First PDF Editor',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
  });

  // Security: prevent opening arbitrary external popups or navigating away from app
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    const allowedOrigin = process.env.FOLIOVAULT_APP_URL
      ? new URL(process.env.FOLIOVAULT_APP_URL).origin
      : 'app://foliovault';
    try {
      if (new URL(targetUrl).origin !== allowedOrigin) {
        event.preventDefault();
      }
    } catch {
      event.preventDefault();
    }
  });

  const devOrCustomUrl = process.env.FOLIOVAULT_APP_URL?.trim();
  if (devOrCustomUrl) {
    await mainWindow.loadURL(devOrCustomUrl);
  } else if (fs.existsSync(path.join(distDir, 'index.html'))) {
    await mainWindow.loadURL('app://foliovault/');
  } else {
    await mainWindow.loadURL(
      `data:text/html;charset=utf-8,${encodeURIComponent(
        '<h2>FolioVault Desktop</h2><p>Build the frontend first (<code>npm --prefix frontend run build</code>) or set <code>FOLIOVAULT_APP_URL=http://localhost:5173</code>.</p>'
      )}`
    );
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Handle CLI registry helpers directly when invoked without launching GUI
if (process.argv.includes('--register-context-menu')) {
  registerWindowsContextMenu(process.execPath)
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
} else if (process.argv.includes('--unregister-context-menu')) {
  unregisterWindowsContextMenu()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
} else {
  const gotLock = app.requestSingleInstanceLock();
  if (!gotLock) {
    app.quit();
  } else {
    app.on('second-instance', (_event, commandLine) => {
      void buildPayloadFromArgv(commandLine).then((payload) => {
        dispatchLaunchPayload(payload);
      });
    });

    app.whenReady().then(async () => {
      registerLocalFrontendProtocol(resolveFrontendDistDir());

      // Ensure Windows Explorer context-menu commands exist when running packaged on Windows
      if (process.platform === 'win32' && app.isPackaged) {
        registerWindowsContextMenu(process.execPath).catch(() => {});
      }

      ipcMain.handle('foliovault:get-pending-launch', () => {
        const current = pendingLaunch;
        pendingLaunch = null;
        return current;
      });

      ipcMain.handle('foliovault:register-context-menu', async () => {
        try {
          await registerWindowsContextMenu(process.execPath);
          return { ok: true };
        } catch (err) {
          return {
            ok: false,
            error: err instanceof Error ? err.message : 'Registration failed',
          };
        }
      });

      ipcMain.handle('foliovault:unregister-context-menu', async () => {
        try {
          await unregisterWindowsContextMenu();
          return { ok: true };
        } catch (err) {
          return {
            ok: false,
            error: err instanceof Error ? err.message : 'Unregistration failed',
          };
        }
      });

      pendingLaunch = await buildPayloadFromArgv(process.argv);
      await createMainWindow();
    });

    app.on('window-all-closed', () => {
      if (process.platform !== 'darwin') {
        app.quit();
      }
    });

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        void createMainWindow();
      }
    });
  }
}
