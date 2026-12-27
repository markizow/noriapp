import { app, BrowserWindow, session, nativeTheme, ipcMain } from 'electron';
import updater from 'electron-updater';
import { readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { start } from '../server/server.js';

if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(() => {
  // Порожний server в config.json: приложение само запускает локальный сервер.
  let { server } = JSON.parse(readFileSync(join(__dirname, 'config.json'), 'utf8'));
  if (!server) {
    mkdirSync(app.getPath('userData'), { recursive: true });
    start(47821, join(app.getPath('userData'), 'nori.db'), '127.0.0.1').on('error', console.error);
    server = 'ws://127.0.0.1:47821';
  }
  session.defaultSession.setPermissionRequestHandler((w, p, cb, d) => cb(p === 'media' && !!d.mediaTypes?.every(x => x === 'audio')));
  const bg = nativeTheme.shouldUseDarkColors ? '#14171c' : '#ffffff';
  const win = new BrowserWindow({ width: 1000, height: 700, minWidth: 720, minHeight: 520, backgroundColor: bg,
    titleBarStyle: 'hidden', titleBarOverlay: { color: bg, symbolColor: nativeTheme.shouldUseDarkColors ? '#ffffff' : '#17202a', height: 36 },
    webPreferences: { sandbox: true, contextIsolation: true, devTools: false, preload: join(__dirname, 'preload.cjs'), spellcheck: false } });
  win.removeMenu();
  const { autoUpdater } = updater;
  autoUpdater.autoDownload = false;
  const info = { version: app.getVersion() };
  const tell = patch => { Object.assign(info, patch); if (!win.isDestroyed()) win.webContents.send('upd', info); };
  autoUpdater.on('update-available', u => tell({ next: u.version, notes: String(u.releaseNotes || '').replace(/<[^>]+>/g, '').slice(0, 600) }));
  autoUpdater.on('update-not-available', () => tell({ checked: true }));
  autoUpdater.on('download-progress', p => tell({ percent: Math.round(p.percent) }));
  autoUpdater.on('update-downloaded', () => autoUpdater.quitAndInstall(true, true));
  autoUpdater.on('error', () => tell({ error: true, percent: undefined }));
  ipcMain.handle('upd-get', () => info);
  ipcMain.handle('upd-install', () => autoUpdater.downloadUpdate());
  if (app.isPackaged) autoUpdater.checkForUpdates().catch(console.error);
  win.setContentProtection(true);
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.loadFile(join(__dirname, 'index.html'), { query: { server } });
});
app.on('window-all-closed', () => app.quit());
