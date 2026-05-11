/**
 * ATL / CTL / TSB — Banister TRIMP performance management chart.
 *
 * Source: Morton RH et al. (1990) J Appl Physiol 69(3):1171-7
 * Source: Banister EW (1991) Physiological testing of elite athletes
 */
import type { TrainingLoad } from '@/types'

const TAU_CTL = 42 // chronic fitness time constant (days)
const TAU_ATL = 7  // acute fatigue time constant (days)

export function computeTrainingLoad(strainHistory: { date: string; strain: number }[]): TrainingLoad[] {
  if (!strainHistory.length) return []

  const result: TrainingLoad[] = []
  let ctl = 0
  let atl = 0

  const kCtl = Math.exp(-1 / TAU_CTL)
  const kAtl = Math.exp(-1 / TAU_ATL)

  for (const { date, strain } of strainHistory) {
    ctl = ctl * kCtl + strain * (1 - kCtl)
    atl = atl * kAtl + strain * (1 - kAtl)
    result.push({
      date,
      ctl: Math.round(ctl * 100) / 100,
      atl: Math.round(atl * 100) / 100,
      tsb: Math.round((ctl - atl) * 100) / 100,
    })
  }

  return result
}
