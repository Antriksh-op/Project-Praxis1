import React from 'react'
import { Camera, Cpu, Hand, Zap, RefreshCw, Power } from 'lucide-react'
import type { GestureEvent, EngineStatus, WSConnectionState } from '../hooks/usePraxisEngine'
import { ConfidenceRing, CameraPreview, GestureHistory } from '../components/Shared'

interface DashboardProps {
  connectionState: WSConnectionState
  lastGesture: GestureEvent | null
  gestureHistory: GestureEvent[]
  status: Partial<EngineStatus>
  previewFrame: string | null
}

const CONNECTION_LABELS: Record<WSConnectionState, { label: string; dot: string }> = {
  connected:    { label: 'Active',      dot: 'status-dot--active' },
  connecting:   { label: 'Connecting…', dot: 'status-dot--warning' },
  disconnected: { label: 'Disconnected', dot: 'status-dot--error' },
  error:        { label: 'Error',        dot: 'status-dot--error' },
}

export default function Dashboard({
  connectionState,
  lastGesture,
  gestureHistory,
  status,
  previewFrame,
}: DashboardProps) {
  const connInfo = CONNECTION_LABELS[connectionState]
  const isConnected = connectionState === 'connected'

  const handleRestartEngine = () => {
    window.praxis?.restartEngine()
  }

  return (
    <div className="main-content">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p>Monitor your gesture engine and recent activity</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn--secondary btn--sm" onClick={handleRestartEngine}>
            <RefreshCw size={13} /> Restart Engine
          </button>
        </div>
      </div>

      {/* Status Bar */}
      <div className="card" style={{ padding: '14px 20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div className={`status-dot ${connInfo.dot}`} />
            <span style={{ fontSize: 13, fontWeight: 600 }}>Praxis {connInfo.label}</span>
          </div>
          <div className="divider" style={{ width: 1, height: 20, margin: 0 }} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-secondary)' }}>
            <Camera size={13} />
            {status.camera_ok === false ? 'Camera error' : 'Camera ready'}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-secondary)' }}>
            <Cpu size={13} />
            {status.engine_ok === false ? 'Engine error' : 'Engine running'}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-secondary)' }}>
            <Hand size={13} />
            {status.hand_detected ? 'Hand detected' : 'No hand'}
          </div>
          {status.error && (
            <div className="badge badge--error" style={{ marginLeft: 'auto' }}>
              {status.error}
            </div>
          )}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 16 }}>
        {/* Last Gesture Stat */}
        <div className="stat-card">
          <div className="stat-card__label">Last Gesture</div>
          <div className="stat-card__value accent" style={{ fontSize: 20 }}>
            {lastGesture?.gesture ?? '—'}
          </div>
          <div className="stat-card__sub">
            <Zap size={12} style={{ color: 'var(--color-success)' }} />
            {lastGesture?.action ?? 'None yet'}
          </div>
        </div>

        {/* Confidence Stat */}
        <div className="stat-card" style={{ alignItems: 'center' }}>
          <div className="stat-card__label">Confidence</div>
          <ConfidenceRing value={lastGesture?.confidence ?? 0} size={72} />
        </div>

        {/* State Stat */}
        <div className="stat-card">
          <div className="stat-card__label">Engine State</div>
          <div className="stat-card__value" style={{ fontSize: 16, marginTop: 4 }}>
            {status.state ?? 'IDLE'}
          </div>
          <div className="stat-card__sub">
            {status.candidate && status.candidate !== 'NONE'
              ? <>Candidate: <strong style={{ color: 'var(--text-primary)' }}>{status.candidate}</strong> ({status.candidate_frames}/{status.confirm_frames_needed})</>
              : 'Awaiting gesture'
            }
          </div>
        </div>

        {/* Total count stat */}
        <div className="stat-card">
          <div className="stat-card__label">Session Gestures</div>
          <div className="stat-card__value accent">{gestureHistory.length}</div>
          <div className="stat-card__sub">
            <Hand size={12} />
            This session
          </div>
        </div>
      </div>

      {/* Bottom row: Camera preview + History */}
      <div style={{ display: 'grid', gridTemplateColumns: '340px 1fr', gap: 16 }}>
        {/* Camera Preview */}
        <div className="card" style={{ padding: 16 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 12 }}>
            Camera Preview
          </div>
          <CameraPreview
            frame={previewFrame}
            isConnected={isConnected}
            handDetected={!!status.hand_detected}
          />
          {isConnected && (
            <div style={{ marginTop: 10, fontSize: 11, color: 'var(--text-muted)', textAlign: 'center', lineHeight: 1.5 }}>
              Processing locally — no data leaves your device
            </div>
          )}
        </div>

        {/* Activity Feed */}
        <div className="card" style={{ padding: 16, overflowY: 'auto' }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 12 }}>
            Recent Activity
          </div>
          <GestureHistory history={gestureHistory} />
        </div>
      </div>
    </div>
  )
}
