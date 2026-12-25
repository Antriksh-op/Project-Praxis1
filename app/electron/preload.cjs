// Praxis — Electron Preload Script
// Exposes a safe, narrow bridge between the renderer (React) and Electron main.
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('praxis', {
  // Window controls
  minimize: () => ipcRenderer.send('window-minimize'),
  maximize: () => ipcRenderer.send('window-maximize'),
  close:    () => ipcRenderer.send('window-close'),

  // Engine control
  restartEngine: () => ipcRenderer.send('engine-restart'),
  getEngineStatus: () => ipcRenderer.invoke('engine-status-get'),

  // Events from main → renderer
  onEngineLog:    (cb) => ipcRenderer.on('engine-log',    (_, v) => cb(v)),
  onEngineStatus: (cb) => ipcRenderer.on('engine-status', (_, v) => cb(v)),

  // Remove listeners on cleanup
  removeAllListeners: (channel) => ipcRenderer.removeAllListeners(channel),
})
