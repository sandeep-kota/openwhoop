/**
 * HRV — Apple Watch SDNN, approximating WHOOP's ln(RMSSD) from last SWS epoch.
 *
 * Source: Bellenger et al. (2021) PMC8160717
 * Source: US Patent 9,750,415 — "Heart rate variability with sleep detection"
 * Source: Task Force ESC (1996) Circulation 93(5):1043–1065
 */
import type { HKSample, SleepSample } from '@/types'
import { mean, stdev, rolling } from './utils'

const WINDOW_MS = 15 * 60 * 1000 // ±15 min around last SWS epoch

export function computeDailyHRV(
  hrvSamples: HKSample[],
  sleepStages: SleepSample[],
): number | null {
  if (!hrvSamples.length) return null

  // Find last deep-sleep (SWS/N3) epoch before waking
  const deepEpochs = sleepStages.filter(s => s.stage === 'Deep')
  if (!deepEpochs.length) {
    // Fallback: mean of all overnight HRV samples
    return mean(hrvSamples.map(s => s.value))
  }

  const lastDeep = deepEpochs[deepEpochs.length - 1]
  const centerMs = lastDeep.endDate.getTime()

  // Collect HRV samples within ±15 min of last SWS epoch
  const window = hrvSamples.filter(s => Math.abs(s.startDate.getTime() - centerMs) <= WINDOW_MS)
  if (!window.length) return mean(hrvSamples.map(s => s.value))

  return mean(window.map(s => s.value))
}

export function computeHRVBaseline(
  dailyHRVs: (number | null)[],
  idx: number,
  window = 28,
): { baseline: number | null; sd: number | null; zScore: number | null } {
  const slice = rolling(dailyHRVs, window, idx)
    .filter((v): v is number => v !== null)

  if (slice.length < 3) return { baseline: null, sd: null, zScore: null }

  const baseline = mean(slice)
  const sd = stdev(slice)
  const today = dailyHRVs[idx]
  if (today == null || sd === 0) return { baseline, sd, zScore: null }

  return { baseline, sd, zScore: (today - baseline) / sd }
}

/** Log-transform to match WHOOP's display unit */
export const hrvDisplay = (sdnn: number) => Math.log(sdnn)
