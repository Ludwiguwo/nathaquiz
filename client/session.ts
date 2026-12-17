import { useEffect, useRef, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import type { Action, Entry, Session, Snapshot } from '../shared/types'

const params = new URLSearchParams(location.search)
export const obs = params.has('show')
export const hideCam = obs && params.get('hide') === '1'
export const broadcastSound = obs && params.get('sound') === '1'
export const invite = params.get('join')?.slice(0, 6)
const key = 'natha-session'
export function initialEntry(): Entry | null {
  if (obs) return { kind: 'show', code: params.get('show')!, token: location.hash.slice(1) }
  if (invite) return null
  if (params.get('test') === '1') return { kind: 'create', practice: true }
  return JSON.parse(sessionStorage.getItem(key) || 'null')
}
export type Send = (action: Action, done?: () => void) => void

export function useRoom(entry: Entry, exit: (error?: string) => void) {
  const [session, setSession] = useState<Session>()
  const [view, setView] = useState<Snapshot>()
  const [error, setError] = useState('')
  const [connected, setConnected] = useState(false)
  const socket = useRef<Socket | null>(null)
  useEffect(() => {
    const s = io({ auth: entry, forceNew: true, autoConnect: false, transports: ['websocket'] })
    socket.current = s
    s.on('session', (session: Session) => {
      if (!session.viewer) {
        s.auth = { kind: 'resume', code: session.code, token: session.token }
        sessionStorage.setItem(key, JSON.stringify(s.auth))
        history.replaceState(null, '', '/')
      }
      setSession(session)
      setConnected(true)
      setError('')
    })
    s.on('state', (snapshot: Snapshot) => setView(snapshot))
    s.on('denied', (error: string) => {
      if (!obs) sessionStorage.removeItem(key)
      exit(error)
    })
    s.on('disconnect', () => setConnected(false))
    s.on('connect_error', () => setError('Verbindung fehlgeschlagen. Wir versuchen es erneut.'))
    s.connect()
    return () => {
      s.removeAllListeners()
      s.disconnect()
    }
  }, [entry, exit])
  useEffect(() => {
    if (!error) return
    const handle = setTimeout(() => setError(''), 6000)
    return () => clearTimeout(handle)
  }, [error])

  const send: Send = (action, done) => {
    if (!socket.current?.connected || !view) return
    setError('')
    socket.current
      .timeout(7000)
      .emit('act', { version: view.version, action }, (timeout: Error | null, problem: string | null) => {
        if (timeout || problem) setError(problem || 'Keine Antwort vom Server.')
        else done?.()
      })
  }
  function leave() {
    const s = socket.current
    if (s?.connected && view?.phase === 'lobby') {
      s.off('denied')
      s.emit('leave')
    }
    if (!obs) sessionStorage.removeItem(key)
    exit()
  }
  return { socket: socket.current, view, session, error, connected, send, leave }
}
