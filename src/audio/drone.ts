export type DroneTimbre = "soft" | "bright"

interface Voice {
  osc: OscillatorNode
  osc2: OscillatorNode
  harm: GainNode
  level: GainNode
}

/** 단음 또는 화음 드론: 음마다 사인파 + 옅은 옥타브, 함께 로우패스, 짧은 음량 경사 */
export class DronePlayer {
  private voices: Voice[] = []
  private filter: BiquadFilterNode | null = null
  private gain: GainNode | null = null
  private volume = 0.34
  private timbre: DroneTimbre = "soft"
  private ctx: AudioContext | null = null
  playing = false

  start(ctx: AudioContext, frequencies: number[]): void {
    if (this.playing && this.ctx === ctx && this.voices.length === frequencies.length) {
      this.setFrequencies(frequencies)
      return
    }
    // 화음 종류가 바뀌어 음 개수가 다르면 옛 소리를 짧게 줄인 뒤 바꾼다 (딸깍 소리 방지)
    if (this.playing && this.ctx === ctx) this.stop()
    else this.disposeNow()
    const now = ctx.currentTime
    const filter = ctx.createBiquadFilter()
    const gain = ctx.createGain()
    filter.type = "lowpass"
    filter.Q.value = 0.55
    filter.frequency.setValueAtTime(this.cutoff, now)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, this.volume), now + 0.05)
    filter.connect(gain)
    gain.connect(ctx.destination)
    // 여러 음이면 합쳐서 너무 커지지 않게 음마다 줄인다
    const perVoice = frequencies.length > 1 ? 0.62 / Math.sqrt(frequencies.length) : 1
    this.voices = frequencies.map((frequency, index) => {
      const osc = ctx.createOscillator()
      const osc2 = ctx.createOscillator()
      const harm = ctx.createGain()
      const level = ctx.createGain()
      osc.type = "sine"
      osc2.type = "sine"
      osc.frequency.setValueAtTime(frequency, now)
      osc2.frequency.setValueAtTime(frequency * 2, now)
      harm.gain.setValueAtTime(this.harmLevel, now)
      // 근음을 조금 더 크게
      level.gain.setValueAtTime(perVoice * (index === 0 && frequencies.length > 1 ? 1.15 : 1), now)
      osc.connect(level)
      osc2.connect(harm)
      harm.connect(level)
      level.connect(filter)
      osc.start(now)
      osc2.start(now)
      return { osc, osc2, harm, level }
    })
    this.filter = filter
    this.gain = gain
    this.ctx = ctx
    this.playing = true
  }

  setFrequencies(frequencies: number[]): void {
    if (!this.ctx || this.voices.length !== frequencies.length) {
      if (this.ctx && this.playing) this.start(this.ctx, frequencies)
      return
    }
    const when = this.ctx.currentTime + 0.04
    this.voices.forEach((voice, index) => {
      voice.osc.frequency.linearRampToValueAtTime(frequencies[index], when)
      voice.osc2.frequency.linearRampToValueAtTime(frequencies[index] * 2, when)
    })
  }

  setVolume(volume: number): void {
    this.volume = Math.min(1, Math.max(0, volume))
    if (!this.gain || !this.playing) return
    const now = this.gain.context.currentTime
    const target = Math.max(0.0001, this.volume)
    this.gain.gain.cancelScheduledValues(now)
    this.gain.gain.setValueAtTime(Math.max(this.gain.gain.value, 0.0001), now)
    this.gain.gain.exponentialRampToValueAtTime(target, now + 0.05)
  }

  setTimbre(timbre: DroneTimbre): void {
    this.timbre = timbre
    if (!this.filter || !this.playing) return
    const now = this.filter.context.currentTime
    this.filter.frequency.linearRampToValueAtTime(this.cutoff, now + 0.06)
    for (const voice of this.voices) voice.harm.gain.linearRampToValueAtTime(this.harmLevel, now + 0.06)
  }

  stop(): void {
    if (!this.playing || !this.gain || !this.ctx) {
      this.playing = false
      return
    }
    const now = this.ctx.currentTime
    const gain = this.gain
    gain.gain.cancelScheduledValues(now)
    gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), now)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06)
    for (const voice of this.voices) {
      voice.osc.stop(now + 0.07)
      voice.osc2.stop(now + 0.07)
    }
    this.voices = []
    this.playing = false
    this.filter = null
    this.gain = null
  }

  disposeNow(): void {
    for (const voice of this.voices) {
      try {
        voice.osc.stop()
        voice.osc2.stop()
      } catch {
        /* already stopped */
      }
      voice.osc.disconnect()
      voice.osc2.disconnect()
      voice.harm.disconnect()
      voice.level.disconnect()
    }
    this.voices = []
    this.filter?.disconnect()
    this.gain?.disconnect()
    this.filter = null
    this.gain = null
    this.playing = false
  }

  private get cutoff(): number {
    return this.timbre === "soft" ? 900 : 2600
  }

  private get harmLevel(): number {
    return this.timbre === "soft" ? 0.09 : 0.2
  }
}
