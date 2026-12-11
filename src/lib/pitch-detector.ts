export interface PitchEstimate {
  frequency: number | null
  clarity: number
  rms: number
  method: "mpm" | "yin" | "none"
}

export interface DetectOptions {
  minFreq?: number
  maxFreq?: number
  /** Skip the FFT when the frame is quieter than this. */
  rmsGate?: number
}

const DEFAULT_MIN_FREQ = 28
const DEFAULT_MAX_FREQ = 4800
const DEFAULT_RMS_GATE = 0.004

/**
 * Pitch detector for the wind-orchestra range (~28 Hz–4.8 kHz).
 * McLeod Pitch Method (normalized autocorrelation) is the primary estimate.
 * YIN's cumulative mean normalized difference is the fallback when the
 * MPM peak is ambiguous. Both share one FFT autocorrelation.
 */
export class PitchDetector {
  private re = new Float64Array(0)
  private im = new Float64Array(0)
  private ac = new Float64Array(0)
  private prefix = new Float64Array(0)
  private nsdf = new Float64Array(0)
  private diff = new Float64Array(0)
  private cmndf = new Float64Array(0)
  private work = new Float32Array(0)

  detect(input: Float32Array, sampleRate: number, options?: DetectOptions): PitchEstimate {
    const minFreq = options?.minFreq ?? DEFAULT_MIN_FREQ
    const maxFreq = options?.maxFreq ?? DEFAULT_MAX_FREQ
    const rmsGate = options?.rmsGate ?? DEFAULT_RMS_GATE
    const n = input.length
    if (n < 64 || sampleRate <= 0) {
      return { frequency: null, clarity: 0, rms: 0, method: "none" }
    }

    if (this.work.length !== n) this.work = new Float32Array(n)
    const samples = this.work
    let mean = 0
    for (let i = 0; i < n; i++) mean += input[i]
    mean /= n
    let energy = 0
    for (let i = 0; i < n; i++) {
      const value = input[i] - mean
      samples[i] = value
      energy += value * value
    }
    const rms = Math.sqrt(energy / n)
    if (rms < rmsGate) {
      return { frequency: null, clarity: 0, rms, method: "none" }
    }

    this.autocorrelate(samples)
    this.fillPrefix(samples)

    const tauMin = Math.max(2, Math.floor(sampleRate / maxFreq))
    const tauMax = Math.min(n - 3, Math.floor(sampleRate / minFreq))
    if (tauMax <= tauMin + 2) {
      return { frequency: null, clarity: 0, rms, method: "none" }
    }

    const mpm = this.estimateMpm(n, tauMin, tauMax, sampleRate)
    if (mpm && mpm.clarity >= 0.86) {
      return { frequency: mpm.frequency, clarity: mpm.clarity, rms, method: "mpm" }
    }
    const yin = this.estimateYin(n, tauMin, tauMax, sampleRate)
    if (mpm && yin) {
      const useYin = yin.clarity > mpm.clarity + 0.04
      const chosen = useYin ? yin : mpm
      return {
        frequency: chosen.frequency,
        clarity: chosen.clarity,
        rms,
        method: useYin ? "yin" : "mpm",
      }
    }
    if (mpm && mpm.clarity >= 0.62) {
      return { frequency: mpm.frequency, clarity: mpm.clarity, rms, method: "mpm" }
    }
    if (yin && yin.clarity >= 0.72) {
      return { frequency: yin.frequency, clarity: yin.clarity, rms, method: "yin" }
    }
    return {
      frequency: null,
      clarity: Math.max(mpm?.clarity ?? 0, yin?.clarity ?? 0),
      rms,
      method: "none",
    }
  }

  private autocorrelate(samples: Float32Array): void {
    const n = samples.length
    let size = 1
    while (size < n * 2) size <<= 1
    if (this.re.length !== size) {
      this.re = new Float64Array(size)
      this.im = new Float64Array(size)
    } else {
      this.re.fill(0)
      this.im.fill(0)
    }
    for (let i = 0; i < n; i++) this.re[i] = samples[i]
    transform(this.re, this.im, false)
    for (let i = 0; i < size; i++) {
      const real = this.re[i]
      const imag = this.im[i]
      this.re[i] = real * real + imag * imag
      this.im[i] = 0
    }
    transform(this.re, this.im, true)
    if (this.ac.length < n) this.ac = new Float64Array(n)
    this.ac.set(this.re.subarray(0, n))
  }

