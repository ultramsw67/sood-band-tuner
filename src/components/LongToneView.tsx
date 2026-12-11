import { useEffect, useRef, useState } from "react"
import type { TunerEngine } from "../audio/engine"
import { writtenToConcert, type Instrument } from "../lib/instruments"
import { scoreLongTone, type ToneSample } from "../lib/longtone"
import { PITCH_CLASS_LETTERS, centsBetween, formatCents, formatNote, formatPitchClass, midiToFrequency, midiToOctave } from "../lib/notes"
import {
  appendHistory,
  clearHistory,
  loadHistory,
  subscribeHistory,
  type LongToneRecord,
  type Settings,
} from "../lib/storage"
import { CentsChart, ConfirmDialog, NoteGlyph } from "./widgets"

export function LongToneView({
  engine,
  instrument,
  settings,
  onBusy,
  onDemoCue,
}: {
  engine: TunerEngine
  instrument: Instrument
  settings: Settings
  onBusy: (busy: boolean) => void
  onDemoCue: (cue: { concertMidi: number; windowSec: number; hold: boolean; resetClock: boolean } | null) => void
}) {
  const [phase, setPhase] = useState<"setup" | "count" | "run" | "result" | "short">("setup")
  const [target, setTarget] = useState(instrument.tuningWritten)
  const [tempo, setTempo] = useState(60)
  const [beats, setBeats] = useState(8)
  const [withDrone, setWithDrone] = useState(false)
  const [count, setCount] = useState(3)
  const [elapsed, setElapsed] = useState(0)
  const [liveCents, setLiveCents] = useState<number | null>(null)
  const [series, setSeries] = useState<(number | null)[]>([])
  const [noisy, setNoisy] = useState(false)
  const [history, setHistory] = useState<LongToneRecord[]>(() => loadHistory())
  const [result, setResult] = useState<LongToneRecord | null>(null)
  const [confirm, setConfirm] = useState(false)
  const live = useRef({ target, tempo, beats, withDrone, instrument, settings, onDemoCue })
  live.current = { target, tempo, beats, withDrone, instrument, settings, onDemoCue }

  useEffect(() => setTarget(instrument.tuningWritten), [instrument])
  useEffect(() => subscribeHistory(() => setHistory(loadHistory())), [])
  useEffect(() => onBusy(phase === "count" || phase === "run"), [onBusy, phase])

  useEffect(() => {
    if (phase !== "count") return
    const started = performance.now()
    const id = window.setInterval(() => {
      const left = 3 - Math.floor((performance.now() - started) / 1000)
      if (left <= 0) {
        window.clearInterval(id)
        setPhase("run")
      } else setCount(left)
    }, 80)
    return () => window.clearInterval(id)
  }, [phase])

  useEffect(() => {
    if (phase !== "run") return
    const current = live.current
    const duration = (current.beats * 60) / current.tempo
    const concert = writtenToConcert(current.target, current.instrument)
    const frequency = midiToFrequency(concert, current.settings.referenceHz)
    current.onDemoCue({ concertMidi: concert, windowSec: duration, hold: false, resetClock: true })
    const samples: ToneSample[] = []
    const t0 = performance.now()
    let pausedFor = 0
    let pauseStart: number | null = null
    let stopped = false
    const id = window.setInterval(() => {
      if (stopped) return
      const now = performance.now()
      const snap = engine.getSnapshot()
      if (snap.status === "noisy") {
        if (pauseStart == null) pauseStart = now
        setNoisy(true)
        return
      }
      if (pauseStart != null) {
        pausedFor += now - pauseStart
        pauseStart = null
        setNoisy(false)
      }
      const t = (now - t0 - pausedFor) / 1000
      if (t >= duration) {
        stopped = true
        window.clearInterval(id)
        complete(samples, current, concert)
        return
      }
      const heard = snap.frequency
      const cents =
        heard != null && heard > 0 && snap.status !== "silent" ? centsBetween(heard, frequency) : null
      samples.push({ t, cents })
      setElapsed(t)
      setLiveCents(cents)
      setSeries(samples.map((sample) => sample.cents))
    }, 80)
    return () => window.clearInterval(id)
    // The run captures the setup at the moment it starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  function complete(
    samples: ToneSample[],
    current: { target: number; tempo: number; beats: number; instrument: Instrument; settings: Settings },
    concert: number,
  ) {
    engine.stopDrone()
    current && live.current.onDemoCue(null)
    const score = scoreLongTone(samples, current.settings.tolerance)
    if (!score.ok) {
      setPhase("short")
      return
    }
    const record: LongToneRecord = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      at: Date.now(),
      instrumentId: current.instrument.id,
      writtenMidi: current.target,
      concertMidi: concert,
      referenceHz: current.settings.referenceHz,
      tempo: current.tempo,
      beats: current.beats,
      score: score.score,
      inTuneRatio: score.inTuneRatio,
      avgCents: score.avgCents,
      maxSignedCents: score.maxSignedCents,
      tip: score.tip,
      encouragement: score.encouragement,
      endTrend: score.endTrend,
      skippedBreath: score.skippedBreath,
      series: score.series,
    }
    setHistory(appendHistory(record))
    setResult(record)
    setPhase("result")
  }

  function begin() {
    const current = live.current
    const concert = writtenToConcert(current.target, current.instrument)
    const duration = (current.beats * 60) / current.tempo
    const frequency = midiToFrequency(concert, current.settings.referenceHz)
    void engine.resume()
    if (!current.settings.demoMode) void engine.startMic()
    current.onDemoCue({ concertMidi: concert, windowSec: duration, hold: true, resetClock: true })
    if (current.withDrone) engine.startDrone({ frequencies: [frequency], rootConcert: concert, quality: "single" }, "롱톤 드론")
    setCount(3)
    setElapsed(0)
    setSeries([])
    setLiveCents(null)
    setNoisy(false)
    setPhase("count")
  }

  function cancel() {
    engine.stopDrone()
    live.current.onDemoCue(null)
    setPhase("setup")
  }

  const concert = writtenToConcert(target, instrument)
  const duration = (beats * 60) / tempo

  if (phase === "count") {
    return (
      <div className="count-screen" data-testid="countdown">
        <p className="kicker">악보 {formatNote(target, settings.spelling)}</p>
        <div className="count-num">{count}</div>
        <p>숨을 고르고, 곧 길게 불어 주세요.</p>
        <button type="button" className="text-btn" onClick={cancel}>
          그만두기
        </button>
      </div>
    )
  }

  if (phase === "run") {
    const beat = Math.min(beats, Math.floor(elapsed / (60 / tempo)) + 1)
    return (
      <div className="run-screen" data-testid="longtone-run">
        <p className="kicker">목표 악보 {formatNote(target, settings.spelling)}</p>
        <NoteGlyph midi={target} spelling={settings.spelling} size="md" />
        <p className="beat-now">
          {beat} <span>/ {beats}</span>
        </p>
        <div className="progress" aria-hidden="true">
          <span style={{ width: `${Math.min(100, (elapsed / duration) * 100)}%` }} />
        </div>
        <p className={`cents ${liveCents == null ? "" : liveCents > settings.tolerance ? "s-sharp" : liveCents < -settings.tolerance ? "s-flat" : "s-in-tune"}`}>
          {liveCents == null ? "불어 보세요" : formatCents(liveCents)}
        </p>
        <CentsChart series={series} tolerance={settings.tolerance} />
        {noisy ? <p className="error">주변이 시끄러워요. 측정을 잠깐 멈췄어요.</p> : null}
        <button type="button" className="secondary" onClick={cancel}>
          멈추기
        </button>
      </div>
    )
  }

  if (phase === "short") {
    return (
      <div className="lt-scroll">
        <h1>조금 더 길게 불어 주세요</h1>
        <p className="hint">2초보다 짧게 끊기면 점수를 내지 않아요.</p>
        <button type="button" className="primary" onClick={begin}>
          한 번 더
        </button>
        <button type="button" className="secondary" onClick={() => setPhase("setup")}>
          돌아가기
        </button>
      </div>
    )
  }

  if (phase === "result" && result) {
    return (
      <div className="lt-scroll" data-testid="longtone-result">
        <ResultBody
          record={result}
          spelling={settings.spelling}
          tolerance={settings.tolerance}
          onAgain={begin}
          onHistory={() => setPhase("setup")}
        />
      </div>
    )
  }

  return (
    <div className="lt-scroll" data-testid="longtone-setup">
      <p className="kicker">길게 불고, 흔들림을 확인해요</p>
      <h1>롱톤</h1>
      <section className="card">
        <div className="lt-target">
          <NoteGlyph midi={target} spelling={settings.spelling} size="md" />
          <div>
            <strong>악보 {formatNote(target, settings.spelling)}</strong>
            {settings.showConcert ? <span>실음 {formatNote(concert, settings.spelling)}</span> : null}
          </div>
        </div>
        <div className="note-grid">
          {PITCH_CLASS_LETTERS.map((label, pitchClass) => {
            const selected = ((target % 12) + 12) % 12 === pitchClass
            const name = settings.spelling === "solfege" ? formatPitchClass(pitchClass, "solfege") : label
            return (
              <button
                key={label}
                type="button"
                className={selected ? "note-key on" : "note-key"}
                onClick={() => setTarget(Math.floor(target / 12) * 12 + pitchClass)}
              >
                {name}
              </button>
            )
          })}
        </div>
        <div className="octave-row">
          <button type="button" className="fine-btn" onClick={() => setTarget((value) => value - 12)} aria-label="옥타브 내리기">
            −
          </button>
          <span>{midiToOctave(target)}옥타브</span>
          <button type="button" className="fine-btn" onClick={() => setTarget((value) => value + 12)} aria-label="옥타브 올리기">
            +
          </button>
        </div>
      </section>
      <section className="card">
        <label className="slider-label">
          <span>빠르기 ♩ = {tempo}</span>
          <input type="range" min={40} max={160} step={1} value={tempo} data-testid="tempo" onChange={(event) => setTempo(Number(event.target.value))} />
        </label>
        <div className="segmented">
          {[4, 8, 12, 16].map((value) => (
            <button key={value} type="button" className={beats === value ? "on" : ""} data-testid={`beats-${value}`} onClick={() => setBeats(value)}>
              {value}박
            </button>
          ))}
        </div>
        <p className="hint">
          {beats}박이면 약 {Math.round(duration)}초예요.
        </p>
      </section>
      <label className="toggle-row card-toggle">
        <span>드론 함께 듣기</span>
        <input type="checkbox" checked={withDrone} onChange={(event) => setWithDrone(event.target.checked)} />
      </label>
      <button type="button" className="primary" data-testid="longtone-start" onClick={begin}>
        시작
      </button>
      {!settings.demoMode && !engine.getSnapshot().micReady ? (
        <p className="hint" data-testid="longtone-mic-hint">
          {engine.getSnapshot().micError ?? "마이크가 꺼져 있어요. [시작]을 누르면 마이크를 켜요."}
        </p>
      ) : null}
      <section className="history">
        <div className="history-head">
          <h2>최근 기록</h2>
          {history.length > 0 ? (
            <button type="button" className="text-btn" onClick={() => setConfirm(true)}>
              기록 모두 지우기
            </button>
          ) : null}
        </div>
        {history.length === 0 ? (
          <p className="empty">아직 롱톤 기록이 없어요. 첫 롱톤을 불어 볼까요?</p>
        ) : (
          history.map((record) => (
            <button key={record.id} type="button" className="history-item" onClick={() => { setResult(record); setPhase("result") }}>
              <span>
                <strong>{formatWhen(record.at)}</strong>
                <small>
                  악보 {formatNote(record.writtenMidi, settings.spelling)} · {record.beats}박 · ♩={record.tempo}
                </small>
              </span>
              <CentsChart series={record.series} tolerance={settings.tolerance} compact />
              <b>{record.score}</b>
            </button>
          ))
        )}
        <p className="legal">수드 밴드 튜너 · 이 기록은 이 기기에만 저장돼요.</p>
      </section>
      {confirm ? (
        <ConfirmDialog
          title="기록을 모두 지울까요?"
          body="이 기기에 남은 롱톤 기록을 지워요. 지운 뒤에는 되돌릴 수 없어요."
          confirmLabel="지우기"
          onClose={() => setConfirm(false)}
          onConfirm={() => {
            clearHistory()
            setHistory([])
            setConfirm(false)
          }}
        />
      ) : null}
    </div>
  )
}

