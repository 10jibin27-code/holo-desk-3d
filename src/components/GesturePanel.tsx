import { useEffect, useRef, useState } from 'react'
import { GestureEngine, type GestureTelemetry, type Landmark } from '../lib/gesture'
import { HandTracker, type TrackerStatus } from '../lib/handTracker'
import { HandSimulator, type SimAction } from '../lib/handSim'
import type { DeskCommand, DeskState, GestureEvent, GestureStatus } from '../lib/types'

interface Props {
  state: DeskState
  dispatch: (command: DeskCommand) => void
}

const CONNECTIONS: Array<[number, number]> = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [0, 5],
  [5, 6],
  [6, 7],
  [7, 8],
  [5, 9],
  [9, 10],
  [10, 11],
  [11, 12],
  [9, 13],
  [13, 14],
  [14, 15],
  [15, 16],
  [13, 17],
  [17, 18],
  [18, 19],
  [19, 20],
  [0, 17],
]

const EMPTY: GestureTelemetry = {
  present: false,
  x: 0.5,
  y: 0.5,
  pinchRatio: 1,
  pinching: false,
  palmOpen: false,
  pinchProgress: 0,
  palmProgress: 0,
  swipeProgress: 0,
  lastGesture: '',
  fpsHint: 0,
}

const STATUS_TEXT: Record<TrackerStatus, string> = {
  idle: '카메라를 켜면 손짓이 시작됩니다',
  starting: '카메라 연결 중…',
  loading: '손 인식 모델 불러오는 중… (최초 1회 약 23MB)',
  running: '손을 화면 안에 보여 주세요',
  'permission-denied': '카메라 권한이 거부됐습니다 — 마우스·터치로 그대로 쓸 수 있어요',
  'no-camera': '카메라를 찾지 못했습니다 — 마우스·터치로 그대로 쓸 수 있어요',
  error: '손 인식을 시작하지 못했습니다',
}

function drawOverlay(
  canvas: HTMLCanvasElement | null,
  landmarks: Landmark[] | null,
  telemetry: GestureTelemetry,
  sim: boolean,
): void {
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const w = canvas.width
  const h = canvas.height
  ctx.clearRect(0, 0, w, h)

  if (sim) {
    const gradient = ctx.createLinearGradient(0, 0, 0, h)
    gradient.addColorStop(0, 'rgba(8, 18, 34, 0.95)')
    gradient.addColorStop(1, 'rgba(4, 8, 16, 0.95)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = 'rgba(94, 242, 255, 0.09)'
    ctx.lineWidth = 1
    for (let x = 0; x <= w; x += 24) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, h)
      ctx.stroke()
    }
    for (let y = 0; y <= h; y += 24) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(w, y)
      ctx.stroke()
    }
  }

  if (!landmarks) return

  const px = (landmark: Landmark) => ({ x: landmark.x * w, y: landmark.y * h })
  ctx.save()
  ctx.lineWidth = 2
  ctx.strokeStyle = telemetry.pinching ? 'rgba(123, 255, 200, 0.95)' : 'rgba(94, 242, 255, 0.85)'
  ctx.shadowColor = telemetry.pinching ? '#7bffc8' : '#5ef2ff'
  ctx.shadowBlur = 10
  for (const [a, b] of CONNECTIONS) {
    const p1 = px(landmarks[a])
    const p2 = px(landmarks[b])
    ctx.beginPath()
    ctx.moveTo(p1.x, p1.y)
    ctx.lineTo(p2.x, p2.y)
    ctx.stroke()
  }
  ctx.shadowBlur = 0
  landmarks.forEach((landmark, index) => {
    const point = px(landmark)
    const tip = [4, 8, 12, 16, 20].includes(index)
    ctx.beginPath()
    ctx.arc(point.x, point.y, tip ? 4 : 2.4, 0, Math.PI * 2)
    ctx.fillStyle = tip ? '#eef6ff' : 'rgba(170, 235, 255, 0.85)'
    ctx.fill()
  })

  // 핀치 진행 링
  if (telemetry.pinchProgress > 0) {
    const thumb = px(landmarks[4])
    const index = px(landmarks[8])
    const cx = (thumb.x + index.x) / 2
    const cy = (thumb.y + index.y) / 2
    ctx.beginPath()
    ctx.arc(cx, cy, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * telemetry.pinchProgress)
    ctx.strokeStyle = '#7bffc8'
    ctx.lineWidth = 3.5
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(cx, cy, 22, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(123, 255, 200, 0.2)'
    ctx.lineWidth = 1.5
    ctx.stroke()
  }

  // 손바닥 진행 링
  if (telemetry.palmProgress > 0) {
    const wrist = px(landmarks[0])
    const middle = px(landmarks[9])
    const cx = (wrist.x + middle.x) / 2
    const cy = (wrist.y + middle.y) / 2
    ctx.beginPath()
    ctx.arc(cx, cy, 40, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * telemetry.palmProgress)
    ctx.strokeStyle = '#ffcf7a'
    ctx.lineWidth = 3.5
    ctx.stroke()
  }
  ctx.restore()
}

