import React, { useState } from 'react'
import './index.css'
import TitleBar from './components/TitleBar'
import Sidebar from './components/Sidebar'
import { GestureFlash } from './components/Shared'
import Dashboard from './pages/Dashboard'
import GesturesPage from './pages/GesturesPage'
import ActivityPage from './pages/ActivityPage'
import CreatePage from './pages/CreatePage'
import SettingsPage from './pages/SettingsPage'
import { usePraxisEngine } from './hooks/usePraxisEngine'

type Page = 'dashboard' | 'gestures' | 'activity' | 'create' | 'settings'

// Map gesture name → gesture card id for live highlighting
const GESTURE_ID_MAP: Record<string, string> = {
  PINCH:       'pinch',
  TWO_FINGERS: 'two_fingers',
  OPEN_PALM:   'open_palm',
  FIST:        'fist',
  SWIPE_RIGHT: 'swipe_right',
  SWIPE_LEFT:  'swipe_left',
  SWIPE_UP:    'swipe_up',
  SWIPE_DOWN:  'swipe_down',
}

export default function App() {
  const [page, setPage] = useState<Page>('dashboard')
  const [isRecording, setIsRecording] = useState(false)
  const { connectionState, lastGesture, gestureHistory, status, previewFrame, mappings, trainingStatus, updateMapping, deleteMapping, setActionsPaused, startTraining, stopTraining } = usePraxisEngine()
  const isConnected = connectionState === 'connected'

  const lastGestureId = lastGesture ? GESTURE_ID_MAP[lastGesture.gesture] : undefined

  return (
    <div className="app-shell">
      <TitleBar />

      <div className="layout">
        <Sidebar
          current={page}
          onChange={setPage}
          engineConnected={isConnected}
          disabled={isRecording}
        />

        {/* Page content with animated transitions */}
        <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          {page === 'dashboard' && (
            <Dashboard
              connectionState={connectionState}
              lastGesture={lastGesture}
              gestureHistory={gestureHistory}
              status={status}
              previewFrame={previewFrame}
            />
          )}
          {page === 'gestures' && (
            <GesturesPage 
              lastGestureId={lastGestureId} 
              mappings={mappings}
              updateMapping={updateMapping}
              deleteMapping={deleteMapping}
            />
          )}
          {page === 'activity' && (
            <ActivityPage gestureHistory={gestureHistory} />
          )}
          {page === 'create' && (
            <CreatePage 
              previewFrame={previewFrame}
              isConnected={isConnected}
              handDetected={!!status.hand_detected}
              onRecordingChange={setIsRecording}
              setActionsPaused={setActionsPaused}
              updateMapping={updateMapping}
              startTraining={startTraining}
              stopTraining={stopTraining}
              trainingStatus={trainingStatus}
            />
          )}
          {page === 'settings' && (
            <SettingsPage />
          )}
        </div>
      </div>

      {/* Global gesture flash overlay */}
      <GestureFlash event={lastGesture} />
    </div>
  )
}
