import { describe, expect, it } from "vitest"
import {
  clampReference,
  formatNote,
  midiToFrequency,
  nearestNote,
  parseNote,
} from "./notes"

describe("notes", () => {
  it("parses flats and formats them with a flat sign", () => {
    expect(parseNote("G4")).toBe(67)
    expect(parseNote("G5")).toBe(79)
    expect(parseNote("C5")).toBe(72)
    expect(parseNote("F4")).toBe(65)
    expect(parseNote("Bb4")).toBe(70)
    expect(parseNote("B♭3")).toBe(58)
    expect(parseNote("Eb3")).toBe(51)
    expect(formatNote(70)).toBe("B♭4")
    expect(formatNote(58)).toBe("B♭3")
    expect(formatNote(60, "solfege")).toBe("도4")
  })

  it("places A4 on the reference pitch", () => {
    expect(midiToFrequency(69, 440)).toBeCloseTo(440, 8)
    expect(midiToFrequency(69, 442)).toBeCloseTo(442, 8)
    expect(midiToFrequency(70, 440)).toBeCloseTo(440 * 2 ** (1 / 12), 6)
  })

  it("measures cents against the nearest note", () => {
    const bb4 = midiToFrequency(70, 440)
    const exact = nearestNote(bb4, 440)
    expect(exact.midi).toBe(70)
    expect(Math.abs(exact.cents)).toBeLessThan(0.01)

    const sharp = nearestNote(bb4 * 2 ** (18 / 1200), 440)
    expect(sharp.midi).toBe(70)
    expect(sharp.cents).toBeGreaterThan(17.5)
    expect(sharp.cents).toBeLessThan(18.5)
  })

  it("clamps the reference pitch to 430.0–450.0 in 0.1 Hz steps", () => {
    expect(clampReference(400)).toBe(430)
    expect(clampReference(500)).toBe(450)
    expect(clampReference(442)).toBe(442)
    expect(clampReference(442.24)).toBe(442.2)
    expect(clampReference(442.26)).toBe(442.3)
  })
})
