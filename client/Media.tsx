import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Mic, MicOff, RefreshCw, Video, VideoOff, Volume2, VolumeX } from 'lucide-react'
import type { Socket } from 'socket.io-client'
import { connectMedia, type Tracks } from './mediaTransport'
import './media.css'

type Input = 'video' | 'audio'
const obs = 'obs-only'

async function capture(kind: Input, selection: string) {
  const devices = navigator.mediaDevices
  if (!devices?.getUserMedia) throw new Error('Kamera und Mikrofon brauchen HTTPS oder localhost.')
  let id = selection
  if (selection === obs) {
    // Device labels may be hidden before permission. Never probe the default camera to unlock them.
    const all = await devices.enumerateDevices()
    const virtual = all.find(
      (device) => device.kind === 'videoinput' && /\bOBS Virtual ?Cam(era)?\b/i.test(device.label),
    )
    if (!virtual?.deviceId || !devices.getSupportedConstraints().deviceId)
      throw new Error(
        'OBS Virtual Camera ist nicht sichtbar. Starte die virtuelle Kamera in OBS und erlaube den Kamerazugriff in den Browser-Einstellungen. Deine Webcam bleibt aus.',
      )
    id = virtual.deviceId
  }
  const deviceId = id ? { exact: id } : undefined
  const stream = await devices.getUserMedia(
    kind === 'video'
      ? {
          video: { deviceId, width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 24 } },
        }
      : {
          audio: { deviceId, echoCancellation: true, noiseSuppression: true },
        },
  )
  return stream.getTracks()[0]
}

function useInput(kind: Input) {
  const [track, setTrack] = useState<MediaStreamTrack>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const current = useRef<MediaStreamTrack>(undefined)
  const request = useRef(0)
  useEffect(
    () => () => {
      request.current++
      current.current?.stop()
    },
    [],
  )
  function replace(next?: MediaStreamTrack) {
    request.current++
    current.current?.stop()
    current.current = next
    if (next)
      next.onended = () => {
        if (current.current !== next) return
        replace()
        setError('Gerät getrennt. Bitte erneut auswählen.')
      }
    setTrack(next)
    setBusy(false)
    setError('')
  }
  async function start(id: string) {
    const generation = ++request.current
    setBusy(true)
    setError('')
    try {
      const next = await capture(kind, id)
      if (generation !== request.current) return next.stop()
      replace(next)
    } catch (reason) {
      if (generation !== request.current) return
      setBusy(false)
      const name = kind === 'audio' ? 'Mikrofon' : 'Kamera'
      if (reason instanceof DOMException)
        setError(
          reason.name === 'NotAllowedError'
            ? name + ' gesperrt. Bitte Zugriff im Browser erlauben.'
            : name + ' nicht verfügbar. Prüfe, ob eine andere App das Gerät belegt.',
        )
      else setError(reason instanceof Error ? reason.message : name + ' nicht verfügbar.')
    }
  }
  // Transfer ownership of the exact preview track. Going live never opens a second device.
  function take() {
    const result = current.current
    current.current = undefined
    replace()
    return result
  }
  return { track, busy, error, start, replace, take }
}

type Media = {
  self: string
  viewer: boolean
  quiet: boolean
  remote: Record<string, Tracks>
  camera: ReturnType<typeof useInput>
  mic: ReturnType<typeof useInput>
  videoId: string
  setVideoId: (id: string) => void
  micId: string
  setMicId: (id: string) => void
  listening: boolean
  blocked: boolean
  toggleSound: () => void
  failed: boolean
  retry: () => void
}
const Context = createContext<Media | null>(null)
function useMedia() {
  const media = useContext(Context)
  if (!media) throw new Error('MediaProvider fehlt')
  return media
}

function VideoTrack({ track }: { track: MediaStreamTrack }) {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const video = ref.current!
    video.srcObject = new MediaStream([track])
    return () => {
      video.srcObject = null
    }
  }, [track])
  return <video className="av-video" ref={ref} autoPlay muted playsInline />
}

