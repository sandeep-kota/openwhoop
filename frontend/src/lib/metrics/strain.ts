/**
 * Strain — logarithmic 0–21 scale, Edwards TRIMP zone weighting, personalized HRmax.
 *
 * Source: WHOOP (2024) "WHOOP Strain Explained"
 * Source: Edwards S. (1993) The Heart Rate Monitor Book — zone weighting
 * Source: Banister EW (1991) — original TRIMP
 * Source: Tanaka H. et al. (2001) JACC 37(1):153-156 — HRmax formula
 */
import type { HKSample, ZoneMinutes } from '@/types'
import { clip, tanaka } from './utils'

const ZONE_WEIGHTS = [0, 1.0, 2.0, 3.0, 4.5, 6.0] as const

function getZone(hrPct: number): 0 | 1 | 2 | 3 | 4 | 5 {
  if (hrPct >= 0.9) return 5
  if (hrPct >= 0.8) return 4
  if (hrPct >= 0.7) return 3
  if (hrPct >= 0.6) return 2
  if (hrPct >= 0.5) return 1
  return 0
}

export function computeStrain(
  hrSamples: HKSample[],
  rhr: number,
  age: number,
  customMaxHR?: number,
): { strain: number; zoneMinutes: ZoneMinutes } {
  const hmax = customMaxHR ?? tanaka(age)
  const hrr = hmax - rhr

  const zoneMins: ZoneMinutes = { z1: 0, z2: 0, z3: 0, z4: 0, z5: 0 }
  let weightedMins = 0

  for (let i = 0; i < hrSamples.length; i++) {
    const bpm = hrSamples[i].value
    // Duration: time until next sample (or 60s default)
    const next = hrSamples[i + 1]
    const durationMs = next
      ? Math.min(next.startDate.getTime() - hrSamples[i].startDate.getTime(), 120000)
      : 60000
    const durationMin = durationMs / 60000

    const hrPct = Math.max(0, (bpm - rhr) / hrr)
    const zone = getZone(hrPct)
    if (zone === 0) continue

    weightedMins += durationMin * ZONE_WEIGHTS[zone]
    const key = `z${zone}` as keyof ZoneMinutes
    zoneMins[key] += durationMin
  }

  // Logarithmic scale: 60 weighted min ≈ strain 10; marathon ≈ 20
  const strain = clip(21 * Math.log(1 + weightedMins / 60) / Math.log(9), 0, 21)
  return { strain: Math.round(strain * 10) / 10, zoneMinutes: zoneMins }
}

export function strainZone(s: number): 'light' | 'moderate' | 'high' | 'all-out' {
  if (s >= 18) return 'all-out'
  if (s >= 14) return 'high'
  if (s >= 10) return 'moderate'
  return 'light'
}
