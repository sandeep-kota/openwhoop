/**
 * Recovery Score — weighted composite of HRV z-score, RHR delta, sleep performance, RR delta.
 *
 * Source: WHOOP Developer Docs (developer.whoop.com/docs/whoop-101)
 * Source: Capodilupo et al. WHOOP (2020) — recovery score composition
 * Source: Flatt et al. (2017) J Sports Sci 35(4):430–5
 * Source: US Patent 9,750,415
 */
import { clip, sigmoid } from './utils'

export function computeRecovery(
  hrvZ: number | null,
  rhrDeltaPct: number | null,
  sleepPerfPct: number | null,
  rrDeltaPct: number | null,
  spo2Pct?: number | null,
  skinTempDelta?: number | null,
): number | null {
  // Need at least HRV or sleep data
  const hasData = hrvZ != null || sleepPerfPct != null
  if (!hasData) return null

  // HRV component — sigmoid mapping: z=-2→10, z=0→50, z=+2→90 (~40% weight)
  const hrvComponent = hrvZ != null
    ? clip(sigmoid(hrvZ, 2.0) * 90 + 5, 5, 95)
    : 50

  // RHR component — 1% increase → −4 pts (~25% weight)
  const rhrComponent = rhrDeltaPct != null
    ? clip(50 - rhrDeltaPct * 4.0, 5, 95)
    : 50

  // Sleep performance component — linear (~25% weight)
  const sleepComponent = sleepPerfPct != null
    ? clip(sleepPerfPct * 0.8, 5, 95)
    : 50

  // Respiratory rate component — elevated RR hurts recovery (~10% weight)
  const rrComponent = rrDeltaPct != null
    ? clip(50 - rrDeltaPct * 3.0, 5, 95)
    : 50

  let base = 0.40 * hrvComponent + 0.25 * rhrComponent + 0.25 * sleepComponent + 0.10 * rrComponent

  // Optional modifiers
  let modifier = 0
  if (spo2Pct != null && spo2Pct < 95) modifier -= (95 - spo2Pct) * 3.0
  if (skinTempDelta != null) {
    if (skinTempDelta > 0.5) modifier -= (skinTempDelta - 0.5) * 10.0
    else if (skinTempDelta < -0.5) modifier += 5.0
  }

  return Math.round(clip(base + modifier, 1, 100))
}

export function recoveryZone(score: number): 'green' | 'yellow' | 'red' {
  if (score >= 67) return 'green'
  if (score >= 34) return 'yellow'
  return 'red'
}
