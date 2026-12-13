import { BREAK_MINUTES, SEED_TASKS } from './constants'
import type { DeskCommand, DeskState, HoloTask, TimerState } from './types'

const MIN = 60_000

export type DeskAction = DeskCommand | { type: 'tick'; now: number }

export function createInitialState(): DeskState {
  return {
    tasks: SEED_TASKS.map((task) => ({ ...task })),
    activeId: SEED_TASKS[0].id,
    expandedId: null,
    timer: {
      mode: 'focus',
      running: false,
      endsAt: null,
      remainingMs: 25 * MIN,
      totalMs: 25 * MIN,
      rounds: 0,
    },
    sound: 'off',
    volume: 55,
    gestureMode: false,
    gestureStatus: 'off',
    demoMode: false,
    lastAction: '3D 데모 카드가 떠 있습니다. 손짓 없이도 드래그·키보드로 조작하세요.',
  }
}

export function timerRemaining(timer: TimerState, now: number): number {
  if (timer.running && timer.endsAt !== null) return Math.max(0, timer.endsAt - now)
  return Math.max(0, timer.remainingMs)
}

export function timerProgress(timer: TimerState, now: number): number {
  if (!timer.totalMs) return 0
  return Math.min(1, Math.max(0, timerRemaining(timer, now) / timer.totalMs))
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function activeIndex(tasks: HoloTask[], activeId: string): number {
  const index = tasks.findIndex((task) => task.id === activeId)
  return index === -1 ? 0 : index
}

function nextUndone(tasks: HoloTask[], from: number): string | null {
  for (let step = 1; step <= tasks.length; step += 1) {
    const task = tasks[(from + step) % tasks.length]
    if (!task.done) return task.id
  }
  return null
}

function beginPhase(mode: 'focus' | 'break', totalMs: number, rounds: number): TimerState {
  return {
    mode,
    running: false,
    endsAt: null,
    remainingMs: totalMs,
    totalMs,
    rounds,
  }
}

export function reduce(state: DeskState, action: DeskAction, now: number = Date.now()): DeskState {
  switch (action.type) {
    case 'next': {
      if (!state.tasks.length) return state
      const index = activeIndex(state.tasks, state.activeId)
      const task = state.tasks[(index + 1) % state.tasks.length]
      return { ...state, activeId: task.id, expandedId: null, lastAction: `다음 카드: ${task.title}` }
    }
    case 'prev': {
      if (!state.tasks.length) return state
      const index = activeIndex(state.tasks, state.activeId)
      const task = state.tasks[(index - 1 + state.tasks.length) % state.tasks.length]
      return { ...state, activeId: task.id, expandedId: null, lastAction: `이전 카드: ${task.title}` }
    }
    case 'focus': {
      if (!state.tasks.some((task) => task.id === action.id)) return state
      return { ...state, activeId: action.id, expandedId: null, lastAction: '카드를 앞으로 가져왔습니다' }
    }
    case 'expand': {
      const task = state.tasks.find((item) => item.id === state.activeId)
      if (!task) return state
      const expanded = state.expandedId === task.id ? null : task.id
      return {
        ...state,
        expandedId: expanded,
        lastAction: expanded ? `카드 확대: ${task.title}` : '카드 축소',
      }
    }
    case 'complete': {
      const task = state.tasks.find((item) => item.id === state.activeId)
      if (!task) return state
      const tasks = state.tasks.map((item) =>
        item.id === task.id ? { ...item, done: !item.done } : item,
      )
      const index = activeIndex(tasks, task.id)
      const nextId = tasks[index].done ? nextUndone(tasks, index) ?? task.id : task.id
      return {
        ...state,
        tasks,
        activeId: nextId,
        expandedId: null,
        lastAction: task.done ? `완료 취소: ${task.title}` : `완료: ${task.title}`,
      }
    }
    case 'addTask': {
      const title = action.title.trim()
      if (!title) return state
      const task: HoloTask = {
        id: `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
        title: title.slice(0, 80),
        tag: action.tag ?? 'quick',
        minutes: 15,
        done: false,
      }
      return {
        ...state,
        tasks: [task, ...state.tasks],
        activeId: task.id,
        expandedId: null,
        lastAction: `카드 추가: ${task.title}`,
      }
    }
    case 'removeTask': {
      if (state.tasks.length <= 1) return state
      const index = activeIndex(state.tasks, action.id)
      const tasks = state.tasks.filter((task) => task.id !== action.id)
      const fallback = tasks[Math.min(index, tasks.length - 1)]
      return {
        ...state,
        tasks,
        activeId: state.activeId === action.id ? fallback.id : state.activeId,
        expandedId: state.expandedId === action.id ? null : state.expandedId,
        lastAction: '카드를 지웠습니다',
      }
    }
    case 'toggleTimer': {
      const timer = state.timer
      if (timer.running && timer.endsAt !== null) {
        return {
          ...state,
          timer: {
            ...timer,
            running: false,
            remainingMs: Math.max(0, timer.endsAt - now),
            endsAt: null,
          },
          lastAction: '타이머 일시정지',
        }
      }
      const remaining = timer.remainingMs > 0 ? timer.remainingMs : timer.totalMs
      return {
        ...state,
        timer: { ...timer, running: true, endsAt: now + remaining, remainingMs: remaining },
        lastAction: timer.mode === 'break' ? '휴식 타이머 시작' : '집중 타이머 시작',
      }
    }
    case 'resetTimer': {
      const mode: 'focus' | 'break' = state.timer.mode === 'break' ? 'break' : 'focus'
      const total = mode === 'break' ? BREAK_MINUTES * MIN : state.timer.totalMs
      return {
        ...state,
        timer: beginPhase(mode, total, state.timer.rounds),
        lastAction: '타이머 리셋',
      }
    }
    case 'setFocusMinutes': {
      const minutes = Math.min(180, Math.max(1, Math.round(action.minutes)))
      return {
        ...state,
        timer: beginPhase('focus', minutes * MIN, state.timer.rounds),
        lastAction: `집중 시간 ${minutes}분`,
      }
    }
    case 'sound': {
      return {
        ...state,
        sound: action.track,
        lastAction:
          action.track === 'off'
            ? '집중 사운드 꺼짐'
            : `집중 사운드: ${action.track === 'lofi' ? '로파이' : action.track === 'rain' ? '빗소리' : '화이트노이즈'}`,
      }
    }
    case 'volume': {
      return { ...state, volume: Math.min(100, Math.max(0, Math.round(action.value))) }
    }
    case 'setDemo': {
      // 시연은 카메라 없이 바로 열린다. 손짓(카메라)은 시연을 닫은 뒤 따로 켠다.
      if (action.demo && !state.demoMode) {
        return {
          ...state,
          demoMode: true,
          gestureMode: false,
          gestureStatus: 'off',
          lastAction: '숏폼 시연 HUD 켜짐',
        }
      }
      return {
        ...state,
        demoMode: action.demo,
        lastAction: action.demo ? '숏폼 시연 HUD 켜짐' : '숏폼 시연 HUD 꺼짐',
      }
    }
    case 'setGestureMode': {
      return {
        ...state,
        gestureMode: action.on,
        gestureStatus: action.on ? 'starting' : 'off',
        lastAction: action.on ? '손짓 모드 켜기' : '손짓 모드 끄기',
      }
    }
    case 'gestureStatus': {
      if (state.gestureStatus === action.status) return state
      return { ...state, gestureStatus: action.status }
    }
    case 'note': {
      return { ...state, lastAction: action.text }
    }
    case 'tick': {
      const timer = state.timer
      if (!timer.running || timer.endsAt === null || action.now < timer.endsAt) return state
      if (timer.mode === 'focus') {
        return {
          ...state,
          timer: beginPhase('break', BREAK_MINUTES * MIN, timer.rounds + 1),
          lastAction: `집중 ${timer.rounds + 1}회 완료 — 5분 휴식`,
        }
      }
      return {
        ...state,
        timer: beginPhase('focus', timer.totalMs, timer.rounds),
        lastAction: '휴식 끝 — 다시 집중할 시간',
      }
    }
    default:
      return state
  }
}

/** React 밖에 있는 스토어. HoloScene·MediaPipe 루프가 직접 구독할 수 있다. */
export class DeskStore {
  private state: DeskState
  private listeners = new Set<() => void>()

  constructor(initial: DeskState = createInitialState()) {
    this.state = initial
  }

  getState = (): DeskState => this.state

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  dispatch = (action: DeskAction, now: number = Date.now()): void => {
    const next = reduce(this.state, action, now)
    if (next === this.state) return
    this.state = next
    for (const listener of this.listeners) listener()
  }

  tick = (now: number = Date.now()): void => {
    this.dispatch({ type: 'tick', now }, now)
  }
}

export const deskStore = new DeskStore()
