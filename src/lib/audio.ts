import type { SoundTrack } from './types'

const NOTE: Record<string, number> = {
  C3: 130.81,
  G3: 196.0,
  A3: 220.0,
  B3: 246.94,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
}

/** 4마디 로파이 진행: Cmaj7 → Am7 → Dm7 → G7 */
const PROGRESSION: string[][] = [
  ['C4', 'E4', 'G4', 'B4'],
  ['A3', 'C4', 'E4', 'G4'],
  ['D4', 'F4', 'A4', 'C5'],
  ['G3', 'B3', 'D4', 'F4'],
]

interface TrackChain {
  gain: GainNode
  stop: () => void
}

/**
 * 외부 음원 없이 Web Audio API로 합성하는 집중 사운드.
 * - 로파이: 4화음 패드 + 바이닐 노이즈 + 느린 트레몰로
 * - 화이트노이즈: 저역 통과 노이즈
 * - 빗소리: 대역 노이즈 + 간헐적 물방울 + 낮은 럼블
 */
export class FocusAudio {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private chain: TrackChain | null = null
  private current: SoundTrack = 'off'
  private volume = 0.55
  private timers: number[] = []
  private noiseBuffer: AudioBuffer | null = null
  private visibilityBound = false

  get track(): SoundTrack {
    return this.current
  }

  isSupported(): boolean {
    return (
      typeof window !== 'undefined' &&
      (typeof window.AudioContext !== 'undefined' ||
        typeof (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext !==
          'undefined')
    )
  }

  async setTrack(track: SoundTrack, volume = this.volume): Promise<boolean> {
    this.volume = volume
    if (track === 'off') {
      this.stopChain()
      this.current = 'off'
      return true
    }
    const ctx = this.ensureContext()
    if (!ctx || !this.master) return false
    await ctx.resume().catch(() => undefined)
    this.stopChain()
    this.chain = track === 'lofi' ? this.buildLofi(ctx, this.master) : track === 'rain' ? this.buildRain(ctx, this.master) : this.buildWhite(ctx, this.master)
    this.current = track
    this.applyVolume()
    if (!this.visibilityBound) {
      document.addEventListener('visibilitychange', this.onVisibility)
      this.visibilityBound = true
    }
    return true
  }

  setVolume(value: number): void {
    this.volume = Math.min(1, Math.max(0, value / 100))
    this.applyVolume()
  }

  /** 사용자 제스처 없이 호출하면 브라우저가 막는다 — 버튼 핸들러에서만 부른다. */
  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx
    if (!this.isSupported()) return null
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    try {
      this.ctx = new Ctor()
    } catch {
      return null
    }
    this.master = this.ctx.createGain()
    this.master.gain.value = 0
    this.master.connect(this.ctx.destination)
    this.noiseBuffer = this.makeNoise(this.ctx, 3)
    return this.ctx
  }

