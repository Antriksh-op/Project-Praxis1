import React from 'react'
import {
  LayoutDashboard, Hand, SlidersHorizontal,
  Activity, Plus, Settings, Info
} from 'lucide-react'

type Page = 'dashboard' | 'gestures' | 'activity' | 'create' | 'settings'

interface SidebarProps {
  current: Page
  onChange: (page: Page) => void
  engineConnected: boolean
  disabled?: boolean
}

const NAV_ITEMS: { id: Page; label: string; icon: React.ReactNode }[] = [
  { id: 'dashboard', label: 'Home',     icon: <LayoutDashboard size={16} /> },
  { id: 'gestures',  label: 'Gestures', icon: <Hand size={16} /> },
  { id: 'activity',  label: 'Activity', icon: <Activity size={16} /> },
  { id: 'create',    label: 'Create',   icon: <Plus size={16} /> },
  { id: 'settings',  label: 'Settings', icon: <Settings size={16} /> },
]

export default function Sidebar({ current, onChange, engineConnected, disabled }: SidebarProps) {
  return (
    <div className="sidebar" style={{ pointerEvents: disabled ? 'none' : 'auto', opacity: disabled ? 0.5 : 1 }}>
      <div className="sidebar__section-label">Navigation</div>

      {NAV_ITEMS.map(item => (
        <div
          key={item.id}
          className={`nav-item ${current === item.id ? 'active' : ''}`}
          onClick={() => { if (!disabled) onChange(item.id) }}
        >
          {item.icon}
          {item.label}
          {item.id === 'create' && (
            <span style={{
              marginLeft: 'auto',
              width: 18,
              height: 18,
              borderRadius: 4,
              background: 'rgba(124,58,237,0.2)',
              border: '1px solid rgba(124,58,237,0.35)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--accent-primary)',
              fontSize: 11,
              fontWeight: 700,
            }}>+</span>
          )}
        </div>
      ))}

      {/* Engine connection status */}
      <div className="sidebar__bottom">
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '8px 10px',
          borderRadius: 'var(--radius-md)',
        }}>
          <div className={`status-dot ${engineConnected ? 'status-dot--active' : 'status-dot--error'}`} />
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            {engineConnected ? 'Engine active' : 'Engine offline'}
          </span>
        </div>

        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '6px 10px',
          color: 'var(--text-muted)',
          fontSize: 11,
        }}>
          <Info size={12} />
          AntVerse Pro
        </div>
      </div>
    </div>
  )
}
