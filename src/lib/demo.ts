export type DemoDrift = "stable" | "wobble" | "sag" | "rise"

/** Cents added to the target for the synthetic test tone. */
export function demoOffsetCents(
  drift: DemoDrift,
  baseCents: number,
  tSec: number,
  windowSec: number,
): number {
  if (drift === "stable") return baseCents
  if (drift === "wobble") return baseCents + 6.5 * Math.sin(2 * Math.PI * 1.15 * tSec)
  const span = Math.max(2.5, windowSec)
  const x = Math.min(1, Math.max(0, tSec / span))
  if (drift === "sag") {
    const wave = 1.6 * Math.sin(2 * Math.PI * x * 2.5)
    const fall = x < 0.68 ? 0 : ((x - 0.68) / 0.32) ** 1.15 * 13
    return baseCents + wave - fall
  }
  const rise = x < 0.6 ? 0 : ((x - 0.6) / 0.4) * 12
  return baseCents + rise
}

export class DemoVoice {
  private phase = 0

  fill(out: Float32Array, sampleRate: number, frequency: number): void {
    const step = (2 * Math.PI * frequency) / sampleRate
    let phase = this.phase
    for (let i = 0; i < out.length; i++) {
      const sample = Math.sin(phase) + 0.16 * Math.sin(2 * phase)
      out[i] = sample * 0.42
      phase += step
    }
    this.phase = phase % (2 * Math.PI)
  }

  reset(): void {
    this.phase = 0
  }
}
