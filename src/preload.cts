import { contextBridge, ipcRenderer } from 'electron';

export interface DesktopLaunchFile {
  name: string;
  path: string;
  bytes: Uint8Array;
}

export interface DesktopLaunchPayload {
  action: string;
  route: string;
  files: DesktopLaunchFile[];
  errors: string[];
}

export interface HeadlessPdfToJpgJob {
  jobId: string;
  files: DesktopLaunchFile[];
  errors: string[];
}

export interface SaveDirectJpgPageInput {
  jobId: string;
  sourcePath: string;
  pageNumber: number;
  totalPages: number;
  bytes: Uint8Array;
}

export interface HeadlessFileResult {
  sourcePath: string;
  name: string;
  ok: boolean;
  pageCount: number;
  savedPaths: string[];
  error?: string;
}

export type DesktopUpdateState =
  | { status: 'idle' }
  | { status: 'checking' }
  | {
      status: 'available';
      version: string;
      platform: 'win32' | 'darwin';
      downloadUrl?: string;
      releaseUrl?: string;
    }
  | { status: 'downloading'; version: string; percent: number }
  | { status: 'downloaded'; version: string }
  | { status: 'not-available'; version: string }
  | { status: 'error'; message: string };

contextBridge.exposeInMainWorld('vaultPdfDesktop', {
  isElectron: true,
  platform: process.platform,
  getPendingLaunch: (): Promise<DesktopLaunchPayload | null> =>
    ipcRenderer.invoke('vaultpdf:get-pending-launch'),
  onLaunchAction: (
    callback: (payload: DesktopLaunchPayload) => void
  ): (() => void) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      payload: DesktopLaunchPayload
    ) => {
      callback(payload);
    };
    ipcRenderer.on('vaultpdf:launch-action', listener);
    return () => {
      ipcRenderer.removeListener('vaultpdf:launch-action', listener);
    };
  },
  getHeadlessPdfToJpgJob: (): Promise<HeadlessPdfToJpgJob | null> =>
    ipcRenderer.invoke('vaultpdf:get-headless-pdf-to-jpg-job'),
  saveDirectJpgPage: (
    input: SaveDirectJpgPageInput
  ): Promise<{ savedPath: string }> =>
    ipcRenderer.invoke('vaultpdf:save-direct-jpg-page', input),
  completeHeadlessPdfToJpg: (payload: {
    jobId: string;
    results: HeadlessFileResult[];
  }): Promise<void> =>
    ipcRenderer.invoke('vaultpdf:complete-headless-pdf-to-jpg', payload),
  registerContextMenu: (): Promise<{ ok: boolean; error?: string }> =>
    ipcRenderer.invoke('vaultpdf:register-context-menu'),
  unregisterContextMenu: (): Promise<{ ok: boolean; error?: string }> =>
    ipcRenderer.invoke('vaultpdf:unregister-context-menu'),
  getAppVersion: (): Promise<string> =>
    ipcRenderer.invoke('vaultpdf:get-app-version'),
  getUpdateStatus: (): Promise<DesktopUpdateState> =>
    ipcRenderer.invoke('vaultpdf:get-update-status'),
  checkForUpdates: (): Promise<DesktopUpdateState> =>
    ipcRenderer.invoke('vaultpdf:check-for-updates'),
  installUpdate: (): Promise<{ ok: boolean; error?: string }> =>
    ipcRenderer.invoke('vaultpdf:install-update'),
  openUpdateDownload: (): Promise<{ ok: boolean; error?: string }> =>
    ipcRenderer.invoke('vaultpdf:open-update-download'),
  onUpdateStatus: (
    callback: (status: DesktopUpdateState) => void
  ): (() => void) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      status: DesktopUpdateState
    ) => {
      callback(status);
    };
    ipcRenderer.on('vaultpdf:update-status', listener);
    return () => {
      ipcRenderer.removeListener('vaultpdf:update-status', listener);
    };
  },
});
