import type { Landmark } from './gesture'

/**
 * 합성 손 landmark. 두 곳에서 같은 코드를 쓴다.
 * 1) 단위 테스트의 프레임 fixture
 * 2) 카메라 없이 손짓을 연습·시연하는 '가상 손' 모드
 *
 * 좌표는 손목 원점의 국소 좌표(위쪽이 -y)로 정의하고, 화면 좌표로 옮긴다.
 */
const BASE: Array<[number, number]> = [
  [0, 0], // 0 wrist
  [0.032, -0.028], // 1 thumb cmc
  [0.058, -0.05], // 2 thumb mcp
  [0.075, -0.07], // 3 thumb ip
  [0.092, -0.088], // 4 thumb tip
  [-0.028, -0.095], // 5 index mcp
  [-0.032, -0.15], // 6 index pip
  [-0.034, -0.183], // 7 index dip
  [-0.036, -0.207], // 8 index tip
  [0.002, -0.1], // 9 middle mcp
  [0.004, -0.168], // 10 middle pip
  [0.005, -0.203], // 11 middle dip
  [0.006, -0.228], // 12 middle tip
  [0.032, -0.094], // 13 ring mcp
  [0.036, -0.155], // 14 ring pip
  [0.038, -0.186], // 15 ring dip
  [0.04, -0.208], // 16 ring tip
  [0.058, -0.082], // 17 pinky mcp
  [0.066, -0.13], // 18 pinky pip
  [0.07, -0.155], // 19 pinky dip
  [0.074, -0.174], // 20 pinky tip
]

/** 접힌 손가락 끝 위치 (손목 쪽으로 당김) */
const FOLDED: Record<number, [number, number]> = {
  6: [-0.03, -0.12],
  7: [-0.028, -0.105],
  8: [-0.022, -0.09],
  10: [0.003, -0.13],
  11: [0.002, -0.11],
  12: [0.001, -0.095],
  14: [0.034, -0.12],
  15: [0.033, -0.105],
  16: [0.032, -0.09],
  18: [0.058, -0.105],
  19: [0.06, -0.092],
  20: [0.062, -0.08],
}

export interface HandFrameOptions {
  /** 화면(거울 반전 후) 기준 x, 0~1 */
  screenX: number
  /** 화면 기준 y, 0~1 */
  screenY: number
  /** 손 크기 배율 */
  scale?: number
  /** 엄지+검지 붙임 */
  pinch?: boolean
  /** 원하는 핀치 비율(엄지-검지 거리 / 손 크기). 지정하면 pinch보다 우선한다. */
  pinchRatio?: number
  /** 주먹 쥔 손 */
  fist?: boolean
  /** 손목 기울기(라디안) */
  tilt?: number
}

export function makeHandLandmarks({
  screenX,
  screenY,
  scale = 1,
  pinch = false,
  pinchRatio,
  fist = false,
  tilt = 0,
}: HandFrameOptions): Landmark[] {
  const cos = Math.cos(tilt)
  const sin = Math.sin(tilt)
  const map = (u: number, v: number): Landmark => {
    const x = u * cos - v * sin
    const y = u * sin + v * cos
    // 국소 좌표(손 크기 ~0.23) → 정규화 화면 좌표. 화면 x는 왼쪽이 0이므로 뒤집는다.
    return { x: 1 - (screenX + x * scale), y: screenY + y * scale, z: 0 }
  }

  const points = BASE.map(([u, v]) => [u, v] as [number, number])
  if (fist) {
    for (const [index, pos] of Object.entries(FOLDED)) {
      points[Number(index)] = pos
    }
    points[4] = [0.052, -0.06]
    points[3] = [0.045, -0.05]
  }

  if (pinch) {
    // 엄지 끝을 검지 끝에 붙인다 (핀치 비율 ~0.2)
    const [ix, iy] = points[8]
    points[4] = [ix + 0.018, iy + 0.014]
    points[3] = [ix + 0.05, iy + 0.06]
    points[2] = [ix + 0.07, iy + 0.1]
  }

  if (typeof pinchRatio === 'number') {
    // 손 크기를 구해 원하는 비율만큼 떨어뜨린다 (테스트·시뮬레이터용)
    const [wx, wy] = points[0]
    const [mx, my] = points[9]
    const [ix, iy] = points[8]
    const [tx, ty] = points[4]
    const size = Math.hypot(mx - wx, my - wy)
    const dx = tx - ix
    const dy = ty - iy
    const len = Math.hypot(dx, dy) || 1
    const gap = Math.max(0.001, pinchRatio * size)
    points[4] = [ix + (dx / len) * gap, iy + (dy / len) * gap]
  }

  return points.map(([u, v]) => map(u, v))
}
