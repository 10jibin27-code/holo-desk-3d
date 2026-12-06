import type { GestureEvent } from './types'

export interface Landmark {
  x: number
  y: number
  z?: number
}

/**
 * 판정 임계값. 모두 '시간' 기준이라 15·30·60Hz에서 감도가 같다.
 * 값은 390~1280px 화면에서 실사용 기준으로 잡았고 테스트가 이 표를 고정한다.
 */
export const GESTURE = {
  /** EMA 평활 계수: α = 1 - exp(-dt / 0.04s) */
  smoothTauSec: 0.04,
  /** 스와이프 판정 창(ms) — 프레임 수 대신 시간 */
  swipeWindowMs: 260,
  /** 화면 폭 대비 최소 이동량 */
  swipeDx: 0.18,
  /** 폭/ms 최소 속도 (0.9 폭/초) */
  swipeSpeed: 0.0009,
  /** 세로 이동은 가로의 0.6배까지 허용 */
  swipeDyRatio: 0.6,
  swipeSamples: 2,
  swipeCooldownMs: 450,
  /** 손을 되돌리는 동작이 반대 스와이프로 잡히지 않게 */
  oppositeCooldownMs: 600,
  oppositeFactor: 1.5,
  /** 손이 화면에 들어온 직후 무시 구간 */
  entryIgnoreMs: 150,
  /** 핀치 시작/해제 (히스테리시스) */
  pinchOn: 0.28,
  pinchOff: 0.42,
  pinchConfirmMs: 60,
  /** 짧게 집었다 놓으면 확대 토글 */
  pinchTapMs: 450,
  /** 1.1초 이상 유지 + 정지 상태면 완료 */
  pinchHoldMs: 1100,
  pinchHoldStill: 0.05,
  /** 손바닥 유지 */
  palmHoldMs: 1000,
  palmProgressMs: 300,
  palmRearmMs: 300,
  palmCooldownMs: 1500,
  /** 손이 사라진 것으로 볼 시간 */
  handLostMs: 200,
  /** 어떤 동작이든 끝난 뒤 전역 쿨다운 */
  globalCooldownMs: 300,
  fingerExtendRatio: 1.15,
  palmMinExtended: 4,
  palmSpanRatio: 0.7,
  /** 손바닥 유지 중 손 이동 허용치(폭/초) */
  palmMaxSpeed: 0.12,
} as const

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

export function dist(a: Landmark, b: Landmark, aspect = 1): number {
  const dx = (a.x - b.x) * aspect
  const dy = a.y - b.y
  const dz = (a.z ?? 0) - (b.z ?? 0)
  return Math.sqrt(dx * dx + dy * dy + dz * dz * 0.25)
}

/** 손 크기: 손목–중지MCP, 검지MCP–새끼MCP 중 큰 값 */
export function handScale(lm: Landmark[], aspect = 1): number {
  return Math.max(dist(lm[0], lm[9], aspect), dist(lm[5], lm[17], aspect), 0.02)
}

export interface GestureTelemetry {
  present: boolean
  /** 거울 반전된 화면 좌표 (프리뷰 오버레이용) */
  x: number
  y: number
  pinchRatio: number
  pinching: boolean
  palmOpen: boolean
  /** 0~1, 핀치 유지 → 완료 진행 */
  pinchProgress: number
  /** 0~1, 손바닥 유지 → 타이머 진행 */
  palmProgress: number
  /** 0~1, 현재 스와이프 이동량 */
  swipeProgress: number
  /** 마지막으로 인식한 동작 이름 (HUD 표시용) */
  lastGesture: string
  fpsHint: number
}

const EMPTY_TELEMETRY: GestureTelemetry = {
  present: false,
  x: 0.5,
  y: 0.5,
  pinchRatio: 1,
  pinching: false,
  palmOpen: false,
  pinchProgress: 0,
  palmProgress: 0,
  swipeProgress: 0,
  lastGesture: '',
  fpsHint: 0,
}

interface Sample {
  t: number
  x: number
  y: number
}

/**
 * 손짓 상태 머신. MediaPipe 결과(정규화 landmark 21개)를 프레임마다 넣으면
 * 이벤트와 HUD용 telemetry를 돌려준다. DOM·React·카메라에 의존하지 않는다.
 *
 * - 좌표: 영상 기준 x(0~1), y(0~1, 아래로 증가)
 * - 방향: 거울 반전된 화면 기준. 손을 오른쪽으로 → prev(이전 카드)
 */
