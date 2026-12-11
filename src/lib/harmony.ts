// 화음 드론과 순정률 안내 — 평균율 대비 순정률 편차(센트)
export type ChordQuality = "single" | "major" | "minor"

export const CHORD_LABEL: Record<ChordQuality, string> = {
  single: "단음",
  major: "장3화음",
  minor: "단3화음",
}

/** 화음 구성음(근음에서 반음 수) */
export const CHORD_INTERVALS: Record<ChordQuality, number[]> = {
  single: [0],
  major: [0, 4, 7],
  minor: [0, 3, 7],
}

/** 근음 기준 음정별 이름과 순정률 편차(평균율보다 몇 센트) */
export const JUST_OFFSETS: Record<number, { name: string; cents: number }> = {
  0: { name: "근음", cents: 0 },
  3: { name: "단3도", cents: 15.6 },
  4: { name: "장3도", cents: -13.7 },
  5: { name: "완전4도", cents: -2.0 },
  7: { name: "완전5도", cents: 2.0 },
  8: { name: "단6도", cents: 13.7 },
  9: { name: "장6도", cents: -15.6 },
}

/** 화음 드론 각 음의 주파수. just=true 면 순정률로 맞춘다 */
export function chordFrequencies(rootFrequency: number, quality: ChordQuality, just: boolean): number[] {
  return CHORD_INTERVALS[quality].map((semi) => {
    const offset = just ? (JUST_OFFSETS[semi]?.cents ?? 0) : 0
    return rootFrequency * 2 ** ((semi * 100 + offset) / 1200)
  })
}

export interface HarmonyHint {
  role: string
  targetCents: number
  /** 지금 센트가 목표와 얼마나 다른지 (+ 높음) */
  delta: number
  inChord: boolean
}

/**
 * 내가 부는 음이 드론 근음과 어떤 음정인지, 순정률로 예쁘게 울리려면 평균율에서 몇 센트로 불어야 하는지.
 * 화음 밖 음정은 null.
 */
export function harmonyHint(
  playedConcertMidi: number,
  rootConcertMidi: number,
  quality: ChordQuality,
  cents: number,
  just = true,
): HarmonyHint | null {
  if (quality === "single") return null
  const interval = (((playedConcertMidi - rootConcertMidi) % 12) + 12) % 12
  const info = JUST_OFFSETS[interval]
  // 화음에 없는 음(예: 장3화음 위의 단3도)은 드론과 부딪히므로 안내하지 않는다
  if (!info || !CHORD_INTERVALS[quality].includes(interval)) return null
  // 드론을 평균율로 울리면 목표도 평균율(0¢)
  const offset = just ? info.cents : 0
  return {
    role: info.name,
    targetCents: Math.round(offset),
    delta: Math.round(cents - offset),
    inChord: true,
  }
}