function AudioTrack({ track, blocked }: { track: MediaStreamTrack; blocked: () => void }) {
  const ref = useRef<HTMLAudioElement>(null)
  useEffect(() => {
    const audio = ref.current!
    const stream = new MediaStream([track])
    audio.srcObject = stream
    void audio.play().catch(() => {
      if (audio.srcObject === stream) blocked()
    })
    return () => {
      audio.srcObject = null
    }
  }, [track, blocked])
  return <audio ref={ref} />
}

type Props = {
  socket: Socket
  self: string
  quiet: boolean
  viewer: boolean
  audio: boolean
  excludeAudio?: string
  children: ReactNode
}
export function MediaProvider({ socket, self, quiet, viewer, audio, excludeAudio, children }: Props) {
  const camera = useInput('video')
  const mic = useInput('audio')
  const [videoId, setVideoId] = useState('')
  const [micId, setMicId] = useState('')
  const [remote, setRemote] = useState<Record<string, Tracks>>({})
  const [listening, setListening] = useState(audio)
  const [blocked, setBlocked] = useState(false)
  const onBlocked = useCallback(() => setBlocked(true), [])
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const output = useRef<HTMLDivElement>(null)
  const transport = useRef<ReturnType<typeof connectMedia>>(undefined)
  useEffect(() => {
    setFailed(false)
    transport.current = connectMedia(socket, viewer, { update: setRemote, fail: () => setFailed(true) })
    return () => transport.current?.close()
  }, [socket, self, viewer, attempt])
  useEffect(() => {
    if (viewer) return
    if (mic.track) mic.track.enabled = !quiet
    transport.current?.publish({ video: camera.track, audio: quiet ? undefined : mic.track })
  }, [camera.track, mic.track, quiet, viewer, attempt, socket, self])
  function toggleSound() {
    if (!blocked) return setListening(!listening)
    setBlocked(false)
    for (const element of output.current!.querySelectorAll('audio')) {
      void element.play().catch(() => setBlocked(true))
    }
  }
  return (
    <Context.Provider
      value={{
        self,
        viewer,
        quiet,
        camera,
        videoId,
        setVideoId,
        mic,
        micId,
        setMicId,
        remote,
        listening,
        blocked,
        toggleSound,
        failed,
        retry: () => setAttempt((n) => n + 1),
      }}
    >
      {children}
      <div hidden ref={output}>
        {listening &&
          Object.entries(remote).map(
            ([id, tracks]) =>
              tracks.audio &&
              id !== self &&
              id !== excludeAudio && <AudioTrack key={id} track={tracks.audio} blocked={onBlocked} />,
          )}
      </div>
    </Context.Provider>
  )
}

export function Camera({ id, fallback }: { id: string; fallback: ReactNode }) {
  const { self, camera, remote } = useMedia()
  const track = id === self ? camera.track : remote[id]?.video
  return track ? <VideoTrack track={track} /> : fallback
}

export function MediaControls({ onSettings }: { onSettings: () => void }) {
  const { viewer, quiet, camera, mic, micId, listening, blocked, toggleSound, failed, retry } = useMedia()
  if (viewer) return null
  const micLabel = quiet
    ? mic.track
      ? 'Stumm bis zur Auflösung. Mikrofon ganz ausschalten'
      : 'Mikrofon in der Antwortrunde stumm'
    : mic.track
      ? 'Mikrofon aus'
      : 'Mikrofon ein'
  const videoLabel = camera.track ? 'Kamera aus' : 'Kameravorschau öffnen'
  const soundLabel = blocked ? 'Ton freigeben' : listening ? 'Ton aus' : 'Ton ein'
  return (
    <div className="av-controls">
      <button
        type="button"
        className="icon"
        aria-label={videoLabel}
        title={videoLabel}
        aria-pressed={!!camera.track}
        onClick={() => (camera.track ? camera.replace() : onSettings())}
      >
        {camera.track ? <Video /> : <VideoOff />}
      </button>
      <button
        type="button"
        className="icon"
        aria-label={micLabel}
        title={micLabel}
        aria-pressed={!!mic.track && !quiet}
        disabled={(quiet && !mic.track) || mic.busy}
        onClick={() => (mic.track ? mic.replace() : mic.start(micId))}
      >
        {mic.track && !quiet ? <Mic /> : <MicOff />}
      </button>
      <button
        type="button"
        className={blocked ? 'tool' : 'icon'}
        title={soundLabel}
        aria-label={soundLabel}
        aria-pressed={listening && !blocked}
        onClick={toggleSound}
      >
        {listening && !blocked ? <Volume2 /> : <VolumeX />}
        {blocked && ' Ton freigeben'}
      </button>
      {failed && (
        <button
          type="button"
          className="icon"
          title="Videochat neu verbinden"
          aria-label="Videochat neu verbinden"
          onClick={retry}
        >
          <RefreshCw />
        </button>
      )}
      {(mic.error || camera.error) && (
        <button type="button" onClick={onSettings} className="av-alert">
          Gerät prüfen
        </button>
      )}
    </div>
  )
}

