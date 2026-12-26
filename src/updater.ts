import type { BrowserWindow } from 'electron';

export const GITHUB_REPO_OWNER = 'smitpatel674';
export const GITHUB_REPO_NAME = 'pdf-tool-desktop';
export const GITHUB_RELEASES_API_URL = `https://api.github.com/repos/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}/releases/latest`;
export const GITHUB_ALLOWED_PREFIX = `https://github.com/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}/`;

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

export interface MacReleaseUpdateInfo {
  version: string;
  downloadUrl: string;
  releaseUrl: string;
}

interface GitHubReleaseAsset {
  name?: unknown;
  browser_download_url?: unknown;
}

interface GitHubLatestReleaseResponse {
  tag_name?: unknown;
  html_url?: unknown;
  draft?: unknown;
  prerelease?: unknown;
  assets?: unknown;
}

/**
 * Parses a semver-like version string (e.g. "v1.2.3" or "1.2.3-beta") into numeric [major, minor, patch].
 */
export function normalizeSemver(raw: string): [number, number, number] | null {
  const cleaned = raw.trim().replace(/^v/i, '').split('-')[0].split('+')[0];
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(cleaned);
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

/**
 * Compares two semver version strings. Returns 1 if a > b, -1 if a < b, 0 if equal or invalid.
 */
export function compareSemver(a: string, b: string): number {
  const pa = normalizeSemver(a);
  const pb = normalizeSemver(b);
  if (!pa || !pb) return 0;
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] > pb[i]) return 1;
    if (pa[i] < pb[i]) return -1;
  }
  return 0;
}

/**
 * Validates that a release URL points strictly to this project's GitHub repository.
 */
export function isTrustedReleaseUrl(url: string): boolean {
  return url.startsWith(GITHUB_ALLOWED_PREFIX);
}

/**
 * Inspects a GitHub Releases API payload and returns a macOS .dmg download target
 * only when the remote release tag is strictly newer than currentVersion.
 */
export function selectMacDmgAsset(
  releaseJson: unknown,
  currentVersion: string
): MacReleaseUpdateInfo | null {
  if (!releaseJson || typeof releaseJson !== 'object') return null;
  const data = releaseJson as GitHubLatestReleaseResponse;
  if (data.draft === true || data.prerelease === true) return null;
  if (typeof data.tag_name !== 'string') return null;

  const remoteVersion = data.tag_name.trim().replace(/^v/i, '');
  if (compareSemver(remoteVersion, currentVersion) <= 0) {
    return null;
  }

  const assets = Array.isArray(data.assets) ? (data.assets as GitHubReleaseAsset[]) : [];
  const dmgAsset = assets.find(
    (asset) =>
      typeof asset?.name === 'string' &&
      asset.name.toLowerCase().endsWith('.dmg') &&
      typeof asset.browser_download_url === 'string' &&
      isTrustedReleaseUrl(asset.browser_download_url)
  );

  if (!dmgAsset || typeof dmgAsset.browser_download_url !== 'string') {
    return null;
  }

  const releaseUrl =
    typeof data.html_url === 'string' && isTrustedReleaseUrl(data.html_url)
      ? data.html_url
      : `${GITHUB_ALLOWED_PREFIX}releases/latest`;

  return {
    version: remoteVersion,
    downloadUrl: dmgAsset.browser_download_url,
    releaseUrl,
  };
}

interface ElectronAutoUpdaterLike {
  autoDownload: boolean;
  autoInstallOnAppQuit: boolean;
  on: (event: string, listener: (...args: any[]) => void) => void;
  checkForUpdates: () => Promise<unknown>;
  quitAndInstall: (isSilent?: boolean, isForceRunAfter?: boolean) => void;
}

export interface DesktopUpdaterController {
  getStatus: () => DesktopUpdateState;
  checkForUpdates: (options?: { silentError?: boolean }) => Promise<DesktopUpdateState>;
  installUpdate: () => Promise<{ ok: boolean; error?: string }>;
  openUpdateDownload: () => Promise<{ ok: boolean; error?: string }>;
}

export interface CreateDesktopUpdaterOptions {
  currentVersion: string;
  isPackaged: boolean;
  platform: NodeJS.Platform;
  getMainWindow: () => BrowserWindow | null;
  openExternal: (url: string) => Promise<void>;
  notifyReady?: (version: string) => void;
}

