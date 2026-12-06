import { useEffect, useRef, useState } from 'react'
import { focusAudio } from '../lib/audioClient'
import { SOUND_META } from '../lib/constants'
import type { DeskCommand, DeskState, SoundTrack } from '../lib/types'

interface Props {
  state: DeskState
  dispatch: (command: DeskCommand) => void
}

export default function SoundPanel({ state, dispatch }: Props) {
  const [unsupported, setUnsupported] = useState(false)
  const appliedRef = useRef<SoundTrack>('off')

  useEffect(() => {
    if (!focusAudio.isSupported()) {
      setUnsupported(true)
      return
    }
    if (appliedRef.current === 'off' && state.sound === 'off') return
    if (focusAudio.track === state.sound && appliedRef.current === state.sound) return
    appliedRef.current = state.sound
    void focusAudio.setTrack(state.sound, state.volume).then((ok) => {
      if (!ok) setUnsupported(true)
    })
  }, [state.sound, state.volume])

  useEffect(() => {
    focusAudio.setVolume(state.volume)
  }, [state.volume])

  const choose = (track: SoundTrack) => {
    dispatch({ type: 'sound', track })
    dispatch({ type: 'note', text: track === 'off' ? '집중 사운드 꺼짐' : '집중 사운드 켜짐' })
  }

  const playing = state.sound !== 'off'

  return (
    <section className="holo-panel" aria-labelledby="sound-title" data-testid="sound-panel">
      <div className="relative z-10 flex items-start justify-between gap-3">
        <div>
          <p className="label-xs">FOCUS SOUND</p>
          <h2 id="sound-title" className="mt-1 text-[17px] font-black text-cream">
            🎧 집중 사운드
          </h2>
        </div>
        <span className="chip">브라우저 합성</span>
      </div>

      <div className="relative z-10 mt-3 grid grid-cols-2 gap-1.5">
        {SOUND_META.map((item) => {
          const on = state.sound === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => choose(item.id)}
              aria-pressed={on}
              data-testid={`sound-${item.id}`}
              className={`rounded-xl border px-2.5 py-2.5 text-left transition ${
                on
                  ? 'border-holo/55 bg-holo/12'
                  : 'border-white/8 bg-white/[0.025] hover:border-white/20'
              }`}
            >
              <p className="flex items-center gap-1.5 text-[12px] font-black text-cream/90">
                <span aria-hidden="true">{item.emoji}</span>
                {item.label}
                {on && (
                  <span className="ml-auto flex items-end gap-0.5" aria-hidden="true">
                    {[0, 1, 2].map((bar) => (
                      <span
                        key={bar}
                        className="w-0.5 animate-pulse rounded-sm bg-holo"
                        style={{ height: 4 + bar * 3, animationDelay: `${bar * 0.18}s` }}
                      />
                    ))}
                  </span>
                )}
              </p>
              <p className="mt-0.5 text-[9.5px] leading-tight text-dim">{item.desc}</p>
            </button>
          )
        })}
        <button
          type="button"
          onClick={() => choose('off')}
          aria-pressed={!playing}
          data-testid="sound-off"
          className={`rounded-xl border px-2.5 py-2.5 text-left transition ${
            !playing
              ? 'border-white/30 bg-white/8'
              : 'border-white/8 bg-white/[0.025] hover:border-white/20'
          }`}
        >
          <p className="text-[12px] font-black text-cream/80">🔇 끄기</p>
          <p className="mt-0.5 text-[9.5px] text-dim">무음으로 작업</p>
        </button>
      </div>

      <div className="relative z-10 mt-3">
        <div className="flex items-center justify-between text-[10.5px] text-mist">
          <span>볼륨</span>
          <span className="num">{state.volume}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={state.volume}
          onChange={(event) => dispatch({ type: 'volume', value: Number(event.target.value) })}
          className="mt-1.5 w-full"
          aria-label="집중 사운드 볼륨"
          data-testid="sound-volume"
        />
      </div>

      <p className="relative z-10 mt-2 text-[10px] leading-relaxed text-dim">
        {unsupported
          ? '이 브라우저는 Web Audio를 지원하지 않아 사운드를 켤 수 없습니다.'
          : '외부 음원 파일 없이 코드·노이즈를 실시간 합성합니다. 탭을 숨기면 자동으로 멈춥니다.'}
      </p>
    </section>
  )
}
