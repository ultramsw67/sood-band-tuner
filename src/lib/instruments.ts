import { formatNote, type NoteSpelling } from "./notes"

export type FamilyId = "woodwind" | "brass" | "other"

/**
 * soundingOffset is added to the written MIDI note to get the concert MIDI note.
 * Negative means the instrument sounds lower than written.
 * E♭ alto saxophone is −9, so written G4 (67) sounds as concert B♭3 (58).
 */
export interface Instrument {
  id: string
  nameKo: string
  nameEn: string
  shortKo: string
  family: FamilyId
  soundingOffset: number
  soundingLow: number
  soundingHigh: number
  /** Written MIDI of the default tuning note. It always sounds as some octave of concert B♭. */
  tuningWritten: number
  aliases: string[]
  /** Extra clef / tradition note when the name alone could be confused. */
  noteKo?: string
}

export const FAMILY_LABEL: Record<FamilyId, string> = {
  woodwind: "목관",
  brass: "금관",
  other: "현 · 음정 타악기",
}

export const FAMILY_ORDER: FamilyId[] = ["woodwind", "brass", "other"]

const TRANSPOSITION: Record<number, string> = {
  24: "두 옥타브 높게",
  12: "한 옥타브 높게",
  3: "단3도 높게",
  0: "실음 · 이조 없음",
  [-2]: "장2도 낮게",
  [-5]: "완전4도 낮게",
  [-7]: "완전5도 낮게",
  [-9]: "장6도 낮게",
  [-12]: "한 옥타브 낮게",
  [-14]: "장9도 낮게",
  [-21]: "장13도 낮게",
  [-26]: "장16도 낮게",
}

export function transpositionLabel(offset: number): string {
  return TRANSPOSITION[offset] ?? `${offset > 0 ? "+" : ""}${offset}반음`
}

function inst(partial: Instrument): Instrument {
  return partial
}

