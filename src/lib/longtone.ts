export interface ToneSample {
  /** Seconds from the start of the exercise. */
  t: number
  /** Cents versus the target. Null is a breath or a noisy gap. */
  cents: number | null
}

export type EndTrend = "stable" | "sag" | "rise" | "wobble"

export interface LongToneScore {
  ok: boolean
  reason?: "too-short"
  score: number
  inTuneRatio: number
  avgCents: number
  avgAbsCents: number
  maxAbsCents: number
  maxSignedCents: number
  stdevCents: number
  voicedSeconds: number
  tip: string
  encouragement: string
  endTrend: EndTrend
  skippedBreath: boolean
  series: (number | null)[]
}

const EMPTY: LongToneScore = {
  ok: false,
  reason: "too-short",
  score: 0,
  inTuneRatio: 0,
  avgCents: 0,
  avgAbsCents: 0,
  maxAbsCents: 0,
  maxSignedCents: 0,
  stdevCents: 0,
  voicedSeconds: 0,
  tip: "조금 더 길게 불어 주세요",
  encouragement: "조금 더 길게 불어 주세요",
  endTrend: "stable",
  skippedBreath: false,
  series: [],
}

/**
 * Stability is a blend of average deviation, wobble, and time spent
 * inside the tolerance. Breath gaps are left out of the score.
 */
export function scoreLongTone(samples: ToneSample[], tolerance: number): LongToneScore {
  const voiced = samples.filter((sample): sample is { t: number; cents: number } => sample.cents != null)
  let voicedSeconds = 0
  let skippedBreath = false
  for (let i = 1; i < samples.length; i++) {
    const previous = samples[i - 1]
    const current = samples[i]
    const dt = current.t - previous.t
    if (previous.cents != null && current.cents != null && dt > 0 && dt < 0.5) {
      voicedSeconds += dt
    }
    if ((previous.cents == null || current.cents == null) && dt >= 0.25) {
      skippedBreath = true
    }
  }

  const series = samples.length > 120 ? downsample(samples.map((sample) => sample.cents), 80) : samples.map((sample) => sample.cents)

  if (voiced.length < 2 || voicedSeconds < 2) {
    return { ...EMPTY, skippedBreath, voicedSeconds, series }
  }

  const cents = voiced.map((sample) => sample.cents)
  const avgCents = mean(cents)
  const avgAbsCents = mean(cents.map((value) => Math.abs(value)))
  let maxSignedCents = cents[0]
  for (const value of cents) {
    if (Math.abs(value) > Math.abs(maxSignedCents)) maxSignedCents = value
  }
  const maxAbsCents = Math.abs(maxSignedCents)
  const stdevCents = standardDeviation(cents)
  const inTuneRatio = cents.filter((value) => Math.abs(value) <= tolerance).length / cents.length

  const deviationScore = clamp(100 * (1 - avgAbsCents / 28), 0, 100)
  const wobbleScore = clamp(100 * (1 - stdevCents / 14), 0, 100)
  const timeScore = inTuneRatio * 100
  const spikePenalty = clamp((maxAbsCents - 30) * 0.35, 0, 12)
  const score = Math.round(
    clamp(0.42 * deviationScore + 0.28 * wobbleScore + 0.3 * timeScore - spikePenalty, 0, 100),
  )

  const head = cents.slice(0, Math.max(1, Math.floor(cents.length * 0.5)))
  const tail = cents.slice(Math.floor(cents.length * 0.75))
  const headMean = mean(head)
  const tailMean = mean(tail.length ? tail : head)
  let endTrend: EndTrend = "stable"
  if (stdevCents > 8 && Math.abs(tailMean - headMean) < 6) endTrend = "wobble"
  else if (tailMean < headMean - 6 && tailMean < -3) endTrend = "sag"
  else if (tailMean > headMean + 6 && tailMean > 3) endTrend = "rise"

  return {
    ok: true,
    score,
    inTuneRatio,
    avgCents,
    avgAbsCents,
    maxAbsCents,
    maxSignedCents,
    stdevCents,
    voicedSeconds,
    tip: coachingTip({ avgCents, stdevCents, endTrend, tolerance }),
    encouragement: encouragementFor(score),
    endTrend,
    skippedBreath,
    series,
  }
}

export function downsample(series: (number | null)[], points: number): (number | null)[] {
  if (series.length <= points) return series.slice()
  const out: (number | null)[] = []
  const bucket = series.length / points
  for (let i = 0; i < points; i++) {
    const start = Math.floor(i * bucket)
    const end = Math.max(start + 1, Math.floor((i + 1) * bucket))
    const values = series.slice(start, end).filter((value): value is number => value != null)
    out.push(values.length ? mean(values) : null)
  }
  return out
}

function coachingTip(input: {
  avgCents: number
  stdevCents: number
  endTrend: EndTrend
  tolerance: number
}): string {
  if (input.endTrend === "sag") {
    return "끝부분에서 음이 내려가요. 숨을 끝까지 받쳐 주세요."
  }
  if (input.endTrend === "rise") {
    return "끝에서 음이 올라가요. 마지막 숨은 조금 더 편하게 두세요."
  }
  if (input.endTrend === "wobble" || input.stdevCents > 8) {
    return "흔들림이 있어요. 숨을 일정한 속도로 밀어 주세요."
  }
  if (input.avgCents > input.tolerance) {
    return "전체적으로 높아요. 조금 내려서 가운데를 지켜 보세요."
  }
  if (input.avgCents < -input.tolerance) {
    return "전체적으로 낮아요. 입김을 조금 더 받쳐 보세요."
  }
  return "중심이 잘 잡혀 있어요. 이 숨의 느낌을 기억해 두세요."
}

export function encouragementFor(score: number): string {
  if (score >= 88) return "정말 탄탄해요!"
  if (score >= 70) return "잘 버텼어요!"
  if (score >= 48) return "좋은 시도예요"
  return "다시 한 번 가볼까요"
}

function mean(values: number[]): number {
  let sum = 0
  for (const value of values) sum += value
  return sum / values.length
}

function standardDeviation(values: number[]): number {
  const center = mean(values)
  let sum = 0
  for (const value of values) {
    const delta = value - center
    sum += delta * delta
  }
  return Math.sqrt(sum / values.length)
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
