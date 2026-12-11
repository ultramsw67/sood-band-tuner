import { useEffect, useMemo, useState } from "react"
import { useTunerEngine, type TunerEngine } from "./audio/engine"
import type { DemoDrift } from "./lib/demo"
import { getInstrument, tuningConcertMidi, writtenToConcert, type Instrument } from "./lib/instruments"
import { formatNote, formatReference, midiToFrequency } from "./lib/notes"
import { clearHistory, loadSettings, saveSettings, type Settings } from "./lib/storage"
import { LongToneView } from "./components/LongToneView"
import { Onboarding } from "./components/Onboarding"
import { DemoSheet, DroneSheet, InstrumentSheet, PitchSheet, SettingsSheet } from "./components/Panels"
import { StageMode, TunerView } from "./components/TunerView"
import { ConfirmDialog, IconCaret, IconGear, IconLong, IconTuner, useLongPress } from "./components/widgets"

type Tab = "tuner" | "longtone"
type SheetName = "instrument" | "pitch" | "settings" | "drone" | "demo" | null

export function App() {
  const [settings, setSettings] = useState<Settings>(() => loadSettings())
  const [tab, setTab] = useState<Tab>("tuner")
  const [sheet, setSheet] = useState<SheetName>(null)
  const [stage, setStage] = useState(false)
  const [busy, setBusy] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  const [demoCents, setDemoCents] = useState(0)
  const [demoDrift, setDemoDrift] = useState<DemoDrift>("stable")
  const [demoAudible, setDemoAudible] = useState(false)
  const [demoWindow, setDemoWindow] = useState<number | null>(null)
  const [demoHold, setDemoHold] = useState(false)
  const [demoConcert, setDemoConcert] = useState<number | null>(null)
  const [droneWritten, setDroneWritten] = useState<number | null>(null)
  const instrument = getInstrument(settings.instrumentId) ?? getInstrument("eb-alto-sax")!
  const demoConcertMidi = demoConcert ?? tuningConcertMidi(instrument)

  const options = useMemo(
    () => ({
      instrument,
      referenceHz: settings.referenceHz,
      tolerance: settings.tolerance,
      needle: settings.needle,
      demo: settings.demoMode,
      demoCents,
      demoDrift,
      demoAudible,
      demoWindow,
      demoConcertMidi,
      demoHold,
    }),
    [
      instrument,
      settings.referenceHz,
      settings.tolerance,
      settings.needle,
      settings.demoMode,
      demoCents,
      demoDrift,
      demoAudible,
      demoWindow,
      demoConcertMidi,
      demoHold,
    ],
  )
  const engine = useTunerEngine(options)

  useEffect(() => {
    const theme = !settings.onboarded || (tab === "longtone" && !stage) ? "light" : "dark"
    document.body.dataset.theme = theme
    document.documentElement.dataset.large = settings.largeText ? "true" : "false"
    const meta = document.querySelector('meta[name="theme-color"]')
    meta?.setAttribute("content", theme === "dark" || stage ? "#000000" : "#f3f5f8")
  }, [settings.onboarded, settings.largeText, tab, stage])

  useEffect(() => {
    if (!settings.onboarded || settings.demoMode) return
    void engine.startMic({ quiet: true })
  }, [engine, settings.onboarded, settings.demoMode])

  useEffect(() => {
    if (!settings.autoStage || !window.AmbientLightSensor) return
    let sensor: InstanceType<NonNullable<Window["AmbientLightSensor"]>>
    try {
      sensor = new window.AmbientLightSensor()
    } catch {
      return
    }
    sensor.onreading = () => {
      if (sensor.illuminance < 8) setStage(true)
      else if (sensor.illuminance > 40) setStage(false)
    }
    try {
      sensor.start()
    } catch {
      return
    }
    return () => sensor.stop()
  }, [settings.autoStage])

  function openDrone() {
    const midi = droneWritten ?? instrument.tuningWritten
    void engine.resume()
    engine.startDrone(
      midiToFrequency(writtenToConcert(midi, instrument), settings.referenceHz),
      `드론 ${formatNote(midi, settings.spelling)}`,
    )
    setSheet("drone")
  }

  function update(patch: Partial<Settings>) {
    setSettings((current) => {
      const next = { ...current, ...patch }
      saveSettings(next)
      return next
    })
  }

  if (!settings.onboarded) {
    return (
      <div className="app" data-theme="light" data-contrast={settings.highContrast ? "true" : "false"}>
        <Onboarding
          initialReference={settings.referenceHz}
          onStart={(instrumentId, referenceHz) => {
            update({ onboarded: true, instrumentId, referenceHz })
            void engine.resume()
            void engine.startMic()
          }}
        />
      </div>
    )
  }

  const theme = stage || tab === "tuner" ? "dark" : "light"
  return (
    <div className="app" data-theme={theme} data-contrast={settings.highContrast ? "true" : "false"} data-testid="app">
      {stage ? (
        <StageScreen engine={engine} instrument={instrument} settings={settings} onClose={() => setStage(false)} />
      ) : (
        <>
          {!busy ? (
            <TopBar
              instrument={instrument}
              settings={settings}
              onInstrument={() => setSheet("instrument")}
              onPitch={() => setSheet("pitch")}
              onSettings={() => setSheet("settings")}
            />
          ) : null}
          {settings.demoMode && !busy && !stage ? (
            <button type="button" className="demo-banner" data-testid="demo-chip" onClick={() => setSheet("demo")}>
              테스트 음원 · {demoCents > 0 ? `+${demoCents}` : demoCents}¢
            </button>
          ) : null}
          <main className="main">
            {tab === "tuner" ? (
              <TunerView
                engine={engine}
                instrument={instrument}
                settings={settings}
                onDrone={openDrone}
                onStage={() => setStage(true)}
              />
            ) : (
              <LongToneView
                engine={engine}
                instrument={instrument}
                settings={settings}
                onBusy={setBusy}
                onDemoCue={(cue) => {
                  if (!cue) {
                    setDemoConcert(null)
                    setDemoWindow(null)
                    setDemoHold(false)
                    return
                  }
                  setDemoConcert(cue.concertMidi)
                  setDemoWindow(cue.windowSec)
                  setDemoHold(cue.hold)
                  if (cue.resetClock) engine.resetDemoClock()
                }}
              />
            )}
          </main>
          {!busy ? <TabBar tab={tab} onChange={setTab} /> : null}
        </>
      )}
      {sheet === "instrument" ? (
        <InstrumentSheet
          selectedId={instrument.id}
          onSelect={(instrumentId) => update({ instrumentId })}
          onClose={() => setSheet(null)}
        />
      ) : null}
      {sheet === "pitch" ? (
        <PitchSheet value={settings.referenceHz} onChange={(referenceHz) => update({ referenceHz })} onClose={() => setSheet(null)} />
      ) : null}
      {sheet === "settings" ? (
        <SettingsSheet
          settings={settings}
          instrumentName={instrument.shortKo}
          onChange={update}
          onInstrument={() => setSheet("instrument")}
          onClearHistory={() => setConfirmClear(true)}
          onClose={() => setSheet(null)}
        />
      ) : null}
      {sheet === "drone" ? (
        <DroneSheet
          engine={engine}
          instrument={instrument}
          referenceHz={settings.referenceHz}
          spelling={settings.spelling}
          showConcert={settings.showConcert}
          written={droneWritten ?? instrument.tuningWritten}
          onWritten={(midi) => {
            setDroneWritten(midi)
            if (engine.dronePlaying) {
              engine.setDroneFrequency(
                midiToFrequency(writtenToConcert(midi, instrument), settings.referenceHz),
              )
            }
          }}
          onClose={() => setSheet(null)}
        />
      ) : null}
      {sheet === "demo" ? (
        <DemoSheet
          cents={demoCents}
          drift={demoDrift}
          audible={demoAudible}
          onCents={setDemoCents}
          onDrift={(drift) => {
            setDemoDrift(drift)
            engine.resetDemoClock()
          }}
          onAudible={(audible) => {
            setDemoAudible(audible)
            if (audible) void engine.resume()
          }}
          onClose={() => setSheet(null)}
        />
      ) : null}
      {confirmClear ? (
        <ConfirmDialog
          title="기록을 모두 지울까요?"
          body="이 기기에 남은 롱톤 기록을 지워요. 지운 뒤에는 되돌릴 수 없어요."
          confirmLabel="지우기"
          onClose={() => setConfirmClear(false)}
          onConfirm={() => {
            clearHistory()
            setConfirmClear(false)
          }}
        />
      ) : null}
    </div>
  )
}

