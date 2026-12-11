export const PITCH_CLASS_LETTERS = [
  "C",
  "D♭",
  "D",
  "E♭",
  "E",
  "F",
  "G♭",
  "G",
  "A♭",
  "A",
  "B♭",
  "B",
] as const

export const PITCH_CLASS_SOLFEGE = [
  "도",
  "레♭",
  "레",
  "미♭",
  "미",
  "파",
  "솔♭",
  "솔",
  "라♭",
  "라",
  "시♭",
  "시",
] as const

export type NoteSpelling = "letter" | "solfege"

export const REFERENCE_PRESETS = [440, 441, 442, 443] as const
export const REFERENCE_MIN = 430
export const REFERENCE_MAX = 450

export function midiToPitchClass(midi: number): number {
  return ((Math.round(midi) % 12) + 12) % 12
}

export function midiToOctave(midi: number): number {
  return Math.floor(Math.round(midi) / 12) - 1
}

export function formatPitchClass(midi: number, spelling: NoteSpelling = "letter"): string {
  const pc = midiToPitchClass(midi)
  return spelling === "solfege" ? PITCH_CLASS_SOLFEGE[pc] : PITCH_CLASS_LETTERS[pc]
}

export function formatNote(midi: number, spelling: NoteSpelling = "letter"): string {
  return `${formatPitchClass(midi, spelling)}${midiToOctave(midi)}`
}

/** Parse scientific names like G4, Bb3, B♭4, Eb5, F#3. */
export function parseNote(input: string): number {
  const match = input.trim().match(/^([A-Ga-g])([#b♭♯]?)(-?\d+)$/)
  if (!match) throw new Error(`음이름을 읽지 못했어요: ${input}`)
  const letter = match[1].toUpperCase()
  const accidental = match[2]
  const octave = Number(match[3])
  const base: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
  let pc = base[letter]
  if (accidental === "#" || accidental === "♯") pc += 1
  if (accidental === "b" || accidental === "♭") pc -= 1
  pc = ((pc % 12) + 12) % 12
  return (octave + 1) * 12 + pc
}

export function midiToFrequency(midi: number, a4: number): number {
  return a4 * 2 ** ((midi - 69) / 12)
}

export function frequencyToMidiFloat(frequency: number, a4: number): number {
  return 69 + 12 * Math.log2(frequency / a4)
}

export interface NearestNote {
  midi: number
  cents: number
  frequency: number
}

export function nearestNote(frequency: number, a4: number): NearestNote {
  const midiFloat = frequencyToMidiFloat(frequency, a4)
  const midi = Math.round(midiFloat)
  return {
    midi,
    cents: (midiFloat - midi) * 100,
    frequency: midiToFrequency(midi, a4),
  }
}

export function centsBetween(frequency: number, targetFrequency: number): number {
  return 1200 * Math.log2(frequency / targetFrequency)
}

export function clampReference(hz: number): number {
  const rounded = Math.round(hz * 10) / 10
  return Math.min(REFERENCE_MAX, Math.max(REFERENCE_MIN, rounded))
}

export function formatReference(hz: number, digits: "auto" | "fixed" = "auto"): string {
  const clamped = clampReference(hz)
  if (digits === "fixed") return clamped.toFixed(1)
  return Number.isInteger(clamped) ? String(clamped) : clamped.toFixed(1)
}

export function formatCents(cents: number): string {
  const rounded = Math.round(cents)
  if (rounded > 0) return `+${rounded} ¢`
  if (rounded < 0) return `−${Math.abs(rounded)} ¢`
  return "0 ¢"
}

export function splitPitchClass(name: string): { letter: string; accidental: string } {
  if (name.endsWith("♭") || name.endsWith("♯")) {
    return { letter: name.slice(0, -1), accidental: name.slice(-1) }
  }
  return { letter: name, accidental: "" }
}