export function MediaSettings() {
  const { viewer, camera, videoId, setVideoId, mic, quiet, micId, setMicId, failed, retry } = useMedia()
  const preview = useInput('video')
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  useEffect(() => {
    const api = navigator.mediaDevices
    if (!api?.enumerateDevices || viewer) return
    function refresh() {
      void api
        .enumerateDevices()
        .then((all) => setDevices(all.filter((d) => d.label && d.deviceId)))
        .catch(() => {})
    }
    refresh()
    api.addEventListener('devicechange', refresh)
    return () => api.removeEventListener('devicechange', refresh)
  }, [viewer, preview.track, mic.track])
  if (viewer) return null
  return (
    <section className="av-settings">
      {failed && (
        <p role="alert">
          Videochat getrennt.{' '}
          <button type="button" className="btn" onClick={retry}>
            Neu verbinden
          </button>
        </p>
      )}
      <label>
        Kamera
        <select
          value={videoId}
          onChange={(event) => {
            preview.replace()
            setVideoId(event.target.value)
          }}
        >
          <option value="">Standardkamera</option>
          <option value={obs}>Nur OBS Virtual Camera</option>
          {devices
            .filter((d) => d.kind === 'videoinput')
            .map((d) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label}
              </option>
            ))}
        </select>
      </label>
      {preview.track || camera.track ? (
        <div className="av-preview">
          <VideoTrack track={preview.track ?? camera.track!} />
          <span>{preview.track ? 'Nur für dich' : 'Live'}</span>
        </div>
      ) : (
        <small>
          Streamst du mit OBS? Wähle „Nur OBS Virtual Camera“. So bleibt deine echte Kamera für OBS frei.
        </small>
      )}
      {(preview.error || camera.error) && <p role="alert">{preview.error || camera.error}</p>}
      <div className="av-actions">
        {preview.track ? (
          <>
            <button type="button" className="btn primary" onClick={() => camera.replace(preview.take())}>
              Live gehen
            </button>
            <button type="button" className="btn" onClick={() => preview.replace()}>
              Vorschau aus
            </button>
          </>
        ) : (
          <button
            type="button"
            className="btn"
            disabled={preview.busy}
            onClick={() => preview.start(videoId)}
          >
            {preview.busy ? 'Verbinde ...' : 'Vorschau starten'}
          </button>
        )}
        {camera.track && (
          <button type="button" className="btn" onClick={() => camera.replace()}>
            Kamera aus
          </button>
        )}
      </div>
      <label>
        Mikrofon
        <select
          value={micId}
          onChange={(event) => {
            mic.replace()
            setMicId(event.target.value)
          }}
        >
          <option value="">Standardmikrofon</option>
          {devices
            .filter((d) => d.kind === 'audioinput')
            .map((d) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label}
              </option>
            ))}
        </select>
      </label>
      {quiet && <small>Während der Antwort ist dein Mikrofon automatisch stumm.</small>}
      {mic.error && <p role="alert">{mic.error}</p>}
      <div className="av-actions">
        <button
          type="button"
          className="btn"
          disabled={mic.busy || (quiet && !mic.track)}
          onClick={() => (mic.track ? mic.replace() : mic.start(micId))}
        >
          {mic.track ? 'Mikrofon aus' : 'Mikrofon ein'}
        </button>
      </div>
    </section>
  )
}
