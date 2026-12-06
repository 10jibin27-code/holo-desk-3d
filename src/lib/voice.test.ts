import { describe, expect, it } from 'vitest'
import { normalize, parseVoiceCommand } from './voice'

describe('normalize', () => {
  it('문장부호와 어미를 정리한다', () => {
    expect(normalize('타이머 시작해줘!')).toBe('타이머 시작')
    expect(normalize('  할 일   추가해 주세요 ')).toBe('할 일 추가')
  })
})

describe('parseVoiceCommand — 할 일 추가', () => {
  it('어미가 붙은 추가 명령', () => {
    expect(parseVoiceCommand('할 일 추가해줘 장보기')).toEqual({ type: 'addTask', title: '장보기' })
  })

  it('제목이 "다음"으로 시작해도 next로 오인하지 않는다', () => {
    expect(parseVoiceCommand('할일 추가 다음 주 회의 준비')).toEqual({
      type: 'addTask',
      title: '다음 주 회의 준비',
    })
  })

  it('제목이 없으면 기본 제목', () => {
    expect(parseVoiceCommand('할 일 추가')).toEqual({ type: 'addTask', title: '새 할 일' })
  })

  it('"제목 추가" 어순도 받는다', () => {
    expect(parseVoiceCommand('장보기 추가해줘')).toEqual({ type: 'addTask', title: '장보기' })
  })

  it('영어 add task', () => {
    expect(parseVoiceCommand('add task buy milk')).toEqual({ type: 'addTask', title: 'buy milk' })
  })

  it('제목 안의 완료·타이머 단어는 추가 명령을 이기지 못한다', () => {
    expect(parseVoiceCommand('할 일 추가 완료 보고서 쓰기')).toEqual({
      type: 'addTask',
      title: '완료 보고서 쓰기',
    })
  })
})

describe('parseVoiceCommand — 제어', () => {
  it.each([
    ['다음', 'next'],
    ['다음 카드', 'next'],
    ['이전', 'prev'],
    ['완료', 'complete'],
    ['다 했어', 'complete'],
    ['타이머 시작', 'toggleTimer'],
    ['타이머 켜', 'toggleTimer'],
    ['일시 정지', 'toggleTimer'],
    ['타이머 리셋', 'resetTimer'],
    ['확대', 'expand'],
  ])('%s → %s', (text, type) => {
    expect(parseVoiceCommand(text).type).toBe(type)
  })

  it.each([
    ['빗소리 틀어줘', 'rain'],
    ['로파이', 'lofi'],
    ['화이트노이즈', 'white'],
    ['소리 꺼줘', 'off'],
  ])('%s → sound %s', (text, track) => {
    const command = parseVoiceCommand(text)
    expect(command.type).toBe('sound')
    if (command.type === 'sound') expect(command.track).toBe(track)
  })

  it('시연 모드', () => {
    expect(parseVoiceCommand('시연 모드')).toEqual({ type: 'setDemo', demo: true })
  })

  it('관계없는 문장은 unknown', () => {
    expect(parseVoiceCommand('오늘 날씨 어때')).toEqual({ type: 'unknown', raw: '오늘 날씨 어때' })
  })
})
