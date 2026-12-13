/** 홀로그램 작업실의 데이터 모델 */

export type TaskTag = 'deep' | 'idea' | 'build' | 'quick' | 'admin'

export interface HoloTask {
  id: string
  title: string
  tag: TaskTag
  /** 예상 소요(분) */
  minutes: number
  done: boolean
}

export type SoundTrack = 'off' | 'lofi' | 'white' | 'rain'

/** 손짓(카메라) 입력의 실제 상태 — 상단 버튼 라벨을 이 값으로 맞춘다. */
export type GestureStatus =
  | 'off'
  | 'starting'
  | 'loading'
  | 'running'
  | 'permission-denied'
  | 'no-camera'
  | 'error'
  | 'virtual'

export type TimerMode = 'idle' | 'focus' | 'break'

export interface TimerState {
  mode: TimerMode
  running: boolean
  /** 실행 중일 때 종료 시각(ms epoch). 멈춰 있으면 null */
  endsAt: number | null
  /** 멈춰 있을 때 남은 시간(ms) */
  remainingMs: number
  /** 현재 단계의 전체 길이(ms) */
  totalMs: number
  /** 완료한 집중 세션 수 */
  rounds: number
}

export interface DeskState {
  tasks: HoloTask[]
  activeId: string
  /** 확대(포커스)된 카드 id — 없으면 null */
  expandedId: string | null
  timer: TimerState
  sound: SoundTrack
  volume: number
  /** 손짓 모드(웹캠) 켜짐 여부 */
  gestureMode: boolean
  /** 손짓 입력의 실제 상태(카메라 없음·가상 손 등) */
  gestureStatus: GestureStatus
  /** 숏폼 시연 HUD */
  demoMode: boolean
  /** 마지막으로 실행한 명령의 사람이 읽을 설명 */
  lastAction: string
}

/** 마우스·터치·키보드·손짓·음성·자동 데모가 모두 거치는 단일 명령 버스 */
export type DeskCommand =
  | { type: 'next' }
  | { type: 'prev' }
  | { type: 'focus'; id: string }
  | { type: 'expand' }
  | { type: 'complete' }
  | { type: 'addTask'; title: string; tag?: TaskTag }
  | { type: 'removeTask'; id: string }
  | { type: 'toggleTimer' }
  | { type: 'resetTimer' }
  | { type: 'setFocusMinutes'; minutes: number }
  | { type: 'sound'; track: SoundTrack }
  | { type: 'volume'; value: number }
  | { type: 'setDemo'; demo: boolean }
  | { type: 'setGestureMode'; on: boolean }
  | { type: 'gestureStatus'; status: GestureStatus }
  | { type: 'note'; text: string }

export interface GestureEvent {
  type: 'swipe' | 'pinchTap' | 'pinchHold' | 'palmHold' | 'handLost' | 'handFound'
  /** swipe일 때만: next(왼쪽으로 넘김) / prev(오른쪽으로 넘김) */
  dir?: 'next' | 'prev'
  t: number
}