  private fillPrefix(samples: Float32Array): void {
    const n = samples.length
    if (this.prefix.length !== n + 1) this.prefix = new Float64Array(n + 1)
    this.prefix[0] = 0
    for (let i = 0; i < n; i++) {
      this.prefix[i + 1] = this.prefix[i] + samples[i] * samples[i]
    }
  }

  private nsdfAt(n: number, tau: number): number {
    const overlap = n - tau
    const left = this.prefix[overlap]
    const right = this.prefix[n] - this.prefix[tau]
    const denom = left + right
    if (denom <= 1e-12) return 0
    return (2 * this.ac[tau]) / denom
  }

  private estimateMpm(
    n: number,
    tauMin: number,
    tauMax: number,
    sampleRate: number,
  ): { frequency: number; clarity: number } | null {
    if (this.nsdf.length < tauMax + 2) this.nsdf = new Float64Array(tauMax + 2)
    const nsdf = this.nsdf
    for (let tau = tauMin; tau <= tauMax; tau++) nsdf[tau] = this.nsdfAt(n, tau)

    const peaks: { tau: number; value: number }[] = []
    let maxValue = 0
    for (let tau = tauMin + 1; tau < tauMax; tau++) {
      const value = nsdf[tau]
      if (value > nsdf[tau - 1] && value >= nsdf[tau + 1] && value > 0.55) {
        peaks.push({ tau, value })
        if (value > maxValue) maxValue = value
      }
    }
    if (peaks.length === 0 || maxValue < 0.6) return null

    const cutoff = maxValue * 0.9
    let chosen = peaks[0]
    for (const peak of peaks) {
      if (peak.value >= cutoff) {
        chosen = peak
        break
      }
    }
    const refined = parabolicVertex(nsdf, chosen.tau)
    const tau = clamp(refined, tauMin, tauMax)
    if (tau <= 0) return null
    return { frequency: sampleRate / tau, clarity: chosen.value }
  }

  private estimateYin(
    n: number,
    tauMin: number,
    tauMax: number,
    sampleRate: number,
  ): { frequency: number; clarity: number } | null {
    if (this.diff.length < tauMax + 2) {
      this.diff = new Float64Array(tauMax + 2)
      this.cmndf = new Float64Array(tauMax + 2)
    }
    const difference = this.diff
    difference[0] = 0
    for (let tau = 1; tau <= tauMax; tau++) {
      const overlap = n - tau
      const left = this.prefix[overlap]
      const right = this.prefix[n] - this.prefix[tau]
      difference[tau] = Math.max(0, left + right - 2 * this.ac[tau])
    }

    const cmndf = this.cmndf
    cmndf[0] = 1
    let running = 0
    for (let tau = 1; tau <= tauMax; tau++) {
      running += difference[tau]
      cmndf[tau] = running > 0 ? (difference[tau] * tau) / running : 1
    }

    const threshold = 0.15
    let found = -1
    for (let tau = tauMin; tau <= tauMax; tau++) {
      if (cmndf[tau] < threshold) {
        while (tau + 1 <= tauMax && cmndf[tau + 1] < cmndf[tau]) tau += 1
        found = tau
        break
      }
    }
    if (found < 0) {
      let bestTau = tauMin
      let best = cmndf[tauMin] ?? 1
      for (let tau = tauMin + 1; tau <= tauMax; tau++) {
        if (cmndf[tau] < best) {
          best = cmndf[tau]
          bestTau = tau
        }
      }
      if (best > 0.35) return null
      found = bestTau
    }

    const refined = parabolicVertex(difference, found)
    const tau = clamp(refined, tauMin, tauMax)
    if (tau <= 0) return null
    return {
      frequency: sampleRate / tau,
      clarity: clamp(1 - cmndf[found], 0, 1),
    }
  }
}

const shared = new PitchDetector()

export function detectPitch(
  input: Float32Array,
  sampleRate: number,
  options?: DetectOptions,
): PitchEstimate {
  return shared.detect(input, sampleRate, options)
}

