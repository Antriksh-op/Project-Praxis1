// Praxis WebSocket hook — connects to the Python engine at ws://localhost:8765
// Provides real-time gesture events, status, and camera preview frames.

import { useEffect, useRef, useState, useCallback } from 'react'

export type GestureType =
  | 'NONE' | 'PINCH' | 'OPEN_PALM' | 'FIST'
  | 'TWO_FINGERS' | 'SWIPE_LEFT' | 'SWIPE_RIGHT'
  | 'SWIPE_UP' | 'SWIPE_DOWN'

export interface GestureEvent {
  gesture: GestureType
  confidence: number
  action: string
  timestamp: number
  hand?: object
}

export interface EngineStatus {
  camera_ok: boolean
  engine_ok: boolean
  hand_detected: boolean
  hand_count: number
  state: string
  candidate: string
  candidate_frames: number
  confirm_frames_needed: number
  last_gesture: string
  last_action: string
  error?: string | null
}

export type WSConnectionState = 'connecting' | 'connected' | 'disconnected' | 'error'

export interface TrainingStatus {
  active: boolean
  gesture: string
  samples: number
  target: number
  complete?: boolean
}

const WS_URL = 'ws://localhost:8765'
const RECONNECT_DELAY_MS = 3000

export function usePraxisEngine() {
  const wsRef = useRef<WebSocket | null>(null)
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [connectionState, setConnectionState] = useState<WSConnectionState>('connecting')
  const [lastGesture, setLastGesture] = useState<GestureEvent | null>(null)
  const [gestureHistory, setGestureHistory] = useState<GestureEvent[]>([])
  const [status, setStatus] = useState<Partial<EngineStatus>>({})
  const [previewFrame, setPreviewFrame] = useState<string | null>(null)
  const [mappings, setMappings] = useState<Record<string, any>>({})
  const [trainingStatus, setTrainingStatus] = useState<TrainingStatus>({ active: false, gesture: '', samples: 0, target: 5 })

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return

    setConnectionState('connecting')
    const ws = new WebSocket(WS_URL)
    wsRef.current = ws

    ws.onopen = () => {
      setConnectionState('connected')
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current)
      // Request initial mappings
      ws.send(JSON.stringify({ cmd: 'get_mappings' }))
    }

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data)

        if (msg.type === 'status') {
          setStatus(msg)
          setConnectionState('connected')
        } else if (msg.type === 'gesture') {
          setLastGesture(msg)
          setGestureHistory(prev => [msg, ...prev].slice(0, 50))
        } else if (msg.type === 'frame') {
          setPreviewFrame(`data:image/jpeg;base64,${msg.data}`)
        } else if (msg.type === 'mappings') {
          setMappings(msg.data)
        } else if (msg.type === 'training_status') {
          setTrainingStatus({
            active: msg.active,
            gesture: msg.gesture ?? '',
            samples: msg.samples ?? 0,
            target: msg.target ?? 5,
            complete: msg.complete,
          })
        }
      } catch (_) {
        // Ignore malformed messages
      }
    }

    ws.onerror = () => {
      setConnectionState('error')
    }

    ws.onclose = () => {
      setConnectionState('disconnected')
      // Auto-reconnect
      reconnectTimer.current = setTimeout(connect, RECONNECT_DELAY_MS)
    }
  }, [])

  useEffect(() => {
    connect()
    return () => {
      reconnectTimer.current && clearTimeout(reconnectTimer.current)
      wsRef.current?.close()
    }
  }, [connect])

  const updateMapping = useCallback((gesture: string, actionConfig: any) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        cmd: 'update_mapping',
        gesture,
        action: actionConfig
      }))
    }
  }, [])

  const deleteMapping = useCallback((gesture: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        cmd: 'delete_mapping',
        gesture
      }))
    }
  }, [])

  const setActionsPaused = useCallback((paused: boolean) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        cmd: 'set_actions_paused',
        paused
      }))
    }
  }, [])

  const startTraining = useCallback((gestureName: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ cmd: 'start_training', gesture: gestureName }))
    }
  }, [])

  const stopTraining = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ cmd: 'stop_training' }))
    }
  }, [])

  return { connectionState, lastGesture, gestureHistory, status, previewFrame, mappings, trainingStatus, updateMapping, deleteMapping, setActionsPaused, startTraining, stopTraining }
}
