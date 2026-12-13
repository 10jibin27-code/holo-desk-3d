import { describe, expect, it } from 'vitest'
import {
  createInitialState,
  DeskStore,
  formatClock,
  reduce,
  timerProgress,
  timerRemaining,
} from './store'

const T0 = 1_800_000_000_000

describe('reduce — 카드 이동', () => {
  it('다음/이전은 순환한다', () => {
    let state = createInitialState()
    state = reduce(state, { type: 'next' }, T0)
    expect(state.activeId).toBe('t2')
    state = reduce(state, { type: 'prev' }, T0)
    expect(state.activeId).toBe('t1')
    state = reduce(state, { type: 'prev' }, T0)
    expect(state.activeId).toBe('t5')
    state = reduce(state, { type: 'next' }, T0)
    expect(state.activeId).toBe('t1')
  })

  it('확대 토글', () => {
    let state = createInitialState()
    state = reduce(state, { type: 'expand' }, T0)
    expect(state.expandedId).toBe('t1')
    state = reduce(state, { type: 'expand' }, T0)
    expect(state.expandedId).toBeNull()
  })
})

describe('reduce — 완료', () => {
  it('완료하면 다음 미완료 카드로 넘어간다', () => {
    let state = createInitialState()
    state = reduce(state, { type: 'complete' }, T0)
    expect(state.tasks[0].done).toBe(true)
    expect(state.activeId).toBe('t2')
    state = reduce(state, { type: 'complete' }, T0)
    expect(state.tasks[1].done).toBe(true)
    expect(state.activeId).toBe('t3')
  })

  it('완료 취소는 그 자리에 머문다', () => {
    let state = createInitialState()
    state = reduce(state, { type: 'complete' }, T0)
    state = reduce(state, { type: 'focus', id: 't1' }, T0)
    state = reduce(state, { type: 'complete' }, T0)
    expect(state.tasks[0].done).toBe(false)
    expect(state.activeId).toBe('t1')
  })

  it('완료한 카드 이름을 lastAction으로 남겨 토스트에 쓴다', () => {
    const state = reduce(createInitialState(), { type: 'complete' }, T0)
    expect(state.lastAction).toBe('완료: 홀로그램 랜딩 첫 문장 다듬기')
    expect(state.activeId).toBe('t2')
  })
})

describe('reduce — 시연/손짓 분리', () => {
  it('시연을 열면 카메라(손짓)를 꺼서 권한을 찾지 않는다', () => {
    let state = createInitialState()
    state = reduce(state, { type: 'setGestureMode', on: true }, T0)
    state = reduce(state, { type: 'gestureStatus', status: 'running' }, T0)
    expect(state.gestureMode).toBe(true)

    state = reduce(state, { type: 'setDemo', demo: true }, T0)
    expect(state.demoMode).toBe(true)
    expect(state.gestureMode).toBe(false)
    expect(state.gestureStatus).toBe('off')
    expect(state.lastAction).toBe('숏폼 시연 HUD 켜짐')
  })

  it('시연 중 손짓 명령은 상태만 바꾸지 않고 무시되지 않는다(직접 켜면 다시 동작)', () => {
    let state = createInitialState()
    state = reduce(state, { type: 'setDemo', demo: true }, T0)
    state = reduce(state, { type: 'setGestureMode', on: true }, T0)
    expect(state.gestureMode).toBe(true)
    expect(state.gestureStatus).toBe('starting')
  })

  it('카메라가 없으면 상태가 no-camera로 남고 끄면 off로 돌아간다', () => {
    let state = reduce(createInitialState(), { type: 'setGestureMode', on: true }, T0)
    state = reduce(state, { type: 'gestureStatus', status: 'no-camera' }, T0)
    expect(state.gestureStatus).toBe('no-camera')
    expect(state.gestureMode).toBe(true)
    state = reduce(state, { type: 'setGestureMode', on: false }, T0)
    expect(state.gestureStatus).toBe('off')
  })
})