  private applyVolume(): void {
    if (!this.ctx || !this.master) return
    const target = this.current === 'off' ? 0 : 0.9 * this.volume
    this.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08)
  }

  private makeNoise(ctx: AudioContext, seconds: number): AudioBuffer {
    const buffer = ctx.createBuffer(2, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate)
    for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
      const data = buffer.getChannelData(channel)
      let last = 0
      for (let i = 0; i < data.length; i += 1) {
        const white = Math.random() * 2 - 1
        // 살짝 갈색 쪽으로 기울여 귀에 덜 날카롭게
        last = (last + 0.02 * white) / 1.02
        data[i] = last * 3.2
      }
    }
    return buffer
  }

  private noiseSource(ctx: AudioContext): AudioBufferSourceNode {
    const source = ctx.createBufferSource()
    source.buffer = this.noiseBuffer ?? this.makeNoise(ctx, 2)
    source.loop = true
    return source
  }

  private buildLofi(ctx: AudioContext, dest: GainNode): TrackChain {
    const gain = ctx.createGain()
    gain.gain.value = 0
    gain.connect(dest)
    gain.gain.setTargetAtTime(0.9, ctx.currentTime, 0.35)

    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 1150
    filter.Q.value = 0.4
    filter.connect(gain)

    const padGain = ctx.createGain()
    padGain.gain.value = 0.09
    padGain.connect(filter)

    // 트레몰로 LFO
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.14
    const lfoGain = ctx.createGain()
    lfoGain.gain.value = 0.025
    lfo.connect(lfoGain).connect(padGain.gain)
    lfo.start()

    // 음 4개 × 2(살짝 어긋난 복제) = 8 오실레이터 패드. 마디마다 주파수만 바꾼다.
    const voices: OscillatorNode[] = []
    const voicePairs = PROGRESSION[0].flatMap((name) => {
      const oscA = ctx.createOscillator()
      oscA.type = 'triangle'
      oscA.frequency.value = NOTE[name]
      const oscB = ctx.createOscillator()
      oscB.type = 'triangle'
      oscB.frequency.value = NOTE[name] * 1.003
      oscA.connect(padGain)
      oscB.connect(padGain)
      oscA.start()
      oscB.start()
      voices.push(oscA, oscB)
      return [oscA, oscB]
    })

    let bar = 0
    const advance = () => {
      bar = (bar + 1) % PROGRESSION.length
      const chord = PROGRESSION[bar]
      chord.forEach((name, index) => {
        voicePairs[index * 2].frequency.setTargetAtTime(NOTE[name], ctx.currentTime, 0.4)
        voicePairs[index * 2 + 1].frequency.setTargetAtTime(NOTE[name] * 1.003, ctx.currentTime, 0.4)
      })
    }

    // 베이스
    const bass = ctx.createOscillator()
    bass.type = 'sine'
    bass.frequency.value = NOTE.C3 / 2
    const bassGain = ctx.createGain()
    bassGain.gain.value = 0.16
    bass.connect(bassGain).connect(filter)
    bass.start()
    const bassNote = ['C3', 'A3', 'D4', 'G3']
    let bassBar = 0
    const bassTimer = () => {
      bassBar = (bassBar + 1) % bassNote.length
      bass.frequency.setTargetAtTime(NOTE[bassNote[bassBar]] / 2, ctx.currentTime, 0.6)
    }

    // 바이닐 노이즈
    const vinyl = this.noiseSource(ctx)
    const vinylFilter = ctx.createBiquadFilter()
    vinylFilter.type = 'bandpass'
    vinylFilter.frequency.value = 1600
    vinylFilter.Q.value = 0.7
    const vinylGain = ctx.createGain()
    vinylGain.gain.value = 0.035
    vinyl.connect(vinylFilter).connect(vinylGain).connect(gain)
    vinyl.start()

    const chordTimer = window.setInterval(advance, 3600)
    const bassInterval = window.setInterval(bassTimer, 7200)
    this.timers.push(chordTimer, bassInterval)

    return {
      gain,
      stop: () => {
        window.clearInterval(chordTimer)
        window.clearInterval(bassInterval)
        try {
          vinyl.stop()
          lfo.stop()
          bass.stop()
          for (const osc of voices) osc.stop()
        } catch {
          /* already stopped */
        }
        this.fadeOut(ctx, gain, () => {
          try {
            gain.disconnect()
            filter.disconnect()
            padGain.disconnect()
          } catch {
            /* noop */
          }
        })
      },
    }
  }

  private buildWhite(ctx: AudioContext, dest: GainNode): TrackChain {
    const gain = ctx.createGain()
    gain.gain.value = 0
    gain.connect(dest)
    gain.gain.setTargetAtTime(0.32, ctx.currentTime, 0.4)

    const source = this.noiseSource(ctx)
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 7200
    filter.Q.value = 0.3
    source.connect(filter).connect(gain)
    source.start()

    return {
      gain,
      stop: () => {
        try {
          source.stop()
        } catch {
          /* noop */
        }
        this.fadeOut(ctx, gain, () => {
          try {
            gain.disconnect()
            filter.disconnect()
          } catch {
            /* noop */
          }
        })
      },
    }
  }

  private buildRain(ctx: AudioContext, dest: GainNode): TrackChain {
    const gain = ctx.createGain()
    gain.gain.value = 0
    gain.connect(dest)
    gain.gain.setTargetAtTime(0.55, ctx.currentTime, 0.5)

    const source = this.noiseSource(ctx)
    const high = ctx.createBiquadFilter()
    high.type = 'highpass'
    high.frequency.value = 420
    const low = ctx.createBiquadFilter()
    low.type = 'lowpass'
    low.frequency.value = 6200
    const rainGain = ctx.createGain()
    rainGain.gain.value = 0.34
    source.connect(high).connect(low).connect(rainGain).connect(gain)
    source.start()

    // 낮은 럼블
    const rumble = this.noiseSource(ctx)
    const rumbleFilter = ctx.createBiquadFilter()
    rumbleFilter.type = 'lowpass'
    rumbleFilter.frequency.value = 220
    const rumbleGain = ctx.createGain()
    rumbleGain.gain.value = 0.22
    rumble.connect(rumbleFilter).connect(rumbleGain).connect(gain)
    rumble.start()

    // 간헐적 물방울
    let alive = true
    const drop = () => {
      if (!alive || !this.ctx) return
      const ctxNow = this.ctx
      const osc = ctxNow.createOscillator()
      const env = ctxNow.createGain()
      const freq = 900 + Math.random() * 1400
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, ctxNow.currentTime)
      osc.frequency.exponentialRampToValueAtTime(freq * 0.55, ctxNow.currentTime + 0.09)
      env.gain.setValueAtTime(0.0001, ctxNow.currentTime)
      env.gain.exponentialRampToValueAtTime(0.05 + Math.random() * 0.04, ctxNow.currentTime + 0.008)
      env.gain.exponentialRampToValueAtTime(0.0001, ctxNow.currentTime + 0.16)
      osc.connect(env).connect(gain)
      osc.start()
      osc.stop(ctxNow.currentTime + 0.2)
      const next = window.setTimeout(drop, 240 + Math.random() * 900)
      this.timers.push(next)
    }
    const first = window.setTimeout(drop, 600)
    this.timers.push(first)

    return {
      gain,
      stop: () => {
        alive = false
        try {
          source.stop()
          rumble.stop()
        } catch {
          /* noop */
        }
        this.fadeOut(ctx, gain, () => {
          try {
            gain.disconnect()
            high.disconnect()
            low.disconnect()
            rainGain.disconnect()
            rumbleFilter.disconnect()
            rumbleGain.disconnect()
          } catch {
            /* noop */
          }
        })
      },
    }
  }

  private fadeOut(ctx: AudioContext, gain: GainNode, done: () => void): void {
    try {
      gain.gain.cancelScheduledValues(ctx.currentTime)
      gain.gain.setTargetAtTime(0, ctx.currentTime, 0.12)
    } catch {
      /* noop */
    }
    window.setTimeout(done, 600)
  }

  private stopChain(): void {
    for (const timer of this.timers) {
      window.clearTimeout(timer)
      window.clearInterval(timer)
    }
    this.timers = []
    const chain = this.chain
    this.chain = null
    chain?.stop()
  }

  private onVisibility = (): void => {
    if (!this.ctx) return
    if (document.hidden) {
      void this.ctx.suspend().catch(() => undefined)
    } else if (this.current !== 'off') {
      void this.ctx.resume().catch(() => undefined)
    }
  }

  dispose(): void {
    this.stopChain()
    this.current = 'off'
    if (this.visibilityBound) {
      document.removeEventListener('visibilitychange', this.onVisibility)
      this.visibilityBound = false
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined)
      this.ctx = null
      this.master = null
    }
  }
}
