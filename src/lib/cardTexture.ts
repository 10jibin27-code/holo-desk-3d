import { TAGS } from '../lib/constants'
import type { HoloTask } from '../lib/types'

const CARD_W = 720
const CARD_H = 448

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate
      continue
    }
    if (line) lines.push(line)
    line = word
    if (lines.length === maxLines - 1) break
  }
  if (line && lines.length < maxLines) lines.push(line)
  if (!lines.length) return ['']
  // 마지막 줄이 넘치면 말줄임
  const last = lines[lines.length - 1]
  if (ctx.measureText(last).width > maxWidth) {
    let trimmed = last
    while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
      trimmed = trimmed.slice(0, -1)
    }
    lines[lines.length - 1] = `${trimmed}…`
  }
  return lines
}

/** 캔버스에 홀로그램 카드 한 장을 그린다. 3D 카드와 DOM 카드가 같은 데이터를 쓴다. */
export function drawCard(
  canvas: HTMLCanvasElement,
  task: HoloTask,
  index: number,
  active: boolean,
  expanded: boolean,
): void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const tag = TAGS[task.tag] ?? TAGS.quick
  ctx.clearRect(0, 0, CARD_W, CARD_H)

  // 배경
  roundRect(ctx, 6, 6, CARD_W - 12, CARD_H - 12, 30)
  const bg = ctx.createLinearGradient(0, 0, CARD_W, CARD_H)
  bg.addColorStop(0, active ? 'rgba(12, 32, 48, 0.97)' : 'rgba(8, 16, 28, 0.9)')
  bg.addColorStop(1, 'rgba(4, 8, 16, 0.94)')
  ctx.fillStyle = bg
  ctx.fill()

  // 내부 그리드
  ctx.save()
  roundRect(ctx, 6, 6, CARD_W - 12, CARD_H - 12, 30)
  ctx.clip()
  ctx.strokeStyle = 'rgba(94, 242, 255, 0.06)'
  ctx.lineWidth = 1
  for (let x = 24; x < CARD_W; x += 44) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, CARD_H)
    ctx.stroke()
  }
  for (let y = 24; y < CARD_H; y += 44) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(CARD_W, y)
    ctx.stroke()
  }
  // 대각 하이라이트
  const sheen = ctx.createLinearGradient(0, CARD_H, CARD_W, 0)
  sheen.addColorStop(0, 'rgba(94, 242, 255, 0)')
  sheen.addColorStop(0.52, 'rgba(94, 242, 255, 0.05)')
  sheen.addColorStop(0.56, 'rgba(255, 255, 255, 0.03)')
  sheen.addColorStop(1, 'rgba(94, 242, 255, 0)')
  ctx.fillStyle = sheen
  ctx.fillRect(0, 0, CARD_W, CARD_H)
  ctx.restore()

  // 테두리 (활성 카드만 강하게 발광)
  ctx.save()
  if (active) {
    ctx.shadowColor = tag.color
    ctx.shadowBlur = 26
  }
  roundRect(ctx, 7.5, 7.5, CARD_W - 15, CARD_H - 15, 29)
  ctx.strokeStyle = active ? tag.color : 'rgba(148, 190, 214, 0.34)'
  ctx.lineWidth = active ? 3.5 : 2
  ctx.stroke()
  ctx.restore()

  // 상단 태그 칩
  const chipW = 168
  roundRect(ctx, 42, 40, chipW, 46, 14)
  ctx.fillStyle = `${tag.color}22`
  ctx.fill()
  ctx.strokeStyle = `${tag.color}66`
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.fillStyle = tag.color
  ctx.font = '700 24px Pretendard, sans-serif'
  ctx.textBaseline = 'middle'
  ctx.fillText(`${tag.emoji} ${tag.label}`, 60, 64)

  // 우측 상단 인덱스
  ctx.textAlign = 'right'
  ctx.fillStyle = 'rgba(148, 190, 214, 0.62)'
  ctx.font = '700 21px Pretendard, sans-serif'
  ctx.fillText(`HOLO CARD ${String(index + 1).padStart(2, '0')}`, CARD_W - 44, 63)
  ctx.textAlign = 'left'

  // 제목
  ctx.fillStyle = task.done ? 'rgba(180, 198, 216, 0.55)' : '#eef4ff'
  ctx.font = '900 50px Pretendard, sans-serif'
  ctx.textBaseline = 'top'
  const lines = wrapText(ctx, task.title, CARD_W - 96, expanded ? 4 : 3)
  lines.forEach((line, i) => {
    ctx.fillText(line, 44, 118 + i * 62)
  })
  if (task.done) {
    const width = Math.max(...lines.map((line) => ctx.measureText(line).width))
    ctx.strokeStyle = 'rgba(123, 255, 200, 0.7)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(44, 145)
    ctx.lineTo(44 + Math.min(width, CARD_W - 96), 145)
    ctx.stroke()
  }

  // 중앙: 큰 인덱스 워터마크 + 구분선 + 5분 블록
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = active ? 0.13 : 0.07
  ctx.fillStyle = tag.color
  ctx.font = '900 190px Pretendard, sans-serif'
  ctx.textAlign = 'right'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(String(index + 1).padStart(2, '0'), CARD_W - 40, 330)
  ctx.restore()
  ctx.textAlign = 'left'

  const dividerY = 300
  const divider = ctx.createLinearGradient(44, 0, CARD_W - 44, 0)
  divider.addColorStop(0, `${tag.color}66`)
  divider.addColorStop(0.5, 'rgba(148, 190, 214, 0.18)')
  divider.addColorStop(1, 'rgba(148, 190, 214, 0)')
  ctx.fillStyle = divider
  ctx.fillRect(44, dividerY, CARD_W - 88, 1.5)

  // 5분 블록 (예상 소요를 시각화)
  const blocks = Math.max(1, Math.min(12, Math.round(task.minutes / 5)))
  for (let i = 0; i < blocks; i += 1) {
    ctx.fillStyle = task.done ? `${tag.color}55` : `${tag.color}${i === 0 && active ? 'cc' : '3a'}`
    ctx.fillRect(44 + i * 18, dividerY + 18, 12, 6)
  }

  // 하단 정보
  ctx.font = '700 25px Pretendard, sans-serif'
  ctx.fillStyle = 'rgba(148, 190, 214, 0.85)'
  ctx.fillText(`⏱ ${task.minutes}분`, 44, CARD_H - 82)

  const status = task.done ? '완료' : active ? (expanded ? '확대됨' : '진행 중') : '대기'
  const statusColor = task.done ? '#7bffc8' : active ? '#5ef2ff' : 'rgba(148, 190, 214, 0.7)'
  ctx.font = '900 26px Pretendard, sans-serif'
  ctx.fillStyle = statusColor
  ctx.textAlign = 'right'
  ctx.fillText(status, CARD_W - 44, CARD_H - 82)
  ctx.textAlign = 'left'

  // 하단 바코드 장식
  ctx.fillStyle = 'rgba(94, 242, 255, 0.22)'
  for (let i = 0; i < 16; i += 1) {
    const w = i % 3 === 0 ? 6 : 3
    ctx.fillRect(CARD_W - 220 + i * 10, CARD_H - 46, w, 16)
  }
  ctx.strokeStyle = 'rgba(94, 242, 255, 0.18)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(44, CARD_H - 40)
  ctx.lineTo(CARD_W - 250, CARD_H - 40)
  ctx.stroke()

  if (task.done) {
    ctx.beginPath()
    ctx.arc(CARD_W - 82, 152, 26, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(123, 255, 200, 0.16)'
    ctx.fill()
    ctx.strokeStyle = '#7bffc8'
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.strokeStyle = '#7bffc8'
    ctx.lineWidth = 5
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(CARD_W - 94, 152)
    ctx.lineTo(CARD_W - 85, 162)
    ctx.lineTo(CARD_W - 69, 141)
    ctx.stroke()
    ctx.lineCap = 'butt'
  }
}

export const CARD_TEXTURE_SIZE = { width: CARD_W, height: CARD_H }
