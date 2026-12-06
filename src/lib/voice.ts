import type { SoundTrack } from './types'

export type VoiceCommand =
  | { type: 'addTask'; title: string }
  | { type: 'next' }
  | { type: 'prev' }
  | { type: 'complete' }
  | { type: 'expand' }
  | { type: 'toggleTimer' }
  | { type: 'resetTimer' }
  | { type: 'sound'; track: SoundTrack }
  | { type: 'setDemo'; demo: boolean }
  | { type: 'unknown'; raw: string }

const POLITE = [
  '해 주세요',
  '해주세요',
  '해줘',
  '해 줘',
  '주세요',
  '줘',
  '할래',
  '부탁해',
  'please',
  'for me',
]

export function normalize(text: string): string {
  let out = text
    .toLowerCase()
    .replace(/[.,!?"'“”‘’~·…]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  // "해줘" 같은 어미를 떼어 명령 어간만 남긴다. 두 번까지 반복.
  for (let i = 0; i < 2; i += 1) {
    for (const suffix of POLITE) {
      if (out.endsWith(suffix)) out = out.slice(0, -suffix.length).trim()
    }
  }
  return out.replace(/\s+/g, ' ').trim()
}

const TIMER_WORDS = /(타이머|포모도로|타임어|집중 ?시간|timer|pomodoro)/
const PAUSE_WORDS = /(일시 ?정지|멈춰|멈춤|정지|잠깐|스톱|pause|stop)/
const RESET_WORDS = /(리셋|초기화|처음부터|reset|restart)/
const NEXT_WORDS = /(다음|넥스트|넘겨|앞으로|next|forward)/
const PREV_WORDS = /(이전|앞 ?카드|뒤로|되돌|previous|prev|back)/
const DONE_WORDS = /(완료|끝냈|다 ?했|체크|done|complete|finish)/
const EXPAND_WORDS = /(확대|자세히|크게|열어|펼쳐|zoom|expand|open)/
const DEMO_WORDS = /(시연|데모|숏폼|쇼츠|demo|shorts)/

const ADD_KO = [
  /^(?:할 ?일|태스크|카드|투두|to-?do|task)\s*(?:추가|넣어|등록|만들어)(?:\s*해\s*줘|\s*해\s*주세요|\s*해|\s*줘)?\s*(.*)$/,
  /^(?:추가|등록)\s*(.*)$/,
  /^(.*?)\s*(?:추가|등록|넣어)\s*$/,
]
const ADD_EN = /^(?:new|add)\s+(?:task|todo|card)?\s*(.*)$/

const DEFAULT_TITLE = '새 할 일'

export function parseVoiceCommand(text: string): VoiceCommand {
  const raw = text.trim()
  const n = normalize(text)
  if (!n) return { type: 'unknown', raw }

  // 1) 할 일 추가 — 가장 구체적인 패턴을 먼저 본다.
  for (const pattern of ADD_KO) {
    const match = n.match(pattern)
    if (match) {
      const title = (match[1] ?? '').replace(/^(이라는|라는|을|를|:)\s*/, '').trim()
      if (title) return { type: 'addTask', title }
      if (!title) return { type: 'addTask', title: DEFAULT_TITLE }
    }
  }
  const enAdd = n.match(ADD_EN)
  if (enAdd) {
    const title = (enAdd[1] ?? '').trim()
    if (title) return { type: 'addTask', title }
  }

  // 2) 사운드 (타이머 단어보다 먼저: "빗소리 틀어줘")
  if (/(로파이|lofi|lo-?fi)/.test(n)) return { type: 'sound', track: 'lofi' }
  if (/(빗소리|비 ?소리|비 ?내려|rain)/.test(n)) return { type: 'sound', track: 'rain' }
  if (/(화이트 ?노이즈|백색 ?소음|white ?noise)/.test(n)) return { type: 'sound', track: 'white' }
  if (/(무음|소리 ?꺼|소리 ?끄|음악 ?꺼|음악 ?끄|뮤트|mute|sound off)/.test(n)) {
    return { type: 'sound', track: 'off' }
  }

  // 3) 시연 모드
  if (DEMO_WORDS.test(n)) return { type: 'setDemo', demo: !/(끄|종료|해제|off|exit)/.test(n) }

  // 4) 타이머
  if (RESET_WORDS.test(n) && (TIMER_WORDS.test(n) || /^(리셋|초기화)$/.test(n))) {
    return { type: 'resetTimer' }
  }
  if (TIMER_WORDS.test(n)) return { type: 'toggleTimer' }
  if (PAUSE_WORDS.test(n)) return { type: 'toggleTimer' }
  if (/^(시작|start|begin)$/.test(n)) return { type: 'toggleTimer' }

  // 5) 카드 동작
  if (DONE_WORDS.test(n)) return { type: 'complete' }
  if (EXPAND_WORDS.test(n)) return { type: 'expand' }
  if (PREV_WORDS.test(n)) return { type: 'prev' }
  if (NEXT_WORDS.test(n)) return { type: 'next' }

  return { type: 'unknown', raw }
}

export function describeCommand(command: VoiceCommand): string {
  switch (command.type) {
    case 'addTask':
      return `카드 추가: ${command.title}`
    case 'next':
      return '다음 카드'
    case 'prev':
      return '이전 카드'
    case 'complete':
      return '현재 카드 완료'
    case 'expand':
      return '카드 확대'
    case 'toggleTimer':
      return '타이머 시작/일시정지'
    case 'resetTimer':
      return '타이머 리셋'
    case 'sound':
      return command.track === 'off'
        ? '사운드 끄기'
        : `사운드: ${command.track === 'lofi' ? '로파이' : command.track === 'rain' ? '빗소리' : '화이트노이즈'}`
    case 'setDemo':
      return command.demo ? '시연 모드 켜기' : '시연 모드 끄기'
    default:
      return '알아듣지 못함'
  }
}

export const VOICE_EXAMPLES = [
  '할 일 추가 우주 정거장 점검',
  '다음',
  '이전',
  '타이머 시작',
  '일시정지',
  '완료',
  '빗소리',
  '시연 모드',
]
