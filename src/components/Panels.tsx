import { useEffect, useMemo, useState } from "react"
import type { DroneSpec, TunerEngine } from "../audio/engine"
import { CHORD_INTERVALS, CHORD_LABEL } from "../lib/harmony"
import type { DemoDrift } from "../lib/demo"
import { searchInstruments, writtenToConcert, type Instrument } from "../lib/instruments"
import { PITCH_CLASS_LETTERS, formatNote, formatPitchClass, midiToOctave } from "../lib/notes"
import type { Settings } from "../lib/storage"
import { InstrumentList, NoteGlyph, ReferencePicker, Sheet } from "./widgets"

export function InstrumentSheet({
  selectedId,
  onSelect,
  onClose,
}: {
  selectedId: string
  onSelect: (id: string) => void
  onClose: () => void
}) {
  const [query, setQuery] = useState("")
  const [family, setFamily] = useState<"all" | "woodwind" | "brass" | "other">("all")
  const instruments = useMemo(() => searchInstruments(query, family), [query, family])
  return (
    <Sheet title="악기" testId="instrument-sheet" onClose={onClose}>
      <label className="search">
        <span className="sr-only">악기 검색</span>
        <input value={query} placeholder="악기 검색" onChange={(event) => setQuery(event.target.value)} />
      </label>
      <div className="families">
        {(
          [
            ["all", "전체"],
            ["woodwind", "목관"],
            ["brass", "금관"],
            ["other", "현·타악"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" className={family === id ? "family on" : "family"} onClick={() => setFamily(id)}>
            {label}
          </button>
        ))}
      </div>
      <InstrumentList
        instruments={instruments}
        selectedId={selectedId}
        onSelect={(id) => {
          onSelect(id)
          onClose()
        }}
      />
    </Sheet>
  )
}

export function PitchSheet({
  value,
  onChange,
  onClose,
}: {
  value: number
  onChange: (hz: number) => void
  onClose: () => void
}) {
  return (
    <Sheet title="기준음 A" testId="pitch-sheet" onClose={onClose}>
      <p className="hint">바꾸면 바로 반영돼요. 430.0에서 450.0까지 0.1 Hz 단위예요.</p>
      <ReferencePicker value={value} onChange={onChange} />
    </Sheet>
  )
}

export function DemoSheet({
  cents,
  drift,
  audible,
  onCents,
  onDrift,
  onAudible,
  onClose,
}: {
  cents: number
  drift: DemoDrift
  audible: boolean
  onCents: (cents: number) => void
  onDrift: (drift: DemoDrift) => void
  onAudible: (audible: boolean) => void
  onClose: () => void
}) {
  return (
    <Sheet title="테스트 음원" testId="demo-sheet" onClose={onClose}>
      <p className="hint">마이크 대신 만든 음을, 실제 연주와 같은 음정 인식으로 읽어요. 악기 없이도 바늘과 롱톤 점수를 확인할 수 있어요.</p>
      <div className="quick-row">
        <button type="button" className={cents === 0 && drift === "stable" ? "preset on" : "preset"} onClick={() => { onDrift("stable"); onCents(0) }} data-testid="demo-zero">
          0¢ 맞음
        </button>
        <button type="button" className={cents === 18 ? "preset on" : "preset"} onClick={() => { onDrift("stable"); onCents(18) }} data-testid="demo-sharp">
          +18¢
        </button>
        <button type="button" className={cents === -15 ? "preset on" : "preset"} onClick={() => { onDrift("stable"); onCents(-15) }} data-testid="demo-flat">
          −15¢
        </button>
      </div>
      <label className="slider-label">
        <span>지금 {cents > 0 ? `+${cents}` : cents} ¢</span>
        <input
          type="range"
          min={-50}
          max={50}
          step={1}
          value={cents}
          data-testid="demo-cents"
          onChange={(event) => onCents(Number(event.target.value))}
        />
      </label>
      <div className="segmented" role="group" aria-label="흔들림">
        {(
          [
            ["stable", "안정"],
            ["wobble", "흔들림"],
            ["sag", "내려감"],
            ["rise", "올라감"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" className={drift === id ? "on" : ""} data-testid={`drift-${id}`} onClick={() => onDrift(id)}>
            {label}
          </button>
        ))}
      </div>
      <label className="toggle-row">
        <span>테스트 음 듣기</span>
        <input type="checkbox" checked={audible} onChange={(event) => onAudible(event.target.checked)} />
      </label>
    </Sheet>
  )
}

export function DroneSheet({
  engine,
  instrument,
  settings,
  written,
  spec,
  onChange,
  onWritten,
  onPlay,
  onClose,
}: {
  engine: TunerEngine
  instrument: Instrument
  settings: Settings
  written: number
  spec: DroneSpec
  onChange: (patch: Partial<Settings>) => void
  onWritten: (midi: number) => void
  onPlay: () => void
  onClose: () => void
}) {
  const { spelling, showConcert } = settings
  const [tip] = useState(() => sessionStorage.getItem("sood-band-tuner-earphone-tip") !== "1")
  const concert = writtenToConcert(written, instrument)
  const playing = engine.dronePlaying

  useEffect(() => {
    sessionStorage.setItem("sood-band-tuner-earphone-tip", "1")
  }, [])

  const chordNotes = CHORD_INTERVALS[settings.droneQuality].map((semi) => formatPitchClass(written + semi, spelling))

  return (
    <Sheet title="드론" testId="drone-sheet" onClose={onClose}>
      <div className="drone-now">
        <NoteGlyph midi={written} spelling={spelling} size="md" />
        <div>
          <strong>
            악보 {formatNote(written, spelling)}
            {settings.droneQuality !== "single" ? ` ${CHORD_LABEL[settings.droneQuality]}` : ""}
          </strong>
          {showConcert ? <span>실음 {formatNote(concert, spelling)}</span> : null}
          <span>{spec.frequencies[0].toFixed(1)} Hz</span>
        </div>
      </div>
      <div className="segmented" role="group" aria-label="드론 종류" data-testid="drone-quality">
        {(["single", "major", "minor"] as const).map((quality) => (
          <button
            key={quality}
            type="button"
            className={settings.droneQuality === quality ? "on" : ""}
            data-testid={`quality-${quality}`}
            onClick={() => onChange({ droneQuality: quality })}
          >
            {CHORD_LABEL[quality]}
          </button>
        ))}
      </div>
      {settings.droneQuality !== "single" ? (
        <div className="chord-box">
          <p className="chord-notes">
            악보 기준 <strong>{chordNotes.join(" · ")}</strong>
          </p>
          <label className="toggle-row">
            <span>순정률로 맞추기</span>
            <input type="checkbox" checked={settings.droneJust} onChange={(event) => onChange({ droneJust: event.target.checked })} />
          </label>
          <p className="hint">
            화음 안에서 3도는 평균율보다 조금 옮겨 불어야 맑게 울려요. 장3도는 약 14¢ 낮게, 단3도는 약 16¢ 높게, 5도는 약 2¢ 높게.
            드론을 켜 둔 채 불면 튜너 화면에 목표가 나와요.
          </p>
        </div>
      ) : null}
      <div className="note-grid">
        {PITCH_CLASS_LETTERS.map((label, pitchClass) => {
          const selected = ((written % 12) + 12) % 12 === pitchClass
          const name = spelling === "solfege" ? formatPitchClass(pitchClass, "solfege") : label
          return (
            <button
              key={label}
              type="button"
              className={selected ? "note-key on" : "note-key"}
              onClick={() => onWritten(Math.floor(written / 12) * 12 + pitchClass)}
            >
              {name}
            </button>
          )
        })}
      </div>
      <div className="octave-row">
        <button type="button" className="fine-btn" onClick={() => onWritten(written - 12)} aria-label="옥타브 내리기">
          −
        </button>
        <span>{midiToOctave(written)}옥타브</span>
        <button type="button" className="fine-btn" onClick={() => onWritten(written + 12)} aria-label="옥타브 올리기">
          +
        </button>
      </div>
      <div className="segmented">
        <button
          type="button"
          className={settings.droneTimbre === "soft" ? "on" : ""}
          onClick={() => {
            onChange({ droneTimbre: "soft" })
            engine.setDroneTimbre("soft")
          }}
        >
          부드럽게
        </button>
        <button
          type="button"
          className={settings.droneTimbre === "bright" ? "on" : ""}
          onClick={() => {
            onChange({ droneTimbre: "bright" })
            engine.setDroneTimbre("bright")
          }}
        >
          밝게
        </button>
      </div>
      <label className="slider-label">
        <span>음량</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={settings.droneVolume}
          onChange={(event) => {
            const next = Number(event.target.value)
            engine.setDroneVolume(next)
            onChange({ droneVolume: next })
          }}
        />
      </label>
      <button type="button" className="primary" data-testid="drone-toggle" onClick={() => (playing ? engine.stopDrone() : onPlay())}>
        {playing ? "정지" : "재생"}
      </button>
      {tip ? <p className="hint">이어폰을 쓰면 더 정확해요. 스피커로 틀면 튜너가 드론 소리를 들을 수 있어요.</p> : null}
    </Sheet>
  )
}

export function SettingsSheet({
  settings,
  instrumentName,
  onChange,
  onInstrument,
  onClearHistory,
  onClose,
}: {
  settings: Settings
  instrumentName: string
  onChange: (patch: Partial<Settings>) => void
  onInstrument: () => void
  onClearHistory: () => void
  onClose: () => void
}) {
  const ambient = typeof window !== "undefined" && "AmbientLightSensor" in window
  return (
    <Sheet title="설정" testId="settings-sheet" onClose={onClose}>
      <section className="set-section">
        <h3>악기와 음</h3>
        <button type="button" className="set-row" onClick={onInstrument}>
          <span>악기</span>
          <strong>{instrumentName}</strong>
        </button>
        <div className="set-block">
          <span className="set-label">기준음 A</span>
          <ReferencePicker value={settings.referenceHz} onChange={(referenceHz) => onChange({ referenceHz })} />
        </div>
        <div className="set-block">
          <span className="set-label">음이름</span>
          <div className="segmented">
            <button type="button" className={settings.spelling === "letter" ? "on" : ""} onClick={() => onChange({ spelling: "letter" })}>
              C D E
            </button>
            <button type="button" className={settings.spelling === "solfege" ? "on" : ""} onClick={() => onChange({ spelling: "solfege" })}>
              도 레 미
            </button>
          </div>
        </div>
        <label className="toggle-row">
          <span>실음 병기</span>
          <input type="checkbox" checked={settings.showConcert} onChange={(event) => onChange({ showConcert: event.target.checked })} />
        </label>
      </section>
      <section className="set-section">
        <h3>정확도</h3>
        <div className="segmented">
          {(
            [
              [10, "넉넉 ±10"],
              [5, "보통 ±5"],
              [2, "엄격 ±2"],
            ] as const
          ).map(([value, label]) => (
            <button key={value} type="button" className={settings.tolerance === value ? "on" : ""} onClick={() => onChange({ tolerance: value })}>
              {label}
            </button>
          ))}
        </div>
        <div className="segmented">
          <button type="button" className={settings.needle === "fast" ? "on" : ""} onClick={() => onChange({ needle: "fast" })}>
            바늘 빠르게
          </button>
          <button type="button" className={settings.needle === "smooth" ? "on" : ""} onClick={() => onChange({ needle: "smooth" })}>
            부드럽게
          </button>
        </div>
      </section>
      <section className="set-section">
        <h3>표시</h3>
        <div className="segmented">
          <button type="button" className={settings.meterStyle === "needle" ? "on" : ""} onClick={() => onChange({ meterStyle: "needle" })}>
            바늘
          </button>
          <button type="button" className={settings.meterStyle === "strobe" ? "on" : ""} data-testid="meter-strobe" onClick={() => onChange({ meterStyle: "strobe" })}>
            스트로브
          </button>
        </div>
        <p className="hint">스트로브는 무늬가 멈추면 맞은 거예요. 미세하게 맞출 때 좋아요. 튜너 화면의 표시를 눌러도 바뀌어요.</p>
        <label className="toggle-row">
          <span>워밍업 힌트</span>
          <input type="checkbox" checked={settings.warmupHint} onChange={(event) => onChange({ warmupHint: event.target.checked })} />
        </label>
        <p className="hint">처음 몇 분 동안 음이 계속 낮으면 「악기가 아직 차가울 수 있어요」라고 알려 줘요.</p>
      </section>
      <section className="set-section">
        <h3>화면</h3>
        <label className="toggle-row">
          <span>어두운 곳에서 무대 모드</span>
          <input type="checkbox" checked={settings.autoStage} onChange={(event) => onChange({ autoStage: event.target.checked })} />
        </label>
        {!ambient ? <p className="hint">이 브라우저는 주변 밝기를 읽지 못해요. 무대 버튼으로 켜 주세요.</p> : null}
        <label className="toggle-row">
          <span>큰 글자</span>
          <input type="checkbox" checked={settings.largeText} onChange={(event) => onChange({ largeText: event.target.checked })} />
        </label>
        <label className="toggle-row">
          <span>고대비</span>
          <input type="checkbox" checked={settings.highContrast} onChange={(event) => onChange({ highContrast: event.target.checked })} />
        </label>
      </section>
      <section className="set-section">
        <h3>테스트</h3>
        <label className="toggle-row">
          <span>테스트 음원 모드</span>
          <input
            type="checkbox"
            data-testid="demo-toggle"
            checked={settings.demoMode}
            onChange={(event) => onChange({ demoMode: event.target.checked })}
          />
        </label>
        <p className="hint">악기가 없어도 이조, 바늘, 롱톤 점수를 시험할 수 있어요.</p>
      </section>
      <section className="set-section">
        <h3>연습 기록</h3>
        <p className="hint">수드 밴드 튜너의 롱톤 기록과 내 경향은 이 기기에만 저장돼요. 서버로 보내지 않고, 소리도 녹음하지 않아요. 아래 버튼은 둘 다 지워요.</p>
        <button type="button" className="danger ghost" data-testid="settings-clear" onClick={onClearHistory}>
          기록 모두 지우기
        </button>
      </section>
      <p className="legal">수드 밴드 튜너 · SOOD Band Tuner · v{__APP_VERSION__}</p>
      <p className="legal">내 연습 기록은 내 것이에요.</p>
    </Sheet>
  )
}
