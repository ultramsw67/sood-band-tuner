import { useEffect, useRef, useState } from "react"
import { DronePlayer, type DroneTimbre } from "./drone"
import { describeMicError, openMicrophone } from "./mic"
import { DemoVoice, demoOffsetCents, type DemoDrift } from "../lib/demo"
import { concertToWritten, type Instrument } from "../lib/instruments"
import { centsBetween, midiToFrequency, nearestNote } from "../lib/notes"
import { PitchDetector, multiSineResidualRatio, sineResidualRatio, type PitchEstimate } from "../lib/pitch-detector"
import type { ChordQuality } from "../lib/harmony"
import { addSample, loadTendency, looksCold, saveTendency, tendencyKey, type TendencyMap } from "../lib/tendency"

export type TunerStatus = "silent" | "noisy" | "unstable" | "in-tune" | "sharp" | "flat"

export interface TunerSnapshot {
  status: TunerStatus
  writtenMidi: number | null
  concertMidi: number | null
  cents: number
  needle: number
  frequency: number | null
  clarity: number
  rms: number
  wobble: number
  wobbleDots: number
  wobbleLabel: string
  message: string
  symbol: "" | "✓" | "▲" | "▼"
  micReady: boolean
  micError: string | null
  needsTap: boolean
  demo: boolean
  dronePlaying: boolean
  /** 화음 드론이면 근음(실음)과 종류 */
  droneRootConcert: number | null
  droneQuality: ChordQuality
  droneJust: boolean
  /** 악기가 아직 차가울 수 있음 (워밍업 힌트) */
  cold: boolean
}

export interface DroneSpec {
  frequencies: number[]
  rootConcert: number
  quality: ChordQuality
  /** 화음을 순정률로 울리는지 */
  just?: boolean
}

export interface EngineOptions {
  instrument: Instrument
  referenceHz: number
  tolerance: number
  needle: "fast" | "smooth"
  demo: boolean
  demoCents: number
  demoDrift: DemoDrift
  demoAudible: boolean
  demoWindow: number | null
  demoConcertMidi: number
  demoHold: boolean
}

const MESSAGE: Record<TunerStatus, string> = {
  silent: "불어 보세요",
  noisy: "주변이 시끄러워요. 악기에 가까이 대 주세요",
  unstable: "소리를 길게 유지해 보세요",
  "in-tune": "맞아요",
  sharp: "높아요 · 조금 내려 주세요",
  flat: "낮아요 · 조금 올려 주세요",
}

const SYMBOL: Record<TunerStatus, TunerSnapshot["symbol"]> = {
  silent: "",
  noisy: "",
  unstable: "",
  "in-tune": "✓",
  sharp: "▲",
  flat: "▼",
}

function emptySnapshot(): TunerSnapshot {
  return {
    status: "silent",
    writtenMidi: null,
    concertMidi: null,
    cents: 0,
    needle: 0,
    frequency: null,
    clarity: 0,
    rms: 0,
    wobble: 0,
    wobbleDots: 0,
    wobbleLabel: "",
    message: "불어 보세요",
    symbol: "",
    micReady: false,
    micError: null,
    needsTap: true,
    demo: false,
    dronePlaying: false,
    droneRootConcert: null,
    droneQuality: "single",
    droneJust: true,
    cold: false,
  }
}

