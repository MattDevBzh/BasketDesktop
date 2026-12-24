const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('basket', Object.freeze({
  ready: () => ipcRenderer.send('basket:ready'),
  begin: () => ipcRenderer.send('basket:begin'),
  release: () => ipcRenderer.send('basket:release'),
  cancel: () => ipcRenderer.send('basket:cancel'),
  boost: () => ipcRenderer.send('basket:boost'),
  assetError: () => ipcRenderer.send('basket:asset-error'),
  menu: () => ipcRenderer.send('basket:menu'),
  onFrame: callback => { ipcRenderer.on('basket:frame', (_event, data) => callback(data)); }
}));
