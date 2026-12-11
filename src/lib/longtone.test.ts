import { describe, expect, it } from "vitest"
import { scoreLongTone, type ToneSample } from "./longtone"

function hold(cents: number, seconds: number, step = 0.1): ToneSample[] {
  const count = Math.round(seconds / step)
  const samples: ToneSample[] = []
  for (let i = 0; i <= count; i++) samples.push({ t: i * step, cents })
  return samples
}

describe("long-tone scoring", () => {
  it("scores a steady in-tune tone near 100", () => {
    const score = scoreLongTone(hold(0, 4), 5)
    expect(score.ok).toBe(true)
    expect(score.score).toBeGreaterThanOrEqual(95)
    expect(score.inTuneRatio).toBe(1)
    expect(Math.abs(score.avgCents)).toBeLessThan(0.01)
    expect(score.maxAbsCents).toBe(0)
    expect(score.skippedBreath).toBe(false)
    expect(score.encouragement).toBe("정말 탄탄해요!")
    expect(score.tip).toMatch(/중심/)
  })

  it("marks a 20 cent sharp tone and coaches downward", () => {
    const score = scoreLongTone(hold(20, 4), 5)
    expect(score.ok).toBe(true)
    expect(score.inTuneRatio).toBe(0)
    expect(score.score).toBeLessThan(55)
    expect(score.avgCents).toBeCloseTo(20, 5)
    expect(score.tip).toMatch(/높/)
  })

  it("refuses a tone shorter than 2 seconds", () => {
    const score = scoreLongTone(hold(0, 1.2), 5)
    expect(score.ok).toBe(false)
    expect(score.reason).toBe("too-short")
    expect(score.score).toBe(0)
  })

  it("leaves breath gaps out of the score", () => {
    const samples: ToneSample[] = [
      ...hold(0, 1.5),
      { t: 2, cents: null },
      { t: 2.4, cents: null },
      ...hold(0, 2).map((sample, index) => ({ t: 3 + index * 0.1, cents: sample.cents })),
    ]
    const score = scoreLongTone(samples, 5)
    expect(score.ok).toBe(true)
    expect(score.score).toBeGreaterThanOrEqual(90)
    expect(score.skippedBreath).toBe(true)
    expect(score.inTuneRatio).toBe(1)
  })

  it("coaches an ending sag", () => {
    const samples: ToneSample[] = []
    for (let i = 0; i <= 40; i++) {
      const t = i * 0.1
      const cents = t < 2.8 ? 0 : -4 - (t - 2.8) * 10
      samples.push({ t, cents })
    }
    const score = scoreLongTone(samples, 5)
    expect(score.ok).toBe(true)
    expect(score.endTrend).toBe("sag")
    expect(score.tip).toMatch(/내려/)
    expect(score.series[score.series.length - 1]).toBeLessThan(-8)
  })
})