export class TunerEngine {
  private opts: EngineOptions | null = null
  private ctx: AudioContext | null = null
  private stream: MediaStream | null = null
  private analyser: AnalyserNode | null = null
  private source: MediaStreamAudioSourceNode | null = null
  private detector = new PitchDetector()
  private buffer = new Float32Array(8192)
  private demoVoice = new DemoVoice()
  private drone = new DronePlayer()
  private demoOsc: OscillatorNode | null = null
  private demoGain: GainNode | null = null
  private timer = 0
  private looping = false
  private starting: Promise<void> | null = null
  private quietStart = false
  private listeners = new Set<(snapshot: TunerSnapshot) => void>()
  private snapshot = emptySnapshot()
  private displayCents = 0
  private lastMidi: number | null = null
  private centsWindow: number[] = []
  private lastVoicedAt = 0
  private latchedInTune = false
  private demoT0 = performance.now()
  private droneFrequencies: number[] = []
  private droneSpec: DroneSpec | null = null
  private tendency: TendencyMap | null = null
  private tendencyDirty = false
  private tendencySavedAt = 0
  private firstVoicedAt = 0
  private recentJudged: number[] = []
  private coldShown = false
  micReady = false
  micError: string | null = null

  subscribe(listener: (snapshot: TunerSnapshot) => void): () => void {
    this.listeners.add(listener)
    listener(this.snapshot)
    return () => this.listeners.delete(listener)
  }

  getSnapshot(): TunerSnapshot {
    return this.snapshot
  }

  configure(opts: EngineOptions): void {
    const driftChanged = this.opts != null && opts.demoDrift !== this.opts.demoDrift
    const turnedDemoOn = opts.demo && !this.opts?.demo
    this.opts = opts
    if (opts.demo) this.releaseMic()
    if ((opts.demo && !this.looping) || turnedDemoOn) this.startLoop()
    if (driftChanged || turnedDemoOn) this.resetDemoClock()
    this.syncDemoTone()
    this.publish({ ...this.snapshot, demo: opts.demo, micReady: this.micReady, micError: this.micError })
  }

  resetDemoClock(): void {
    this.demoT0 = performance.now()
    this.demoVoice.reset()
  }

