import React, { useState } from 'react'
import { Edit2, Trash2, Copy, TestTube2, Hand, MoveRight, MoveLeft, MoveUp, MoveDown, Check, X } from 'lucide-react'

// Available actions to populate the dropdown
const AVAILABLE_ACTIONS = [
  { value: 'none', label: 'None' },
  { value: 'left_click', label: 'Left Click' },
  { value: 'right_click', label: 'Right Click' },
  { value: 'double_click', label: 'Double Click' },
  { value: 'middle_click', label: 'Middle Click' },
  { value: 'scroll_up', label: 'Scroll Up' },
  { value: 'scroll_down', label: 'Scroll Down' },
  { value: 'media_play_pause', label: 'Play / Pause' },
  { value: 'media_next', label: 'Next Track' },
  { value: 'media_previous', label: 'Previous Track' },
  { value: 'volume_up', label: 'Volume Up' },
  { value: 'volume_down', label: 'Volume Down' },
  { value: 'volume_mute', label: 'Mute' },
  { value: 'win_switch', label: 'Switch Window (Alt+Tab)' },
  { value: 'win_task_view', label: 'Task View (Win+Tab)' },
  { value: 'win_show_desktop', label: 'Show Desktop' },
  { value: 'win_minimize', label: 'Minimize Window' },
  { value: 'win_lock', label: 'Lock PC' },
  { value: 'screenshot', label: 'Screenshot' },
  { value: 'browser_new_tab', label: 'New Tab' },
  { value: 'browser_close_tab', label: 'Close Tab' },
  { value: 'browser_refresh', label: 'Refresh Page' },
]

