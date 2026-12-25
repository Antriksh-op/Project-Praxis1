import React, { useState, useEffect, useRef } from 'react'
import { ChevronRight, ChevronLeft, Video, Pencil, Cpu, TestTube2, Save, RotateCcw, MousePointer2, MousePointerClick, Hand, ArrowUp, ArrowDown, Play, SkipForward, SkipBack, Volume2, Volume1, Monitor, ArrowLeftRight, Camera, Sparkles, RefreshCw, CheckCircle } from 'lucide-react'
import { CameraPreview } from '../components/Shared'
import { TrainingStatus } from '../hooks/usePraxisEngine'

interface CreatePageProps {
  previewFrame: string | null
  isConnected: boolean
  handDetected: boolean
  onRecordingChange?: (recording: boolean) => void
  setActionsPaused: (paused: boolean) => void
  updateMapping: (gesture: string, actionConfig: any) => void
  startTraining: (gestureName: string) => void
  stopTraining: () => void
  trainingStatus: TrainingStatus
}

type Step = 'name' | 'record' | 'action' | 'test' | 'done'

const STEPS: Step[] = ['name', 'record', 'action', 'test', 'done']

const STEP_LABELS: Record<Step, string> = {
  name:    '1. Name',
  record:  '2. Record',
  action:  '3. Action',
  test:    '4. Test',
  done:    'Complete',
}

const SAMPLE_TARGET = 30  // match backend auto-stop threshold

const ACTION_OPTIONS = [
  { value: 'left_click',       label: 'Left Click',        icon: <MousePointer2 size={18} /> },
  { value: 'right_click',      label: 'Right Click',       icon: <MousePointer2 size={18} /> },
  { value: 'double_click',     label: 'Double Click',      icon: <MousePointerClick size={18} /> },
  { value: 'scroll_up',        label: 'Scroll Up',         icon: <ArrowUp size={18} /> },
  { value: 'scroll_down',      label: 'Scroll Down',       icon: <ArrowDown size={18} /> },
  { value: 'media_play_pause', label: 'Play / Pause',      icon: <Play size={18} /> },
  { value: 'media_next',       label: 'Next Track',        icon: <SkipForward size={18} /> },
  { value: 'media_previous',   label: 'Previous Track',    icon: <SkipBack size={18} /> },
  { value: 'volume_up',        label: 'Volume Up',         icon: <Volume2 size={18} /> },
  { value: 'volume_down',      label: 'Volume Down',       icon: <Volume1 size={18} /> },
  { value: 'win_show_desktop', label: 'Show Desktop',      icon: <Monitor size={18} /> },
  { value: 'win_switch',       label: 'Alt + Tab',         icon: <ArrowLeftRight size={18} /> },
  { value: 'screenshot',       label: 'Screenshot',        icon: <Camera size={18} /> },
]

