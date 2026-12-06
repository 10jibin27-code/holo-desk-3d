import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent } from 'react'
import { formatClock, timerProgress, timerRemaining } from '../lib/store'
import type { DeskCommand, DeskState } from '../lib/types'
import { useNow } from '../lib/useDesk'
import { HoloScene } from '../three/HoloScene'

interface Props {
  state: DeskState
  dispatch: (command: DeskCommand) => void
  fullscreen?: boolean
}

/**
 * 3D 캔버스 + DOM 폴백. WebGL이 없으면 캔버스 없이 안내를 띄우고
 * 아래 카드 보드(마우스·터치·키보드)로 모든 기능을 그대로 쓸 수 있다.
 */
export default function HoloStage({ state, dispatch, fullscreen = false }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<HoloScene | null>(null)
  const [failed, setFailed] = useState(false)
  const now = useNow(250)
  const dragRef = useRef<{ x: number; y: number; moved: boolean } | null>(null)
  const lastWheel = useRef(0)

  const activeIndex = Math.max(
    0,
    state.tasks.findIndex((task) => task.id === state.activeId),
  )

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let scene: HoloScene | null = null
    try {
      const mobile = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 720
      scene = new HoloScene(canvas, { mobile })
      scene.onSelect = (index) => {
        const task = deskStoreTask(index)
        if (task) dispatch({ type: 'focus', id: task })
      }
      sceneRef.current = scene
    } catch {
      setFailed(true)
      return
    }
    const onLost = (event: Event) => {
      event.preventDefault()
      setFailed(true)
    }
    canvas.addEventListener('webglcontextlost', onLost)
    return () => {
      canvas.removeEventListener('webglcontextlost', onLost)
      scene?.dispose()
      sceneRef.current = null
    }
    // dispatch는 스토어 메서드라 안정적이다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 최신 tasks를 참조하기 위한 얇은 브리지
  const tasksRef = useRef(state.tasks)
  tasksRef.current = state.tasks
  function deskStoreTask(index: number): string | undefined {
    return tasksRef.current[index]?.id
  }

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return
    scene.setState({
      tasks: state.tasks,
      activeIndex,
      expanded: state.expandedId === state.activeId,
      timerProgress: timerProgress(state.timer, now),
      timerLabel: formatClock(timerRemaining(state.timer, now)),
      timerRunning: state.timer.running,
      timerMode: state.timer.mode,
      demo: state.demoMode,
    })
  }, [state, activeIndex, now])

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    dragRef.current = { x: event.clientX, y: event.clientY, moved: false }
  }

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    dragRef.current = null
    if (!drag) return
    const dx = event.clientX - drag.x
    const dy = event.clientY - drag.y
    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      dispatch({ type: dx < 0 ? 'next' : 'prev' })
    }
  }

  const onWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : 0
    if (Math.abs(delta) < 18) return
    const time = Date.now()
    if (time - lastWheel.current < 420) return
    lastWheel.current = time
    dispatch({ type: delta > 0 ? 'next' : 'prev' })
  }

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      dispatch({ type: 'next' })
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      dispatch({ type: 'prev' })
    } else if (event.key === 'Enter') {
      event.preventDefault()
      dispatch({ type: 'expand' })
    } else if (event.key === ' ') {
      event.preventDefault()
      dispatch({ type: 'toggleTimer' })
    }
  }

  const task = state.tasks[activeIndex]
  const doneCount = state.tasks.filter((item) => item.done).length

  return (
    <div
      className={`stage relative w-full touch-pan-y select-none outline-none ${
        fullscreen ? 'h-[100dvh] rounded-none border-0' : 'h-[clamp(360px,calc(100dvh-415px),620px)]'
      }`}
      tabIndex={0}
      role="application"
      aria-label="3D 홀로그램 작업실. 좌우 방향키로 카드 이동, Enter로 확대, Space로 타이머."
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onWheel={onWheel}
      data-testid="holo-stage"
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full"
        aria-hidden="true"
        data-testid="holo-canvas"
      />
      <div className="scan-sweep" aria-hidden="true" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[4] h-28 bg-gradient-to-t from-void/85 via-void/35 to-transparent"
      />

      {failed && (
        <div className="absolute inset-0 z-10 grid place-items-center px-6 text-center">
          <div>
            <p className="text-[13px] font-bold text-amber">이 브라우저에서는 3D를 표시할 수 없습니다.</p>
            <p className="mt-2 max-w-[320px] text-[12px] leading-relaxed text-mist">
              그래도 괜찮아요. 아래 카드 보드와 타이머·사운드가 모두 그대로 동작합니다.
            </p>
          </div>
        </div>
      )}

      {/* HUD — 시연 모드에서는 DemoHud가 정보를 맡는다 */}
      {!fullscreen && (
      <div className="pointer-events-none absolute inset-0 z-[5] flex flex-col justify-between p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="pointer-events-auto">
            <div className="flex items-center gap-2">
              <span className="relative grid h-2 w-2 place-items-center">
                <span className="absolute h-2 w-2 animate-ping rounded-full bg-mint/70" />
                <span className="h-1.5 w-1.5 rounded-full bg-mint" />
              </span>
              <p className="font-mono text-[10px] tracking-[0.28em] text-holo/80">HOLO.DESK / LIVE</p>
            </div>
            <p className="mt-1 hidden text-[11px] font-bold text-cream/60 sm:block">
              {state.tasks.length}장의 카드 · {doneCount}장 완료
            </p>
          </div>

          <div className="pointer-events-auto rounded-xl border border-white/10 bg-void/45 px-3 py-1.5 text-right backdrop-blur-md sm:rounded-2xl sm:px-3.5 sm:py-2">
            <p className="font-mono text-[9px] tracking-[0.18em] text-mist/70 sm:text-[10px]">
              {state.timer.mode === 'break' ? 'BREAK' : 'FOCUS'} · {state.timer.running ? 'ON' : 'READY'}
            </p>
            <p className="num text-[18px] font-black leading-tight text-cream sm:text-[22px]" data-testid="stage-timer">
              {formatClock(timerRemaining(state.timer, now))}
            </p>
            <p className="hidden text-[10px] font-bold text-mist/70 sm:block">
              {state.sound === 'off'
                ? '사운드 꺼짐'
                : state.sound === 'lofi'
                  ? '🎧 로파이'
                  : state.sound === 'rain'
                    ? '🌧️ 빗소리'
                    : '🌫️ 화이트노이즈'}
            </p>
          </div>
        </div>

        <div className="flex items-end justify-between gap-3">
          <div className="pointer-events-auto max-w-[62%]">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-mist/60">ACTIVE CARD</p>
            <p className="truncate text-[15px] font-black text-cream sm:text-[17px]" data-testid="active-task">
              {task ? task.title : '카드가 없습니다'}
            </p>
            {state.expandedId === state.activeId && (
              <p className="mt-1 inline-flex rounded-full border border-holo/40 bg-holo/10 px-2 py-0.5 text-[10px] font-bold text-holo">
                확대 보기 · Enter 또는 핀치로 닫기
              </p>
            )}
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => dispatch({ type: 'prev' })}
              className="grid h-9 w-9 place-items-center rounded-full border border-white/12 bg-void/50 text-cream/80 backdrop-blur transition hover:border-holo/50 hover:text-holo"
              aria-label="이전 카드"
            >
              ←
            </button>
            <div className="flex items-center gap-1 px-1" aria-hidden="true">
              {state.tasks.slice(0, 7).map((item, index) => (
                <span
                  key={item.id}
                  className={`h-1.5 rounded-full transition-all ${
                    index === activeIndex ? 'w-4 bg-holo' : 'w-1.5 bg-white/25'
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => dispatch({ type: 'next' })}
              className="grid h-9 w-9 place-items-center rounded-full border border-white/12 bg-void/50 text-cream/80 backdrop-blur transition hover:border-holo/50 hover:text-holo"
              aria-label="다음 카드"
            >
              →
            </button>
          </div>
        </div>
      </div>
      )}

      {!state.gestureMode && !failed && !fullscreen && (
        <p className="pointer-events-none absolute bottom-3 left-1/2 z-[6] hidden -translate-x-1/2 whitespace-nowrap rounded-full border border-white/10 bg-void/50 px-3 py-1 text-[10.5px] font-bold text-cream/55 backdrop-blur sm:block">
          드래그 · ←/→ · 휠로 카드 넘기기
        </p>
      )}
    </div>
  )
}
