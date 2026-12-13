import { useEffect, useState } from 'react'
import { TAG_ORDER, TAGS } from '../lib/constants'
import type { DeskCommand, DeskState, TaskTag } from '../lib/types'

interface Props {
  state: DeskState
  dispatch: (command: DeskCommand) => void
}

export default function TaskBoard({ state, dispatch }: Props) {
  const [title, setTitle] = useState('')
  const [tag, setTag] = useState<TaskTag>('quick')
  const [memoryNotice, setMemoryNotice] = useState(false)
  const done = state.tasks.filter((task) => task.done).length

  // 카드를 추가하면(보드·음성 모두) 저장 범위를 알린다.
  useEffect(() => {
    if (!state.lastAction.startsWith('카드 추가')) return
    setMemoryNotice(true)
    const timer = window.setTimeout(() => setMemoryNotice(false), 8000)
    return () => window.clearTimeout(timer)
  }, [state.lastAction])

  return (
    <section className="holo-panel" aria-labelledby="tasks-title" data-testid="task-board">
      <div className="relative z-10 flex items-start justify-between gap-3">
        <div>
          <p className="label-xs">TASK DECK</p>
          <h2 id="tasks-title" className="mt-1 text-[17px] font-black text-cream">
            🗂️ 태스크 보드
          </h2>
        </div>
        <span className="chip">
          {done}/{state.tasks.length} 완료
        </span>
      </div>

      <form
        className="relative z-10 mt-3 space-y-2"
        onSubmit={(event) => {
          event.preventDefault()
          if (!title.trim()) return
          dispatch({ type: 'addTask', title, tag })
          setTitle('')
        }}
      >
        <div className="flex gap-2">
          <input
            className="field flex-1"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="새 카드: 무엇을 끝낼까요?"
            aria-label="새 할 일 제목"
            maxLength={80}
            data-testid="task-input"
          />
          <button type="submit" className="btn-primary px-4 py-2.5 text-[12.5px]" data-testid="task-add">
            추가
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {TAG_ORDER.map((id) => {
            const meta = TAGS[id]
            const on = tag === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTag(id)}
                className="rounded-full border px-2.5 py-1 text-[10.5px] font-bold transition"
                style={{
                  borderColor: on ? `${meta.color}88` : 'rgba(255,255,255,0.09)',
                  background: on ? `${meta.color}18` : 'rgba(255,255,255,0.03)',
                  color: on ? meta.color : 'rgba(238,244,255,0.55)',
                }}
                aria-pressed={on}
              >
                {meta.emoji} {meta.label}
              </button>
            )
          })}
        </div>
        {memoryNotice && (
          <p
            className="rounded-lg border border-amber/30 bg-amber/10 px-2.5 py-1.5 text-[10px] leading-relaxed text-amber/90"
            role="status"
            data-testid="memory-notice"
          >
            브라우저 메모리에만 저장되며 새로고침하면 초기화됩니다.
          </p>
        )}
      </form>

      <ul className="relative z-10 mt-3 max-h-[268px] space-y-1.5 overflow-y-auto pr-1" data-testid="task-list">
        {state.tasks.map((task) => {
          const meta = TAGS[task.tag] ?? TAGS.quick
          const active = task.id === state.activeId
          return (
            <li key={task.id} data-testid="task-item">
              <div
                className={`group flex items-center gap-2.5 rounded-xl border px-2.5 py-2 transition ${
                  active
                    ? 'border-holo/40 bg-holo/8'
                    : 'border-white/7 bg-white/[0.02] hover:border-white/15'
                }`}
              >
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'focus', id: task.id })}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  aria-label={`${task.title} 카드로 이동`}
                >
                  <span
                    className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-[11px]"
                    style={{ background: `${meta.color}1c`, color: meta.color }}
                    aria-hidden="true"
                  >
                    {meta.emoji}
                  </span>
                  <span className="min-w-0">
                    <span
                      className={`block truncate text-[12.5px] font-bold ${
                        task.done ? 'text-cream/35 line-through' : 'text-cream/90'
                      }`}
                    >
                      {task.title}
                    </span>
                    <span className="block text-[9.5px] text-dim">
                      {meta.label} · {task.minutes}분{active ? ' · 지금 카드' : ''}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    dispatch({ type: 'focus', id: task.id })
                    dispatch({ type: 'complete' })
                  }}
                  className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border text-[11px] transition ${
                    task.done
                      ? 'border-mint/60 bg-mint/15 text-mint'
                      : 'border-white/20 text-transparent hover:border-mint/60 hover:text-mint/70'
                  }`}
                  aria-label={task.done ? `${task.title} 완료 취소` : `${task.title} 완료`}
                  aria-pressed={task.done}
                >
                  ✓
                </button>
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'removeTask', id: task.id })}
                  className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] text-dim/60 opacity-60 transition hover:bg-white/6 hover:text-rose-300 hover:opacity-100 group-hover:opacity-100"
                  aria-label={`${task.title} 삭제`}
                >
                  ✕
                </button>
              </div>
            </li>
          )
        })}
      </ul>
      <p className="relative z-10 mt-2 text-[10px] text-dim">
        방향키 ←/→로 카드 이동, Enter로 확대, Space로 타이머. 저장은 브라우저 메모리에만 저장되며
        새로고침하면 초기화됩니다.
      </p>
    </section>
  )
}
