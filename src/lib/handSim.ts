import type { Landmark } from './gesture'
import { makeHandLandmarks } from './handPose'

export type SimAction = 'swipeNext' | 'swipePrev' | 'pinchTap' | 'pinchHold' | 'palmHold' | 'reset'

interface Pose {
  x: number
  y: number
  pinch?: boolean
  fist?: boolean
}

interface Step {
  duration: number
  from: Pose
  to: Pose
}

const NEUTRAL: Pose = { x: 0.5, y: 0.58, fist: true }

function buildScript(action: SimAction): Step[] {
  switch (action) {
    case 'swipeNext':
      return [
        { duration: 80, from: { x: 0.74, y: 0.58 }, to: { x: 0.7, y: 0.58 } },
        { duration: 300, from: { x: 0.7, y: 0.58 }, to: { x: 0.24, y: 0.57 } },
        { duration: 280, from: { x: 0.24, y: 0.57 }, to: { x: 0.24, y: 0.57 } },
      ]
    case 'swipePrev':
      return [
        { duration: 80, from: { x: 0.24, y: 0.58 }, to: { x: 0.28, y: 0.58 } },
        { duration: 300, from: { x: 0.28, y: 0.58 }, to: { x: 0.76, y: 0.57 } },
        { duration: 280, from: { x: 0.76, y: 0.57 }, to: { x: 0.76, y: 0.57 } },
      ]
    case 'pinchTap':
      return [
        { duration: 70, from: { x: 0.5, y: 0.55 }, to: { x: 0.5, y: 0.55, pinch: true } },
        { duration: 260, from: { x: 0.5, y: 0.55, pinch: true }, to: { x: 0.5, y: 0.55, pinch: true } },
        { duration: 110, from: { x: 0.5, y: 0.55, pinch: true }, to: { x: 0.5, y: 0.55 } },
      ]
    case 'pinchHold':
      return [
        { duration: 70, from: { x: 0.5, y: 0.55 }, to: { x: 0.5, y: 0.55, pinch: true } },
        { duration: 1350, from: { x: 0.5, y: 0.55, pinch: true }, to: { x: 0.5, y: 0.55, pinch: true } },
        { duration: 140, from: { x: 0.5, y: 0.55, pinch: true }, to: { x: 0.5, y: 0.55 } },
      ]
    case 'palmHold':
      return [
        { duration: 1250, from: { x: 0.5, y: 0.55 }, to: { x: 0.5, y: 0.55 } },
        { duration: 120, from: { x: 0.5, y: 0.55 }, to: { x: 0.5, y: 0.55, fist: true } },
      ]
    default:
      return [{ duration: 1, from: NEUTRAL, to: NEUTRAL }]
  }
}

/**
 * 카메라 없이 손짓을 연습·시연하는 가상 손.
 * 같은 GestureEngine·같은 그리기 경로를 쓰므로 실제 카메라와 동작이 같다.
 */
export class HandSimulator {
  private steps: Step[] = []
  private index = 0
  private startedAt = 0
  private playing = false
  /** 대기 중인 동작. 첫 프레임이 실제로 그려질 때 시작한다 (카메라 정리 지연 대응) */
  private pending: SimAction | null = null

  get isPlaying(): boolean {
    return this.playing || this.pending !== null
  }

  play(action: SimAction, _now: number): void {
    this.pending = action
    this.playing = false
    this.steps = []
    this.index = 0
  }

  sample(now: number): { landmarks: Landmark[]; pose: Pose; done: boolean } {
    if (this.pending) {
      this.steps = buildScript(this.pending)
      this.index = 0
      this.startedAt = now
      this.playing = true
      this.pending = null
    }
    if (!this.playing) {
      return {
        landmarks: makeHandLandmarks({ screenX: NEUTRAL.x, screenY: NEUTRAL.y, scale: 1.55, fist: NEUTRAL.fist }),
        pose: NEUTRAL,
        done: true,
      }
    }
    let elapsed = now - this.startedAt
    let step = this.steps[this.index]
    while (step && elapsed > step.duration) {
      elapsed -= step.duration
      this.index += 1
      step = this.steps[this.index]
    }
    if (!step) {
      this.playing = false
      return { landmarks: makeHandLandmarks({ screenX: NEUTRAL.x, screenY: NEUTRAL.y, scale: 1.55, fist: NEUTRAL.fist }), pose: NEUTRAL, done: true }
    }
    const progress = Math.min(1, Math.max(0, elapsed / step.duration))
    const pose: Pose = {
      x: step.from.x + (step.to.x - step.from.x) * progress,
      y: step.from.y + (step.to.y - step.from.y) * progress,
      pinch: progress > 0.35 ? step.to.pinch : step.from.pinch,
      fist: progress > 0.35 ? step.to.fist : step.from.fist,
    }
    return {
      landmarks: makeHandLandmarks({ screenX: pose.x, screenY: pose.y, scale: 1.55, pinch: pose.pinch, fist: pose.fist }),
      pose,
      done: false,
    }
  }
}
