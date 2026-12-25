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

contextBridge.exposeInMainWorld('folioVaultDesktop', {
  isElectron: true,
  platform: process.platform,
  getPendingLaunch: (): Promise<DesktopLaunchPayload | null> =>
    ipcRenderer.invoke('foliovault:get-pending-launch'),
  onLaunchAction: (
    callback: (payload: DesktopLaunchPayload) => void
  ): (() => void) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      payload: DesktopLaunchPayload
    ) => {
      callback(payload);
    };
    ipcRenderer.on('foliovault:launch-action', listener);
    return () => {
      ipcRenderer.removeListener('foliovault:launch-action', listener);
    };
  },
  getHeadlessPdfToJpgJob: (): Promise<HeadlessPdfToJpgJob | null> =>
    ipcRenderer.invoke('foliovault:get-headless-pdf-to-jpg-job'),
  saveDirectJpgPage: (
    input: SaveDirectJpgPageInput
  ): Promise<{ savedPath: string }> =>
    ipcRenderer.invoke('foliovault:save-direct-jpg-page', input),
  completeHeadlessPdfToJpg: (payload: {
    jobId: string;
    results: HeadlessFileResult[];
  }): Promise<void> =>
    ipcRenderer.invoke('foliovault:complete-headless-pdf-to-jpg', payload),
  registerContextMenu: (): Promise<{ ok: boolean; error?: string }> =>
    ipcRenderer.invoke('foliovault:register-context-menu'),
  unregisterContextMenu: (): Promise<{ ok: boolean; error?: string }> =>
    ipcRenderer.invoke('foliovault:unregister-context-menu'),
});
