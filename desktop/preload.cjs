const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('solarpunkDesktop', {
  isDesktop: true,
  platform: process.platform,
  appVersion: (() => {
    try {
      return ipcRenderer.sendSync('app:versionSync') || undefined;
    } catch {
      return undefined;
    }
  })(),
  canAutoUpdate: (() => {
    try {
      return Boolean(ipcRenderer.sendSync('updater:canAutoUpdateSync'));
    } catch {
      return false;
    }
  })(),
  readProfileSync: () => {
    try {
      return ipcRenderer.sendSync('profile:readSync');
    } catch {
      return null;
    }
  },
  writeProfile: (json) => ipcRenderer.invoke('profile:write', json),
  toggleFullscreen: () => ipcRenderer.invoke('window:toggleFullscreen'),
  isFullscreen: () => ipcRenderer.invoke('window:isFullscreen'),
  quit: () => ipcRenderer.send('app:quit'),
  openExternal: (url) => ipcRenderer.send('app:openExternal', url),
  checkForUpdates: () => ipcRenderer.invoke('updater:check'),
  installUpdate: () => ipcRenderer.invoke('updater:install'),
  onUpdateProgress: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const listener = (_event, progress) => callback(progress);
    ipcRenderer.on('updater:progress', listener);
    return () => ipcRenderer.removeListener('updater:progress', listener);
  },
});
