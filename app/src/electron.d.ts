// Global type declarations for Electron IPC bridge
interface PraxisAPI {
  minimize: () => void
  maximize: () => void
  close: () => void
  restartEngine: () => void
  getEngineStatus: () => Promise<{ running: boolean }>
  onEngineLog: (cb: (line: string) => void) => void
  onEngineStatus: (cb: (status: { running: boolean; code?: number }) => void) => void
  removeAllListeners: (channel: string) => void
}

declare interface Window {
  praxis?: PraxisAPI
}
