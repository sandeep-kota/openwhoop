/**
 * VO₂ Max — Apple Watch value preferred; passive fallback via Uth et al. (2004).
 *
 * Source: Uth N. et al. (2004) Eur J Appl Physiol 91(1):111-115
 * Source: Tanaka H. et al. (2001) JACC 37(1):153-156
 * Source: Daniels J. (2005) Daniels' Running Formula, 2nd ed.
 */
import type { HKSample } from '@/types'
import { tanaka } from './utils'

export function getVO2Max(vo2Samples: HKSample[]): number | null {
  if (!vo2Samples.length) return null
  return vo2Samples[vo2Samples.length - 1].value
}

export function estimateVO2MaxPassive(rhrBpm: number, hrvSdnn: number, age: number): number {
  const hmax = tanaka(age)
  // Uth et al. (2004): VO2max ≈ 15 × (HRmax / HRrest)
  const vo2 = 15.0 * (hmax / rhrBpm)
  // HRV correction: each 10ms SDNN above 40 → +1 mL/kg/min
  const hrvCorr = Math.max(0, (hrvSdnn - 40) / 10)
  return Math.round((vo2 + hrvCorr) * 10) / 10
}

export function estimateVO2MaxActive(avgSpeedMps: number, avgHR: number, maxHR: number): number {
  // Daniels VDOT method + Firstbeat-style HR fraction
  const speedMpm = avgSpeedMps * 60
  const vo2AtPace = 0.000104 * speedMpm ** 2 + 0.182258 * speedMpm - 4.6
  const hrFraction = avgHR / maxHR
  return Math.round(Math.max(0, vo2AtPace / hrFraction) * 10) / 10
}

export function vo2MaxCategory(vo2: number, age: number, sex: 'male' | 'female'): string {
  type Table = [number, string][]
  const maleTables: Record<string, Table> = {
    young:  [[38, 'Poor'], [43, 'Fair'], [50, 'Good'], [56, 'Excellent'], [Infinity, 'Superior']],
    middle: [[34, 'Poor'], [39, 'Fair'], [46, 'Good'], [52, 'Excellent'], [Infinity, 'Superior']],
    older:  [[30, 'Poor'], [35, 'Fair'], [42, 'Good'], [48, 'Excellent'], [Infinity, 'Superior']],
  }
  const femaleTables: Record<string, Table> = {
    young:  [[31, 'Poor'], [36, 'Fair'], [42, 'Good'], [49, 'Excellent'], [Infinity, 'Superior']],
    middle: [[27, 'Poor'], [32, 'Fair'], [38, 'Good'], [44, 'Excellent'], [Infinity, 'Superior']],
    older:  [[23, 'Poor'], [28, 'Fair'], [34, 'Good'], [40, 'Excellent'], [Infinity, 'Superior']],
  }
  const ageGroup = age < 40 ? 'young' : age < 60 ? 'middle' : 'older'
  const table = sex === 'male' ? maleTables[ageGroup] : femaleTables[ageGroup]
  for (const [threshold, label] of table) if (vo2 < threshold) return label
  return 'Superior'
}
