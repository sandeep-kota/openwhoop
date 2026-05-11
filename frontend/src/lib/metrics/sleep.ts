/**
 * Sleep metrics — performance, stages, debt, efficiency, consistency, SRI.
 *
 * Source: WHOOP (2024) "WHOOP Sleep Accuracy"
 * Source: US Patent 12,318,226 — "Determining sleep need from physiological measurements"
 * Source: Van Dongen HP et al. (2003) Sleep 26(2):117-126 — sleep debt
 * Source: Phillips AJ et al. (2021) npj Digital Medicine 4:52 — SRI
 * Source: Morin CM et al. (1993) Am J Psychiatry — sleep efficiency
 */
import type { SleepSample, SleepMetrics } from '@/types'
import { mean, stdev, clip } from './utils'

export function computeSleepMetrics(
  stages: SleepSample[],
  accumulatedDebtMin: number,
  yesterdayStrain: number | null,
  napMinutes = 0,
  baselineHours?: number,
): SleepMetrics | null {
  if (!stages.length) return null

  const sleep = stages.filter(s => s.stage !== 'InBed' && s.stage !== 'Awake')
  if (!sleep.length) return null

  const sleepStart = stages[0].startDate
  const sleepEnd = stages[stages.length - 1].endDate
  const timeInBed = (sleepEnd.getTime() - sleepStart.getTime()) / 60000

  let deepMin = 0, remMin = 0, lightMin = 0, awakeMin = 0
  for (const s of stages) {
    const dur = (s.endDate.getTime() - s.startDate.getTime()) / 60000
    if (s.stage === 'Deep') deepMin += dur
    else if (s.stage === 'REM') remMin += dur
    else if (s.stage === 'Core') lightMin += dur
    else if (s.stage === 'Awake') awakeMin += dur
  }

  const totalSleep = deepMin + remMin + lightMin
  if (totalSleep === 0) return null

  const restorativePct = (deepMin + remMin) / totalSleep * 100
  const efficiency = clip(totalSleep / timeInBed * 100, 0, 100)

  // Sleep needed (WHOOP patent formula)
  const baseline = baselineHours ?? 7.5
  const strainDebt = Math.max(0, ((yesterdayStrain ?? 8) - 8) * 5.0)
  const debtCapped = Math.min(accumulatedDebtMin, 300)
  const debtTonight = debtCapped * 0.3
  const needed = Math.max(300, baseline * 60 + strainDebt + debtTonight - napMinutes)

  const performance = clip(totalSleep / needed * 100, 0, 150)
  const debt = Math.max(0, accumulatedDebtMin + (needed - totalSleep))

  return {
    totalMinutes: Math.round(totalSleep),
    deepMinutes: Math.round(deepMin),
    remMinutes: Math.round(remMin),
    lightMinutes: Math.round(lightMin),
    awakeMinutes: Math.round(awakeMin),
    restorativePct: Math.round(restorativePct),
    efficiency: Math.round(efficiency),
    consistency: 100, // computed across days — see computeSleepConsistency
    debt: Math.round(debt),
    needed: Math.round(needed),
    performance: Math.round(performance),
    sleepStart,
    sleepEnd,
    stages,
  }
}

export function computeSleepConsistency(onsetTimes: Date[]): number {
  if (onsetTimes.length < 2) return 100
  const minutes = onsetTimes.map(d => d.getHours() * 60 + d.getMinutes())
  const sd = stdev(minutes)
  return Math.round(clip(100 - sd / 1.2, 0, 100))
}

/** Sleep Regularity Index — Phillips et al. (2021) npj Digital Medicine 4:52 */
export function computeSRI(stages: SleepSample[][], windowDays = 14): number {
  if (stages.length < 2) return 0
  const recent = stages.slice(-windowDays)
  // Build per-minute sleep status for each night, compare consecutive nights
  let concordance = 0, total = 0
  for (let i = 1; i < recent.length; i++) {
    const a = sleepMinuteSet(recent[i - 1])
    const b = sleepMinuteSet(recent[i])
    const allMinutes = new Set([...a, ...b])
    for (const m of allMinutes) {
      if (a.has(m) === b.has(m)) concordance++
      total++
    }
  }
  return total ? Math.round(concordance / total * 100) : 0
}

function sleepMinuteSet(stages: SleepSample[]): Set<number> {
  const set = new Set<number>()
  for (const s of stages) {
    if (s.stage === 'Awake' || s.stage === 'InBed') continue
    const startMin = Math.floor(s.startDate.getTime() / 60000)
    const endMin = Math.floor(s.endDate.getTime() / 60000)
    for (let m = startMin; m < endMin; m++) set.add(m)
  }
  return set
}

export function computeBaselineSleep(totalMinutesHistory: number[]): number {
  if (!totalMinutesHistory.length) return 7.5 * 60
  const sorted = [...totalMinutesHistory].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 !== 0 ? sorted[mid] / 60 : (sorted[mid - 1] + sorted[mid]) / 2 / 60
}
