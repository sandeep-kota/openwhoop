/**
 * Stress Monitor — 0–3 scale from HRV/RHR/RR deviation from baselines.
 *
 * Source: Shaffer F. & Ginsberg JP (2017) Front Public Health 5:258
 * Source: WHOOP (2024) Feature description WHOOP 5.0 / MG tiers
 */
export function computeStressLevel(
  hrvCurrent: number | null,
  hrvBaseline: number | null,
  rhrCurrent: number | null,
  rhrBaseline: number | null,
  rrCurrent: number | null,
  rrBaseline: number | null,
): number | null {
  if (!hrvBaseline && !rhrBaseline) return null

  const hrvStress = (hrvCurrent != null && hrvBaseline && hrvBaseline > 0)
    ? Math.max(0, (hrvBaseline - hrvCurrent) / hrvBaseline)
    : 0
  const rhrStress = (rhrCurrent != null && rhrBaseline && rhrBaseline > 0)
    ? Math.max(0, (rhrCurrent - rhrBaseline) / rhrBaseline)
    : 0
  const rrStress = (rrCurrent != null && rrBaseline && rrBaseline > 0)
    ? Math.max(0, (rrCurrent - rrBaseline) / rrBaseline)
    : 0

  const raw = (0.5 * hrvStress + 0.3 * rhrStress + 0.2 * rrStress) * 10
  return Math.round(Math.min(raw, 3.0) * 10) / 10
}

/**
 * Skin temp delta from 14-day rolling baseline.
 *
 * Source: Smarr B et al. (2020) Sci Reports 10:21640
 */
export function computeTempDelta(tonightTemp: number, rolling14d: number[]): number | null {
  if (!rolling14d.length || tonightTemp == null) return null
  const baseline = rolling14d.reduce((a, b) => a + b, 0) / rolling14d.length
  return Math.round((tonightTemp - baseline) * 100) / 100
}

/**
 * SpO₂ summary during sleep.
 *
 * Source: Berry RB et al. (2012) J Clin Sleep Med 8(5):597-619
 */
import type { HKSample, SpO2Summary } from '@/types'

export function computeSpO2(spo2Samples: HKSample[], sleepStart: Date, sleepEnd: Date): SpO2Summary | null {
  const sleep = spo2Samples.filter(s => s.startDate >= sleepStart && s.startDate <= sleepEnd)
  if (!sleep.length) return null

  const vals = sleep.map(s => s.value)
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length * 100
  const low = Math.min(...vals) * 100
  const below90 = vals.filter(v => v < 0.9).length

  return { avgPct: Math.round(avg * 10) / 10, lowPct: Math.round(low * 10) / 10, below90Events: below90 }
}
