import { describe, expect, it } from "vitest"
import {
  INSTRUMENTS,
  concertToWritten,
  getInstrument,
  transpositionLabel,
  writtenToConcert,
} from "./instruments"
import { formatNote, midiToFrequency, parseNote } from "./notes"

const EXPECTED_OFFSET: Record<string, number> = {
  piccolo: 12,
  flute: 0,
  "alto-flute": -5,
  oboe: 0,
  "english-horn": -7,
  bassoon: 0,
  contrabassoon: -12,
  "eb-clarinet": 3,
  "bb-clarinet": -2,
  "eb-alto-clarinet": -9,
  "bb-bass-clarinet": -14,
  "bb-contrabass-clarinet": -26,
  "bb-soprano-sax": -2,
  "eb-alto-sax": -9,
  "bb-tenor-sax": -14,
  "eb-bari-sax": -21,
  "bb-bass-sax": -26,
  "bb-trumpet": -2,
  "bb-cornet": -2,
  "bb-flugelhorn": -2,
  "horn-f": -7,
  "tenor-trombone": 0,
  "bass-trombone": 0,
  "euphonium-c": 0,
  "euphonium-bb": -14,
  "tuba-c": 0,
  "tuba-bb-m2": -2,
  "tuba-bb-m9": -14,
  "tuba-bb-brass": -26,
  "tuba-eb-m6": -9,
  "tuba-eb-m13": -21,
  "double-bass": -12,
  timpani: 0,
  glockenspiel: 24,
  xylophone: 12,
  vibraphone: 0,
  marimba: 0,
  concert: 0,
}

describe("transposition", () => {
  it("covers every wind-orchestra instrument exactly once", () => {
    expect(Object.keys(EXPECTED_OFFSET).sort()).toEqual(INSTRUMENTS.map((instrument) => instrument.id).sort())
    for (const instrument of INSTRUMENTS) {
      expect(instrument.soundingOffset).toBe(EXPECTED_OFFSET[instrument.id])
      expect(instrument.nameKo.length).toBeGreaterThan(0)
      expect(instrument.nameEn.length).toBeGreaterThan(0)
      expect(transpositionLabel(instrument.soundingOffset)).not.toMatch(/반음/)
    }
  })

  it("matches the written-to-concert checks for sax, clarinet, and horn", () => {
    const alto = getInstrument("eb-alto-sax")!
    const clarinet = getInstrument("bb-clarinet")!
    const horn = getInstrument("horn-f")!
    expect(formatNote(writtenToConcert(parseNote("G4"), alto))).toBe("B♭3")
    expect(formatNote(writtenToConcert(parseNote("G5"), alto))).toBe("B♭4")
    expect(formatNote(writtenToConcert(parseNote("C5"), clarinet))).toBe("B♭4")
    expect(formatNote(writtenToConcert(parseNote("F4"), horn))).toBe("B♭3")
    expect(formatNote(concertToWritten(parseNote("Bb4"), alto))).toBe("G5")
    expect(formatNote(concertToWritten(parseNote("Bb4"), clarinet))).toBe("C5")
    expect(formatNote(concertToWritten(parseNote("Bb3"), horn))).toBe("F4")
  })

  it("round-trips every instrument across pitch classes and octaves", () => {
    const writtenNotes = [48, 55, 60, 65, 67, 70, 72, 77, 79]
    for (const instrument of INSTRUMENTS) {
      for (const written of writtenNotes) {
        const concert = writtenToConcert(written, instrument)
        expect(concert).toBe(written + instrument.soundingOffset)
        expect(concertToWritten(concert, instrument)).toBe(written)
        expect(midiToFrequency(concert, 442)).toBeCloseTo(
          midiToFrequency(written, 442) * 2 ** (instrument.soundingOffset / 12),
          6,
        )
      }
    }
  })

  it("keeps octave shifts and compound intervals in the right direction", () => {
    const sound = (id: string, written: string) =>
      formatNote(writtenToConcert(parseNote(written), getInstrument(id)!))
    expect(sound("piccolo", "C5")).toBe("C6")
    expect(sound("glockenspiel", "C5")).toBe("C7")
    expect(sound("xylophone", "C5")).toBe("C6")
    expect(sound("contrabassoon", "C3")).toBe("C2")
    expect(sound("double-bass", "G3")).toBe("G2")
    expect(sound("alto-flute", "C5")).toBe("G4")
    expect(sound("english-horn", "C5")).toBe("F4")
    expect(sound("eb-clarinet", "C5")).toBe("E♭5")
    expect(sound("eb-alto-clarinet", "C5")).toBe("E♭4")
    expect(sound("bb-bass-clarinet", "C5")).toBe("B♭3")
    expect(sound("bb-tenor-sax", "C5")).toBe("B♭3")
    expect(sound("eb-bari-sax", "C5")).toBe("E♭3")
    expect(sound("bb-bass-sax", "C5")).toBe("B♭2")
    expect(sound("bb-contrabass-clarinet", "C5")).toBe("B♭2")
    expect(sound("euphonium-bb", "C4")).toBe("B♭2")
    expect(sound("tuba-bb-m2", "D4")).toBe("C4")
    expect(sound("tuba-bb-m9", "C4")).toBe("B♭2")
    expect(sound("tuba-bb-brass", "C4")).toBe("B♭1")
    expect(sound("tuba-eb-m6", "C4")).toBe("E♭3")
    expect(sound("tuba-eb-m13", "C5")).toBe("E♭3")
    expect(sound("bb-trumpet", "C5")).toBe("B♭4")
    expect(sound("bb-flugelhorn", "C5")).toBe("B♭4")
  })

  it("tunes every instrument to a concert B♭ inside its sounding range", () => {
    for (const instrument of INSTRUMENTS) {
      const sounding = instrument.tuningWritten + instrument.soundingOffset
      expect(sounding % 12).toBe(10)
      expect(sounding).toBeGreaterThanOrEqual(instrument.soundingLow)
      expect(sounding).toBeLessThanOrEqual(instrument.soundingHigh)
    }
    const alto = getInstrument("eb-alto-sax")!
    expect(formatNote(alto.tuningWritten)).toBe("G5")
    expect(formatNote(alto.tuningWritten + alto.soundingOffset)).toBe("B♭4")
  })

  it("uses the same sounding frequency for written and concert names", () => {
    const alto = getInstrument("eb-alto-sax")!
    const concert = writtenToConcert(parseNote("G4"), alto)
    expect(midiToFrequency(concert, 440)).toBeCloseTo(midiToFrequency(parseNote("Bb3"), 440), 8)
    expect(midiToFrequency(concert, 442)).toBeCloseTo(midiToFrequency(parseNote("Bb3"), 442), 8)
  })
})
