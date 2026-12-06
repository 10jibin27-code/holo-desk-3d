import { describe, expect, it } from 'vitest'
import { GestureEngine } from './gesture'
import type { GestureEvent } from './types'
import { makeHandLandmarks } from './handPose'

interface Pose {
  x: number
  y?: number
  pinch?: boolean
  ratio?: number
  fist?: boolean
}

type PoseAt = (t: number) => Pose | null

function simulate(fps: number, duration: number, poseAt: PoseAt, aspect = 1) {
  const engine = new GestureEngine()
  const events: Array<GestureEvent & { at: number }> = []
  let telemetryTail = engine.update(null, 0).telemetry
  const step = 1000 / fps
  for (let t = 0; t <= duration; t += step) {
    const pose = poseAt(t)
    const lm = pose
      ? makeHandLandmarks({
          screenX: pose.x,
          screenY: pose.y ?? 0.55,
          pinch: pose.pinch,
          pinchRatio: pose.ratio,
          fist: pose.fist,
        })
      : null
    const result = engine.update(lm, t, aspect)
    telemetryTail = result.telemetry
    events.push(...result.events.map((event) => ({ ...event, at: t })))
  }
  return { events, telemetry: telemetryTail }
}

const lerp = (a: number, b: number, p: number) => a + (b - a) * Math.min(1, Math.max(0, p))

describe('GestureEngine — 스와이프', () => {
  for (const fps of [15, 30, 60]) {
    it(`${fps}fps: 오른쪽 → 왼쪽 빠른 이동은 next 1회`, () => {
      const { events } = simulate(fps, 700, (t) => {
        if (t < 150) return { x: 0.74 }
        if (t < 380) return { x: lerp(0.74, 0.26, (t - 150) / 230) }
        return { x: 0.26 }
      })
      const swipes = events.filter((event) => event.type === 'swipe')
      expect(swipes).toHaveLength(1)
      expect(swipes[0].dir).toBe('next')
    })

    it(`${fps}fps: 손을 되돌려도 반대 스와이프가 생기지 않는다`, () => {
      const { events } = simulate(fps, 1000, (t) => {
        if (t < 150) return { x: 0.74 }
        if (t < 350) return { x: lerp(0.74, 0.26, (t - 150) / 200) }
        if (t < 520) return { x: lerp(0.26, 0.78, (t - 350) / 170) }
        return { x: 0.78 }
      })
      const swipes = events.filter((event) => event.type === 'swipe')
      expect(swipes).toHaveLength(1)
      expect(swipes[0].dir).toBe('next')
    })
  }

  it('천천히 1.5초 동안 이동하면 스와이프가 아니다', () => {
    const { events } = simulate(60, 1800, (t) => ({
      x: lerp(0.3, 0.72, t / 1500),
    }))
    expect(events.filter((event) => event.type === 'swipe')).toHaveLength(0)
  })

  it('손이 들어온 첫 150ms 움직임은 무시한다', () => {
    const { events } = simulate(60, 600, (t) => {
      if (t < 120) return { x: lerp(0.2, 0.7, t / 120) }
      return { x: 0.7 }
    })
    expect(events.filter((event) => event.type === 'swipe')).toHaveLength(0)
  })

  it('세로로 크게 흔들리면 스와이프가 아니다', () => {
    const { events } = simulate(60, 600, (t) => {
      if (t < 150) return { x: 0.7, y: 0.4 }
      if (t < 350) return { x: lerp(0.7, 0.3, (t - 150) / 200), y: lerp(0.4, 0.8, (t - 150) / 200) }
      return { x: 0.3, y: 0.8 }
    })
    expect(events.filter((event) => event.type === 'swipe')).toHaveLength(0)
  })
})

describe('GestureEngine — 핀치', () => {
  it('짧게 집었다 놓으면 확대 탭 1회', () => {
    const { events } = simulate(60, 700, (t) => {
      if (t < 100) return { x: 0.5 }
      if (t < 400) return { x: 0.5, ratio: 0.2 }
      return { x: 0.5 }
    })
    expect(events.filter((event) => event.type === 'pinchTap')).toHaveLength(1)
    expect(events.filter((event) => event.type === 'pinchHold')).toHaveLength(0)
  })

  it('1.1초 이상 유지하면 완료 1회, 놓을 때 탭은 없다', () => {
    const { events } = simulate(60, 1800, (t) => ({
      x: 0.5,
      ratio: t > 80 && t < 1500 ? 0.2 : undefined,
    }))
    expect(events.filter((event) => event.type === 'pinchHold')).toHaveLength(1)
    expect(events.filter((event) => event.type === 'pinchTap')).toHaveLength(0)
  })

  it('0.30±0.03 흔들림은 핀치로 확정되지 않는다', () => {
    const { events } = simulate(60, 2200, (t) => ({
      x: 0.5,
      ratio: 0.3 + 0.03 * Math.sin((t / 200) * Math.PI * 2),
    }))
    expect(events.filter((event) => event.type === 'pinchTap')).toHaveLength(0)
    expect(events.filter((event) => event.type === 'pinchHold')).toHaveLength(0)
  })

  it('핀치 도중 손이 사라지면 완료가 아니라 handLost', () => {
    const { events } = simulate(60, 1200, (t) => {
      if (t < 80) return { x: 0.5 }
      if (t < 600) return { x: 0.5, ratio: 0.2 }
      if (t < 850) return null
      return { x: 0.5, ratio: 0.2 }
    })
    expect(events.filter((event) => event.type === 'pinchHold')).toHaveLength(0)
    expect(events.filter((event) => event.type === 'handLost')).toHaveLength(1)
  })
})

describe('GestureEngine — 손바닥', () => {
  it('손바닥을 1초 펴면 1회, 계속 펴고 있어도 반복하지 않는다', () => {
    const { events } = simulate(60, 3000, (t) => ({
      x: 0.5,
      y: 0.55 + 0.004 * Math.sin((t / 260) * Math.PI * 2),
    }))
    const palms = events.filter((event) => event.type === 'palmHold')
    expect(palms).toHaveLength(1)
    expect(palms[0].at).toBeGreaterThanOrEqual(950)
    expect(palms[0].at).toBeLessThan(1300)
  })

  it('주먹을 쥐면 손바닥으로 보지 않는다', () => {
    const { events } = simulate(60, 1600, () => ({ x: 0.5, fist: true }))
    expect(events.filter((event) => event.type === 'palmHold')).toHaveLength(0)
  })
})

describe('GestureEngine — 손 소실', () => {
  it('66ms 짧은 끊김은 무시한다', () => {
    const { events } = simulate(30, 800, (t) => {
      if (t > 300 && t < 366) return null
      return { x: 0.5 }
    })
    expect(events.filter((event) => event.type === 'handLost')).toHaveLength(0)
  })

  it('200ms 넘게 사라지면 handLost 1회', () => {
    const { events } = simulate(30, 900, (t) => {
      if (t > 200 && t < 500) return null
      return { x: 0.5 }
    })
    expect(events.filter((event) => event.type === 'handLost')).toHaveLength(1)
  })

  it('손이 돌아오면 handFound', () => {
    const { events } = simulate(30, 900, (t) => {
      if (t > 200 && t < 500) return null
      return { x: 0.5 }
    })
    expect(events.filter((event) => event.type === 'handFound').length).toBeGreaterThanOrEqual(2)
  })
})