export const INSTRUMENTS: Instrument[] = [
  inst({
    id: "piccolo",
    nameKo: "피콜로",
    nameEn: "Piccolo",
    shortKo: "피콜로",
    family: "woodwind",
    soundingOffset: 12,
    soundingLow: 74,
    soundingHigh: 108,
    tuningWritten: 70,
    aliases: ["piccolo", "피콜로"],
  }),
  inst({
    id: "flute",
    nameKo: "플루트",
    nameEn: "Flute",
    shortKo: "플루트",
    family: "woodwind",
    soundingOffset: 0,
    soundingLow: 60,
    soundingHigh: 98,
    tuningWritten: 70,
    aliases: ["flute", "플룻"],
  }),
  inst({
    id: "alto-flute",
    nameKo: "알토 플루트",
    nameEn: "Alto Flute",
    shortKo: "알토 플루트",
    family: "woodwind",
    soundingOffset: -5,
    soundingLow: 55,
    soundingHigh: 91,
    tuningWritten: 75,
    aliases: ["alto flute", "알토플루트"],
  }),
  inst({
    id: "oboe",
    nameKo: "오보에",
    nameEn: "Oboe",
    shortKo: "오보에",
    family: "woodwind",
    soundingOffset: 0,
    soundingLow: 58,
    soundingHigh: 93,
    tuningWritten: 70,
    aliases: ["oboe"],
  }),
  inst({
    id: "english-horn",
    nameKo: "잉글리시 호른",
    nameEn: "English Horn",
    shortKo: "잉글리시 호른",
    family: "woodwind",
    soundingOffset: -7,
    soundingLow: 52,
    soundingHigh: 86,
    tuningWritten: 65,
    aliases: ["english horn", "cor anglais", "코랑글레", "잉글리시호른"],
  }),
  inst({
    id: "bassoon",
    nameKo: "바순",
    nameEn: "Bassoon",
    shortKo: "바순",
    family: "woodwind",
    soundingOffset: 0,
    soundingLow: 34,
    soundingHigh: 75,
    tuningWritten: 58,
    aliases: ["bassoon", "파곳", "바순"],
  }),
  inst({
    id: "contrabassoon",
    nameKo: "콘트라바순",
    nameEn: "Contrabassoon",
    shortKo: "콘트라바순",
    family: "woodwind",
    soundingOffset: -12,
    soundingLow: 22,
    soundingHigh: 62,
    tuningWritten: 58,
    aliases: ["contrabassoon", "contra", "콘트라"],
  }),
  inst({
    id: "eb-clarinet",
    nameKo: "E♭ 클라리넷",
    nameEn: "E♭ Clarinet",
    shortKo: "E♭ 클라리넷",
    family: "woodwind",
    soundingOffset: 3,
    soundingLow: 55,
    soundingHigh: 100,
    tuningWritten: 67,
    aliases: ["eb clarinet", "에스클라리넷", "es clarinet"],
  }),
  inst({
    id: "bb-clarinet",
    nameKo: "B♭ 클라리넷",
    nameEn: "B♭ Clarinet",
    shortKo: "B♭ 클라리넷",
    family: "woodwind",
    soundingOffset: -2,
    soundingLow: 50,
    soundingHigh: 96,
    tuningWritten: 72,
    aliases: ["bb clarinet", "clarinet", "클라리넷"],
  }),
  inst({
    id: "eb-alto-clarinet",
    nameKo: "E♭ 알토 클라리넷",
    nameEn: "E♭ Alto Clarinet",
    shortKo: "E♭ 알토 클라리넷",
    family: "woodwind",
    soundingOffset: -9,
    soundingLow: 43,
    soundingHigh: 90,
    tuningWritten: 79,
    aliases: ["alto clarinet", "알토클라리넷"],
  }),
  inst({
    id: "bb-bass-clarinet",
    nameKo: "B♭ 베이스 클라리넷",
    nameEn: "B♭ Bass Clarinet",
    shortKo: "B♭ 베이스 클라리넷",
    family: "woodwind",
    soundingOffset: -14,
    soundingLow: 34,
    soundingHigh: 84,
    tuningWritten: 72,
    noteKo: "높은음자리. 장9도 낮게 들려요.",
    aliases: ["bass clarinet", "베이스클라리넷"],
  }),
  inst({
    id: "bb-contrabass-clarinet",
    nameKo: "B♭ 콘트라베이스 클라리넷",
    nameEn: "B♭ Contrabass Clarinet",
    shortKo: "B♭ 콘트라 클라리넷",
    family: "woodwind",
    soundingOffset: -26,
    soundingLow: 22,
    soundingHigh: 72,
    tuningWritten: 72,
    noteKo: "높은음자리. 장16도(두 옥타브+장2도) 낮게 들려요.",
    aliases: ["contrabass clarinet", "콘트라베이스클라리넷"],
  }),
  inst({
    id: "bb-soprano-sax",
    nameKo: "B♭ 소프라노 색소폰",
    nameEn: "B♭ Soprano Saxophone",
    shortKo: "B♭ 소프라노 색소폰",
    family: "woodwind",
    soundingOffset: -2,
    soundingLow: 56,
    soundingHigh: 96,
    tuningWritten: 72,
    aliases: ["soprano sax", "soprano saxophone", "소프라노"],
  }),
  inst({
    id: "eb-alto-sax",
    nameKo: "E♭ 알토 색소폰",
    nameEn: "E♭ Alto Saxophone",
    shortKo: "E♭ 알토 색소폰",
    family: "woodwind",
    soundingOffset: -9,
    soundingLow: 46,
    soundingHigh: 90,
    tuningWritten: 79,
    aliases: ["alto sax", "alto saxophone", "알토색소폰", "알토"],
  }),
  inst({
    id: "bb-tenor-sax",
    nameKo: "B♭ 테너 색소폰",
    nameEn: "B♭ Tenor Saxophone",
    shortKo: "B♭ 테너 색소폰",
    family: "woodwind",
    soundingOffset: -14,
    soundingLow: 42,
    soundingHigh: 86,
    tuningWritten: 72,
    aliases: ["tenor sax", "tenor saxophone", "테너색소폰", "테너"],
  }),
  inst({
    id: "eb-bari-sax",
    nameKo: "E♭ 바리톤 색소폰",
    nameEn: "E♭ Baritone Saxophone",
    shortKo: "E♭ 바리톤 색소폰",
    family: "woodwind",
    soundingOffset: -21,
    soundingLow: 33,
    soundingHigh: 80,
    tuningWritten: 79,
    aliases: ["baritone sax", "bari sax", "바리톤색소폰", "바리톤삭스"],
  }),
  inst({
    id: "bb-bass-sax",
    nameKo: "B♭ 베이스 색소폰",
    nameEn: "B♭ Bass Saxophone",
    shortKo: "B♭ 베이스 색소폰",
    family: "woodwind",
    soundingOffset: -26,
    soundingLow: 28,
    soundingHigh: 74,
    tuningWritten: 72,
    aliases: ["bass sax", "bass saxophone", "베이스색소폰"],
  }),
  inst({
    id: "bb-trumpet",
    nameKo: "B♭ 트럼펫",
    nameEn: "B♭ Trumpet",
    shortKo: "B♭ 트럼펫",
    family: "brass",
    soundingOffset: -2,
    soundingLow: 50,
    soundingHigh: 93,
    tuningWritten: 72,
    aliases: ["trumpet", "트럼펫", "트럼펫트"],
  }),
  inst({
    id: "bb-cornet",
    nameKo: "B♭ 코넷",
    nameEn: "B♭ Cornet",
    shortKo: "B♭ 코넷",
    family: "brass",
    soundingOffset: -2,
    soundingLow: 50,
    soundingHigh: 91,
    tuningWritten: 72,
    aliases: ["cornet", "코넷"],
  }),
  inst({
    id: "bb-flugelhorn",
    nameKo: "B♭ 플루겔호른",
    nameEn: "B♭ Flugelhorn",
    shortKo: "B♭ 플루겔호른",
    family: "brass",
    soundingOffset: -2,
    soundingLow: 50,
    soundingHigh: 86,
    tuningWritten: 72,
    aliases: ["flugelhorn", "flugel", "플루겔"],
  }),
  inst({
    id: "horn-f",
    nameKo: "F 호른",
    nameEn: "Horn in F",
    shortKo: "F 호른",
    family: "brass",
    soundingOffset: -7,
    soundingLow: 35,
    soundingHigh: 86,
    tuningWritten: 65,
    aliases: ["horn", "french horn", "호른", "프렌치호른"],
  }),
  inst({
    id: "tenor-trombone",
    nameKo: "테너 트롬본",
    nameEn: "Tenor Trombone",
    shortKo: "테너 트롬본",
    family: "brass",
    soundingOffset: 0,
    soundingLow: 34,
    soundingHigh: 84,
    tuningWritten: 58,
    noteKo: "낮은음자리 실음.",
    aliases: ["trombone", "트롬본", "테너트롬본"],
  }),
  inst({
    id: "bass-trombone",
    nameKo: "베이스 트롬본",
    nameEn: "Bass Trombone",
    shortKo: "베이스 트롬본",
    family: "brass",
    soundingOffset: 0,
    soundingLow: 28,
    soundingHigh: 82,
    tuningWritten: 46,
    noteKo: "낮은음자리 실음.",
    aliases: ["bass trombone", "베이스트롬본"],
  }),
  inst({
    id: "euphonium-c",
    nameKo: "유포늄 · 바리톤",
    nameEn: "Euphonium / Baritone (bass clef)",
    shortKo: "유포늄",
    family: "brass",
    soundingOffset: 0,
    soundingLow: 34,
    soundingHigh: 84,
    tuningWritten: 58,
    noteKo: "낮은음자리 실음. 바리톤과 같은 기보예요.",
    aliases: ["euphonium", "baritone", "유포늄", "바리톤"],
  }),
  inst({
    id: "euphonium-bb",
    nameKo: "유포늄 · 바리톤 (높은음자리)",
    nameEn: "Euphonium / Baritone (treble clef)",
    shortKo: "유포늄 (높은음)",
    family: "brass",
    soundingOffset: -14,
    soundingLow: 34,
    soundingHigh: 84,
    tuningWritten: 72,
    noteKo: "높은음자리. 장9도 낮게 들려요.",
    aliases: ["euphonium treble", "baritone treble", "유포늄높은음자리"],
  }),
  inst({
    id: "tuba-c",
    nameKo: "C 튜바",
    nameEn: "Tuba in C",
    shortKo: "C 튜바",
    family: "brass",
    soundingOffset: 0,
    soundingLow: 24,
    soundingHigh: 72,
    tuningWritten: 46,
    noteKo: "낮은음자리 실음. 관악 합주에서 가장 흔한 튜바 악보예요.",
    aliases: ["tuba", "튜바", "c tuba"],
  }),
  inst({
    id: "tuba-bb-m2",
    nameKo: "B♭ 튜바 · 장2도",
    nameEn: "B♭ Tuba (major 2nd lower)",
    shortKo: "B♭ 튜바 · 장2도",
    family: "brass",
    soundingOffset: -2,
    soundingLow: 24,
    soundingHigh: 72,
    tuningWritten: 48,
    noteKo: "낮은음자리. 기보음이 실음보다 장2도 높아요.",
    aliases: ["bb tuba m2", "bb튜바"],
  }),
  inst({
    id: "tuba-bb-m9",
    nameKo: "B♭ 튜바 · 장9도",
    nameEn: "B♭ Tuba (major 9th lower)",
    shortKo: "B♭ 튜바 · 장9도",
    family: "brass",
    soundingOffset: -14,
    soundingLow: 24,
    soundingHigh: 72,
    tuningWritten: 60,
    noteKo: "낮은음자리. 기보음이 실음보다 장9도 높아요.",
    aliases: ["bb tuba m9"],
  }),
  inst({
    id: "tuba-bb-brass",
    nameKo: "B♭ 튜바 · 브라스밴드",
    nameEn: "B♭ Tuba (brass band treble, major 16th lower)",
    shortKo: "B♭ 튜바 · 장16도",
    family: "brass",
    soundingOffset: -26,
    soundingLow: 24,
    soundingHigh: 72,
    tuningWritten: 60,
    noteKo: "브라스밴드 높은음자리. 두 옥타브와 장2도(장16도) 낮게 들려요.",
    aliases: ["bbb bass", "bb bass", "브라스밴드튜바", "double bb"],
  }),
  inst({
    id: "tuba-eb-m6",
    nameKo: "E♭ 튜바 · 장6도",
    nameEn: "E♭ Tuba (major 6th lower)",
    shortKo: "E♭ 튜바 · 장6도",
    family: "brass",
    soundingOffset: -9,
    soundingLow: 24,
    soundingHigh: 72,
    tuningWritten: 55,
    noteKo: "기보음이 실음보다 장6도 높아요.",
    aliases: ["eb tuba m6"],
  }),
  inst({
    id: "tuba-eb-m13",
    nameKo: "E♭ 튜바 · 높은음자리",
    nameEn: "E♭ Tuba (treble clef, major 13th lower)",
    shortKo: "E♭ 튜바 · 장13도",
    family: "brass",
    soundingOffset: -21,
    soundingLow: 24,
    soundingHigh: 72,
    tuningWritten: 67,
    noteKo: "브라스밴드 높은음자리. 장13도 낮게 들려요.",
    aliases: ["eb tuba", "eb bass", "e플랫튜바"],
  }),
  inst({
    id: "double-bass",
    nameKo: "더블베이스",
    nameEn: "Double Bass",
    shortKo: "더블베이스",
    family: "other",
    soundingOffset: -12,
    soundingLow: 24,
    soundingHigh: 67,
    tuningWritten: 46,
    aliases: ["double bass", "contrabass", "콘트라베이스", "더블"],
  }),
  inst({
    id: "timpani",
    nameKo: "팀파니",
    nameEn: "Timpani",
    shortKo: "팀파니",
    family: "other",
    soundingOffset: 0,
    soundingLow: 34,
    soundingHigh: 74,
    tuningWritten: 46,
    aliases: ["timpani", "kettle"],
  }),
  inst({
    id: "glockenspiel",
    nameKo: "글로켄슈필",
    nameEn: "Glockenspiel",
    shortKo: "글로켄슈필",
    family: "other",
    soundingOffset: 24,
    soundingLow: 79,
    soundingHigh: 108,
    tuningWritten: 70,
    aliases: ["glockenspiel", "glock", "글로켄", "오케스트라벨"],
  }),
  inst({
    id: "xylophone",
    nameKo: "실로폰",
    nameEn: "Xylophone",
    shortKo: "실로폰",
    family: "other",
    soundingOffset: 12,
    soundingLow: 72,
    soundingHigh: 108,
    tuningWritten: 70,
    aliases: ["xylophone", "xylo"],
  }),
  inst({
    id: "vibraphone",
    nameKo: "비브라폰",
    nameEn: "Vibraphone",
    shortKo: "비브라폰",
    family: "other",
    soundingOffset: 0,
    soundingLow: 53,
    soundingHigh: 91,
    tuningWritten: 70,
    aliases: ["vibraphone", "vibes", "비브라"],
  }),
  inst({
    id: "marimba",
    nameKo: "마림바",
    nameEn: "Marimba",
    shortKo: "마림바",
    family: "other",
    soundingOffset: 0,
    soundingLow: 36,
    soundingHigh: 96,
    tuningWritten: 58,
    aliases: ["marimba"],
  }),
  inst({
    id: "concert",
    nameKo: "콘서트 피치",
    nameEn: "Concert Pitch",
    shortKo: "콘서트 피치",
    family: "other",
    soundingOffset: 0,
    soundingLow: 22,
    soundingHigh: 108,
    tuningWritten: 70,
    noteKo: "이조 없이 실음 그대로 보여 줘요.",
    aliases: ["concert", "piano", "피아노", "건반", "concert pitch", "이조없음"],
  }),
]

