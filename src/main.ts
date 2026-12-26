import {
  app,
  BrowserWindow,
  ipcMain,
  net,
  Notification,
  protocol,
  shell,
} from 'electron';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  getRouteForAction,
  isDirectHeadlessAction,
  parseDesktopLaunchArgs,
  parseDesktopProtocolUrl,
  type DesktopToolId,
  type ParsedDesktopLaunch,
} from './cliArgs.js';
import {
  registerWindowsContextMenu,
  unregisterWindowsContextMenu,
} from './contextMenuRegistry.js';
import { writeDirectJpgFile } from './directJpgOutput.js';
import {
  readValidatedLocalPdf,
  type LocalPdfPayload,
} from './fileSecurity.js';
import {
  registerMacQuickActions,
  unregisterMacQuickActions,
} from './macQuickActions.js';
import { createDesktopUpdater } from './updater.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface DesktopLaunchPayload {
  action: string;
  route: string;
  files: LocalPdfPayload[];
  errors: string[];
}

export interface HeadlessFileResult {
  sourcePath: string;
  name: string;
  ok: boolean;
  pageCount: number;
  savedPaths: string[];
  error?: string;
}

interface ActiveHeadlessJob {
  jobId: string;
  files: LocalPdfPayload[];
  errors: string[];
  allowedSourcePaths: Set<string>;
  resolveDone: (results: HeadlessFileResult[]) => void;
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
let desktopUpdater: ReturnType<typeof createDesktopUpdater> | null = null;
let pendingLaunch: DesktopLaunchPayload | null = null;
let pendingColdProtocolLaunch: ParsedDesktopLaunch | null = null;
const queuedMacFiles: string[] = [];

function getDesktopUpdater(): ReturnType<typeof createDesktopUpdater> {
  if (!desktopUpdater) {
    desktopUpdater = createDesktopUpdater({
      currentVersion: app.getVersion(),
      isPackaged: app.isPackaged,
      platform: process.platform,
      getMainWindow: () => mainWindow,
      openExternal: (url) => shell.openExternal(url),
      notifyReady: (version) => {
        if (Notification.isSupported()) {
          new Notification({
            title: 'VaultPDF Update Available',
            body:
              process.platform === 'win32'
                ? `Version ${version} has been downloaded and is ready to install.`
                : `Version ${version} is ready to download from GitHub Releases.`,
            silent: true,
          }).show();
        }
      },
    });
  }
  return desktopUpdater;
}

let activeHeadlessJobs = 0;
let pendingHeadlessQuit = false;
let headlessQueue: Promise<void> = Promise.resolve();
let currentHeadlessJob: ActiveHeadlessJob | null = null;

function resolveFrontendDistDir(): string {
  const packagedDist = path.join(process.resourcesPath, 'frontend-dist');
  if (fs.existsSync(path.join(packagedDist, 'index.html'))) {
    return packagedDist;
  }
  return path.resolve(__dirname, '../../frontend/dist');
}

function getAllowedAppOrigin(): string {
  const custom = (
    process.env.VAULTPDF_APP_URL ?? process.env.FOLIOVAULT_APP_URL
  )?.trim();
  if (custom) {
    return new URL(custom).origin;
  }
  return 'app://vaultpdf';
}

function buildFrontendEntryUrl(searchParams?: Record<string, string>): string {
  const custom = (
    process.env.VAULTPDF_APP_URL ?? process.env.FOLIOVAULT_APP_URL
  )?.trim();
  const base = custom || 'app://vaultpdf/';
  if (!searchParams) return base;
  const parsed = new URL(base);
  for (const [k, v] of Object.entries(searchParams)) {
    parsed.searchParams.set(k, v);
  }
  return parsed.toString();
}

function showDesktopNotification(title: string, body: string): void {
  if (!Notification.isSupported()) return;
  new Notification({ title, body }).show();
}

async function buildPayload(
  action: DesktopToolId,
  filePaths: string[]
): Promise<DesktopLaunchPayload | null> {
  if (filePaths.length === 0 && action === 'viewer') {
    return null;
  }

  const files: LocalPdfPayload[] = [];
  const errors: string[] = [];

  for (const filePath of filePaths) {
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
    action,
    route: getRouteForAction(action),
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
    mainWindow.webContents.send('vaultpdf:launch-action', payload);
  } else if (app.isReady()) {
    void createMainWindow();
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

function attachWindowNavigationSecurity(win: BrowserWindow): void {
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, targetUrl) => {
    const allowedOrigin = getAllowedAppOrigin();
    try {
      if (new URL(targetUrl).origin !== allowedOrigin) {
        event.preventDefault();
      }
    } catch {
      event.preventDefault();
    }
  });
}

function notifyHeadlessSummary(
  results: HeadlessFileResult[],
  readErrors: string[]
): void {
  const succeeded = results.filter((r) => r.ok);
  const failed = results.filter((r) => !r.ok);
  const totalSaved = succeeded.reduce((sum, r) => sum + r.savedPaths.length, 0);

  if (succeeded.length === 1 && failed.length === 0 && readErrors.length === 0) {
    const only = succeeded[0];
    const folder = path.basename(path.dirname(only.sourcePath)) || 'folder';
    showDesktopNotification(
      'VaultPDF — PDF Converted to JPG',
      `Saved ${only.savedPaths.length} JPG file${only.savedPaths.length === 1 ? '' : 's'} for "${only.name}" in ${folder}.`
    );
    return;
  }

  if (succeeded.length > 0 && failed.length === 0 && readErrors.length === 0) {
    showDesktopNotification(
      'VaultPDF — PDFs Converted to JPG',
      `Converted ${succeeded.length} PDFs into ${totalSaved} JPG files.`
    );
    return;
  }

  const firstFailure =
    failed[0]?.error ?? readErrors[0] ?? 'JPG conversion failed.';
  if (succeeded.length > 0) {
    showDesktopNotification(
      'VaultPDF — PDF to JPG Completed with Warnings',
      `Saved ${totalSaved} JPG file${totalSaved === 1 ? '' : 's'}. Error: ${firstFailure}`
    );
  } else {
    showDesktopNotification('VaultPDF — PDF to JPG Failed', firstFailure);
  }
}

function scheduleHeadlessQuitIfIdle(): void {
  if (mainWindow || activeHeadlessJobs > 0 || pendingHeadlessQuit) {
    return;
  }
  pendingHeadlessQuit = true;
  setTimeout(() => {
    pendingHeadlessQuit = false;
    if (!mainWindow && activeHeadlessJobs === 0) {
      app.quit();
    }
  }, 500);
}

async function executeHeadlessPdfToJpg(
  filePaths: string[],
  quitWhenIdleIfNoWindow: boolean
): Promise<void> {
  const files: LocalPdfPayload[] = [];
  const readErrors: string[] = [];

  for (const filePath of filePaths) {
    try {
      files.push(await readValidatedLocalPdf(filePath));
    } catch (err) {
      readErrors.push(
        err instanceof Error ? err.message : `Failed to read ${filePath}`
      );
    }
  }

  if (files.length === 0) {
    notifyHeadlessSummary([], readErrors);
    return;
  }

  const distDir = resolveFrontendDistDir();
  const hasFrontend =
    Boolean(
      (process.env.VAULTPDF_APP_URL ?? process.env.FOLIOVAULT_APP_URL)?.trim()
    ) ||
    fs.existsSync(path.join(distDir, 'index.html'));

  if (!hasFrontend) {
    showDesktopNotification(
      'VaultPDF — PDF to JPG Failed',
      'Frontend bundle is not built.'
    );
    return;
  }

  const jobId = crypto.randomUUID();
  const workerWin = new BrowserWindow({
    show: false,
    width: 800,
    height: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
  });

  attachWindowNavigationSecurity(workerWin);

  let results: HeadlessFileResult[] = [];
  try {
    let settled = false;

    results = await new Promise<HeadlessFileResult[]>((resolve) => {
      const finish = (outcome: HeadlessFileResult[]) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutHandle);
        currentHeadlessJob = null;
        resolve(outcome);
      };

      const timeoutHandle = setTimeout(() => {
        finish([
          {
            sourcePath: files[0].path,
            name: files[0].name,
            ok: false,
            pageCount: 0,
            savedPaths: [],
            error: 'Timed out while converting PDF to JPG.',
          },
        ]);
      }, 5 * 60 * 1000);

      currentHeadlessJob = {
        jobId,
        files,
        errors: readErrors,
        allowedSourcePaths: new Set(files.map((f) => path.resolve(f.path))),
        resolveDone: finish,
      };

      workerWin.webContents.on('did-fail-load', (_event, _code, desc) => {
        finish([
          {
            sourcePath: files[0].path,
            name: files[0].name,
            ok: false,
            pageCount: 0,
            savedPaths: [],
            error: `Background converter failed to load (${desc}).`,
          },
        ]);
      });

      workerWin.on('closed', () => {
        if (!settled) {
          finish([
            {
              sourcePath: files[0].path,
              name: files[0].name,
              ok: false,
              pageCount: 0,
              savedPaths: [],
              error: 'Background converter closed unexpectedly.',
            },
          ]);
        }
      });

      void workerWin.loadURL(
        buildFrontendEntryUrl({ desktopHeadless: 'pdf-to-jpg' })
      );
    });
  } finally {
    if (!workerWin.isDestroyed()) {
      workerWin.destroy();
    }
    for (const item of files) {
      item.bytes.fill(0);
    }
  }

  notifyHeadlessSummary(results, readErrors);

  if (quitWhenIdleIfNoWindow) {
    scheduleHeadlessQuitIfIdle();
  }
}

