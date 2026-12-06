export interface SpeechResultAlternativeLike {
  transcript: string
  confidence?: number
}

export interface SpeechResultLike {
  0: SpeechResultAlternativeLike
  isFinal: boolean
  length: number
}

export interface SpeechEventLike {
  resultIndex: number
  results: { length: number; [index: number]: SpeechResultLike }
}

export interface SpeechErrorLike {
  error: string
  message?: string
}

export interface SpeechRecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  onresult: ((event: SpeechEventLike) => void) | null
  onerror: ((event: SpeechErrorLike) => void) | null
  onend: (() => void) | null
  onstart: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike
  webkitSpeechRecognition?: new () => SpeechRecognitionLike
}

export function createRecognition(lang = 'ko-KR'): SpeechRecognitionLike | null {
  if (typeof window === 'undefined') return null
  const speechWindow = window as SpeechWindow
  const Ctor = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition
  if (!Ctor) return null
  const recognition = new Ctor()
  recognition.lang = lang
  recognition.continuous = false
  recognition.interimResults = true
  recognition.maxAlternatives = 1
  return recognition
}
