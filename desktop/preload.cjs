const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('solarpunkDesktop', {
  isDesktop: true,
  platform: process.platform,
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
});
