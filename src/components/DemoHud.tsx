import { useEffect, useState } from 'react'
import { formatClock, deskStore, timerRemaining } from '../lib/store'
import { TAGS } from '../lib/constants'
import { useDeskState, useNow } from '../lib/useDesk'

export default function DemoHud() {
  const state = useDeskState()
  const now = useNow(250)
  const index = Math.max(0, state.tasks.findIndex((task) => task.id === state.activeId))
  const active = state.tasks[index]
  const tag = active ? (TAGS[active.tag] ?? TAGS.quick) : null
  const clock = new Date(now)
  const stamp = `${String(clock.getHours()).padStart(2, '0')}:${String(clock.getMinutes()).padStart(2, '0')}:${String(clock.getSeconds()).padStart(2, '0')}`
  const rawToast = state.lastAction
  const toast = /HUD|시연 모드/.test(rawToast)
    ? ''
    : rawToast.startsWith('완료: ')
      ? `✅ '${rawToast.slice(4)}' 완료 — 다음 카드로`
      : rawToast
  const [chromeVisible, setChromeVisible] = useState(true)

  useEffect(() => {
    let timer = window.setTimeout(() => setChromeVisible(false), 4000)
    const show = () => {
      setChromeVisible(true)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setChromeVisible(false), 4000)
    }
    window.addEventListener('pointermove', show)
    window.addEventListener('pointerdown', show)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pointermove', show)
      window.removeEventListener('pointerdown', show)
    }
  }, [])

  return (
    <div className="demo-hud" data-testid="demo-hud">
      <div className="flex items-start justify-between">
        <div>
          <p className="font-mono text-[10px] tracking-[0.32em] text-holo/85">HOLO.DESK / 2087</p>
          <p className="mt-1 font-mono text-[9px] tracking-[0.22em] text-cream/40">GESTURE WORKSPACE</p>
        </div>
        <div className="flex items-start gap-2">
          <div className="text-right">
            <p className="flex items-center justify-end gap-1.5 font-mono text-[10px] tracking-[0.16em] text-cream/75">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-400" />
              REC · {stamp}
            </p>
            <p className="mt-0.5 font-mono text-[9px] tracking-[0.18em] text-cream/35">
              CARD {String(index + 1).padStart(2, '0')} / {String(state.tasks.length).padStart(2, '0')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => deskStore.dispatch({ type: 'setDemo', demo: false })}
            className={`pointer-events-auto grid h-7 w-7 place-items-center rounded-full border border-white/20 bg-void/50 text-[11px] text-cream/60 backdrop-blur transition-opacity duration-500 ${
              chromeVisible ? 'opacity-100' : 'opacity-0'
            }`}
            aria-label="시연 모드 종료"
            data-testid="demo-exit"
          >
            ✕
          </button>
        </div>
      </div>

      <div>
        {toast && (
          <p className="mx-auto mb-2 w-fit max-w-[80%] truncate rounded-full border border-holo/30 bg-void/60 px-3 py-1 text-center text-[10.5px] font-bold text-holo/90 backdrop-blur">
            {toast}
          </p>
        )}
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="font-mono text-[9px] tracking-[0.24em] text-holo/70">NOW FOCUSING</p>
            <p className="mt-1 flex items-center gap-2 truncate text-[16px] font-black text-cream sm:text-[20px]">
              {active?.title ?? '카드 없음'}
              {tag && (
                <span
                  className="rounded-full px-2 py-0.5 text-[9.5px] font-bold"
                  style={{ background: `${tag.color}1f`, color: tag.color }}
                >
                  {tag.label}
                </span>
              )}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5 text-[9px] font-bold text-cream/55">
              <span className="rounded-full border border-white/15 px-2 py-0.5">👆 스와이프 = 카드</span>
              <span className="rounded-full border border-white/15 px-2 py-0.5">🤏 핀치 = 확대</span>
              <span className="rounded-full border border-white/15 px-2 py-0.5">🤏 1.1초 = 완료</span>
              <span className="rounded-full border border-white/15 px-2 py-0.5">🖐️ 1초 = 타이머</span>
            </div>
            <p className="mt-1.5 text-[8.5px] font-bold text-cream/35">
              시연은 카메라 없이 재생됩니다 · 손짓은 시연을 닫은 뒤 따로 켜기
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p className="num text-[30px] font-black leading-none text-holo sm:text-[36px]">
              {formatClock(timerRemaining(state.timer, now))}
            </p>
            <p className="text-[9px] font-bold tracking-[0.2em] text-cream/40">
              {state.timer.mode === 'break' ? 'BREAK' : state.timer.running ? 'RUNNING' : 'READY'}
            </p>
            <p className="mt-1 font-mono text-[8.5px] tracking-[0.12em] text-holo/45">
              holo.trendtopichub.com
            </p>
          </div>
        </div>
      </div>

      {[
        'left-4 top-14 border-l border-t',
        'right-4 top-14 border-r border-t',
        'left-4 bottom-24 border-l border-b',
        'right-4 bottom-24 border-r border-b',
      ].map((cls) => (
        <span
          key={cls}
          aria-hidden="true"
          className={`pointer-events-none absolute h-5 w-5 border-holo/25 ${cls}`}
        />
      ))}
    </div>
  )
}