function TopBar({
  instrument,
  settings,
  onInstrument,
  onPitch,
  onSettings,
}: {
  instrument: Instrument
  settings: Settings
  onInstrument: () => void
  onPitch: () => void
  onSettings: () => void
}) {
  const longPress = useLongPress(onSettings)
  return (
    <header className="topbar">
      <button type="button" className="chip" data-testid="instrument-chip" onClick={onInstrument}>
        <span className="chip-label">{instrument.shortKo}</span>
        <IconCaret />
      </button>
      <span className="top-spacer" />
      <button
        type="button"
        className="chip"
        data-testid="pitch-chip"
        onPointerDown={longPress.onPointerDown}
        onPointerUp={longPress.onPointerUp}
        onPointerCancel={longPress.onPointerCancel}
        onPointerLeave={longPress.onPointerLeave}
        onClick={() => {
          if (longPress.consume()) return
          onPitch()
        }}
      >
        <span>A={formatReference(settings.referenceHz)}</span>
        <IconCaret />
      </button>
      <button type="button" className="icon-btn" aria-label="설정" data-testid="settings" onClick={onSettings}>
        <IconGear />
      </button>
    </header>
  )
}

function TabBar({ tab, onChange }: { tab: Tab; onChange: (tab: Tab) => void }) {
  return (
    <nav className="tabbar">
      <button type="button" className={tab === "tuner" ? "tab on" : "tab"} data-testid="tab-tuner" onClick={() => onChange("tuner")}>
        <IconTuner />
        튜너
      </button>
      <button type="button" className={tab === "longtone" ? "tab on" : "tab"} data-testid="tab-longtone" onClick={() => onChange("longtone")}>
        <IconLong />
        롱톤
      </button>
    </nav>
  )
}

function StageScreen({
  engine,
  instrument,
  settings,
  onClose,
}: {
  engine: TunerEngine
  instrument: Instrument
  settings: Settings
  onClose: () => void
}) {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    let cancelled = false
    const request = () => {
      if (!("wakeLock" in navigator) || cancelled) return
      void navigator.wakeLock
        .request("screen")
        .then((sentinel) => {
          if (cancelled) void sentinel.release()
          else lock = sentinel
        })
        .catch(() => undefined)
    }
    request()
    const onVisible = () => {
      if (document.visibilityState === "visible") request()
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      cancelled = true
      document.removeEventListener("visibilitychange", onVisible)
      void lock?.release()
    }
  }, [])
  return <StageMode engine={engine} instrument={instrument} settings={settings} onClose={onClose} />
}