export function createDesktopUpdater(
  options: CreateDesktopUpdaterOptions
): DesktopUpdaterController {
  let state: DesktopUpdateState = { status: 'idle' };
  let winAutoUpdater: ElectronAutoUpdaterLike | null = null;
  let winListenerAttached = false;
  let checkingPromise: Promise<DesktopUpdateState> | null = null;
  let pendingTargetVersion = options.currentVersion;

  const setState = (next: DesktopUpdateState) => {
    state = next;
    const win = options.getMainWindow();
    if (win && !win.isDestroyed()) {
      win.webContents.send('vaultpdf:update-status', next);
    }
  };

  async function ensureWinAutoUpdater(): Promise<ElectronAutoUpdaterLike | null> {
    if (options.platform !== 'win32' || !options.isPackaged) {
      return null;
    }
    if (winAutoUpdater) return winAutoUpdater;

    const mod = (await import('electron-updater')) as {
      autoUpdater?: ElectronAutoUpdaterLike;
      default?: { autoUpdater?: ElectronAutoUpdaterLike };
    };
    const instance = mod.autoUpdater ?? mod.default?.autoUpdater ?? null;
    if (!instance) return null;

    instance.autoDownload = true;
    instance.autoInstallOnAppQuit = true;

    if (!winListenerAttached) {
      winListenerAttached = true;
      instance.on('checking-for-update', () => {
        setState({ status: 'checking' });
      });
      instance.on('update-available', (info: { version?: string }) => {
        pendingTargetVersion = info?.version || options.currentVersion;
        setState({
          status: 'available',
          version: pendingTargetVersion,
          platform: 'win32',
        });
      });
      instance.on('download-progress', (progress: { percent?: number }) => {
        setState({
          status: 'downloading',
          version: pendingTargetVersion,
          percent: Math.max(0, Math.min(100, Math.round(progress?.percent ?? 0))),
        });
      });
      instance.on('update-downloaded', (info: { version?: string }) => {
        const version = info?.version || pendingTargetVersion;
        setState({ status: 'downloaded', version });
        options.notifyReady?.(version);
      });
      instance.on('update-not-available', () => {
        setState({ status: 'not-available', version: options.currentVersion });
      });
      instance.on('error', (err: Error) => {
        setState({
          status: 'error',
          message: err?.message || 'Update check failed.',
        });
      });
    }

    winAutoUpdater = instance;
    return instance;
  }

  async function checkForUpdates(checkOpts?: {
    silentError?: boolean;
  }): Promise<DesktopUpdateState> {
    if (!options.isPackaged) {
      setState({ status: 'not-available', version: options.currentVersion });
      return state;
    }

    if (
      state.status === 'downloaded' ||
      (options.platform === 'darwin' && state.status === 'available')
    ) {
      return state;
    }

    if (checkingPromise) {
      return checkingPromise;
    }

    checkingPromise = (async () => {
      try {
        if (options.platform === 'win32') {
          const updater = await ensureWinAutoUpdater();
          if (!updater) {
            return state;
          }
          setState({ status: 'checking' });
          await updater.checkForUpdates();
          return state;
        }

        if (options.platform === 'darwin') {
          // Unsigned macOS .app/.dmg builds cannot self-replace via Squirrel.Mac;
          // inspect GitHub Releases API directly and surface a 1-click DMG download banner.
          setState({ status: 'checking' });
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 10_000);
          try {
            const response = await fetch(GITHUB_RELEASES_API_URL, {
              headers: {
                Accept: 'application/vnd.github+json',
                'User-Agent': `VaultPDF-Desktop/${options.currentVersion}`,
              },
              signal: controller.signal,
            });
            if (!response.ok) {
              throw new Error(`Release lookup returned HTTP ${response.status}`);
            }
            const json: unknown = await response.json();
            const match = selectMacDmgAsset(json, options.currentVersion);
            if (match) {
              setState({
                status: 'available',
                platform: 'darwin',
                version: match.version,
                downloadUrl: match.downloadUrl,
                releaseUrl: match.releaseUrl,
              });
              options.notifyReady?.(match.version);
            } else {
              setState({ status: 'not-available', version: options.currentVersion });
            }
          } finally {
            clearTimeout(timer);
          }
          return state;
        }

        setState({ status: 'not-available', version: options.currentVersion });
        return state;
      } catch (err) {
        if (checkOpts?.silentError) {
          setState({ status: 'idle' });
        } else {
          setState({
            status: 'error',
            message: err instanceof Error ? err.message : 'Unable to check for updates.',
          });
        }
        return state;
      } finally {
        checkingPromise = null;
      }
    })();

    return checkingPromise;
  }

  async function installUpdate(): Promise<{ ok: boolean; error?: string }> {
    if (options.platform !== 'win32' || !winAutoUpdater) {
      return { ok: false, error: 'In-place auto-install is only available on Windows packaged builds.' };
    }
    if (state.status !== 'downloaded') {
      return { ok: false, error: 'No downloaded update is ready to install yet.' };
    }
    setImmediate(() => {
      winAutoUpdater?.quitAndInstall(false, true);
    });
    return { ok: true };
  }

  async function openUpdateDownload(): Promise<{ ok: boolean; error?: string }> {
    if (state.status !== 'available' || !state.downloadUrl) {
      return { ok: false, error: 'No external update download URL is available.' };
    }
    if (!isTrustedReleaseUrl(state.downloadUrl)) {
      return { ok: false, error: 'Untrusted update download URL rejected.' };
    }
    await options.openExternal(state.downloadUrl);
    return { ok: true };
  }

  return {
    getStatus: () => state,
    checkForUpdates,
    installUpdate,
    openUpdateDownload,
  };
}