  ensureContext(): AudioContext {
    if (this.ctx) return this.ctx
    const Ctx = window.AudioContext ?? window.webkitAudioContext
    if (!Ctx) throw new Error("이 브라우저는 오디오를 지원하지 않아요.")
    const ctx = new Ctx({ latencyHint: "interactive" })
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") this.flushTendency()
      if (document.visibilityState !== "visible" || !this.ctx) return
      const state = this.ctx.state as string
      if (state === "suspended" || state === "interrupted") {
        void this.ctx.resume().then(() => {
          if (this.micError === "다른 앱이 마이크를 쓰고 있어요" && this.micReady) {
            this.micError = null
            this.publish({ ...this.snapshot, micError: null })
          }
        }).catch(() => undefined)
      }
    })
    ctx.onstatechange = () => {
      if ((ctx.state as string) === "running" && this.micReady && this.micError === "다른 앱이 마이크를 쓰고 있어요") {
        this.micError = null
        this.publish({ ...this.snapshot, micError: null })
      }
      if ((ctx.state as string) === "interrupted") {
        this.micError = "다른 앱이 마이크를 쓰고 있어요"
        this.publish({ ...this.snapshot, micError: this.micError })
      }
    }
    this.ctx = ctx
    return ctx
  }

  async resume(): Promise<void> {
    const ctx = this.ensureContext()
    this.unlock(ctx)
    if (ctx.state !== "running") await ctx.resume()
  }

  startMic(options?: { quiet?: boolean }): Promise<void> {
    if (this.micReady && this.analyser) return Promise.resolve()
    if (!options?.quiet) {
      // 사용자가 누른 그 순간에 오디오를 다시 깨운다 (앞선 조용한 시도가 걸려 있어도 풀리게)
      try {
        const ctx = this.ensureContext()
        this.unlock(ctx)
        void ctx.resume().catch(() => undefined)
      } catch {
        /* 오디오 미지원 */
      }
      if (this.starting && this.quietStart) this.starting = null
    }
    if (this.starting) return this.starting
    this.quietStart = Boolean(options?.quiet)
    const run = this.openMic(Boolean(options?.quiet)).finally(() => {
      if (this.starting === run) this.starting = null
    })
    this.starting = run
    return run
  }

  startDrone(spec: DroneSpec, title: string): void {
    // 재생 중에 방식이 바뀌면 소리가 끊길 수 있어, 처음부터 재생+녹음 방식으로 둔다 (무음 스위치도 무시)
    setAudioSessionType("play-and-record")
    const ctx = this.ensureContext()
    void ctx.resume()
    this.unlock(ctx)
    this.drone.start(ctx, spec.frequencies)
    this.droneFrequencies = spec.frequencies
    this.droneSpec = spec
    this.setSession(true, title)
    this.publish({ ...this.snapshot, ...this.droneFields() })
  }

  setDrone(spec: DroneSpec): void {
    this.droneFrequencies = spec.frequencies
    this.droneSpec = spec
    this.drone.setFrequencies(spec.frequencies)
    this.publish({ ...this.snapshot, ...this.droneFields() })
  }

  setDroneVolume(volume: number): void {
    this.drone.setVolume(volume)
  }

  setDroneTimbre(timbre: DroneTimbre): void {
    this.drone.setTimbre(timbre)
  }

  stopDrone(): void {
    this.drone.stop()
    this.droneFrequencies = []
    this.droneSpec = null
    this.setSession(false, "")
    this.publish({ ...this.snapshot, ...this.droneFields() })
  }

  dismissCold(): void {
    this.coldShown = true
    this.publish({ ...this.snapshot, cold: false })
  }

  /** 경향 기록을 지운 뒤 엔진이 들고 있는 사본도 비운다 */
  reloadTendency(): void {
    this.tendency = loadTendency()
    this.tendencyDirty = false
  }

  private droneFields(): Pick<TunerSnapshot, "dronePlaying" | "droneRootConcert" | "droneQuality" | "droneJust"> {
    const playing = this.drone.playing
    return {
      dronePlaying: playing,
      droneRootConcert: playing && this.droneSpec ? this.droneSpec.rootConcert : null,
      droneQuality: playing && this.droneSpec ? this.droneSpec.quality : "single",
      droneJust: this.droneSpec?.just !== false,
    }
  }

  get dronePlaying(): boolean {
    return this.drone.playing
  }

  dispose(): void {
    this.flushTendency()
    this.looping = false
    window.clearTimeout(this.timer)
    this.stopDrone()
    this.stopDemoTone()
    this.releaseMic()
    void this.ctx?.close()
    this.ctx = null
  }

  private async openMic(quiet: boolean): Promise<void> {
    try {
      setAudioSessionType("play-and-record")
      const ctx = this.ensureContext()
      void ctx.resume().catch(() => undefined)
      this.unlock(ctx)
      const stream = await openMicrophone()
      if (this.micReady && this.analyser) {
        // 다른 시도가 먼저 마이크를 열었다
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      if (this.opts?.demo) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      this.releaseMic()
      this.stream = stream
      const source = ctx.createMediaStreamSource(stream)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 8192
      analyser.smoothingTimeConstant = 0
      source.connect(analyser)
      this.source = source
      this.analyser = analyser
      this.micReady = true
      this.micError = null
      for (const track of stream.getTracks()) {
        track.onended = () => {
          this.micReady = false
          this.micError = "다른 앱이 마이크를 쓰고 있어요"
          this.analyser = null
          this.publish({ ...this.snapshot, micReady: false, micError: this.micError, needsTap: true })
        }
      }
      this.startLoop()
      this.publish({ ...this.snapshot, micReady: true, micError: null, needsTap: false })
    } catch (error) {
      this.micReady = false
      this.micError = quiet ? null : describeMicError(error)
      this.publish({
        ...this.snapshot,
        micReady: false,
        micError: this.micError,
        needsTap: true,
        status: "silent",
        message: this.micError ?? "불어 보세요",
      })
    }
  }

  private releaseMic(): void {
    this.stream?.getTracks().forEach((track) => track.stop())
    this.stream = null
    this.source?.disconnect()
    this.source = null
    this.analyser?.disconnect()
    this.analyser = null
    this.micReady = false
  }

  private unlock(ctx: AudioContext): void {
    const buffer = ctx.createBuffer(1, 1, ctx.sampleRate)
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(ctx.destination)
    source.start()
  }

  private startLoop(): void {
    if (this.looping) return
    this.looping = true
    const tick = () => {
      if (!this.looping) return
      this.timer = window.setTimeout(tick, 48)
      this.frame()
    }
    tick()
  }

  private frame(): void {
    const opts = this.opts
    if (!opts) return
    const sampleRate = this.ctx?.sampleRate ?? 48000
    if (opts.demo) {
      const frequency = this.demoFrequency(opts)
      this.demoVoice.fill(this.buffer, sampleRate, frequency)
      this.syncDemoTone(frequency)
    } else if (this.analyser) {
      if (this.buffer.length !== this.analyser.fftSize) {
        this.buffer = new Float32Array(this.analyser.fftSize)
      }
      this.analyser.getFloatTimeDomainData(this.buffer)
    } else {
      this.renderSilence(opts, "불어 보세요")
      return
    }
    const bounds = frequencyBounds(opts.instrument, opts.referenceHz)
    const estimate = this.detector.detect(this.buffer, sampleRate, {
      minFreq: bounds.min,
      maxFreq: bounds.max,
      rmsGate: 0.006,
    })
    this.consume(estimate, opts, sampleRate)
  }

  private demoFrequency(opts: EngineOptions): number {
    const elapsed = opts.demoHold ? 0 : (performance.now() - this.demoT0) / 1000
    const cents = demoOffsetCents(opts.demoDrift, opts.demoCents, Math.max(0, elapsed), opts.demoWindow ?? 8)
    return midiToFrequency(opts.demoConcertMidi, opts.referenceHz) * 2 ** (cents / 1200)
  }

  private consume(estimate: PitchEstimate, opts: EngineOptions, sampleRate: number): void {
    const now = performance.now()
    if (estimate.frequency == null || estimate.clarity < 0.6) {
      if (estimate.rms >= 0.05 && estimate.clarity < 0.5) {
        this.renderStatus(opts, "noisy", null, null, 0, null, estimate)
        return
      }
      if (now - this.lastVoicedAt < 220 && this.snapshot.writtenMidi != null && this.snapshot.status !== "silent") {
        return
      }
      this.centsWindow = []
      this.lastMidi = null
      this.latchedInTune = false
      this.renderSilence(opts, "불어 보세요")
      return
    }

    if (this.droneFrequencies.length > 0 && !opts.demo) {
      const frequency = estimate.frequency
      const fromDrone = Math.min(...this.droneFrequencies.map((drone) => Math.abs(centsBetween(frequency, drone))))
      const onlyDrone =
        this.droneFrequencies.length > 1
          ? multiSineResidualRatio(this.buffer, [...this.droneFrequencies, ...this.droneFrequencies.map((f) => f * 2)], sampleRate) < 0.08
          : sineResidualRatio(this.buffer, frequency, sampleRate) < 0.05
      if (fromDrone < 12 && onlyDrone) {
        this.centsWindow = []
        this.renderSilence(opts, "드론 소리가 들리고 있어요. 이어폰을 써 주세요")
        return
      }
    }

    const nearest = nearestNote(estimate.frequency, opts.referenceHz)
    const written = concertToWritten(nearest.midi, opts.instrument)
    if (nearest.midi !== this.lastMidi) {
      this.displayCents = nearest.cents
      this.centsWindow = []
      this.lastMidi = nearest.midi
      this.latchedInTune = false
    } else {
      const follow = opts.needle === "fast" ? 0.55 : 0.22
      this.displayCents += (nearest.cents - this.displayCents) * follow
    }
    this.centsWindow.push(nearest.cents)
    if (this.centsWindow.length > 8) this.centsWindow.shift()
    const wobble = this.centsWindow.length >= 4 ? deviation(this.centsWindow) : 0
    const judged = median(this.centsWindow)
    let status: TunerStatus
    if (this.centsWindow.length >= 5 && wobble > 11) status = "unstable"
    else if (Math.abs(judged) <= opts.tolerance) status = "in-tune"
    else if (judged > 0) status = "sharp"
    else status = "flat"

    if (status === "in-tune" && !this.latchedInTune) {
      this.latchedInTune = true
      navigator.vibrate?.(14)
    }
    if (status !== "in-tune") this.latchedInTune = false
    this.lastVoicedAt = now
    if (status !== "unstable" && this.centsWindow.length >= 5) this.learn(opts, written, judged, now)
    this.renderStatus(opts, status, written, nearest.midi, judged, estimate.frequency, estimate, wobble)
  }

  /** 경향 지도·워밍업 힌트용 측정값 모으기 (테스트 음원은 빼고) */
  private learn(opts: EngineOptions, written: number, cents: number, now: number): void {
    if (opts.demo) return
    if (!this.firstVoicedAt) this.firstVoicedAt = now
    // 화음 드론으로 일부러 순정률에 맞춰 부는 동안은 경향에 넣지 않는다
    if (!(this.droneSpec && this.droneSpec.quality !== "single")) {
      if (!this.tendency) this.tendency = loadTendency()
      addSample(this.tendency, tendencyKey(opts.instrument.id, written), cents)
      this.tendencyDirty = true
      if (now - this.tendencySavedAt > 3000) this.flushTendency(now)
    }
    const chordDrone = Boolean(this.droneSpec && this.droneSpec.quality !== "single")
    if (!this.coldShown && !chordDrone) {
      this.recentJudged.push(cents)
      if (this.recentJudged.length > 80) this.recentJudged.shift()
      if (looksCold(this.recentJudged, now - this.firstVoicedAt)) {
        this.coldShown = true
        this.publish({ ...this.snapshot, cold: true })
      }
    }
  }

  flushTendency(now = performance.now()): void {
    if (!this.tendencyDirty || !this.tendency) return
    saveTendency(this.tendency)
    this.tendencyDirty = false
    this.tendencySavedAt = now
  }

  private renderSilence(opts: EngineOptions, message: string): void {
    this.renderStatus(opts, "silent", null, null, 0, null, { frequency: null, clarity: 0, rms: 0, method: "none" }, 0, message)
  }

  private renderStatus(
    opts: EngineOptions,
    status: TunerStatus,
    writtenMidi: number | null,
    concertMidi: number | null,
    cents: number,
    frequency: number | null,
    estimate: PitchEstimate,
    wobble = 0,
    message = MESSAGE[status],
  ): void {
    const dots = wobbleDots(status === "silent" || status === "noisy" ? -1 : wobble)
    this.publish({
      status,
      writtenMidi,
      concertMidi,
      cents,
      needle: status === "silent" || status === "noisy" ? 0 : this.displayCents,
      frequency,
      clarity: estimate.clarity,
      rms: estimate.rms,
      wobble,
      wobbleDots: dots.dots,
      wobbleLabel: dots.label,
      message,
      symbol: message === MESSAGE[status] ? SYMBOL[status] : "",
      micReady: this.micReady,
      micError: this.micError,
      needsTap: !opts.demo && !this.micReady,
      demo: opts.demo,
      ...this.droneFields(),
      cold: this.snapshot.cold,
    })
  }

  private syncDemoTone(frequency?: number): void {
    const opts = this.opts
    if (!opts?.demo || !opts.demoAudible || frequency == null) {
      this.stopDemoTone()
      return
    }
    const ctx = this.ensureContext()
    void ctx.resume()
    if (!this.demoOsc) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = "sine"
      gain.gain.value = 0.07
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start()
      this.demoOsc = osc
      this.demoGain = gain
    }
    this.demoOsc.frequency.setTargetAtTime(frequency, ctx.currentTime, 0.03)
  }

  private stopDemoTone(): void {
    try {
      this.demoOsc?.stop()
    } catch {
      /* already stopped */
    }
    this.demoOsc?.disconnect()
    this.demoGain?.disconnect()
    this.demoOsc = null
    this.demoGain = null
  }

  private setSession(playing: boolean, title: string): void {
    if (!("mediaSession" in navigator)) return
    navigator.mediaSession.playbackState = playing ? "playing" : "paused"
    if (playing) {
      navigator.mediaSession.metadata = new MediaMetadata({ title, artist: "수드 밴드 튜너" })
    }
  }

  private publish(next: TunerSnapshot): void {
    const prev = this.snapshot
    this.snapshot = next
    const moved =
      prev.status !== next.status ||
      prev.writtenMidi !== next.writtenMidi ||
      prev.message !== next.message ||
      prev.wobbleDots !== next.wobbleDots ||
      prev.micReady !== next.micReady ||
      prev.micError !== next.micError ||
      prev.needsTap !== next.needsTap ||
      prev.demo !== next.demo ||
      prev.dronePlaying !== next.dronePlaying ||
      prev.droneRootConcert !== next.droneRootConcert ||
      prev.droneQuality !== next.droneQuality ||
      prev.droneJust !== next.droneJust ||
      prev.cold !== next.cold ||
      Math.abs(prev.needle - next.needle) > 0.3 ||
      Math.round(prev.cents) !== Math.round(next.cents) ||
      Math.abs((prev.frequency ?? 0) - (next.frequency ?? 0)) > 0.15
    if (!moved) return
    for (const listener of this.listeners) listener(next)
  }
}

