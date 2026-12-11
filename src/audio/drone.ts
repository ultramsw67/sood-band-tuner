export type DroneTimbre = "soft" | "bright"

/** Warm single note: sine plus a quiet octave, low-pass, and a short gain ramp. */
export class DronePlayer {
  private osc: OscillatorNode | null = null
  private osc2: OscillatorNode | null = null
  private filter: BiquadFilterNode | null = null
  private gain: GainNode | null = null
  private harm: GainNode | null = null
  private volume = 0.34
  private timbre: DroneTimbre = "soft"
  playing = false

  start(ctx: AudioContext, frequency: number): void {
    if (this.playing && this.osc && this.osc.context === ctx) {
      this.setFrequency(frequency)
      return
    }
    this.disposeNow()
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const osc2 = ctx.createOscillator()
    const filter = ctx.createBiquadFilter()
    const gain = ctx.createGain()
    const harm = ctx.createGain()
    osc.type = "sine"
    osc2.type = "sine"
    osc.frequency.setValueAtTime(frequency, now)
    osc2.frequency.setValueAtTime(frequency * 2, now)
    filter.type = "lowpass"
    filter.Q.value = 0.55
    filter.frequency.setValueAtTime(this.cutoff, now)
    harm.gain.setValueAtTime(this.timbre === "soft" ? 0.09 : 0.2, now)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, this.volume), now + 0.05)
    osc.connect(filter)
    osc2.connect(harm)
    harm.connect(filter)
    filter.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc2.start(now)
    this.osc = osc
    this.osc2 = osc2
    this.filter = filter
    this.gain = gain
    this.harm = harm
    this.playing = true
  }

  setFrequency(frequency: number): void {
    if (!this.osc || !this.osc2) return
    const when = this.osc.context.currentTime + 0.04
    this.osc.frequency.linearRampToValueAtTime(frequency, when)
    this.osc2.frequency.linearRampToValueAtTime(frequency * 2, when)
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
    if (!this.filter || !this.harm || !this.playing) return
    const now = this.filter.context.currentTime
    this.filter.frequency.linearRampToValueAtTime(this.cutoff, now + 0.06)
    this.harm.gain.linearRampToValueAtTime(timbre === "soft" ? 0.09 : 0.2, now + 0.06)
  }

  stop(): void {
    if (!this.playing || !this.gain || !this.osc) {
      this.playing = false
      return
    }
    const now = this.osc.context.currentTime
    const gain = this.gain
    const osc = this.osc
    const osc2 = this.osc2
    gain.gain.cancelScheduledValues(now)
    gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), now)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06)
    osc.stop(now + 0.07)
    osc2?.stop(now + 0.07)
    this.playing = false
    this.osc = null
    this.osc2 = null
    this.filter = null
    this.gain = null
    this.harm = null
  }

  disposeNow(): void {
    try {
      this.osc?.stop()
      this.osc2?.stop()
    } catch {
      /* already stopped */
    }
    this.osc?.disconnect()
    this.osc2?.disconnect()
    this.filter?.disconnect()
    this.gain?.disconnect()
    this.harm?.disconnect()
    this.osc = null
    this.osc2 = null
    this.filter = null
    this.gain = null
    this.harm = null
    this.playing = false
  }

  private get cutoff(): number {
    return this.timbre === "soft" ? 900 : 2600
  }
}
