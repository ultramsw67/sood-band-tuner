import type { EndTrend } from "./longtone"
import type { ChordQuality } from "./harmony"
import { clampReference, type NoteSpelling } from "./notes"

export interface Settings {
  onboarded: boolean
  instrumentId: string
  referenceHz: number
  spelling: NoteSpelling
  showConcert: boolean
  tolerance: 2 | 5 | 10
  needle: "fast" | "smooth"
  autoStage: boolean
  largeText: boolean
  highContrast: boolean
  demoMode: boolean
  /** 악기별 마지막 드론 음(악보 MIDI) */
  droneNotes: Record<string, number>
  droneQuality: ChordQuality
  droneJust: boolean
  droneTimbre: "soft" | "bright"
  droneVolume: number
  meterStyle: "needle" | "strobe"
  warmupHint: boolean
}

export interface LongToneRecord {
  id: string
  at: number
  instrumentId: string
  writtenMidi: number
  concertMidi: number
  referenceHz: number
  tempo: number
  beats: number
  score: number
  inTuneRatio: number
  avgCents: number
  maxSignedCents: number
  tip: string
  encouragement: string
  endTrend: EndTrend
  skippedBreath: boolean
  series: (number | null)[]
}

export const SETTINGS_KEY = "bandtune-lite-settings-v1"
export const HISTORY_KEY = "bandtune-lite-history-v1"
const HISTORY_LIMIT = 40

export const defaultSettings: Settings = {
  onboarded: false,
  instrumentId: "eb-alto-sax",
  referenceHz: 440,
  spelling: "letter",
  showConcert: true,
  tolerance: 5,
  needle: "smooth",
  autoStage: false,
  largeText: false,
  highContrast: false,
  demoMode: false,
  droneNotes: {},
  droneQuality: "single",
  droneJust: true,
  droneTimbre: "soft",
  droneVolume: 0.34,
  meterStyle: "needle",
  warmupHint: true,
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return { ...defaultSettings }
    const parsed = JSON.parse(raw) as Partial<Settings>
    return sanitizeSettings(parsed)
  } catch {
    return { ...defaultSettings }
  }
}

export function saveSettings(settings: Settings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(sanitizeSettings(settings)))
}

export function sanitizeSettings(input: Partial<Settings>): Settings {
  const tolerance = input.tolerance === 2 || input.tolerance === 10 || input.tolerance === 5 ? input.tolerance : 5
  return {
    onboarded: Boolean(input.onboarded),
    instrumentId: typeof input.instrumentId === "string" && input.instrumentId ? input.instrumentId : defaultSettings.instrumentId,
    referenceHz: clampReference(typeof input.referenceHz === "number" ? input.referenceHz : defaultSettings.referenceHz),
    spelling: input.spelling === "solfege" ? "solfege" : "letter",
    showConcert: input.showConcert !== false,
    tolerance,
    needle: input.needle === "fast" ? "fast" : "smooth",
    autoStage: Boolean(input.autoStage),
    largeText: Boolean(input.largeText),
    highContrast: Boolean(input.highContrast),
    demoMode: Boolean(input.demoMode),
    droneNotes: sanitizeDroneNotes(input.droneNotes),
    droneQuality: input.droneQuality === "major" || input.droneQuality === "minor" ? input.droneQuality : "single",
    droneJust: input.droneJust !== false,
    droneTimbre: input.droneTimbre === "bright" ? "bright" : "soft",
    droneVolume:
      typeof input.droneVolume === "number" && Number.isFinite(input.droneVolume)
        ? Math.min(1, Math.max(0, input.droneVolume))
        : defaultSettings.droneVolume,
    meterStyle: input.meterStyle === "strobe" ? "strobe" : "needle",
    warmupHint: input.warmupHint !== false,
  }
}

function sanitizeDroneNotes(input: unknown): Record<string, number> {
  if (!input || typeof input !== "object") return {}
  const out: Record<string, number> = {}
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (typeof value === "number" && Number.isInteger(value) && value >= 12 && value <= 120) out[key] = value
  }
  return out
}

export function loadHistory(): LongToneRecord[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as LongToneRecord[]
    if (!Array.isArray(parsed)) return []
    return parsed.filter((record) => record && typeof record.id === "string" && typeof record.score === "number")
  } catch {
    return []
  }
}

const historyListeners = new Set<() => void>()

export function subscribeHistory(listener: () => void): () => void {
  historyListeners.add(listener)
  return () => historyListeners.delete(listener)
}

function emitHistory(): void {
  for (const listener of historyListeners) listener()
}

export function saveHistory(records: LongToneRecord[]): void {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(records.slice(0, HISTORY_LIMIT)))
  emitHistory()
}

export function appendHistory(record: LongToneRecord): LongToneRecord[] {
  const next = [record, ...loadHistory()].slice(0, HISTORY_LIMIT)
  saveHistory(next)
  return next
}

export function clearHistory(): void {
  localStorage.removeItem(HISTORY_KEY)
  emitHistory()
}