const BY_ID = new Map(INSTRUMENTS.map((instrument) => [instrument.id, instrument]))

export function getInstrument(id: string): Instrument | undefined {
  return BY_ID.get(id)
}

export function writtenToConcert(writtenMidi: number, instrument: Instrument): number {
  return writtenMidi + instrument.soundingOffset
}

export function concertToWritten(concertMidi: number, instrument: Instrument): number {
  return concertMidi - instrument.soundingOffset
}

export function tuningConcertMidi(instrument: Instrument): number {
  return writtenToConcert(instrument.tuningWritten, instrument)
}

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/♭/g, "b")
    .replace(/♯/g, "#")
    .replace(/\s+/g, "")
}

export function searchInstruments(query: string, family: FamilyId | "all"): Instrument[] {
  const tokens = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map(normalize)
  return INSTRUMENTS.filter((instrument) => {
    if (family !== "all" && instrument.family !== family) return false
    if (tokens.length === 0) return true
    const haystack = normalize(
      [
        instrument.nameKo,
        instrument.nameEn,
        instrument.shortKo,
        instrument.noteKo ?? "",
        transpositionLabel(instrument.soundingOffset),
        ...instrument.aliases,
      ].join(" "),
    )
    return tokens.every((token) => haystack.includes(token))
  })
}

export function describeWritten(
  writtenMidi: number,
  instrument: Instrument,
  spelling: NoteSpelling,
  showConcert: boolean,
): string {
  const written = `악보 ${formatNote(writtenMidi, spelling)}`
  if (!showConcert) return written
  const concert = formatNote(writtenToConcert(writtenMidi, instrument), spelling)
  return `${written} · 실음 ${concert}`
}