export class GestureEngine {
  private aspect = 1
  private hasHand = false
  private handSince = 0
  private lastSeen = 0
  private lastFrameAt = 0

  private tip: { x: number; y: number } | null = null
  private thumb: { x: number; y: number } | null = null
  private wrist: { x: number; y: number } | null = null
  private middle: { x: number; y: number } | null = null

  private samples: Sample[] = []
  private wristHistory: Sample[] = []

  private pinchCandidateAt: number | null = null
  private pinchCandidateFrames = 0
  private pinching = false
  private pinchStartAt = 0
  private pinchStartTip = { x: 0, y: 0 }
  private pinchMaxMove = 0
  private pinchHoldEmitted = false

  private palmSince: number | null = null
  private palmEmitted = false
  private notPalmSince: number | null = null

  private cooldownUntil = 0
  private lastSwipeAt = -Infinity
  private lastSwipeDir: 'next' | 'prev' | null = null

  private lastGesture = ''
  private lastGestureAt = 0
  private frames = 0
  private fpsStart = 0

  reset(): void {
    this.hasHand = false
    this.handSince = 0
    this.lastSeen = 0
    this.lastFrameAt = 0
    this.tip = null
    this.thumb = null
    this.wrist = null
    this.middle = null
    this.samples = []
    this.wristHistory = []
    this.pinchCandidateAt = null
    this.pinchCandidateFrames = 0
    this.pinching = false
    this.pinchStartAt = 0
    this.pinchMaxMove = 0
    this.pinchHoldEmitted = false
    this.palmSince = null
    this.palmEmitted = false
    this.notPalmSince = null
    this.cooldownUntil = 0
    this.lastSwipeAt = -Infinity
    this.lastSwipeDir = null
    this.lastGesture = ''
  }

