const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('icapture', {
  info: () => ipcRenderer.invoke('info'),
  setShortcut: (value) => ipcRenderer.invoke('set-shortcut', value),
  setShortcutRecording: (active) => ipcRenderer.invoke('shortcut-recording', active),
  onOpenSettings: (callback) => ipcRenderer.on('open-settings', () => callback()),
  onCloseSettings: (callback) => ipcRenderer.on('close-settings', () => callback()),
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
