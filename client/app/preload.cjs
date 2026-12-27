const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('nori', {
  get: () => ipcRenderer.invoke('upd-get'),
  install: () => ipcRenderer.invoke('upd-install'),
  on: f => ipcRenderer.on('upd', (_, v) => f(v)),
});