function frequencyBounds(instrument: Instrument, a4: number): { min: number; max: number } {
  return {
    min: Math.max(27, midiToFrequency(instrument.soundingLow - 4, a4)),
    max: Math.min(5000, midiToFrequency(instrument.soundingHigh + 5, a4)),
  }
}

function deviation(values: number[]): number {
  const center = values.reduce((sum, value) => sum + value, 0) / values.length
  const variance = values.reduce((sum, value) => sum + (value - center) ** 2, 0) / values.length
  return Math.sqrt(variance)
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

function wobbleDots(wobble: number): { dots: number; label: string } {
  if (wobble < 0) return { dots: 0, label: "" }
  if (wobble < 3) return { dots: 5, label: "흔들림 적음" }
  if (wobble < 6) return { dots: 4, label: "흔들림 조금" }
  if (wobble < 10) return { dots: 3, label: "흔들림 보통" }
  if (wobble < 16) return { dots: 2, label: "흔들림 큼" }
  return { dots: 1, label: "흔들림 많음" }
}

export function useTunerEngine(options: EngineOptions): TunerEngine {
  const engineRef = useRef<TunerEngine | null>(null)
  if (!engineRef.current) engineRef.current = new TunerEngine()
  const engine = engineRef.current
  const [, setTick] = useState(0)
  useEffect(() => () => engine.dispose(), [engine])
  useEffect(() => engine.subscribe(() => setTick((value) => value + 1)), [engine])
  useEffect(() => {
    engine.configure(options)
  }, [engine, options])
  return engine
}

type AudioSessionType = "auto" | "playback" | "play-and-record" | "ambient" | "transient" | "transient-solo"

/** iOS 17+ Safari: 무음 스위치를 무시하고 소리를 내며, 마이크와 재생을 함께 쓰게 한다. 다른 브라우저에서는 아무 일도 하지 않는다. */
export function setAudioSessionType(type: AudioSessionType): void {
  const session = (navigator as Navigator & { audioSession?: { type: AudioSessionType } }).audioSession
  if (!session) return
  try {
    if (session.type !== type) session.type = type
  } catch {
    /* 지원하지 않는 값 */
  }
}
