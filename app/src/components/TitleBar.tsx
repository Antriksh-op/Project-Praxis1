import React from 'react'
import { Minus, Square, X } from 'lucide-react'

const isElectron = typeof window !== 'undefined' && !!window.praxis

export default function TitleBar() {
  return (
    <div className="titlebar">
      <div className="titlebar__brand">
        <div className="titlebar__logo">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <circle cx="6" cy="6" r="5" stroke="white" strokeWidth="1.5" />
            <circle cx="6" cy="6" r="2" fill="white" />
          </svg>
        </div>
        Praxis
        <span style={{ color: 'var(--text-muted)', fontSize: 11, fontWeight: 400, marginLeft: 2 }}>
          v0.1.0
        </span>
      </div>

      <div className="titlebar__controls">
        <button
          className="titlebar__btn"
          title="Minimize"
          onClick={() => isElectron && window.praxis!.minimize()}
        >
          <Minus size={13} />
        </button>
        <button
          className="titlebar__btn"
          title="Maximize"
          onClick={() => isElectron && window.praxis!.maximize()}
        >
          <Square size={11} />
        </button>
        <button
          className="titlebar__btn titlebar__btn--close"
          title="Close to tray"
          onClick={() => isElectron && window.praxis!.close()}
        >
          <X size={13} />
        </button>
      </div>
    </div>
  )
}
