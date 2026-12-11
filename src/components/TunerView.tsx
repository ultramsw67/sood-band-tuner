import type { TunerEngine } from "../audio/engine"
import { describeWritten } from "../lib/instruments"
import type { Instrument } from "../lib/instruments"
import { formatCents } from "../lib/notes"
import type { Settings } from "../lib/storage"
import { harmonyHint } from "../lib/harmony"
import { Gauge, IconNote, IconStage, NoteGlyph, Strobe, useLongPress } from "./widgets"

export function TunerView({
  engine,
  instrument,
  settings,
  onDrone,
  onStage,
  onMeterStyle,
}: {
  engine: TunerEngine
  instrument: Instrument
  settings: Settings
  onDrone: () => void
  onStage: () => void
  onMeterStyle: (style: "needle" | "strobe") => void
}) {
  const snap = engine.getSnapshot()
  const voiced = snap.status !== "silent" && snap.status !== "noisy" && snap.writtenMidi != null
  const longPress = useLongPress(onStage)
  const showMic = snap.needsTap && !snap.demo
  const harmony =
    voiced && snap.concertMidi != null && snap.droneRootConcert != null
      ? harmonyHint(snap.concertMidi, snap.droneRootConcert, snap.droneQuality, snap.cents, snap.droneJust)
      : null
  const strobe = settings.meterStyle === "strobe"
  return (
    <div className="tuner" data-testid="tuner" data-status={snap.status}>
      <div
        className="tuner-body"
        onPointerDown={longPress.onPointerDown}
        onPointerUp={longPress.onPointerUp}
        onPointerCancel={longPress.onPointerCancel}
        onPointerLeave={longPress.onPointerLeave}
        onContextMenu={longPress.onContextMenu}
      >
        {snap.cold && settings.warmupHint && !showMic ? (
          <div className="warmup" role="status" data-testid="warmup-hint">
            <p>
              <strong>악기가 아직 차가울 수 있어요.</strong> 차가우면 음이 낮게 나와요. 1~2분 불어 데운 뒤 다시 맞춰 보세요.
            </p>
            <button type="button" onClick={() => engine.dismissCold()}>
              알겠어요
            </button>
          </div>
        ) : null}
        {showMic ? (
          <div className="mic-card" data-testid="mic-card">
            <h2>마이크를 켜 주세요</h2>
            <p>음정만 바로 계산하고, 목소리는 저장하지 않아요.</p>
            {snap.micError ? <p className="error">{snap.micError}</p> : null}
            <button type="button" className="primary" data-testid="enable-mic" onClick={() => void engine.startMic()}>
              마이크 켜기
            </button>
          </div>
        ) : (
          <>
            <div data-testid="note-name">
              <NoteGlyph midi={voiced ? snap.writtenMidi : null} spelling={settings.spelling} size="xl" />
            </div>
            <p className="subtitle">
              {voiced && snap.writtenMidi != null
                ? describeWritten(snap.writtenMidi, instrument, settings.spelling, settings.showConcert)
                : "악보 음이 여기에 크게 보여요"}
            </p>
            <button
              type="button"
              className="meter-switch"
              data-testid="meter-switch"
              aria-label={strobe ? "바늘 표시로 바꾸기" : "스트로브 표시로 바꾸기"}
              onClick={() => onMeterStyle(strobe ? "needle" : "strobe")}
            >
              {strobe ? (
                <Strobe getCents={() => engine.getSnapshot().needle} tolerance={settings.tolerance} status={snap.status} visible={voiced} />
              ) : (
                <Gauge cents={snap.needle} tolerance={settings.tolerance} status={snap.status} visible={voiced} />
              )}
            </button>
            <p className={`cents s-${snap.status}`} data-testid="cents">
              {voiced ? formatCents(snap.cents) : ""}
            </p>
            <p className="hz">{voiced && snap.frequency ? `${snap.frequency.toFixed(1)} Hz` : ""}</p>
            <p className={`status-line s-${snap.status}`} data-testid="status-text">
              {snap.symbol ? <span className="sym">{snap.symbol}</span> : null}
              {snap.message}
            </p>
            {harmony ? (
              <p className={Math.abs(harmony.delta) <= settings.tolerance ? "harmony-line ok" : "harmony-line"} data-testid="harmony-hint">
                화음 속 <strong>{harmony.role}</strong> · {snap.droneJust ? "순정률" : "평균율"} 목표 {harmony.targetCents > 0 ? `+${harmony.targetCents}` : harmony.targetCents}¢
                {" · "}
                {Math.abs(harmony.delta) <= settings.tolerance
                  ? "✓ 맑게 울려요"
                  : harmony.delta > 0
                    ? `▲ ${harmony.delta}¢ 내려 보세요`
                    : `▼ ${-harmony.delta}¢ 올려 보세요`}
              </p>
            ) : null}
            {voiced && snap.wobbleLabel ? (
              <p className="wobble">
                <span>{snap.wobbleLabel}</span>
                <span className="dots" aria-hidden="true">
                  {Array.from({ length: 5 }, (_, index) => (
                    <i key={index} className={index < snap.wobbleDots ? "on" : ""} />
                  ))}
                </span>
              </p>
            ) : null}
          </>
        )}
      </div>
      <div className="actions">
        <button type="button" className={snap.dronePlaying ? "action on" : "action"} data-testid="open-drone" onClick={onDrone}>
          <IconNote /> 드론
        </button>
        <button type="button" className="action" data-testid="open-stage" onClick={onStage}>
          <IconStage /> 무대
        </button>
      </div>
      <p className="sr-only" aria-live="polite">
        {snap.message}
      </p>
    </div>
  )
}

export function StageMode({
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
  const snap = engine.getSnapshot()
  const voiced = snap.status !== "silent" && snap.status !== "noisy" && snap.writtenMidi != null
  return (
    <div className="stage-mode" data-testid="stage" data-status={snap.status}>
      <button type="button" className="stage-exit" onClick={onClose}>
        닫기
      </button>
      <div className="stage-body">
        <NoteGlyph midi={voiced ? snap.writtenMidi : null} spelling={settings.spelling} size="stage" />
        <p className="stage-sub">
          {voiced && snap.writtenMidi != null
            ? describeWritten(snap.writtenMidi, instrument, settings.spelling, settings.showConcert)
            : "불어 보세요"}
        </p>
        <p className={`stage-symbol s-${snap.status}`}>{snap.symbol || "·"}</p>
        <p className={`stage-cents s-${snap.status}`}>{voiced ? formatCents(snap.cents) : snap.message}</p>
        <Gauge cents={snap.needle} tolerance={settings.tolerance} status={snap.status} visible={voiced} />
      </div>
      <p className="stage-hint">화면을 길게 누르거나 닫기를 눌러 나와요</p>
    </div>
  )
}