function ResultBody({
  record,
  spelling,
  tolerance,
  onAgain,
  onHistory,
}: {
  record: LongToneRecord
  spelling: Settings["spelling"]
  tolerance: number
  onAgain: () => void
  onHistory: () => void
}) {
  return (
    <>
      <p className="kicker">
        롱톤 결과 · 악보 {formatNote(record.writtenMidi, spelling)} · {record.beats}박
      </p>
      <h1>{record.encouragement}</h1>
      <div className="chart-card">
        <CentsChart series={record.series} tolerance={tolerance} endTrend={record.endTrend} />
      </div>
      <div className="stat-grid">
        <div className="stat">
          <strong>{record.score}</strong>
          <span>안정도</span>
        </div>
        <div className="stat">
          <strong>{Math.round(record.inTuneRatio * 100)}%</strong>
          <span>맞은 시간</span>
        </div>
        <div className="stat">
          <strong>{formatCents(record.avgCents)}</strong>
          <span>평균</span>
        </div>
      </div>
      <p className="hint center">최대 편차 {formatCents(record.maxSignedCents)}</p>
      <div className="coach">
        <span aria-hidden="true">💡</span>
        <p>{record.tip}</p>
      </div>
      {record.skippedBreath ? <p className="hint">숨 쉬는 구간은 빼고 계산했어요.</p> : null}
      <div className="pair">
        <button type="button" className="primary" data-testid="again" onClick={onAgain}>
          한 번 더
        </button>
        <button type="button" className="secondary" data-testid="view-history" onClick={onHistory}>
          기록 보기
        </button>
      </div>
    </>
  )
}

function formatWhen(timestamp: number): string {
  const date = new Date(timestamp)
  const now = new Date()
  const time = date.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" })
  if (date.toDateString() === now.toDateString()) return `오늘 ${time}`
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (date.toDateString() === yesterday.toDateString()) return `어제 ${time}`
  return `${date.getMonth() + 1}월 ${date.getDate()}일 ${time}`
}
