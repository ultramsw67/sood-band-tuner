import { useEffect, useRef, type ReactNode } from "react"
import {
  FAMILY_LABEL,
  FAMILY_ORDER,
  transpositionLabel,
  type Instrument,
} from "../lib/instruments"
import {
  REFERENCE_PRESETS,
  clampReference,
  formatPitchClass,
  formatReference,
  splitPitchClass,
  type NoteSpelling,
} from "../lib/notes"
import type { EndTrend } from "../lib/longtone"
import type { TunerStatus } from "../audio/engine"
import { strobeSpeed } from "../lib/tendency"

export function IconTuner() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 16.5h16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M7 16.5v-2.2M10.5 16.5V12M13.5 16.5V12M17 16.5v-2.2" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M12 11.2V5.5" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  )
}

export function IconLong() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 16.5V7.2l8-.8v8.2" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <circle cx="7.2" cy="16.6" r="2.1" fill="currentColor" />
      <circle cx="15.2" cy="14.8" r="2.1" fill="currentColor" />
    </svg>
  )
}

export function IconCaret() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 6.2 8 10l4-3.8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

export function IconGear() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M10.2 2.8h3.6l.4 2.2a7 7 0 0 1 1.7.9l2-1.1 1.8 3.1-1.7 1.5a7 7 0 0 1 0 1.9l1.7 1.5-1.8 3.1-2-1.1a7 7 0 0 1-1.7.9l-.4 2.2h-3.6l-.4-2.2a7 7 0 0 1-1.7-.9l-2 1.1-1.8-3.1 1.7-1.5a7 7 0 0 1 0-1.9L4.3 7.9 6.1 4.8l2 1.1a7 7 0 0 1 1.7-.9l.4-2.2Zm1.8 6.1a3.1 3.1 0 1 0 0 6.2 3.1 3.1 0 0 0 0-6.2Z"
      />
    </svg>
  )
}

export function IconNote() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 17V6.2L18 5v9.4" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="7.2" cy="17" r="2.2" fill="currentColor" />
    </svg>
  )
}

export function IconStage() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 18.5h18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M7 18.5v-2.2h10v2.2" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <circle cx="12" cy="8.2" r="2.3" fill="currentColor" />
      <path d="M12 3.4v1.3M8.4 4.6l.9.9M15.6 4.6l-.9.9" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
}

export function IconCheck() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12.5 10 17.5 19 7.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function NoteGlyph({
  midi,
  spelling,
  size,
}: {
  midi: number | null
  spelling: NoteSpelling
  size: "xl" | "stage" | "md" | "sm"
}) {
  if (midi == null) return <span className={`glyph ${size} mute`}>—</span>
  const parts = splitPitchClass(formatPitchClass(midi, spelling))
  return (
    <span className={`glyph ${size}${parts.letter.length > 1 ? " long" : ""}`}>
      <span>{parts.letter}</span>
      {parts.accidental ? <sup className="glyph-acc">{parts.accidental}</sup> : null}
    </span>
  )
}

export function Sheet({
  title,
  testId,
  onClose,
  children,
}: {
  title: string
  testId: string
  onClose: () => void
  children: ReactNode
}) {
  return (
    <div className="sheet-root" onClick={onClose} data-testid={`${testId}-backdrop`}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-testid={testId}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sheet-grab" />
        <div className="sheet-head">
          <h2>{title}</h2>
          <button type="button" className="text-btn" onClick={onClose}>
            닫기
          </button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  )
}

export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  title: string
  body: string
  confirmLabel: string
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <div className="sheet-root confirm-root" onClick={onClose}>
      <div className="confirm" role="dialog" aria-modal="true" aria-label={title} onClick={(event) => event.stopPropagation()}>
        <h2>{title}</h2>
        <p>{body}</p>
        <div className="confirm-actions">
          <button type="button" className="secondary" onClick={onClose}>
            취소
          </button>
          <button type="button" className="danger" onClick={onConfirm} data-testid="confirm-delete">
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