const getGestureIcon = (gestureId: string, size: number = 20) => {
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

const getGestureName = (gestureId: string) => {
  return gestureId.split('_').map(w => w.charAt(0) + w.slice(1).toLowerCase()).join(' ')
}

interface GesturesPageProps {
  lastGestureId?: string
  mappings: Record<string, any>
  updateMapping: (gesture: string, actionConfig: any) => void
  deleteMapping: (gesture: string) => void
}

export default function GesturesPage({ lastGestureId, mappings, updateMapping, deleteMapping }: GesturesPageProps) {
  const [filter, setFilter] = useState<'all' | 'enabled' | 'disabled'>('all')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')

  const gesturesList = Object.entries(mappings).map(([id, config]) => ({
    id,
    name: getGestureName(id),
    actionType: config.type || 'none',
    enabled: true, // For now, all loaded mappings are considered enabled
    builtin: ['PINCH','TWO_FINGERS','OPEN_PALM','FIST','SWIPE_RIGHT','SWIPE_LEFT','SWIPE_UP','SWIPE_DOWN'].includes(id),
    rawConfig: config
  }))

  const filtered = gesturesList.filter(g => {
    if (filter === 'enabled') return g.enabled
    if (filter === 'disabled') return !g.enabled
    return true
  })

  return (
    <div className="main-content">
      <div className="page-header">
        <div>
          <h1>Gestures</h1>
          <p>{gesturesList.length} active gesture mappings</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {(['all', 'enabled', 'disabled'] as const).map(f => (
            <button
              key={f}
              className={`btn btn--sm ${filter === f ? 'btn--primary' : 'btn--secondary'}`}
              onClick={() => setFilter(f)}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Gesture list */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {filtered.map((gesture) => {
          const isFiring = lastGestureId === gesture.id
          return (
            <div
              key={gesture.id}
              className={`gesture-card ${isFiring ? 'firing' : ''}`}
              style={{ opacity: gesture.enabled ? 1 : 0.5, paddingLeft: 12 }}
            >
              <div 
                className="gesture-card__thumbnail" 
                style={{ 
                  width: 60, height: 60, flexShrink: 0, borderRadius: 8, overflow: 'hidden',
                  background: gesture.rawConfig.thumbnail ? 'var(--bg-panel)' : 'linear-gradient(135deg, rgba(124,58,237,0.2) 0%, rgba(124,58,237,0.05) 100%)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: 'var(--accent-primary)',
                  marginRight: 16
                }}
              >
                {gesture.rawConfig.thumbnail ? (
                  <img src={gesture.rawConfig.thumbnail} alt={gesture.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  getGestureIcon(gesture.id, 28)
                )}
              </div>

              <div className="gesture-card__info" style={{ marginLeft: 0 }}>
                <div className="gesture-card__name" style={{ display: 'flex', alignItems: 'center' }}>
                  {editingId === gesture.id && !gesture.builtin ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <input 
                        type="text" 
                        value={editName} 
                        onChange={(e) => setEditName(e.target.value)}
                        style={{
                          background: 'var(--surface-sunken)', color: 'var(--text-primary)',
                          border: '1px solid var(--accent-primary)', borderRadius: 4, padding: '2px 6px', fontSize: 13,
                          width: 120
                        }}
                        autoFocus
                      />
                      <button className="btn btn--icon btn--sm" style={{ color: 'var(--color-success)' }} onClick={() => {
                        if (editName.trim() && editName.trim().toUpperCase() !== gesture.id) {
                          updateMapping(editName.trim().toUpperCase(), gesture.rawConfig)
                          deleteMapping(gesture.id)
                        }
                        setEditingId(null)
                      }}>
                        <Check size={14} />
                      </button>
                      <button className="btn btn--icon btn--sm" style={{ color: 'var(--color-error)' }} onClick={() => setEditingId(null)}>
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <>
                      {gesture.name}
                      {!gesture.builtin && (
                        <button className="btn btn--icon" style={{ padding: 2, marginLeft: 6, opacity: 0.6 }} onClick={() => {
                          setEditingId(gesture.id)
                          setEditName(gesture.name)
                        }}>
                          <Edit2 size={12} />
                        </button>
                      )}
                    </>
                  )}
                  {gesture.builtin && (
                    <span className="badge badge--info" style={{ marginLeft: 8, fontSize: 10 }}>Built-in</span>
                  )}
                  {isFiring && (
                    <span className="badge badge--success" style={{ marginLeft: 8, fontSize: 10 }}>
                      ● Active
                    </span>
                  )}
                </div>
                <div className="gesture-card__action">
                  <select 
                    value={gesture.actionType}
                    onChange={(e) => updateMapping(gesture.id, { type: e.target.value })}
                    style={{
                      background: 'var(--surface-sunken)',
                      color: 'var(--text-primary)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 4,
                      padding: '4px 8px',
                      fontSize: 12,
                      marginTop: 4,
                      cursor: 'pointer'
                    }}
                  >
                    {AVAILABLE_ACTIONS.map(a => (
                      <option key={a.value} value={a.value}>{a.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="gesture-card__controls">
                {!gesture.builtin && (
                  <button className="btn btn--icon btn--sm" style={{ color: 'var(--color-error)' }} title="Delete" onClick={() => deleteMapping(gesture.id)}>
                    <Trash2 size={14} />
                  </button>
                )}
                <button className="btn btn--icon btn--sm" title="Test">
                  <TestTube2 size={14} />
                </button>
                <button className="btn btn--icon btn--sm" title="Duplicate">
                  <Copy size={14} />
                </button>
                {/* Toggle - decorative for now */}
                <label className="toggle" title={gesture.enabled ? 'Disable' : 'Enable'}>
                  <input
                    type="checkbox"
                    checked={gesture.enabled}
                    onChange={() => {}}
                  />
                  <span className="toggle__track" />
                </label>
              </div>
            </div>
          )
        })}
      </div>

      {/* Info bar */}
      <div className="card" style={{ padding: '14px 20px', background: 'rgba(124,58,237,0.05)', borderColor: 'rgba(124,58,237,0.15)', marginTop: 16 }}>
        <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          <strong style={{ color: 'var(--text-primary)' }}>Custom gestures</strong> — Use the <strong>Create</strong> tab to record and train your own gestures with custom actions.
        </div>
      </div>
    </div>
  )
}