function runHeadlessPdfToJpg(
  filePaths: string[],
  quitWhenIdleIfNoWindow: boolean
): Promise<void> {
  activeHeadlessJobs += 1;
  headlessQueue = headlessQueue
    .then(() => executeHeadlessPdfToJpg(filePaths, quitWhenIdleIfNoWindow))
    .catch((err) => {
      showDesktopNotification(
        'VaultPDF — PDF to JPG Failed',
        err instanceof Error ? err.message : 'JPG conversion failed.'
      );
    })
    .finally(() => {
      activeHeadlessJobs = Math.max(0, activeHeadlessJobs - 1);
      if (quitWhenIdleIfNoWindow) {
        scheduleHeadlessQuitIfIdle();
      }
    });
  return headlessQueue;
}

async function createMainWindow(): Promise<void> {
  const distDir = resolveFrontendDistDir();

  if (process.platform === 'darwin') {
    void app.dock?.show();
  }

  const windowIconPath = path.resolve(__dirname, '../build/icon.png');

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 960,
    minHeight: 640,
    title: 'VaultPDF — Privacy-First PDF Editor',
    ...(fs.existsSync(windowIconPath) ? { icon: windowIconPath } : {}),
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
  attachWindowNavigationSecurity(mainWindow);

  const devOrCustomUrl = (
    process.env.VAULTPDF_APP_URL ?? process.env.FOLIOVAULT_APP_URL
  )?.trim();
  if (devOrCustomUrl) {
    await mainWindow.loadURL(devOrCustomUrl);
  } else if (fs.existsSync(path.join(distDir, 'index.html'))) {
    await mainWindow.loadURL('app://vaultpdf/');
  } else {
    await mainWindow.loadURL(
      `data:text/html;charset=utf-8,${encodeURIComponent(
        '<h2>VaultPDF Desktop</h2><p>Build the frontend first (<code>npm --prefix frontend run build</code>) or set <code>VAULTPDF_APP_URL=http://localhost:5173</code>.</p>'
      )}`
    );
  }

  const updater = getDesktopUpdater();

  mainWindow.webContents.once('did-finish-load', () => {
    void updater.checkForUpdates({ silentError: true });
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

async function registerOsIntegration(): Promise<void> {
  if (process.platform === 'win32') {
    await registerWindowsContextMenu(process.execPath);
  } else if (process.platform === 'darwin') {
    await registerMacQuickActions();
  }
}

async function unregisterOsIntegration(): Promise<void> {
  if (process.platform === 'win32') {
    await unregisterWindowsContextMenu();
  } else if (process.platform === 'darwin') {
    await unregisterMacQuickActions();
  }
}

// Handle CLI registry helpers directly when invoked without launching GUI
if (process.argv.includes('--register-context-menu')) {
  registerOsIntegration()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
} else if (process.argv.includes('--unregister-context-menu')) {
  unregisterOsIntegration()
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
    // macOS: handle double-click / Finder "Open With" PDF events
    app.on('open-file', (event, filePath) => {
      event.preventDefault();
      if (!filePath.toLowerCase().endsWith('.pdf')) return;
      if (!app.isReady()) {
        queuedMacFiles.push(filePath);
        return;
      }
      void buildPayload('viewer', [filePath]).then((payload) => {
        dispatchLaunchPayload(payload);
      });
    });

    // macOS: handle vaultpdf://open?action=...&file=... from Finder Quick Actions
    app.on('open-url', (event, rawUrl) => {
      event.preventDefault();
      const parsed = parseDesktopProtocolUrl(rawUrl);
      if (!parsed) return;
      if (!app.isReady()) {
        pendingColdProtocolLaunch = parsed;
        if (
          process.platform === 'darwin' &&
          isDirectHeadlessAction(parsed.action) &&
          parsed.filePaths.length > 0
        ) {
          app.dock?.hide();
        }
        return;
      }
      if (isDirectHeadlessAction(parsed.action) && parsed.filePaths.length > 0) {
        void runHeadlessPdfToJpg(parsed.filePaths, !mainWindow);
        return;
      }
      void buildPayload(parsed.action, parsed.filePaths).then((payload) => {
        dispatchLaunchPayload(payload);
      });
    });

    app.on('second-instance', (_event, commandLine) => {
      const parsed = parseDesktopLaunchArgs(commandLine);
      if (isDirectHeadlessAction(parsed.action) && parsed.filePaths.length > 0) {
        void runHeadlessPdfToJpg(parsed.filePaths, !mainWindow);
        return;
      }
      void buildPayload(parsed.action, parsed.filePaths).then((payload) => {
        dispatchLaunchPayload(payload);
      });
    });

    app.whenReady().then(async () => {
      if (process.platform === 'win32') {
        app.setAppUserModelId('com.vaultpdf.desktop');
      }
      app.setAsDefaultProtocolClient('vaultpdf');
      registerLocalFrontendProtocol(resolveFrontendDistDir());

      // Register Windows context menu or macOS Finder Quick Actions when packaged
      if (app.isPackaged) {
        registerOsIntegration().catch(() => {});
      }

      ipcMain.handle('vaultpdf:get-pending-launch', () => {
        const current = pendingLaunch;
        pendingLaunch = null;
        return current;
      });

      ipcMain.handle('vaultpdf:get-headless-pdf-to-jpg-job', () => {
        if (!currentHeadlessJob) return null;
        return {
          jobId: currentHeadlessJob.jobId,
          files: currentHeadlessJob.files,
          errors: currentHeadlessJob.errors,
        };
      });

      ipcMain.handle(
        'vaultpdf:save-direct-jpg-page',
        async (
          _event,
          input: {
            jobId: string;
            sourcePath: string;
            pageNumber: number;
            totalPages: number;
            bytes: Uint8Array;
          }
        ) => {
          if (!currentHeadlessJob || input.jobId !== currentHeadlessJob.jobId) {
            throw new Error('Unauthorized or expired JPG export job.');
          }
          const resolvedSource = path.resolve(input.sourcePath);
          if (!currentHeadlessJob.allowedSourcePaths.has(resolvedSource)) {
            throw new Error('Source PDF path is not part of active conversion job.');
          }
          const savedPath = await writeDirectJpgFile(
            resolvedSource,
            input.pageNumber,
            input.totalPages,
            new Uint8Array(input.bytes)
          );
          return { savedPath };
        }
      );

      ipcMain.handle(
        'vaultpdf:complete-headless-pdf-to-jpg',
        (
          _event,
          payload: { jobId: string; results: HeadlessFileResult[] }
        ) => {
          if (currentHeadlessJob && payload.jobId === currentHeadlessJob.jobId) {
            currentHeadlessJob.resolveDone(payload.results);
          }
        }
      );

      ipcMain.handle('vaultpdf:register-context-menu', async () => {
        try {
          await registerOsIntegration();
          return { ok: true };
        } catch (err) {
          return {
            ok: false,
            error: err instanceof Error ? err.message : 'Registration failed',
          };
        }
      });

      ipcMain.handle('vaultpdf:unregister-context-menu', async () => {
        try {
          await unregisterOsIntegration();
          return { ok: true };
        } catch (err) {
          return {
            ok: false,
            error: err instanceof Error ? err.message : 'Unregistration failed',
          };
        }
      });

      ipcMain.handle('vaultpdf:get-app-version', () => app.getVersion());

      ipcMain.handle('vaultpdf:get-update-status', () => {
        return getDesktopUpdater().getStatus();
      });

      ipcMain.handle('vaultpdf:check-for-updates', async () => {
        return getDesktopUpdater().checkForUpdates();
      });

      ipcMain.handle('vaultpdf:install-update', async () => {
        return getDesktopUpdater().installUpdate();
      });

      ipcMain.handle('vaultpdf:open-update-download', async () => {
        return getDesktopUpdater().openUpdateDownload();
      });

      if (pendingColdProtocolLaunch) {
        const coldUrl = pendingColdProtocolLaunch;
        pendingColdProtocolLaunch = null;
        if (isDirectHeadlessAction(coldUrl.action) && coldUrl.filePaths.length > 0) {
          void runHeadlessPdfToJpg(coldUrl.filePaths, true);
          return;
        }
        pendingLaunch = await buildPayload(coldUrl.action, coldUrl.filePaths);
      } else {
        const cliParsed = parseDesktopLaunchArgs(process.argv);
        if (isDirectHeadlessAction(cliParsed.action) && cliParsed.filePaths.length > 0) {
          if (process.platform === 'darwin') {
            app.dock?.hide();
          }
          void runHeadlessPdfToJpg(cliParsed.filePaths, true);
          return;
        }

        if (queuedMacFiles.length > 0) {
          const action = queuedMacFiles.length > 1 ? 'merge' : 'viewer';
          pendingLaunch = await buildPayload(action, queuedMacFiles.splice(0));
        } else if (!pendingLaunch) {
          pendingLaunch = await buildPayload(cliParsed.action, cliParsed.filePaths);
        }
      }

      await createMainWindow();
    });

    app.on('window-all-closed', () => {
      if (
        process.platform !== 'darwin' &&
        activeHeadlessJobs === 0 &&
        !pendingHeadlessQuit
      ) {
        app.quit();
      }
    });

    app.on('activate', () => {
      if (
        BrowserWindow.getAllWindows().length === 0 &&
        activeHeadlessJobs === 0 &&
        !pendingHeadlessQuit
      ) {
        void createMainWindow();
      }
    });
  }
}
