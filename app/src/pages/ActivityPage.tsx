import React from 'react'
import { Activity, Filter } from 'lucide-react'
import type { GestureEvent } from '../hooks/usePraxisEngine'
import { GestureHistory, getGestureIcon } from '../components/Shared'

interface ActivityPageProps {
  gestureHistory: GestureEvent[]
}

export default function ActivityPage({ gestureHistory }: ActivityPageProps) {
  // Count by gesture type
  const counts: Record<string, number> = {}
  for (const evt of gestureHistory) {
    counts[evt.gesture] = (counts[evt.gesture] ?? 0) + 1
  }

  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1])
  const total = gestureHistory.length || 1
  const avgConf = gestureHistory.length
    ? gestureHistory.reduce((s, e) => s + e.confidence, 0) / gestureHistory.length
    : 0

  return (
    <div className="main-content">
      <div className="page-header">
        <div>
          <h1>Activity</h1>
          <p>Gesture usage statistics for this session</p>
        </div>
      </div>

      {/* Summary cards */}
      <div className="card-grid card-grid--3">
        <div className="stat-card">
          <div className="stat-card__label">Total Gestures</div>
          <div className="stat-card__value accent">{gestureHistory.length}</div>
          <div className="stat-card__sub">
            <Activity size={12} /> This session
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-card__label">Avg. Confidence</div>
          <div className="stat-card__value accent">{Math.round(avgConf * 100)}%</div>
          <div className="stat-card__sub">Across all recognized gestures</div>
        </div>
        <div className="stat-card">
          <div className="stat-card__label">Unique Gestures</div>
          <div className="stat-card__value accent">{sorted.length}</div>
          <div className="stat-card__sub">Different types used</div>
        </div>
      </div>

      {/* Gesture breakdown */}
      {sorted.length > 0 && (
        <div className="card">
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 16 }}>
            Gesture Breakdown
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {sorted.map(([gesture, count]) => (
              <div key={gesture} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ display: 'flex', width: 28, justifyContent: 'center' }}>
                  {getGestureIcon(gesture, 20)}
                </span>
                <span style={{ fontSize: 13, fontWeight: 600, minWidth: 110, color: 'var(--text-primary)' }}>
                  {gesture}
                </span>
                <div style={{ flex: 1 }}>
                  <div className="progress">
                    <div className="progress__bar" style={{ width: `${(count / total) * 100}%` }} />
                  </div>
                </div>
                <span style={{ fontSize: 12, color: 'var(--text-muted)', minWidth: 48, textAlign: 'right', fontFamily: 'JetBrains Mono, monospace' }}>
                  {count}×
                </span>
                <span style={{ fontSize: 11, color: 'var(--text-muted)', minWidth: 36, textAlign: 'right' }}>
                  {Math.round((count / total) * 100)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Full history */}
      <div className="card">
        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 12 }}>
          Full History
        </div>
        <GestureHistory history={gestureHistory} />
      </div>
    </div>
  )
}