export function ReferencePicker({ value, onChange }: { value: number; onChange: (hz: number) => void }) {
  const valueRef = useRef(value)
  valueRef.current = value
  const bump = (delta: number) => {
    const next = clampReference(Math.round((valueRef.current + delta) * 10) / 10)
    valueRef.current = next
    onChange(next)
  }
  return (
    <div className="reference">
      <div className="presets">
        {REFERENCE_PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            className={value === preset ? "preset on" : "preset"}
            data-testid={`ref-${preset}`}
            onClick={() => {
              valueRef.current = preset
              onChange(preset)
            }}
          >
            {preset}
          </button>
        ))}
      </div>
      <div className="fine">
        <HoldButton label="−0.1" testId="ref-down" onFire={() => bump(-0.1)} />
        <span className="fine-value">A = {formatReference(value, "fixed")} Hz</span>
        <HoldButton label="+0.1" testId="ref-up" onFire={() => bump(0.1)} />
      </div>
    </div>
  )
}

function HoldButton({ label, onFire, testId }: { label: string; onFire: () => void; testId: string }) {
  const delay = useRef<number | null>(null)
  const repeat = useRef<number | null>(null)
  const stop = () => {
    if (delay.current) window.clearTimeout(delay.current)
    if (repeat.current) window.clearInterval(repeat.current)
    delay.current = null
    repeat.current = null
  }
  return (
    <button
      type="button"
      className="fine-btn"
      data-testid={testId}
      onPointerDown={() => {
        onFire()
        stop()
        delay.current = window.setTimeout(() => {
          repeat.current = window.setInterval(onFire, 70)
        }, 340)
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
    >
      {label}
    </button>
  )
}

export function InstrumentList({
  instruments,
  selectedId,
  onSelect,
}: {
  instruments: Instrument[]
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  if (instruments.length === 0) {
    return <p className="empty">찾는 악기가 없어요. 다른 이름으로 검색해 보세요.</p>
  }
  const groups = FAMILY_ORDER.map((family) => ({
    family,
    items: instruments.filter((item) => item.family === family),
  })).filter((group) => group.items.length > 0)
  return (
    <div className="inst-list">
      {groups.map((group) => (
        <section key={group.family}>
          <h3>{FAMILY_LABEL[group.family]}</h3>
          {group.items.map((item) => {
            const selected = item.id === selectedId
            return (
              <button
                key={item.id}
                type="button"
                data-inst={item.id}
                className={selected ? "inst-row selected" : "inst-row"}
                onClick={() => onSelect(item.id)}
                aria-pressed={selected}
              >
                <span className="inst-copy">
                  <span className="inst-main">{item.nameKo}</span>
                  <span className="inst-sub">
                    {item.nameEn} · {transpositionLabel(item.soundingOffset)}
                  </span>
                  {item.noteKo ? <span className="inst-note">{item.noteKo}</span> : null}
                </span>
                {selected ? (
                  <span className="inst-check">
                    <IconCheck />
                  </span>
                ) : null}
              </button>
            )
          })}
        </section>
      ))}
    </div>
  )
}

export function Gauge({
  cents,
  tolerance,
  status,
  visible,
}: {
  cents: number
  tolerance: number
  status: TunerStatus
  visible: boolean
}) {
  const ticks = []
  for (let value = -50; value <= 50; value += 5) {
    ticks.push(value)
  }
  const clamped = Math.max(-50, Math.min(50, cents))
  const needle = ((clamped + 50) / 100) * 100
  const zoneLeft = ((50 - tolerance) / 100) * 100
  const zoneWidth = ((tolerance * 2) / 100) * 100
  return (
    <div className={`gauge s-${status}`} aria-hidden="true">
      <div className="gauge-rail">
        {ticks.map((value) => (
          <span
            key={value}
            className={value % 25 === 0 ? "tick major" : "tick"}
            style={{ left: `${((value + 50) / 100) * 100}%` }}
          />
        ))}
        <span className="zone" style={{ left: `${zoneLeft}%`, width: `${zoneWidth}%` }} />
        {visible ? <span className="needle" style={{ left: `${needle}%` }} /> : null}
      </div>
      <div className="gauge-scale">
        <span>−50</span>
        <span>+50</span>
      </div>
    </div>
  )
}

export function CentsChart({
  series,
  tolerance,
  endTrend,
  compact = false,
}: {
  series: (number | null)[]
  tolerance: number
  endTrend?: EndTrend
  compact?: boolean
}) {
  const width = 320
  const height = compact ? 36 : 168
  let peak = 12
  for (const value of series) {
    if (value != null) peak = Math.max(peak, Math.abs(value))
  }
  const limit = compact ? 20 : Math.min(40, Math.max(16, Math.ceil(peak / 4) * 4))
  const yOf = (value: number) => {
    const clamped = Math.max(-limit, Math.min(limit, value))
    return height - ((clamped + limit) / (limit * 2)) * height
  }
  const paths: string[] = []
  let path = ""
  series.forEach((value, index) => {
    if (value == null) {
      if (path) paths.push(path)
      path = ""
      return
    }
    const x = series.length <= 1 ? width / 2 : (index / (series.length - 1)) * width
    const command = `${path ? "L" : "M"}${x.toFixed(1)} ${yOf(value).toFixed(1)}`
    path += `${path ? " " : ""}${command}`
  })
  if (path) paths.push(path)
  const bandTop = yOf(tolerance)
  const bandBottom = yOf(-tolerance)
  return (
    <div className={compact ? "spark" : "chart-wrap"}>
      <svg viewBox={`0 0 ${width} ${height}`} className="chart" role="img" aria-label="음정 궤적">
        {!compact ? (
          <rect x="0" y={bandTop} width={width} height={Math.max(1, bandBottom - bandTop)} className="chart-band" />
        ) : null}
        {!compact ? (
          <line x1="0" x2={width} y1={yOf(0)} y2={yOf(0)} className="chart-zero" />
        ) : null}
        {paths.map((d, index) => (
          <path key={index} d={d} className="chart-line" />
        ))}
      </svg>
      {!compact ? (
        <div className="chart-axis">
          <span>+{Math.round(limit / 2)}</span>
          <span>0</span>
          <span>−{Math.round(limit / 2)}</span>
        </div>
      ) : null}
      {!compact && endTrend === "sag" ? <p className="chart-note">끝에서 내려감 ▼</p> : null}
      {!compact && endTrend === "rise" ? <p className="chart-note">끝에서 올라감 ▲</p> : null}
    </div>
  )
}

export function useLongPress(onLong: () => void, ms = 560) {
  const timer = useRef<number | null>(null)
  const fired = useRef(false)
  const clear = () => {
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = null
  }
  return {
    onPointerDown: () => {
      fired.current = false
      clear()
      timer.current = window.setTimeout(() => {
        fired.current = true
        onLong()
      }, ms)
    },
    onPointerUp: clear,
    onPointerCancel: clear,
    onPointerLeave: clear,
    onContextMenu: (event: { preventDefault: () => void }) => event.preventDefault(),
    consume: () => {
      const did = fired.current
      fired.current = false
      return did
    },
  }
}

/** 스트로브 표시: 높으면 무늬가 오른쪽으로, 낮으면 왼쪽으로 흐르고, 맞으면 멈춘다 */
export function Strobe({
  getCents,
  tolerance,
  status,
  visible,
}: {
  getCents: () => number
  tolerance: number
  status: TunerStatus
  visible: boolean
}) {
  const bandRef = useRef<HTMLDivElement | null>(null)
  const live = useRef({ getCents, tolerance, visible })
  live.current = { getCents, tolerance, visible }
  useEffect(() => {
    let frame = 0
    let offset = 0
    let last = performance.now()
    const step = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      const current = live.current
      const speed = current.visible ? strobeSpeed(current.getCents(), current.tolerance) : 0
      offset = (offset + speed * dt) % 48
      const band = bandRef.current
      if (band) {
        band.style.setProperty("--strobe-a", `${offset}px`)
        band.style.setProperty("--strobe-b", `${-offset * 0.5}px`)
      }
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [])
  return (
    <div className={`strobe s-${status}${visible ? "" : " idle"}`} aria-hidden="true">
      <div className="strobe-band" ref={bandRef}>
        <span className="strobe-row a" />
        <span className="strobe-row b" />
      </div>
      <div className="gauge-scale">
        <span>◀ 낮음</span>
        <span>높음 ▶</span>
      </div>
    </div>
  )
}
