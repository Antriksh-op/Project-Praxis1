// Praxis — Electron Main Process
// Manages app lifecycle, window creation, and spawns the Python engine.
const { app, BrowserWindow, Tray, Menu, nativeImage, ipcMain, shell } = require('electron')
const path = require('path')
const { spawn } = require('child_process')
const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged

let mainWindow = null
let tray = null
let pythonProcess = null

// ─── Window ───────────────────────────────────────────────────────────────────

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1080,
    height: 720,
    minWidth: 900,
    minHeight: 600,
    frame: false,          // Custom title bar
    transparent: false,
    backgroundColor: '#0a0a0f',
    titleBarStyle: 'hidden',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
    },
    icon: path.join(__dirname, '../assets/icon.png'),
    show: false,
  })

  // Load React app
  if (isDev) {
    mainWindow.loadURL('http://localhost:5174')
    // mainWindow.webContents.openDevTools({ mode: 'detach' })
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow.show()
  })

  // Minimize to tray instead of close
  mainWindow.on('close', (e) => {
    if (!app.isQuitting) {
      e.preventDefault()
      mainWindow.hide()
    }
  })
}

// ─── System Tray ─────────────────────────────────────────────────────────────

function createTray() {
  const iconPath = path.join(__dirname, '../assets/tray-icon.png')
  const icon = nativeImage.createFromPath(iconPath)
  tray = new Tray(icon.isEmpty() ? nativeImage.createEmpty() : icon)

  const contextMenu = Menu.buildFromTemplate([
    { label: 'Open Praxis', click: () => mainWindow?.show() },
    { type: 'separator' },
    { label: 'Quit', click: () => { app.isQuitting = true; app.quit() } }
  ])

  tray.setToolTip('Praxis — Gesture Control')
  tray.setContextMenu(contextMenu)
  tray.on('double-click', () => mainWindow?.show())
}

// ─── Python Engine ────────────────────────────────────────────────────────────

function startPythonEngine() {
  const engineDir = isDev
    ? path.join(__dirname, '../../engine')
    : path.join(process.resourcesPath, 'engine')

  const pythonExe = isDev
    ? path.join(engineDir, '.venv', 'Scripts', 'python.exe')
    : path.join(engineDir, 'praxis-engine.exe')

  const scriptPath = path.join(engineDir, 'main.py')

  console.log('[Praxis] Starting Python engine:', pythonExe, scriptPath)

  try {
    pythonProcess = spawn(pythonExe, [scriptPath, '--headless'], {
      cwd: engineDir,
      stdio: ['ignore', 'pipe', 'pipe']
    })

    pythonProcess.stdout.on('data', (data) => {
      const lines = data.toString().split('\n').filter(Boolean)
      lines.forEach(line => {
        console.log('[Engine]', line)
        mainWindow?.webContents.send('engine-log', line)
      })
    })

    pythonProcess.stderr.on('data', (data) => {
      const lines = data.toString().split('\n').filter(Boolean)
      lines.forEach(line => console.warn('[Engine ERR]', line))
    })

    pythonProcess.on('exit', (code) => {
      console.log('[Praxis] Python engine exited with code:', code)
      mainWindow?.webContents.send('engine-status', { running: false, code })
    })

    console.log('[Praxis] Python engine PID:', pythonProcess.pid)
  } catch (err) {
    console.error('[Praxis] Failed to start Python engine:', err.message)
  }
}

function stopPythonEngine() {
  if (pythonProcess) {
    try {
      if (process.platform === 'win32') {
        require('child_process').exec(`taskkill /pid ${pythonProcess.pid} /t /f`)
      } else {
        pythonProcess.kill('SIGKILL')
      }
    } catch (e) {
      console.error('Failed to kill python process:', e)
    }
    pythonProcess = null
  }
}

// ─── IPC Handlers ─────────────────────────────────────────────────────────────

ipcMain.on('window-minimize', () => mainWindow?.minimize())
ipcMain.on('window-maximize', () => {
  if (mainWindow?.isMaximized()) mainWindow.unmaximize()
  else mainWindow?.maximize()
})
ipcMain.on('window-close', () => mainWindow?.hide())
ipcMain.on('engine-restart', () => {
  stopPythonEngine()
  setTimeout(startPythonEngine, 500)
})
ipcMain.handle('engine-status-get', () => ({
  running: pythonProcess !== null && !pythonProcess.killed
}))

// ─── App Lifecycle ────────────────────────────────────────────────────────────

app.whenReady().then(() => {
  createWindow()
  createTray()
  startPythonEngine()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  // Don't quit on Windows — live in tray
})

app.on('before-quit', () => {
  app.isQuitting = true
  stopPythonEngine()
})
