import { FOCUS_MINUTES } from '../lib/constants'
import { formatClock, timerProgress, timerRemaining } from '../lib/store'
import type { DeskCommand, DeskState } from '../lib/types'
import { useNow } from '../lib/useDesk'

interface Props {
  state: DeskState
  dispatch: (command: DeskCommand) => void
}

export default function TimerPanel({ state, dispatch }: Props) {
  const now = useNow(250)
  const remaining = timerRemaining(state.timer, now)
  const progress = timerProgress(state.timer, now)
  const minutes = Math.round(state.timer.totalMs / 60000)
  const mode = state.timer.mode

  return (
    <section className="holo-panel" aria-labelledby="timer-title" data-testid="timer-panel">
      <div className="relative z-10 flex items-start justify-between gap-3">
        <div>
          <p className="label-xs">POMODORO RING</p>
          <h2 id="timer-title" className="mt-1 text-[17px] font-black text-cream">
            ⭕ 포모도로
          </h2>
        </div>
        <span className="chip">집중 {state.timer.rounds}회</span>
      </div>

      <div className="relative z-10 mt-4 flex items-center gap-5">
        <div
          className="ring-progress relative grid h-[132px] w-[132px] shrink-0 place-items-center rounded-full"
          style={{ ['--p' as string]: progress }}
          role="img"
          aria-label={`${mode === 'break' ? '휴식' : '집중'} 타이머 ${formatClock(remaining)} 남음`}
        >
          <div className="grid h-[112px] w-[112px] place-items-center rounded-full border border-white/8 bg-void/90 text-center">
            <div>
              <p className="num text-[26px] font-black leading-none text-cream" data-testid="timer-display">
                {formatClock(remaining)}
              </p>
              <p className="mt-1 text-[9.5px] font-bold uppercase tracking-[0.16em] text-mist/70">
                {mode === 'break' ? 'BREAK' : state.timer.running ? 'FOCUSING' : 'READY'}
              </p>
            </div>
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-[11px] leading-relaxed text-mist">
            {mode === 'break'
              ? '휴식 시간이에요. 손바닥을 1초 펴면 다시 시작합니다.'
              : '손바닥을 1초 펴거나 Space를 누르면 타이머가 시작·일시정지됩니다.'}
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              className="btn-primary flex-1 py-2.5 text-[12.5px]"
              onClick={() => dispatch({ type: 'toggleTimer' })}
              data-testid="timer-toggle"
            >
              {state.timer.running ? '⏸ 일시정지' : mode === 'break' ? '▶ 휴식 시작' : '▶ 집중 시작'}
            </button>
            <button
              type="button"
              className="btn-ghost px-3 py-2.5 text-[12px]"
              onClick={() => dispatch({ type: 'resetTimer' })}
              data-testid="timer-reset"
            >
              ⟲
            </button>
          </div>
        </div>
      </div>

      <div className="relative z-10 mt-4 flex items-center gap-1.5">
        <span className="mr-1 text-[10px] font-bold uppercase tracking-[0.16em] text-dim">
          LENGTH
        </span>
        {FOCUS_MINUTES.map((option) => (
          <button
            key={option}
            type="button"
            className={`btn-tab flex-1 text-[11.5px] ${minutes === option && mode === 'focus' ? 'btn-tab-active btn-tab-on' : ''}`}
            onClick={() => dispatch({ type: 'setFocusMinutes', minutes: option })}
            aria-pressed={minutes === option && mode === 'focus'}
          >
            {option}분
          </button>
        ))}
      </div>

      <div className="relative z-10 mt-3 flex items-center justify-between text-[10.5px] text-dim">
        <span>휴식은 자동으로 5분</span>
        <span className="num">
          {String(state.timer.rounds).padStart(2, '0')} rounds · {state.timer.running ? 'running' : 'ready'}
        </span>
      </div>
    </section>
  )
}