describe('reduce — 추가/삭제', () => {
  it('추가하면 맨 앞 카드가 활성화된다', () => {
    let state = createInitialState()
    state = reduce(state, { type: 'addTask', title: '우주 정거장 점검', tag: 'build' }, T0)
    expect(state.tasks).toHaveLength(6)
    expect(state.tasks[0].title).toBe('우주 정거장 점검')
    expect(state.tasks[0].tag).toBe('build')
    expect(state.activeId).toBe(state.tasks[0].id)
  })

  it('빈 제목은 무시한다', () => {
    const state = createInitialState()
    expect(reduce(state, { type: 'addTask', title: '   ' }, T0)).toBe(state)
  })

  it('삭제해도 활성 카드가 유효하다', () => {
    let state = createInitialState()
    state = reduce(state, { type: 'removeTask', id: 't1' }, T0)
    expect(state.tasks).toHaveLength(4)
    expect(state.tasks.some((task) => task.id === state.activeId)).toBe(true)
  })
})

describe('reduce — 타이머', () => {
  it('시작하면 종료 시각을 저장하고, 다시 누르면 남은 시간을 보존한다', () => {
    let state = createInitialState()
    state = reduce(state, { type: 'toggleTimer' }, T0)
    expect(state.timer.running).toBe(true)
    expect(state.timer.endsAt).toBe(T0 + 25 * 60_000)
    state = reduce(state, { type: 'toggleTimer' }, T0 + 60_000)
    expect(state.timer.running).toBe(false)
    expect(state.timer.remainingMs).toBe(24 * 60_000)
    expect(state.timer.endsAt).toBeNull()
  })

  it('집중이 끝나면 5분 휴식, 라운드 +1', () => {
    let state = createInitialState()
    state = reduce(state, { type: 'toggleTimer' }, T0)
    state = reduce(state, { type: 'tick', now: T0 + 25 * 60_000 - 1 }, T0)
    expect(state.timer.running).toBe(true)
    state = reduce(state, { type: 'tick', now: T0 + 25 * 60_000 }, T0)
    expect(state.timer.mode).toBe('break')
    expect(state.timer.running).toBe(false)
    expect(state.timer.totalMs).toBe(5 * 60_000)
    expect(state.timer.rounds).toBe(1)
  })

  it('휴식이 끝나면 다시 집중으로 돌아간다', () => {
    let state = createInitialState()
    state = reduce(state, { type: 'toggleTimer' }, T0)
    state = reduce(state, { type: 'tick', now: T0 + 25 * 60_000 }, T0)
    state = reduce(state, { type: 'toggleTimer' }, T0 + 25 * 60_000)
    state = reduce(state, { type: 'tick', now: T0 + 30 * 60_000 }, T0)
    expect(state.timer.mode).toBe('focus')
    expect(state.timer.rounds).toBe(1)
  })

  it('집중 시간 프리셋', () => {
    let state = createInitialState()
    state = reduce(state, { type: 'setFocusMinutes', minutes: 50 }, T0)
    expect(state.timer.totalMs).toBe(50 * 60_000)
    expect(state.timer.running).toBe(false)
  })

  it('남은 시간·진행률 계산', () => {
    let state = createInitialState()
    state = reduce(state, { type: 'toggleTimer' }, T0)
    expect(timerRemaining(state.timer, T0 + 5 * 60_000)).toBe(20 * 60_000)
    expect(timerProgress(state.timer, T0 + 5 * 60_000)).toBeCloseTo(0.8, 5)
    expect(formatClock(20 * 60_000)).toBe('20:00')
    expect(formatClock(0)).toBe('00:00')
  })
})

describe('DeskStore', () => {
  it('구독자에게 변경을 알리고, 같은 상태면 알리지 않는다', () => {
    const store = new DeskStore()
    let calls = 0
    const unsubscribe = store.subscribe(() => {
      calls += 1
    })
    store.dispatch({ type: 'next' }, T0)
    expect(calls).toBe(1)
    store.dispatch({ type: 'addTask', title: '   ' }, T0)
    expect(calls).toBe(1)
    unsubscribe()
    store.dispatch({ type: 'next' }, T0)
    expect(calls).toBe(1)
  })

  it('tick은 타이머가 끝났을 때만 상태를 바꾼다', () => {
    const store = new DeskStore()
    store.dispatch({ type: 'toggleTimer' }, T0)
    const before = store.getState()
    store.tick(T0 + 1000)
    expect(store.getState()).toBe(before)
    store.tick(T0 + 25 * 60_000)
    expect(store.getState().timer.mode).toBe('break')
  })
})
