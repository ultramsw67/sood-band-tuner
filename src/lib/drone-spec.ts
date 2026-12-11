import type { DroneSpec } from "../audio/engine"
import { chordFrequencies, type ChordQuality } from "./harmony"
import { writtenToConcert, type Instrument } from "./instruments"
import { midiToFrequency } from "./notes"

/** 악보 음(내 악기 기준)으로 드론 재생 정보를 만든다. 화음이면 그 음이 근음 */
export function buildDroneSpec(
  writtenMidi: number,
  instrument: Instrument,
  referenceHz: number,
  quality: ChordQuality,
  just: boolean,
): DroneSpec {
  const rootConcert = writtenToConcert(writtenMidi, instrument)
  const root = midiToFrequency(rootConcert, referenceHz)
  return { frequencies: chordFrequencies(root, quality, just), rootConcert, quality, just }
}