  update(landmarks: Landmark[] | null, t: number, aspect = 1): {
    events: GestureEvent[]
    telemetry: GestureTelemetry
  } {
    this.aspect = aspect || 1
    const events: GestureEvent[] = []
    this.frames += 1
    if (!this.fpsStart) this.fpsStart = t
    const fpsHint = this.frames > 5 ? 1000 / Math.max(1, (t - this.fpsStart) / this.frames) : 0

    if (!landmarks || landmarks.length < 21) {
      if (this.hasHand && t - this.lastSeen > GESTURE.handLostMs) {
        this.hasHand = false
        events.push({ type: 'handLost', t })
        this.clearPerHand()
      }
      return {
        events,
        telemetry: {
          ...EMPTY_TELEMETRY,
          present: this.hasHand,
          pinchRatio: 1,
          lastGesture: this.lastGesture,
          fpsHint,
        },
      }
    }

    const dt = this.lastFrameAt ? Math.min(500, t - this.lastFrameAt) : 16
    this.lastFrameAt = t
    this.lastSeen = t

    if (!this.hasHand) {
      this.hasHand = true
      this.handSince = t
      this.samples = []
      this.wristHistory = []
      this.pinchCandidateAt = null
      this.pinchCandidateFrames = 0
      this.pinching = false
      this.palmSince = null
      this.palmEmitted = false
      this.notPalmSince = null
      events.push({ type: 'handFound', t })
    }

    const alpha = 1 - Math.exp(-dt / (GESTURE.smoothTauSec * 1000))
    const lm = landmarks
    const P = handScale(lm, this.aspect)
    const rawTip = { x: 1 - lm[8].x, y: lm[8].y }
    const rawThumb = { x: 1 - lm[4].x, y: lm[4].y }
    const rawWrist = { x: 1 - lm[0].x, y: lm[0].y }
    const rawMiddle = { x: 1 - lm[9].x, y: lm[9].y }

    const smooth = (
      prev: { x: number; y: number } | null,
      raw: { x: number; y: number },
    ): { x: number; y: number } => {
      if (!prev || dt > 250) return { ...raw }
      return { x: prev.x + (raw.x - prev.x) * alpha, y: prev.y + (raw.y - prev.y) * alpha }
    }
    if (dt > 400) {
      // 0.4초 넘게 끊긴 구간은 속도 계산에서 제외한다 (저사양·백그라운드 탭 대응)
      this.samples = []
      this.wristHistory = []
    }
    this.tip = smooth(this.tip, rawTip)
    this.thumb = smooth(this.thumb, rawThumb)
    this.wrist = smooth(this.wrist, rawWrist)
    this.middle = smooth(this.middle, rawMiddle)
    this.wristHistory.push({ t, x: this.wrist.x, y: this.wrist.y })

    const tip = this.tip ?? rawTip
    const middle = this.middle ?? rawMiddle
    // 핀치는 평활화 대신 원본 좌표로 판정한다 (저프레임에서도 즉시 반응, 60ms 확정으로 지터 억제)
    const pinchRatio = dist(rawThumb, rawTip, this.aspect) / Math.max(P, 1e-6)

    // ── 핀치 판정 ──────────────────────────────────────────────────
    if (!this.pinching) {
      if (pinchRatio < GESTURE.pinchOn) {
        if (this.pinchCandidateAt === null) this.pinchCandidateAt = t
        this.pinchCandidateFrames += 1
        if (
          t - this.pinchCandidateAt >= GESTURE.pinchConfirmMs &&
          this.pinchCandidateFrames >= 2
        ) {
          this.pinching = true
          this.pinchStartAt = t
          this.pinchStartTip = { ...tip }
          this.pinchMaxMove = 0
          this.pinchHoldEmitted = false
          this.samples = []
        }
      } else {
        this.pinchCandidateAt = null
        this.pinchCandidateFrames = 0
      }
    } else {
      this.pinchMaxMove = Math.max(
        this.pinchMaxMove,
        dist(tip, this.pinchStartTip, this.aspect),
      )
      if (pinchRatio > GESTURE.pinchOff) {
        // 완료(1.1초 유지) 전에 놓으면 확대 탭 — 중간에 아무 일도 없는 구간을 만들지 않는다
        if (!this.pinchHoldEmitted) {
          events.push({ type: 'pinchTap', t })
          this.markGesture('핀치', t)
          this.cooldownUntil = t + GESTURE.globalCooldownMs
        }
        this.pinching = false
        this.pinchCandidateAt = null
        this.pinchCandidateFrames = 0
      } else if (
        !this.pinchHoldEmitted &&
        t - this.pinchStartAt >= GESTURE.pinchHoldMs &&
        this.pinchMaxMove < GESTURE.pinchHoldStill &&
        t >= this.cooldownUntil
      ) {
        events.push({ type: 'pinchHold', t })
        this.markGesture('핀치 유지', t)
        this.pinchHoldEmitted = true
        this.cooldownUntil = t + GESTURE.globalCooldownMs
      }
    }

    // ── 스와이프 판정 (손 전체 이동 → 화면 좌표로 계산) ─────────────
    const spanCheck = dist(lm[0], lm[5], this.aspect) > 0.02
    const indexExtended =
      dist(lm[0], lm[8], this.aspect) > GESTURE.fingerExtendRatio * dist(lm[0], lm[6], this.aspect)
    const canSwipe =
      spanCheck &&
      indexExtended &&
      !this.pinching &&
      t - this.handSince > GESTURE.entryIgnoreMs &&
      t >= this.cooldownUntil

    // 손이 들어온 직후의 이동은 스와이프 이력에 넣지 않는다 (가장 흔한 오탐)
    if (t - this.handSince > GESTURE.entryIgnoreMs) {
      if (
        this.samples.length === 0 ||
        t - this.samples[this.samples.length - 1].t > GESTURE.swipeWindowMs
      ) {
        this.samples = []
      }
      this.samples.push({ t, x: tip.x, y: tip.y })
      while (this.samples.length > 0 && t - this.samples[0].t > GESTURE.swipeWindowMs) {
        this.samples.shift()
      }
    }

    let swipeProgress = 0
    if (canSwipe && this.samples.length >= GESTURE.swipeSamples) {
      const first = this.samples[0]
      const last = this.samples[this.samples.length - 1]
      const dx = last.x - first.x
      const dy = last.y - first.y
      const elapsed = Math.max(1, last.t - first.t)
      swipeProgress = clamp01(Math.abs(dx) / GESTURE.swipeDx)
      const spanEnough = elapsed >= 80
      const dir: 'next' | 'prev' = dx < 0 ? 'next' : 'prev'
      const opposite = this.lastSwipeDir !== null && dir !== this.lastSwipeDir
      const withinOpposite = t - this.lastSwipeAt < GESTURE.oppositeCooldownMs
      const factor = opposite && withinOpposite ? GESTURE.oppositeFactor : 1
      const dxOk = Math.abs(dx) >= GESTURE.swipeDx * factor
      const speedOk = Math.abs(dx) / elapsed >= GESTURE.swipeSpeed * factor
      const dyOk = Math.abs(dy) <= GESTURE.swipeDyRatio * Math.abs(dx) + 0.02

      if (spanEnough && dxOk && speedOk && dyOk) {
        events.push({ type: 'swipe', dir, t })
        this.markGesture(dir === 'next' ? '다음 카드' : '이전 카드', t)
        this.lastSwipeAt = t
        this.lastSwipeDir = dir
        this.cooldownUntil = t + GESTURE.swipeCooldownMs
        this.samples = []
        swipeProgress = 0
      }
    }

    // ── 손바닥 펴기 ────────────────────────────────────────────────
    const extended = this.countExtended(lm, P)
    const pinkySpan = dist(lm[8], lm[20], this.aspect) / Math.max(P, 1e-6)
    while (this.wristHistory.length > 2 && t - this.wristHistory[0].t > 260) {
      this.wristHistory.shift()
    }
    let handSpeed = 0
    if (this.wristHistory.length >= 2) {
      const a = this.wristHistory[0]
      const b = this.wristHistory[this.wristHistory.length - 1]
      handSpeed = dist(a, b, this.aspect) / Math.max(1, b.t - a.t)
    }
    const palmOpen =
      extended >= GESTURE.palmMinExtended &&
      dist(lm[0], lm[8], this.aspect) > GESTURE.fingerExtendRatio * dist(lm[0], lm[6], this.aspect) &&
      dist(lm[0], lm[12], this.aspect) > GESTURE.fingerExtendRatio * dist(lm[0], lm[10], this.aspect) &&
      pinkySpan > GESTURE.palmSpanRatio &&
      pinchRatio > 0.55

    if (palmOpen && handSpeed < GESTURE.palmMaxSpeed / 1000) {
      this.notPalmSince = null
      if (this.palmSince === null) this.palmSince = t
      if (
        !this.palmEmitted &&
        t - this.palmSince >= GESTURE.palmHoldMs &&
        t >= this.cooldownUntil
      ) {
        events.push({ type: 'palmHold', t })
        this.markGesture('손바닥 유지', t)
        this.palmEmitted = true
        this.cooldownUntil = t + GESTURE.palmCooldownMs
      }
    } else {
      this.palmSince = null
      if (this.palmEmitted) {
        if (this.notPalmSince === null) this.notPalmSince = t
        if (t - this.notPalmSince >= GESTURE.palmRearmMs) {
          this.palmEmitted = false
          this.notPalmSince = null
        }
      }
    }

    const pinchProgress = this.pinching
      ? clamp01((t - this.pinchStartAt) / GESTURE.pinchHoldMs)
      : 0
    const palmProgress =
      this.palmSince === null ? 0 : clamp01((t - this.palmSince) / GESTURE.palmHoldMs)

    if (this.lastGesture && t - this.lastGestureAt > 1400) this.lastGesture = ''

    return {
      events,
      telemetry: {
        present: true,
        x: middle.x,
        y: middle.y,
        pinchRatio,
        pinching: this.pinching,
        palmOpen,
        pinchProgress,
        palmProgress: this.palmEmitted ? Math.max(palmProgress, 0) : palmProgress,
        swipeProgress,
        lastGesture: this.lastGesture,
        fpsHint,
      },
    }
  }

  private countExtended(lm: Landmark[], _P: number): number {
    const pairs: Array<[number, number]> = [
      [8, 6],
      [12, 10],
      [16, 14],
      [20, 18],
    ]
    let count = 0
    for (const [tip, pip] of pairs) {
      if (dist(lm[0], lm[tip], this.aspect) > GESTURE.fingerExtendRatio * dist(lm[0], lm[pip], this.aspect)) {
        count += 1
      }
    }
    if (dist(lm[4], lm[5], this.aspect) > 0.5 * handScale(lm, this.aspect)) count += 1
    return count
  }

  private markGesture(name: string, t: number): void {
    this.lastGesture = name
    this.lastGestureAt = t
  }

  private clearPerHand(): void {
    this.tip = null
    this.thumb = null
    this.wrist = null
    this.middle = null
    this.samples = []
    this.wristHistory = []
    this.pinchCandidateAt = null
    this.pinchCandidateFrames = 0
    this.pinching = false
    this.pinchHoldEmitted = false
    this.palmSince = null
    this.palmEmitted = false
    this.notPalmSince = null
  }
}
