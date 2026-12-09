const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('icapture', {
  info: () => ipcRenderer.invoke('info'),
  setShortcut: (value) => ipcRenderer.invoke('set-shortcut', value),
  setShortcutRecording: (active) => ipcRenderer.invoke('shortcut-recording', active),
  onOpenSettings: (callback) => ipcRenderer.on('open-settings', (_,tab) => callback(tab)),
  getUpdateState: () => ipcRenderer.invoke('update-state'),
  checkUpdates: () => ipcRenderer.invoke('check-updates'),
  setAutoUpdateCheck: (enabled) => ipcRenderer.invoke('auto-update-check',enabled),
  openUpdate: (target) => ipcRenderer.invoke('open-update',target),
  onUpdateState: (callback) => ipcRenderer.on('update-state',(_,state)=>callback(state)),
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
