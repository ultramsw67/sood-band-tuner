import { useMemo, useState } from "react"
import type { TunerEngine } from "../audio/engine"
import { describeWritten, type Instrument } from "../lib/instruments"
import { formatNote, midiToOctave } from "../lib/notes"
import type { Settings } from "../lib/storage"
import {
  clearTendency,
  instrumentSummaries,
  loadTendency,
  tendencyMark,
  TENDENCY_MIN_SAMPLES,
  type TendencySummary,
} from "../lib/tendency"
import { ConfirmDialog } from "./widgets"

function signed(value: number): string {
  const rounded = Math.round(value)
  return rounded > 0 ? `+${rounded}` : `${rounded}`
}

export function TendencyView({
  engine,
  instrument,
  settings,
}: {
  engine: TunerEngine
  instrument: Instrument
  settings: Settings
}) {
  const [version, setVersion] = useState(0)
  const [confirm, setConfirm] = useState(false)
  const [picked, setPicked] = useState<TendencySummary | null>(null)
  const summaries = useMemo(() => {
    engine.flushTendency()
    return instrumentSummaries(loadTendency(), instrument.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, instrument.id, version])
  const enough = summaries.filter((item) => item.enough)
  const high = enough.filter((item) => tendencyMark(item, settings.tolerance) === "high").sort((a, b) => b.mean - a.mean)
  const low = enough.filter((item) => tendencyMark(item, settings.tolerance) === "low").sort((a, b) => a.mean - b.mean)
  const byOctave = new Map<number, TendencySummary[]>()
  for (const item of summaries) {
    const octave = midiToOctave(item.writtenMidi)
    if (!byOctave.has(octave)) byOctave.set(octave, [])
    byOctave.get(octave)!.push(item)
  }

  return (
    <div className="lt-scroll tendency" data-testid="tendency">
      <p className="kicker">평소 어느 음을 높게, 어느 음을 낮게 부는지</p>
      <h1>내 경향</h1>
      <p className="hint">
        튜너로 음을 길게 불 때마다 이 기기 안에 조금씩 쌓여요. 한 음을 2초쯤 모으면 표시돼요. ({instrument.shortKo} 기준, 악보 음)
      </p>
      {enough.length === 0 ? (
        <div className="card empty-card">
          <strong>아직 모인 음이 없어요</strong>
          <p className="hint">튜너 탭에서 여러 음을 길게 불어 보세요. 테스트 음원과 화음 드론으로 분 음은 넣지 않아요.</p>
        </div>
      ) : (
        <>
          <section className="card tendency-top">
            <div>
              <h2>▲ 높게 부는 음</h2>
              {high.length ? (
                <ul>
                  {high.slice(0, 3).map((item) => (
                    <li key={item.writtenMidi}>
                      <b>{formatNote(item.writtenMidi, settings.spelling)}</b> 평균 {signed(item.mean)}¢
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="hint">없어요</p>
              )}
            </div>
            <div>
              <h2>▼ 낮게 부는 음</h2>
              {low.length ? (
                <ul>
                  {low.slice(0, 3).map((item) => (
                    <li key={item.writtenMidi}>
                      <b>{formatNote(item.writtenMidi, settings.spelling)}</b> 평균 {signed(item.mean)}¢
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="hint">없어요</p>
              )}
            </div>
          </section>
          <section className="card">
            <h2>음별 지도</h2>
            <p className="hint">
              ▲ 높음 · ▼ 낮음 · ● 맞음(±{settings.tolerance}¢) · 흐린 칸은 아직 모으는 중. 칸을 누르면 자세히 보여요.
            </p>
            {[...byOctave.entries()].map(([octave, items]) => (
              <div className="tendency-row" key={octave}>
                <span className="tendency-oct">{octave}</span>
                <div className="tendency-cells">
                  {items.map((item) => {
                    const mark = tendencyMark(item, settings.tolerance)
                    return (
                      <button
                        type="button"
                        key={item.writtenMidi}
                        className={`tcell m-${mark}${picked?.writtenMidi === item.writtenMidi ? " on" : ""}`}
                        onClick={() => setPicked(item)}
                      >
                        <span className="tcell-note">{formatNote(item.writtenMidi, settings.spelling)}</span>
                        <span className="tcell-mark">
                          {mark === "high" ? "▲" : mark === "low" ? "▼" : mark === "ok" ? "●" : "·"}
                          {mark === "none" ? "" : ` ${signed(item.mean)}`}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
            {picked ? (
              <p className="tendency-detail" data-testid="tendency-detail">
                {describeWritten(picked.writtenMidi, instrument, settings.spelling, settings.showConcert)} · 평균 {signed(picked.mean)}¢ · 흔들림 ±
                {Math.round(picked.spread)}¢ ·{" "}
                {picked.enough ? `측정 ${Math.round(picked.samples)}회` : `모으는 중 (${Math.round(picked.samples)}/${TENDENCY_MIN_SAMPLES})`}
              </p>
            ) : null}
          </section>
        </>
      )}
      <button type="button" className="danger ghost" data-testid="tendency-clear" onClick={() => setConfirm(true)}>
        {instrument.shortKo} 경향 지우기
      </button>
      <p className="legal">🔒 경향 기록은 이 기기에만 저장돼요. 소리는 녹음하지 않아요.</p>
      {confirm ? (
        <ConfirmDialog
          title="경향 기록을 지울까요?"
          body={`${instrument.shortKo}로 모은 음별 경향을 지워요. 되돌릴 수 없어요.`}
          confirmLabel="지우기"
          onClose={() => setConfirm(false)}
          onConfirm={() => {
            engine.flushTendency()
            clearTendency(instrument.id)
            engine.reloadTendency()
            setPicked(null)
            setConfirm(false)
            setVersion((value) => value + 1)
          }}
        />
      ) : null}
    </div>
  )
}
