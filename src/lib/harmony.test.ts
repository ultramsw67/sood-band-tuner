import { describe, expect, it } from "vitest"
import { chordFrequencies, harmonyHint } from "./harmony"
import { addSample, instrumentSummaries, looksCold, strobeSpeed, summarize, tendencyKey, tendencyMark, type TendencyMap } from "./tendency"

describe("화음 드론", () => {
  it("평균율 장3화음은 4·7반음 위", () => {
    const [r, t, f] = chordFrequencies(440, "major", false)
    expect(r).toBeCloseTo(440, 5)
    expect(t).toBeCloseTo(440 * 2 ** (4 / 12), 5)
    expect(f).toBeCloseTo(440 * 2 ** (7 / 12), 5)
  })
  it("순정률 장3화음은 5:4, 3:2 에 가깝다", () => {
    const [r, t, f] = chordFrequencies(440, "major", true)
    expect(t / r).toBeCloseTo(5 / 4, 3)
    expect(f / r).toBeCloseTo(3 / 2, 3)
  })
  it("순정률 단3화음은 6:5", () => {
    const [r, t] = chordFrequencies(440, "minor", true)
    expect(t / r).toBeCloseTo(6 / 5, 3)
  })
  it("단음은 하나", () => {
    expect(chordFrequencies(440, "single", true)).toHaveLength(1)
  })
})

describe("순정률 안내", () => {
  it("장3도 자리는 약 −14¢ 목표", () => {
    const hint = harmonyHint(64, 60, "major", -4)
    expect(hint?.role).toBe("장3도")
    expect(hint?.targetCents).toBe(-14)
    expect(hint?.delta).toBe(10)
    expect(hint?.inChord).toBe(true)
  })
  it("옥타브 위 5도도 알아본다", () => {
    expect(harmonyHint(79, 60, "minor", 2)?.role).toBe("완전5도")
  })
  it("단음 드론이면 안내 없음", () => {
    expect(harmonyHint(64, 60, "single", 0)).toBeNull()
  })
  it("화음에 없는 음(장3화음 위 단3도)은 안내 없음", () => {
    expect(harmonyHint(63, 60, "major", 0)).toBeNull()
  })
  it("순정률을 끄면 목표는 0¢", () => {
    const hint = harmonyHint(64, 60, "major", -4, false)
    expect(hint?.targetCents).toBe(0)
    expect(hint?.delta).toBe(-4)
  })
  it("화음과 상관없는 음정이면 안내 없음", () => {
    expect(harmonyHint(61, 60, "major", 0)).toBeNull()
  })
})

describe("내 경향 지도", () => {
  it("평균과 표시", () => {
    const map: TendencyMap = {}
    const key = tendencyKey("flute", 72)
    for (let i = 0; i < 50; i += 1) addSample(map, key, 12 + (i % 3))
    const [summary] = instrumentSummaries(map, "flute")
    expect(summary.writtenMidi).toBe(72)
    expect(summary.mean).toBeCloseTo(13, 0)
    expect(tendencyMark(summary, 5)).toBe("high")
  })
  it("측정이 적으면 표시하지 않는다", () => {
    const map: TendencyMap = {}
    addSample(map, "flute:60", -20)
    expect(tendencyMark(summarize(map["flute:60"], 60), 5)).toBe("none")
  })
  it("±50¢ 밖은 버린다", () => {
    const map: TendencyMap = {}
    addSample(map, "x:1", 80)
    expect(map["x:1"]).toBeUndefined()
  })
  it("다른 악기 기록은 섞지 않는다", () => {
    const map: TendencyMap = {}
    addSample(map, "a:60", 1)
    addSample(map, "ab:60", 1)
    expect(instrumentSummaries(map, "a")).toHaveLength(1)
  })
})

describe("워밍업 힌트", () => {
  it("처음 몇 분 동안 꾸준히 낮으면 차갑다고 본다", () => {
    expect(looksCold(Array(60).fill(-15), 30_000)).toBe(true)
  })
  it("맞게 불면 아니다", () => {
    expect(looksCold(Array(60).fill(-2), 30_000)).toBe(false)
  })
  it("3분이 지나면 보지 않는다", () => {
    expect(looksCold(Array(60).fill(-15), 4 * 60_000)).toBe(false)
  })
})

describe("스트로브", () => {
  it("맞으면 멈춘다", () => {
    expect(strobeSpeed(0.5, 5)).toBe(0)
  })
  it("높으면 오른쪽, 낮으면 왼쪽", () => {
    expect(strobeSpeed(10, 5)).toBeGreaterThan(0)
    expect(strobeSpeed(-10, 5)).toBeLessThan(0)
  })
})
