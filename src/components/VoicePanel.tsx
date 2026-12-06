import { useEffect, useRef, useState } from 'react'
import {
  createRecognition,
  type SpeechErrorLike,
  type SpeechEventLike,
  type SpeechRecognitionLike,
} from '../lib/speech'
import type { DeskCommand, DeskState } from '../lib/types'
import { describeCommand, parseVoiceCommand, VOICE_EXAMPLES, type VoiceCommand } from '../lib/voice'

interface Props {
  state: DeskState
  dispatch: (command: DeskCommand) => void
}

export function toDeskCommand(command: VoiceCommand): DeskCommand | null {
  switch (command.type) {
    case 'addTask':
      return { type: 'addTask', title: command.title, tag: 'quick' }
    case 'next':
    case 'prev':
    case 'complete':
    case 'expand':
    case 'toggleTimer':
    case 'resetTimer':
      return { type: command.type }
    case 'sound':
      return { type: 'sound', track: command.track }
    case 'setDemo':
      return { type: 'setDemo', demo: command.demo }
    default:
      return null
  }
}

export default function VoicePanel({ state, dispatch }: Props) {
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const [supported, setSupported] = useState(false)
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState('')
  const [log, setLog] = useState<Array<{ text: string; result: string; ok: boolean }>>([])
  const [text, setText] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    setSupported(!!createRecognition())
  }, [])

  const apply = (spoken: string) => {
    const command = parseVoiceCommand(spoken)
    const mapped = toDeskCommand(command)
    if (mapped) {
      dispatch(mapped)
    } else {
      dispatch({ type: 'note', text: `음성 명령을 알아듣지 못했어요: “${spoken}”` })
    }
    setLog((prev) =>
      [{ text: spoken, result: describeCommand(command), ok: !!mapped }, ...prev].slice(0, 3),
    )
  }

  const startListening = () => {
    if (!supported) {
      setError('이 브라우저는 음성 인식을 지원하지 않아요. 아래에 입력해 주세요.')
      return
    }
    setError('')
    const recognition = recognitionRef.current ?? createRecognition()
    if (!recognition) return
    recognitionRef.current = recognition
    recognition.onstart = () => setListening(true)
    recognition.onend = () => setListening(false)
    recognition.onerror = (event: SpeechErrorLike) => {
      setListening(false)
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setError('마이크 권한이 거부됐어요. 아래 텍스트 입력을 써 주세요.')
      } else if (event.error === 'no-speech') {
        setError('소리가 들리지 않았어요. 다시 눌러 말해 주세요.')
      } else if (event.error === 'aborted') {
        /* 사용자가 멈춘 경우 */
      } else {
        setError('음성 인식이 잠시 멈췄어요. 텍스트 입력은 언제나 됩니다.')
      }
    }
    recognition.onresult = (event: SpeechEventLike) => {
      let finalText = ''
      let partial = ''
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i]
        if (result.isFinal) finalText += result[0].transcript
        else partial += result[0].transcript
      }
      setInterim(partial)
      if (finalText.trim()) {
        setInterim('')
        apply(finalText.trim())
      }
    }
    try {
      recognition.start()
    } catch {
      setError('음성 인식을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.')
    }
  }

  const stopListening = () => {
    recognitionRef.current?.stop()
    setListening(false)
  }

  useEffect(() => () => recognitionRef.current?.abort(), [])

  const submitText = (value: string) => {
    const trimmed = value.trim()
    if (!trimmed) return
    apply(trimmed)
    setText('')
  }

  return (
    <section className="holo-panel overflow-hidden" aria-labelledby="voice-title" data-testid="voice-panel">
      <div className="relative z-10 flex items-start justify-between gap-3">
        <div>
          <p className="label-xs">VOICE INPUT</p>
          <h2 id="voice-title" className="mt-1 text-[17px] font-black text-cream">
            🎙️ 음성 명령
          </h2>
        </div>
        <span className="chip border-holo/25 bg-holo/8 text-holo">ko-KR</span>
      </div>

      <button
        type="button"
        className={`relative z-10 mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border px-4 py-4 text-[13.5px] font-black transition active:scale-[0.99] ${
          listening
            ? 'border-mint/60 bg-mint/15 text-mint'
            : 'border-holo/35 bg-holo/8 text-holo hover:bg-holo/12'
        }`}
        onPointerDown={startListening}
        onPointerUp={stopListening}
        onPointerLeave={() => listening && stopListening()}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            if (listening) stopListening()
            else startListening()
          }
        }}
        aria-pressed={listening}
        data-testid="voice-ptt"
      >
        <span className={`grid h-7 w-7 place-items-center rounded-full ${listening ? 'bg-mint/25' : 'bg-holo/15'}`}>
          {listening ? '◼' : '🎤'}
        </span>
        {listening ? '듣는 중… (놓으면 끝)' : '누르고 말하기'}
      </button>

      <p className="relative z-10 mt-1.5 text-[10.5px] leading-relaxed text-dim">
        Chrome 음성 인식은 오디오를 구글 서버에서 처리합니다. 마이크는 누르는 동안만 켜지고
        HoloDesk는 녹음을 저장하지 않습니다.
      </p>

      {interim && <p className="relative z-10 mt-1 text-[11px] text-cream/60">“{interim}”</p>}
      {error && (
        <p className="relative z-10 mt-1 text-[11px] font-bold text-amber" role="status">
          {error}
        </p>
      )}
      {!supported && (
        <p className="relative z-10 mt-1 text-[11px] text-amber">
          이 브라우저는 음성 인식을 지원하지 않습니다. 아래 명령을 눌러 바로 실행하세요.
        </p>
      )}

      <div className="relative z-10 mt-3 flex flex-wrap gap-1.5">
        {VOICE_EXAMPLES.map((example) => (
          <button
            key={example}
            type="button"
            className="btn-tab text-[10.5px]"
            onClick={() => {
              if (example.startsWith('할 일 추가')) {
                setText(example)
                submitText(example)
              } else {
                submitText(example)
              }
            }}
            data-testid={`voice-example-${example}`}
          >
            {example}
          </button>
        ))}
      </div>

      <form
        className="relative z-10 mt-3 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          submitText(text)
        }}
      >
        <input
          className="field flex-1"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="예: 할 일 추가 주간 회고 쓰기"
          aria-label="음성 명령을 텍스트로 입력"
          data-testid="voice-text-input"
        />
        <button type="submit" className="btn-ghost px-3.5 py-2.5 text-[12px]" data-testid="voice-send">
          실행
        </button>
      </form>

      {log.length > 0 && (
        <ul className="relative z-10 mt-2 space-y-1">
          {log.map((entry, index) => (
            <li key={`${entry.text}-${index}`} className="flex items-center gap-2 text-[10.5px]">
              <span className={entry.ok ? 'text-mint' : 'text-amber'}>{entry.ok ? '✓' : '!'}</span>
              <span className="truncate text-cream/60">“{entry.text}”</span>
              <span className="ml-auto shrink-0 text-dim">{entry.result}</span>
            </li>
          ))}
        </ul>
      )}

      <p className="relative z-10 mt-2 text-[10px] text-dim">
        현재 집중 카드: {state.tasks.find((task) => task.id === state.activeId)?.title ?? '없음'}
      </p>
    </section>
  )
}
