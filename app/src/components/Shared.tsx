import React, { useEffect, useRef } from 'react'
import { Hand, MoveRight, MoveLeft, MoveUp, MoveDown, Camera, Plug } from 'lucide-react'
import type { GestureEvent } from '../hooks/usePraxisEngine'

interface ConfidenceRingProps {
  value: number  // 0–1
  size?: number
}

export function ConfidenceRing({ value, size = 80 }: ConfidenceRingProps) {
  const radius = (size - 10) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - value * circumference

  return (
    <div className="confidence-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--bg-panel)"
          strokeWidth={5}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#ring-gradient)"
          strokeWidth={5}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.3s ease' }}
        />
        <defs>
          <linearGradient id="ring-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#7c3aed" />
            <stop offset="100%" stopColor="#06b6d4" />
          </linearGradient>
        </defs>
      </svg>
      <div className="confidence-ring__value">
        {Math.round(value * 100)}%
      </div>
    </div>
  )
}

interface GestureFlashProps {
  event: GestureEvent | null
}

export const getGestureIcon = (gestureId: string, size = 18) => {
  switch (gestureId) {
    case 'PINCH': return <Hand size={size} />
    case 'TWO_FINGERS': return <Hand size={size} />
    case 'OPEN_PALM': return <Hand size={size} />
    case 'FIST': return <Hand size={size} />
    case 'SWIPE_RIGHT': return <MoveRight size={size} />
    case 'SWIPE_LEFT': return <MoveLeft size={size} />
    case 'SWIPE_UP': return <MoveUp size={size} />
    case 'SWIPE_DOWN': return <MoveDown size={size} />
    default: return <Hand size={size} />
  }
}

export function GestureFlash({ event }: GestureFlashProps) {
  const [visible, setVisible] = React.useState(false)
  const [current, setCurrent] = React.useState<GestureEvent | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!event) return
    setCurrent(event)
    setVisible(true)
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => setVisible(false), 1800)
  }, [event])

  if (!visible || !current) return null

  const icon = getGestureIcon(current.gesture, 18)

  return (
    <div className="gesture-flash animate-slide-in">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ display: 'flex' }}>{icon}</span>
        <span className="gesture-flash__name">{current.gesture}</span>
        <span className="badge badge--accent" style={{ marginLeft: 4 }}>
          {Math.round(current.confidence * 100)}%
        </span>
      </div>
      <div className="gesture-flash__action">{current.action}</div>
    </div>
  )
}

interface CameraPreviewProps {
  frame: string | null
  isConnected: boolean
  handDetected: boolean
}

export function CameraPreview({ frame, isConnected, handDetected }: CameraPreviewProps) {
  return (
    <div className="camera-preview">
      {frame ? (
        <>
          <img src={frame} alt="Camera preview" />
          {handDetected && (
            <div style={{
              position: 'absolute',
              top: 10,
              left: 10,
              background: 'rgba(16,185,129,0.15)',
              border: '1px solid rgba(16,185,129,0.4)',
              borderRadius: 6,
              padding: '3px 8px',
              fontSize: 11,
              fontWeight: 600,
              color: 'var(--color-success)',
              display: 'flex',
              alignItems: 'center',
              gap: 5,
            }}>
              <div className="status-dot status-dot--active" style={{ width: 6, height: 6 }} />
              Hand detected
            </div>
          )}
        </>
      ) : (
        <div className="camera-preview__overlay">
          {isConnected
            ? <><Camera size={30} opacity={0.6} /><span style={{ marginTop: 8 }}>Waiting for frame...</span></>
            : <><Plug size={30} opacity={0.6} /><span style={{ marginTop: 8 }}>Engine not connected</span></>
          }
        </div>
      )}
    </div>
  )
}

interface GestureHistoryProps {
  history: GestureEvent[]
}

export function GestureHistory({ history }: GestureHistoryProps) {
  if (history.length === 0) {
    return (
      <div className="empty-state" style={{ padding: '24px' }}>
        <Hand size={32} opacity={0.3} style={{ marginBottom: 12 }} />
        <span className="empty-state__title">No gestures yet</span>
        <span className="empty-state__desc">Perform a gesture in front of your camera</span>
      </div>
    )
  }

  return (
    <div>
      {history.slice(0, 12).map((evt, i) => {
        const icon = getGestureIcon(evt.gesture, 16)
        const time = new Date(evt.timestamp * 1000).toLocaleTimeString()
        return (
          <div key={i} className="history-item animate-fade-in">
            <span style={{ display: 'flex', width: 24, justifyContent: 'center' }}>{icon}</span>
            <span className="history-item__gesture">{evt.gesture}</span>
            <span className="history-item__action">{evt.action}</span>
            <span className="history-item__conf">{Math.round(evt.confidence * 100)}%</span>
            <span className="history-item__conf" style={{ minWidth: 56, textAlign: 'right' }}>{time}</span>
          </div>
        )
      })}
    </div>
  )
}