export default function GesturePanel({ state, dispatch }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<GestureEngine>(new GestureEngine())
  const trackerRef = useRef<HandTracker | null>(null)
  const simRef = useRef<HandSimulator>(new HandSimulator())
  const lastLandmarks = useRef<Landmark[] | null>(null)
  const lastPublish = useRef(0)
  const publishRef = useRef<GestureTelemetry>(EMPTY)

  const [status, setStatus] = useState<TrackerStatus>('idle')
  const [detail, setDetail] = useState('')
  const [telemetry, setTelemetry] = useState<GestureTelemetry>(EMPTY)
  const [simMode, setSimMode] = useState(false)
  const [simRunning, setSimRunning] = useState(false)

  const enabled = state.gestureMode

  const handleEvents = (events: GestureEvent[]) => {
    for (const event of events) {
      if (event.type === 'swipe' && event.dir) dispatch({ type: event.dir })
      else if (event.type === 'pinchTap') dispatch({ type: 'expand' })
      else if (event.type === 'pinchHold') dispatch({ type: 'complete' })
      else if (event.type === 'palmHold') dispatch({ type: 'toggleTimer' })
    }
  }

  // 상단 헤더 버튼이 '손짓 켜짐'이라고 우기는 동안 카메라가 없을 수 있다.
  // 실제 트래커 상태를 스토어에 올려 버튼·배지·CAM 라벨을 같은 값으로 맞춘다.
  const publishStatus = (next: TrackerStatus | GestureStatus) => {
    const status: GestureStatus = next === 'idle' ? 'starting' : next
    dispatch({ type: 'gestureStatus', status })
  }

  const publish = (next: GestureTelemetry, force = false) => {
    const now = performance.now()
    const prev = publishRef.current
    const changed =
      prev.present !== next.present ||
      prev.pinching !== next.pinching ||
      prev.palmOpen !== next.palmOpen ||
      prev.lastGesture !== next.lastGesture ||
      Math.abs(prev.pinchProgress - next.pinchProgress) > 0.12 ||
      Math.abs(prev.palmProgress - next.palmProgress) > 0.12 ||
      Math.abs(prev.swipeProgress - next.swipeProgress) > 0.2
    if (!force && !changed) return
    if (!force && now - lastPublish.current < 140) return
    lastPublish.current = now
    publishRef.current = next
    setTelemetry(next)
  }

  // 카메라 또는 가상 손 루프
  useEffect(() => {
    engineRef.current.reset()
    lastLandmarks.current = null
    drawOverlay(canvasRef.current, null, EMPTY, simMode && enabled)
    publish(EMPTY, true)
    setDetail('')

    if (!enabled) {
      setStatus('idle')
      publishStatus('off')
      return
    }

    if (simMode) {
      setStatus('running')
      publishStatus('virtual')
      let raf = 0
      let lastVirtual = 0
      const feed = (t: number) => {
        const sample = simRef.current.sample(t)
        lastLandmarks.current = sample.landmarks
        const { events, telemetry: next } = engineRef.current.update(sample.landmarks, t, 1)
        if (events.length) handleEvents(events)
        drawOverlay(canvasRef.current, sample.landmarks, next, true)
        publish(next)
        if (sample.done && !simRef.current.isPlaying) {
          setSimRunning((prev) => (prev ? false : prev))
        }
      }
      const loop = (time: number) => {
        raf = requestAnimationFrame(loop)
        if (!lastVirtual) lastVirtual = time
        // 렌더 프레임이 느려도 손짓은 30Hz 가상 시간으로 판정한다 (실기기와 같은 감도)
        let guard = 0
        while (lastVirtual + 33 <= time && guard < 8) {
          lastVirtual += 33
          feed(lastVirtual)
          guard += 1
        }
        if (guard >= 8) lastVirtual = time
      }
      raf = requestAnimationFrame(loop)
      return () => cancelAnimationFrame(raf)
    }

    const video = videoRef.current
    if (!video) return
    setStatus('starting')
    publishStatus('starting')
    const tracker = new HandTracker({
      video,
      fps: window.matchMedia('(pointer: coarse)').matches ? 20 : 30,
      onStatus: (next, message) => {
        setStatus(next)
        publishStatus(next)
        if (message) setDetail(message)
      },
      onLandmarks: (landmarks, time, aspect) => {
        const frame = landmarks as Landmark[] | null
        lastLandmarks.current = frame
        const { events, telemetry: next } = engineRef.current.update(frame, time, aspect)
        if (events.length) handleEvents(events)
        drawOverlay(canvasRef.current, frame, next, false)
        publish(next)
      },
    })
    trackerRef.current = tracker
    void tracker.start()
    return () => {
      tracker.stop()
      trackerRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, simMode])

  const runSim = (action: SimAction) => {
    if (!enabled) dispatch({ type: 'setGestureMode', on: true })
    setSimMode(true)
    setSimRunning(true)
    simRef.current.play(action, performance.now())
  }

  // 카메라를 못 쓴 상태 — 버튼은 '켜짐'이 아니라 '가상 손 모드'로 보여 준다.
  const cameraUnavailable =
    enabled && !simMode && (status === 'no-camera' || status === 'permission-denied' || status === 'error')
  const modeChip = !enabled
    ? '꺼짐'
    : simMode
      ? '가상 손'
      : cameraUnavailable
        ? '가상 손 모드'
        : status === 'starting' || status === 'loading'
          ? '연결 중'
          : '켜짐'
  const camLabel = simMode ? 'SIM.HAND' : cameraUnavailable ? 'CAM.X' : 'CAM.0'

  const headline =
    status === 'running' && telemetry.present
      ? telemetry.lastGesture || (telemetry.pinching ? '핀치 인식 중…' : '손을 읽고 있어요')
      : status === 'running' && simMode
        ? simRunning
          ? '가상 손 시연 중…'
          : '가상 손이 준비됐습니다'
        : STATUS_TEXT[status]

  const gestureTiles = [
    {
      key: 'pinch',
      emoji: '🤏',
      label: '핀치',
      hint: '짧게 = 확대 · 1.1초 = 완료',
      progress: telemetry.pinchProgress,
      on: telemetry.pinching,
      color: '#7bffc8',
    },
    {
      key: 'palm',
      emoji: '🖐️',
      label: '손바닥 1초',
      hint: '타이머 시작/일시정지',
      progress: telemetry.palmProgress,
      on: telemetry.palmOpen,
      color: '#ffcf7a',
    },
    {
      key: 'swipe',
      emoji: '👆',
      label: '검지 스와이프',
      hint: '좌우로 넘겨 카드 이동',
      progress: telemetry.swipeProgress,
      on: telemetry.swipeProgress > 0.6,
      color: '#5ef2ff',
    },
  ]

  return (
    <section className="holo-panel overflow-hidden" aria-labelledby="gesture-title" data-testid="gesture-panel">
      <div className="relative z-10 flex items-start justify-between gap-3">
        <div>
          <p className="label-xs">GESTURE INPUT</p>
          <h2 id="gesture-title" className="mt-1 text-[17px] font-black text-cream">
            🖐️ 손짓 제어
          </h2>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-bold ${
            enabled
              ? cameraUnavailable || simMode
                ? 'border-holo/40 bg-holo/10 text-holo'
                : 'border-mint/40 bg-mint/10 text-mint'
              : 'border-white/12 bg-white/5 text-mist'
          }`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${enabled ? 'bg-current' : 'bg-dim'}`} />
          {modeChip}
        </span>
      </div>

      <p className="relative z-10 mt-2 text-[12px] leading-relaxed text-mist" data-testid="gesture-status">
        {headline}
        {detail && <span className="mt-1 block text-[11px] text-amber">{detail}</span>}
        {cameraUnavailable && (
          <span className="mt-1 block text-[11px] text-mist/80">
            카메라 없이도 동작합니다. 아래 <strong className="text-holo">가상 손</strong> 버튼으로 스와이프·핀치를 연습해 보세요.
          </span>
        )}
      </p>

      <div className="relative z-10 mt-3 overflow-hidden rounded-2xl border border-white/10 bg-void/70">
        <div className="relative aspect-[4/3] w-full">
          <video
            ref={videoRef}
            className={`absolute inset-0 h-full w-full scale-x-[-1] object-cover opacity-80 ${
              enabled && !simMode ? 'block' : 'hidden'
            }`}
            playsInline
            muted
            aria-hidden="true"
          />
          <canvas
            ref={canvasRef}
            width={320}
            height={240}
            className="absolute inset-0 h-full w-full scale-x-[-1]"
            aria-hidden="true"
            data-testid="gesture-overlay"
          />
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between p-2.5">
            <span className="rounded-md bg-void/70 px-1.5 py-0.5 font-mono text-[9px] tracking-[0.18em] text-holo/80">
              {camLabel}
            </span>
            {telemetry.present && (
              <span className="rounded-md bg-mint/15 px-1.5 py-0.5 font-mono text-[9px] tracking-[0.14em] text-mint">
                TRACKING
              </span>
            )}
          </div>
          {!enabled && (
            <div className="absolute inset-0 grid place-items-center bg-void/60 px-5 text-center">
              <div>
                <p className="text-[12.5px] font-bold text-cream/85">
                  카메라 권한은 이 버튼을 눌러야만 요청합니다
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-mist">
                  거부해도 괜찮아요. 드래그·클릭·키보드로 모든 기능이 동작합니다.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="relative z-10 mt-3 flex flex-wrap items-center gap-2">
        {!enabled ? (
          <button
            type="button"
            className="btn-primary flex-1 py-3 text-[13px]"
            onClick={() => dispatch({ type: 'setGestureMode', on: true })}
            data-testid="gesture-enable"
          >
            🖐️ 손짓 모드 켜기
          </button>
        ) : (
          <>
            <button
              type="button"
              className="btn-tab"
              onClick={() => setSimMode((prev) => !prev)}
              data-testid="gesture-sim-toggle"
            >
              {simMode ? '📷 실제 카메라' : '✨ 가상 손'}
            </button>
            <button
              type="button"
              className="btn-tab"
              onClick={() => dispatch({ type: 'setGestureMode', on: false })}
              data-testid="gesture-disable"
            >
              끄기
            </button>
            <p className="text-[10.5px] text-dim">영상은 기기 안에서만 처리됩니다</p>
          </>
        )}
      </div>

      <div className="relative z-10 mt-3 grid grid-cols-3 gap-2">
        {gestureTiles.map((tile) => (
          <div
            key={tile.key}
            className="rounded-xl border border-white/8 bg-white/[0.025] px-2.5 py-2"
            style={tile.on ? { borderColor: `${tile.color}66`, background: `${tile.color}12` } : undefined}
          >
            <p className="flex items-center gap-1 text-[11px] font-black text-cream/85">
              <span aria-hidden="true">{tile.emoji}</span>
              {tile.label}
            </p>
            <p className="mt-0.5 text-[9.5px] leading-tight text-dim">{tile.hint}</p>
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/8">
              <div
                className="h-full rounded-full transition-[width] duration-150"
                style={{
                  width: `${Math.round(Math.min(1, tile.progress) * 100)}%`,
                  background: tile.color,
                }}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="relative z-10 mt-3">
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-mist/50">
          카메라 없이 연습 (가상 손)
        </p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {(
            [
              ['swipeNext', '👆 스와이프'],
              ['pinchTap', '🤏 핀치'],
              ['pinchHold', '✊ 1.1초 유지'],
              ['palmHold', '🖐️ 손바닥 1초'],
            ] as Array<[SimAction, string]>
          ).map(([action, label]) => (
            <button
              key={action}
              type="button"
              className="btn-tab text-[11px]"
              onClick={() => runSim(action)}
              data-testid={`sim-${action}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
