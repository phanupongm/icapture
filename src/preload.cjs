const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('icapture', {
  info: () => ipcRenderer.invoke('info'),
  setShortcut: (value) => ipcRenderer.invoke('set-shortcut', value),
  capture: () => ipcRenderer.invoke('capture'),
  copy: (image) => ipcRenderer.invoke('copy', image),
  save: (image) => ipcRenderer.invoke('save', image),
  settings: () => ipcRenderer.invoke('settings'),
  selection: (rect) => ipcRenderer.invoke('selection', rect),
  cancel: () => ipcRenderer.invoke('cancel'),
  overlay: () => ipcRenderer.invoke('overlay'),
  onImage: (callback) => ipcRenderer.on('image', (_, data) => callback(data)),
  onError: (callback) => ipcRenderer.on('capture-error', (_, message) => callback(message))
});
