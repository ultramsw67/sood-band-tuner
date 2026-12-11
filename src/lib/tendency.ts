// 내 경향 지도 — 음별로 평소 높게/낮게 부는 경향을 이 기기 안에만 쌓는다
export const TENDENCY_KEY = "sood-band-tuner-tendency-v1"
/** 한 음의 경향을 보여 주려면 최소 몇 개(약 0.05초 단위 측정값)가 필요한가 — 약 2초 */
export const TENDENCY_MIN_SAMPLES = 40
/** 오래된 기록이 끝없이 쌓이지 않게: 이 수를 넘으면 절반 무게로 줄인다 */
const SAMPLE_CAP = 4000

export interface TendencyCell {
  n: number
  sum: number
  sumSq: number
  last: number
}

/** key = `${instrumentId}:${writtenMidi}` */
export type TendencyMap = Record<string, TendencyCell>

export function tendencyKey(instrumentId: string, writtenMidi: number): string {
  return `${instrumentId}:${writtenMidi}`
}

export function addSample(map: TendencyMap, key: string, cents: number, at = Date.now()): void {
  if (!Number.isFinite(cents) || Math.abs(cents) > 50) return
  let cell = map[key]
  if (!cell) cell = map[key] = { n: 0, sum: 0, sumSq: 0, last: at }
  if (cell.n >= SAMPLE_CAP) {
    cell.n /= 2
    cell.sum /= 2
    cell.sumSq /= 2
  }
  cell.n += 1
  cell.sum += cents
  cell.sumSq += cents * cents
  cell.last = at
}

export interface TendencySummary {
  writtenMidi: number
  mean: number
  spread: number
  samples: number
  enough: boolean
}

export function summarize(cell: TendencyCell | undefined, writtenMidi: number): TendencySummary {
  if (!cell || cell.n <= 0) return { writtenMidi, mean: 0, spread: 0, samples: 0, enough: false }
  const mean = cell.sum / cell.n
  const variance = Math.max(0, cell.sumSq / cell.n - mean * mean)
  return { writtenMidi, mean, spread: Math.sqrt(variance), samples: cell.n, enough: cell.n >= TENDENCY_MIN_SAMPLES }
}

export function instrumentSummaries(map: TendencyMap, instrumentId: string): TendencySummary[] {
  const prefix = `${instrumentId}:`
  return Object.keys(map)
    .filter((key) => key.startsWith(prefix))
    .map((key) => summarize(map[key], Number(key.slice(prefix.length))))
    .filter((item) => Number.isFinite(item.writtenMidi))
    .sort((a, b) => a.writtenMidi - b.writtenMidi)
}

export type TendencyMark = "high" | "low" | "ok" | "none"

export function tendencyMark(summary: TendencySummary, tolerance: number): TendencyMark {
  if (!summary.enough) return "none"
  if (summary.mean > tolerance) return "high"
  if (summary.mean < -tolerance) return "low"
  return "ok"
}

export function loadTendency(): TendencyMap {
  try {
    const raw = localStorage.getItem(TENDENCY_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as TendencyMap
    return parsed && typeof parsed === "object" ? parsed : {}
  } catch {
    return {}
  }
}

export function saveTendency(map: TendencyMap): void {
  try {
    localStorage.setItem(TENDENCY_KEY, JSON.stringify(map))
  } catch {
    /* 저장 공간 부족 */
  }
}

export function clearTendency(instrumentId?: string): TendencyMap {
  if (!instrumentId) {
    try {
      localStorage.removeItem(TENDENCY_KEY)
    } catch {
      /* */
    }
    return {}
  }
  const map = loadTendency()
  for (const key of Object.keys(map)) if (key.startsWith(`${instrumentId}:`)) delete map[key]
  saveTendency(map)
  return map
}

// ---------- 워밍업 힌트 ----------
/** 연주를 시작하고 이 시간 안에만 힌트를 본다 */
export const WARMUP_WINDOW_MS = 3 * 60 * 1000

/**
 * 최근 판정 센트들(맞음·높음·낮음 상태만)이 꾸준히 낮으면 악기가 차가울 수 있다고 본다.
 * 관악기는 차가우면 음이 낮게 나온다.
 */
export function looksCold(recentCents: number[], sinceFirstVoiceMs: number): boolean {
  if (sinceFirstVoiceMs > WARMUP_WINDOW_MS) return false
  if (recentCents.length < 40) return false
  const sorted = [...recentCents].sort((a, b) => a - b)
  const median = sorted[Math.floor(sorted.length / 2)]
  const flatShare = recentCents.filter((value) => value < -8).length / recentCents.length
  return median < -10 && flatShare >= 0.7
}

// ---------- 스트로브 ----------
/** 센트 → 스트로브 무늬가 1초에 움직이는 거리(px). 맞으면 멈춘다 */
export function strobeSpeed(cents: number, tolerance: number): number {
  if (!Number.isFinite(cents)) return 0
  const magnitude = Math.abs(cents)
  if (magnitude <= Math.min(1, tolerance / 2)) return 0
  return Math.sign(cents) * Math.min(240, 6 + magnitude * 4)
}
