import { useMemo, useState } from "react"
import { searchInstruments } from "../lib/instruments"
import type { FamilyId } from "../lib/instruments"
import { InstrumentList, ReferencePicker } from "./widgets"

export function Onboarding({
  initialReference,
  onStart,
}: {
  initialReference: number
  onStart: (instrumentId: string, referenceHz: number) => void
}) {
  const [instrumentId, setInstrumentId] = useState<string | null>(null)
  const [referenceHz, setReferenceHz] = useState(initialReference)
  const [query, setQuery] = useState("")
  const [family, setFamily] = useState<FamilyId | "all">("all")
  const instruments = useMemo(() => searchInstruments(query, family), [query, family])
  return (
    <div className="onboard" data-testid="onboarding">
      <header className="onboard-head">
        <div className="brand">
          <img src={`${import.meta.env.BASE_URL}img/sood-192.jpg`} alt="수트와후드 대표 이미지" width="60" height="60" />
          <div className="wm" aria-label="수트와후드">수트와후드</div>
        </div>
        <p className="kicker">수드 밴드튠 Lite · SOOD BandTune Lite</p>
        <h1>어떤 악기를 부세요?</h1>
        <p className="hint">언제든 설정에서 바꿀 수 있어요.</p>
        <label className="search">
          <span className="sr-only">악기 검색</span>
          <input
            value={query}
            data-testid="instrument-search"
            placeholder="악기 검색 (클라리넷, horn, 튜바)"
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <div className="families" role="tablist">
          {(
            [
              ["all", "전체"],
              ["woodwind", "목관"],
              ["brass", "금관"],
              ["other", "현·타악"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={family === id ? "family on" : "family"}
              onClick={() => setFamily(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </header>
      <div className="onboard-scroll">
        <InstrumentList instruments={instruments} selectedId={instrumentId} onSelect={setInstrumentId} />
      </div>
      <footer className="onboard-foot">
        <h2>기준음 A</h2>
        <ReferencePicker value={referenceHz} onChange={setReferenceHz} />
        <button
          type="button"
          className="primary"
          data-testid="start"
          disabled={!instrumentId}
          onClick={() => instrumentId && onStart(instrumentId, referenceHz)}
        >
          시작하기
        </button>
        {!instrumentId ? <p className="hint">악기를 고르면 시작할 수 있어요.</p> : null}
        <p className="legal">수드 밴드튠 Lite는 마이크를 음정 계산에만 쓰고, 소리는 저장하지 않아요.</p>
        <p className="site-foot">© 수트와후드 · SOOD</p>
      </footer>
    </div>
  )
}
