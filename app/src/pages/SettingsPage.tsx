import React, { useState } from 'react'
import { Camera, Cpu, Shield, Zap, RefreshCw } from 'lucide-react'

interface SettingRowProps {
  label: string
  description?: string
  children: React.ReactNode
}

function SettingRow({ label, description, children }: SettingRowProps) {
  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '14px 0',
      borderBottom: '1px solid var(--border-subtle)',
      gap: 24,
    }}>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)' }}>{label}</div>
        {description && (
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3, lineHeight: 1.5 }}>{description}</div>
        )}
      </div>
      <div style={{ flexShrink: 0 }}>{children}</div>
    </div>
  )
}

function SectionHeader({ icon, title }: { icon: React.ReactNode; title: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, marginTop: 8 }}>
      <span style={{ color: 'var(--accent-primary)' }}>{icon}</span>
      <span style={{ fontSize: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--text-muted)' }}>{title}</span>
    </div>
  )
}

export default function SettingsPage() {
  const [cameraIndex, setCameraIndex] = useState(0)
  const [activationMode, setActivationMode] = useState<'always' | 'toggle' | 'hold'>('always')
  const [performanceMode, setPerformanceMode] = useState<'balanced' | 'saver' | 'performance'>('balanced')
  const [showOverlay, setShowOverlay] = useState(true)
  const [mirrorPreview, setMirrorPreview] = useState(true)
  const [confirmFrames, setConfirmFrames] = useState(5)
  const [cooldownMs, setCooldownMs] = useState(800)

  return (
    <div className="main-content">
      <div className="page-header">
        <div>
          <h1>Settings</h1>
          <p>Configure Praxis to your preferences</p>
        </div>
        <button className="btn btn--secondary btn--sm">
          <RefreshCw size={13} /> Reset to defaults
        </button>
      </div>

      {/* Camera */}
      <div className="card">
        <SectionHeader icon={<Camera size={14} />} title="Camera" />
        <SettingRow label="Camera device" description="Select which camera Praxis uses for hand tracking.">
          <select
            value={cameraIndex}
            onChange={e => setCameraIndex(Number(e.target.value))}
            style={{
              background: 'var(--bg-panel)',
              border: '1px solid var(--border-default)',
              borderRadius: 'var(--radius-sm)',
              padding: '6px 12px',
              color: 'var(--text-primary)',
              fontSize: 13,
              fontFamily: 'inherit',
              cursor: 'pointer',
            }}
          >
            <option value={0}>Default Camera (0)</option>
            <option value={1}>Camera 1</option>
            <option value={2}>Camera 2</option>
          </select>
        </SettingRow>
        <SettingRow label="Mirror preview" description="Flip the camera preview so it feels natural (like a mirror).">
          <label className="toggle">
            <input type="checkbox" checked={mirrorPreview} onChange={e => setMirrorPreview(e.target.checked)} />
            <span className="toggle__track" />
          </label>
        </SettingRow>
      </div>

      {/* Activation */}
      <div className="card">
        <SectionHeader icon={<Zap size={14} />} title="Activation" />
        <SettingRow label="Activation mode" description="When should Praxis listen for gestures?">
          <div style={{ display: 'flex', gap: 6 }}>
            {(['always', 'toggle', 'hold'] as const).map(mode => (
              <button
                key={mode}
                className={`btn btn--sm ${activationMode === mode ? 'btn--primary' : 'btn--secondary'}`}
                onClick={() => setActivationMode(mode)}
              >
                {mode === 'always' ? 'Always' : mode === 'toggle' ? 'Toggle' : 'Hold'}
              </button>
            ))}
          </div>
        </SettingRow>
        <SettingRow
          label="Gesture overlay"
          description="Show a brief notification when a gesture is detected."
        >
          <label className="toggle">
            <input type="checkbox" checked={showOverlay} onChange={e => setShowOverlay(e.target.checked)} />
            <span className="toggle__track" />
          </label>
        </SettingRow>
      </div>

      {/* Recognition */}
      <div className="card">
        <SectionHeader icon={<Cpu size={14} />} title="Recognition" />
        <SettingRow
          label="Confirm frames"
          description={`Gesture must be held for ${confirmFrames} frames before firing. Higher = more deliberate.`}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <input
              type="range" min={2} max={12} value={confirmFrames}
              onChange={e => setConfirmFrames(Number(e.target.value))}
              style={{ width: 100, accentColor: 'var(--accent-primary)' }}
            />
            <span style={{ fontSize: 13, fontFamily: 'JetBrains Mono, monospace', color: 'var(--text-primary)', minWidth: 24 }}>
              {confirmFrames}
            </span>
          </div>
        </SettingRow>
        <SettingRow
          label="Cooldown period"
          description={`Wait ${cooldownMs}ms after a gesture fires before detecting again. Prevents accidental repeats.`}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <input
              type="range" min={200} max={2000} step={100} value={cooldownMs}
              onChange={e => setCooldownMs(Number(e.target.value))}
              style={{ width: 100, accentColor: 'var(--accent-primary)' }}
            />
            <span style={{ fontSize: 13, fontFamily: 'JetBrains Mono, monospace', color: 'var(--text-primary)', minWidth: 44 }}>
              {cooldownMs}ms
            </span>
          </div>
        </SettingRow>
      </div>

      {/* Performance */}
      <div className="card">
        <SectionHeader icon={<Zap size={14} />} title="Performance" />
        <SettingRow label="Processing mode" description="Balance between recognition quality and system resource usage.">
          <div style={{ display: 'flex', gap: 6 }}>
            {(['saver', 'balanced', 'performance'] as const).map(mode => (
              <button
                key={mode}
                className={`btn btn--sm ${performanceMode === mode ? 'btn--primary' : 'btn--secondary'}`}
                onClick={() => setPerformanceMode(mode)}
              >
                {mode === 'saver' ? '🔋 Saver' : mode === 'balanced' ? '⚖️ Balanced' : '⚡ Performance'}
              </button>
            ))}
          </div>
        </SettingRow>
      </div>

      {/* Privacy */}
      <div className="card" style={{ borderColor: 'rgba(16,185,129,0.15)', background: 'rgba(16,185,129,0.03)' }}>
        <SectionHeader icon={<Shield size={14} />} title="Privacy" />
        <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.7, padding: '8px 0' }}>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <span style={{ color: 'var(--color-success)' }}>✓</span>
            All gesture processing happens <strong style={{ color: 'var(--text-primary)' }}>locally on your device</strong>.
          </div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <span style={{ color: 'var(--color-success)' }}>✓</span>
            Camera frames are <strong style={{ color: 'var(--text-primary)' }}>never recorded or uploaded</strong>.
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <span style={{ color: 'var(--color-success)' }}>✓</span>
            Praxis works <strong style={{ color: 'var(--text-primary)' }}>fully offline</strong>. No internet required.
          </div>
        </div>
      </div>

      {/* Version */}
      <div style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', paddingBottom: 8 }}>
        Praxis v0.1.0 — AntVerse Pro Tier
      </div>
    </div>
  )
}
