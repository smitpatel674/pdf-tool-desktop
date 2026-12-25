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
  registerWindowsContextMenu: (): Promise<{ ok: boolean; error?: string }> =>
    ipcRenderer.invoke('foliovault:register-context-menu'),
  unregisterWindowsContextMenu: (): Promise<{ ok: boolean; error?: string }> =>
    ipcRenderer.invoke('foliovault:unregister-context-menu'),
});