export default function CreatePage({
  previewFrame, isConnected, handDetected,
  onRecordingChange, setActionsPaused, updateMapping,
  startTraining, stopTraining, trainingStatus,
}: CreatePageProps) {
  const [step, setStep] = useState<Step>('name')
  const [gestureName, setGestureName] = useState('')
  const [selectedAction, setSelectedAction] = useState('')
  const [recording, setRecording] = useState(false)
  const [recordingDone, setRecordingDone] = useState(false)

  const stepIndex = STEPS.indexOf(step)

  // Pause all gesture actions while on this page
  useEffect(() => {
    setActionsPaused(true)
    return () => setActionsPaused(false)
  }, [setActionsPaused])

  // Watch for backend training completion
  useEffect(() => {
    if (recording && trainingStatus.complete === true) {
      setRecording(false)
      setRecordingDone(true)
      onRecordingChange?.(false)
    }
  }, [trainingStatus.complete, recording])

  const goNext = () => {
    const next = STEPS[stepIndex + 1]
    if (next) setStep(next)
  }

  const goBack = () => {
    const prev = STEPS[stepIndex - 1]
    if (prev) setStep(prev)
  }

  const reset = () => {
    setStep('name')
    setGestureName('')
    setSelectedAction('')
    setRecording(false)
    setRecordingDone(false)
    onRecordingChange?.(false)
  }

  const handleStartRecording = () => {
    setRecording(true)
    setRecordingDone(false)
    onRecordingChange?.(true)
    startTraining(gestureName.trim().toUpperCase())
  }

  const handleStopRecording = () => {
    stopTraining()
    // The useEffect above will handle setRecording(false) when backend confirms
  }

  const handleReRecord = () => {
    setRecordingDone(false)
    handleStartRecording()
  }

  const handleSave = () => {
    if (gestureName.trim() && selectedAction) {
      updateMapping(gestureName.trim().toUpperCase(), { type: selectedAction })
      setStep('done')
    }
  }

  // Progress percentage for recording bar
  const samplePct = Math.min(100, Math.round(((trainingStatus.samples || 0) / SAMPLE_TARGET) * 100))

  return (
    <div className="main-content">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1>Create Gesture</h1>
          <p>Build a custom gesture and assign it an action</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn--secondary btn--sm" onClick={reset} disabled={recording}>
            <RefreshCw size={14} /> Reset
          </button>
        </div>
      </div>

      {/* Step progress */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 0, marginBottom: 8 }}>
        {STEPS.slice(0, -1).map((s, i) => {
          const isDone = stepIndex > i
          const isCurrent = step === s
          return (
            <React.Fragment key={s}>
              <div style={{
                display: 'flex', alignItems: 'center', gap: 8,
                padding: '6px 14px', borderRadius: 'var(--radius-full)',
                background: isCurrent ? 'rgba(124,58,237,0.15)' : 'transparent',
                border: isCurrent ? '1px solid rgba(124,58,237,0.35)' : '1px solid transparent',
                fontSize: 12, fontWeight: isCurrent ? 600 : 400,
                color: isDone ? 'var(--color-success)' : isCurrent ? 'var(--text-primary)' : 'var(--text-muted)',
                transition: 'all var(--transition-fast)',
              }}>
                {isDone
                  ? <span style={{ color: 'var(--color-success)' }}>✓</span>
                  : <span style={{ width: 18, height: 18, borderRadius: '50%',
                      background: isCurrent ? 'var(--accent-primary)' : 'var(--bg-panel)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 10, color: 'white', fontWeight: 700,
                    }}>{i + 1}</span>
                }
                {STEP_LABELS[s].replace(/^\d+\. /, '')}
              </div>
              {i < STEPS.length - 2 && (
                <ChevronRight size={14} style={{ color: 'var(--text-muted)', margin: '0 2px' }} />
              )}
            </React.Fragment>
          )
        })}
      </div>

      {/* Step content */}
      <div className="card card--elevated animate-fade-in" key={step}>

        {/* ── STEP 1: Name ── */}
        {step === 'name' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div>
              <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>Name your gesture</div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                Give it a meaningful name so you can find it easily later.
              </div>
            </div>
            <input
              type="text"
              placeholder="e.g. Peace Sign, Spider Man, Rock On..."
              value={gestureName}
              onChange={e => setGestureName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && gestureName.trim() && goNext()}
              style={{
                background: 'var(--bg-panel)', border: '1px solid var(--border-default)',
                borderRadius: 'var(--radius-md)', padding: '12px 16px', fontSize: 15,
                color: 'var(--text-primary)', outline: 'none', width: '100%',
                fontFamily: 'inherit', transition: 'border-color var(--transition-fast)',
              }}
              onFocus={e => e.target.style.borderColor = 'var(--accent-primary)'}
              onBlur={e => e.target.style.borderColor = 'var(--border-default)'}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
              <button className="btn btn--primary" disabled={!gestureName.trim()} onClick={goNext}
                style={{ opacity: gestureName.trim() ? 1 : 0.4 }}>
                Continue <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 2: Record ── */}
        {step === 'record' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20, alignItems: 'center', textAlign: 'center' }}>
            <div>
              <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>
                Record <span style={{ color: 'var(--accent-secondary)' }}>"{gestureName}"</span>
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                {recording
                  ? 'Hold your hand pose steady in frame. The engine is capturing samples...'
                  : recordingDone
                    ? 'Samples captured! You can save and continue, or re-record for better accuracy.'
                    : 'Position your hand in front of the camera and hold your gesture steady, then click Record.'}
              </div>
            </div>

            {/* Camera preview */}
            <div style={{
              width: 280, height: 210, borderRadius: 'var(--radius-lg)',
              border: `3px solid ${recording ? 'var(--color-error)' : recordingDone ? 'var(--color-success)' : 'var(--border-default)'}`,
              overflow: 'hidden', background: 'var(--bg-panel)',
              transition: 'all var(--transition-normal)',
              boxShadow: recording ? '0 0 30px rgba(239,68,68,0.2)' : recordingDone ? '0 0 30px rgba(16,185,129,0.2)' : 'none',
              position: 'relative',
            }}>
              <CameraPreview frame={previewFrame} isConnected={isConnected} handDetected={handDetected} />
              {recording && (
                <div style={{
                  position: 'absolute', top: 10, right: 10,
                  background: 'var(--color-error)', color: 'white',
                  padding: '2px 8px', borderRadius: 12, fontSize: 11, fontWeight: 700,
                  animation: 'pulse 1s infinite'
                }}>
                  REC {trainingStatus.samples}/{SAMPLE_TARGET}
                </div>
              )}
              {recordingDone && !recording && (
                <div style={{
                  position: 'absolute', inset: 0,
                  background: 'rgba(16,185,129,0.85)', color: 'white',
                  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                  backdropFilter: 'blur(4px)',
                }}>
                  <CheckCircle size={40} />
                  <span style={{ fontSize: 15, fontWeight: 700, marginTop: 8 }}>
                    {trainingStatus.samples} samples captured!
                  </span>
                </div>
              )}
            </div>

            {/* Progress bar while recording */}
            {recording && (
              <div style={{ width: '100%', maxWidth: 280 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>
                  <span>Capturing samples...</span>
                  <span>{samplePct}%</span>
                </div>
                <div className="progress">
                  <div className="progress__bar" style={{ width: `${samplePct}%`, transition: 'width 0.3s ease' }} />
                </div>
              </div>
            )}

            {/* Controls */}
            <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', marginTop: 8 }}>
              <button className="btn btn--secondary" onClick={goBack} disabled={recording}>
                <ChevronLeft size={14} /> Back
              </button>
              <div style={{ display: 'flex', gap: 10 }}>
                {!recording && !recordingDone && (
                  <button className="btn btn--primary" onClick={handleStartRecording} disabled={!isConnected}>
                    <Video size={14} /> Start Recording
                  </button>
                )}
                {recording && (
                  <button className="btn btn--secondary" onClick={handleStopRecording}
                    style={{ borderColor: 'var(--color-error)', color: 'var(--color-error)' }}>
                    Stop Early
                  </button>
                )}
                {recordingDone && !recording && (
                  <>
                    <button className="btn btn--secondary" onClick={handleReRecord}>
                      <RotateCcw size={13} /> Re-record
                    </button>
                    <button className="btn btn--primary" onClick={goNext}>
                      Assign Action <ChevronRight size={14} />
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ── STEP 3: Action ── */}
        {step === 'action' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div>
              <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>Assign an action</div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                What should happen when <strong style={{ color: 'var(--text-primary)' }}>"{gestureName}"</strong> is detected?
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {ACTION_OPTIONS.map(opt => (
                <div key={opt.value} onClick={() => setSelectedAction(opt.value)} style={{
                  padding: '12px 14px', borderRadius: 'var(--radius-md)',
                  border: `1px solid ${selectedAction === opt.value ? 'var(--accent-primary)' : 'var(--border-subtle)'}`,
                  background: selectedAction === opt.value ? 'rgba(124,58,237,0.10)' : 'var(--bg-panel)',
                  cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10,
                  fontSize: 13, fontWeight: 500,
                  color: selectedAction === opt.value ? 'var(--text-primary)' : 'var(--text-secondary)',
                  transition: 'all var(--transition-fast)',
                }}>
                  <span style={{ fontSize: 16 }}>{opt.icon}</span>
                  {opt.label}
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
              <button className="btn btn--secondary" onClick={goBack}>
                <ChevronLeft size={14} /> Back
              </button>
              <button className="btn btn--primary" disabled={!selectedAction} onClick={goNext}
                style={{ opacity: selectedAction ? 1 : 0.4 }}>
                Test Gesture <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 4: Test ── */}
        {step === 'test' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20, alignItems: 'center', textAlign: 'center' }}>
            <div>
              <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>Test your gesture</div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                Perform <strong style={{ color: 'var(--text-primary)' }}>"{gestureName}"</strong> in front of your camera to verify it works.
              </div>
            </div>

            <div className="card" style={{ background: 'var(--bg-panel)', width: '100%', textAlign: 'left' }}>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>Summary:</div>
              <div style={{ display: 'flex', gap: 16 }}>
                <div style={{ flex: 1 }}>
                  <div className="stat-card__label">Gesture</div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', marginTop: 4 }}>{gestureName}</div>
                </div>
                <div style={{ flex: 1 }}>
                  <div className="stat-card__label">Action</div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--accent-secondary)', marginTop: 4 }}>
                    {ACTION_OPTIONS.find(a => a.value === selectedAction)?.label ?? selectedAction}
                  </div>
                </div>
                <div style={{ flex: 1 }}>
                  <div className="stat-card__label">Samples</div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-success)', marginTop: 4 }}>
                    {trainingStatus.samples}
                  </div>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', marginTop: 8 }}>
              <button className="btn btn--secondary" onClick={goBack}>
                <ChevronLeft size={14} /> Back
              </button>
              <div style={{ display: 'flex', gap: 10 }}>
                <button className="btn btn--secondary" onClick={() => setStep('record')}>
                  <RotateCcw size={13} /> Re-train
                </button>
                <button className="btn btn--primary" onClick={handleSave}>
                  <Save size={13} /> Save Gesture
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── DONE ── */}
        {step === 'done' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20, alignItems: 'center', textAlign: 'center', padding: '20px 0' }}>
            <Sparkles size={40} style={{ color: 'var(--color-success)' }} />
            <div>
              <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>
                <span style={{ color: 'var(--accent-secondary)' }}>"{gestureName}"</span> is ready!
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                Your gesture is trained and live. Perform it in front of your camera to trigger:<br />
                <strong style={{ color: 'var(--text-primary)' }}>
                  {ACTION_OPTIONS.find(a => a.value === selectedAction)?.label ?? selectedAction}
                </strong>
              </div>
            </div>
            <button className="btn btn--primary" onClick={reset}>
              Create Another Gesture
            </button>
          </div>
        )}

      </div>
    </div>
  )
}
