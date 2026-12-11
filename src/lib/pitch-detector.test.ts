import { describe, expect, it } from "vitest"
import { PitchDetector, detectPitch, multiSineResidualRatio } from "./pitch-detector"

function sine(frequency: number, sampleRate: number, seconds: number, harmonic = 0): Float32Array {
  const length = Math.round(sampleRate * seconds)
  const out = new Float32Array(length)
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate
    out[i] =
      0.62 * Math.sin(2 * Math.PI * frequency * t) +
      0.62 * harmonic * Math.sin(4 * Math.PI * frequency * t)
  }
  return out
}

function expectNear(actual: number | null, expected: number) {
  expect(actual).not.toBeNull()
  const cents = Math.abs(1200 * Math.log2((actual as number) / expected))
  expect(cents).toBeLessThan(5)
}

const FREQUENCIES = [35, 40, 55, 73.42, 110, 146.83, 220, 261.63, 440, 466.16, 880, 1500, 2093, 3000, 3520, 4200]

describe("pitch detector", () => {
  for (const sampleRate of [44100, 48000]) {
    for (const frequency of FREQUENCIES) {
      it(`detects ${frequency} Hz at ${sampleRate} Hz`, () => {
        const seconds = frequency < 80 ? 0.55 : 0.28
        const estimate = detectPitch(sine(frequency, sampleRate, seconds), sampleRate)
        expectNear(estimate.frequency, frequency)
        expect(estimate.clarity).toBeGreaterThan(0.7)
      })
    }
  }

  it("stays on the fundamental when a second harmonic is present", () => {
    const estimate = detectPitch(sine(220, 44100, 0.4, 0.45), 44100)
    expectNear(estimate.frequency, 220)
  })

  it("is accurate on an 8192-sample window from low to high", () => {
    const detector = new PitchDetector()
    for (const frequency of [40, 110, 442, 3000, 4200]) {
      const frame = sine(frequency, 48000, 8192 / 48000)
      expectNear(detector.detect(frame, 48000).frequency, frequency)
    }
  })

  it("reuses internal buffers across very different pitches", () => {
    const detector = new PitchDetector()
    expectNear(detector.detect(sine(3000, 48000, 0.25), 48000).frequency, 3000)
    expectNear(detector.detect(sine(40, 44100, 0.55), 44100).frequency, 40)
    expectNear(detector.detect(sine(880, 44100, 0.25), 44100).frequency, 880)
  })

  it("returns no pitch for silence or quiet noise", () => {
    expect(detectPitch(new Float32Array(4096), 44100).frequency).toBeNull()
    const noise = new Float32Array(4096)
    for (let i = 0; i < noise.length; i++) noise[i] = (Math.random() - 0.5) * 0.004
    expect(detectPitch(noise, 44100).frequency).toBeNull()
  })
})


describe("화음 드론 걸러내기", () => {
  const sr = 48000
  const make = (freqs: number[], extra = 0) => {
    const out = new Float32Array(8192)
    for (let i = 0; i < out.length; i += 1) {
      let v = 0
      freqs.forEach((f, k) => (v += (k === 0 ? 0.3 : 0.2) * Math.sin((2 * Math.PI * f * i) / sr + k)))
      if (extra) v += 0.3 * Math.sin((2 * Math.PI * extra * i) / sr)
      out[i] = v
    }
    return out
  }
  const chord = [261.63, 327.03, 392.44]
  it("드론 화음만 들리면 남는 게 거의 없다", () => {
    expect(multiSineResidualRatio(make(chord), [...chord, ...chord.map((f) => f * 2)], sr)).toBeLessThan(0.05)
  })
  it("다른 음을 같이 불면 많이 남는다", () => {
    expect(multiSineResidualRatio(make(chord, 466.16), [...chord, ...chord.map((f) => f * 2)], sr)).toBeGreaterThan(0.2)
  })
})