/** How close a nearly pure sine is to a single frequency. 0 = pure, 1 = nothing like it. */
export function sineResidualRatio(
  samples: Float32Array,
  frequency: number,
  sampleRate: number,
): number {
  const omega = (2 * Math.PI * frequency) / sampleRate
  const step = samples.length > 4096 ? 2 : 1
  let sinEnergy = 0
  let cosEnergy = 0
  let cross = 0
  let signalSin = 0
  let signalCos = 0
  let count = 0
  for (let i = 0; i < samples.length; i += step) {
    const sine = Math.sin(omega * i)
    const cosine = Math.cos(omega * i)
    sinEnergy += sine * sine
    cosEnergy += cosine * cosine
    cross += sine * cosine
    signalSin += samples[i] * sine
    signalCos += samples[i] * cosine
    count += 1
  }
  const det = sinEnergy * cosEnergy - cross * cross
  if (Math.abs(det) < 1e-9 || count === 0) return 1
  const amplitudeSin = (signalSin * cosEnergy - signalCos * cross) / det
  const amplitudeCos = (sinEnergy * signalCos - cross * signalSin) / det
  let signal = 0
  let error = 0
  for (let i = 0; i < samples.length; i += step) {
    const predicted = amplitudeSin * Math.sin(omega * i) + amplitudeCos * Math.cos(omega * i)
    const delta = samples[i] - predicted
    signal += samples[i] * samples[i]
    error += delta * delta
  }
  if (signal < 1e-9) return 1
  return error / signal
}

function parabolicVertex(values: Float64Array, index: number): number {
  if (index <= 0 || index >= values.length - 1) return index
  const left = values[index - 1]
  const center = values[index]
  const right = values[index + 1]
  const denom = left - 2 * center + right
  if (Math.abs(denom) < 1e-12) return index
  const delta = (0.5 * (left - right)) / denom
  if (!Number.isFinite(delta) || Math.abs(delta) > 1) return index
  return index + delta
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function transform(real: Float64Array, imag: Float64Array, inverse: boolean): void {
  const n = real.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      const swapReal = real[i]
      real[i] = real[j]
      real[j] = swapReal
      const swapImag = imag[i]
      imag[i] = imag[j]
      imag[j] = swapImag
    }
  }

  for (let length = 2; length <= n; length <<= 1) {
    const angle = ((inverse ? 2 : -2) * Math.PI) / length
    const wlenReal = Math.cos(angle)
    const wlenImag = Math.sin(angle)
    const half = length >> 1
    for (let i = 0; i < n; i += length) {
      let wReal = 1
      let wImag = 0
      for (let j = 0; j < half; j++) {
        const index = i + j + half
        const vReal = real[index] * wReal - imag[index] * wImag
        const vImag = real[index] * wImag + imag[index] * wReal
        const uReal = real[i + j]
        const uImag = imag[i + j]
        real[i + j] = uReal + vReal
        imag[i + j] = uImag + vImag
        real[index] = uReal - vReal
        imag[index] = uImag - vImag
        const nextReal = wReal * wlenReal - wImag * wlenImag
        wImag = wReal * wlenImag + wImag * wlenReal
        wReal = nextReal
      }
    }
  }

  if (inverse) {
    for (let i = 0; i < n; i++) {
      real[i] /= n
      imag[i] /= n
    }
  }
}

/**
 * 여러 사인파(드론 화음의 각 음과 2배음)를 차례로 맞춰 뺀 뒤 남는 에너지 비율.
 * 0 에 가까우면 들어온 소리가 드론뿐이라는 뜻이다.
 */
export function multiSineResidualRatio(samples: Float32Array, frequencies: number[], sampleRate: number): number {
  const step = samples.length > 4096 ? 2 : 1
  const residual = new Float32Array(Math.ceil(samples.length / step))
  let signal = 0
  for (let i = 0, j = 0; i < samples.length; i += step, j += 1) {
    residual[j] = samples[i]
    signal += samples[i] * samples[i]
  }
  if (signal < 1e-9 || frequencies.length === 0) return 1
  for (let pass = 0; pass < 2; pass += 1) {
    for (const frequency of frequencies) {
      const omega = (2 * Math.PI * frequency * step) / sampleRate
      let ss = 0
      let cc = 0
      let sc = 0
      let ys = 0
      let yc = 0
      for (let j = 0; j < residual.length; j += 1) {
        const s = Math.sin(omega * j)
        const c = Math.cos(omega * j)
        ss += s * s
        cc += c * c
        sc += s * c
        ys += residual[j] * s
        yc += residual[j] * c
      }
      const det = ss * cc - sc * sc
      if (Math.abs(det) < 1e-9) continue
      const a = (ys * cc - yc * sc) / det
      const b = (ss * yc - sc * ys) / det
      for (let j = 0; j < residual.length; j += 1) residual[j] -= a * Math.sin(omega * j) + b * Math.cos(omega * j)
    }
  }
  let error = 0
  for (let j = 0; j < residual.length; j += 1) error += residual[j] * residual[j]
  return error / signal
}
