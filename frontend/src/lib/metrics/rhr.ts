/**
 * RHR — weighted 5-min rolling average during sleep, SWS double-weighted.
 *
 * Source: Sleep Foundation WHOOP review (2023)
 * Source: Buchheit (2014) Front Physiology 5:73
 */
import type { HKSample, SleepSample } from '@/types'
import { mean } from './utils'

function dominantStage(windowStart: Date, windowEnd: Date, stages: SleepSample[]): string {
  const overlap = stages.map(s => {
    const lo = Math.max(s.startDate.getTime(), windowStart.getTime())
    const hi = Math.min(s.endDate.getTime(), windowEnd.getTime())
    return hi > lo ? { stage: s.stage, dur: hi - lo } : null
  }).filter(Boolean) as { stage: string; dur: number }[]

  if (!overlap.length) return 'Unknown'
  return overlap.sort((a, b) => b.dur - a.dur)[0].stage
}

export function computeRHR(hrSamples: HKSample[], sleepStages: SleepSample[]): number | null {
  if (!hrSamples.length || !sleepStages.length) return null

  const sleepPeriods = sleepStages.filter(s => s.stage !== 'Awake' && s.stage !== 'InBed')
  if (!sleepPeriods.length) return null

  const sleepStart = sleepPeriods[0].startDate
  const sleepEnd = sleepPeriods[sleepPeriods.length - 1].endDate

  // 5-minute windows, 1-minute step, restricted to sleep
  const windowMs = 5 * 60000
  const stepMs = 60000

  const inSleep = hrSamples.filter(s => s.startDate >= sleepStart && s.startDate <= sleepEnd)
  if (!inSleep.length) return null

  const weighted: { val: number; weight: number }[] = []

  for (let t = sleepStart.getTime(); t <= sleepEnd.getTime() - windowMs; t += stepMs) {
    const wStart = new Date(t)
    const wEnd = new Date(t + windowMs)
    const window = inSleep.filter(s => s.startDate >= wStart && s.startDate <= wEnd)
    if (!window.length) continue

    const stage = dominantStage(wStart, wEnd, sleepStages)
    const weight = stage === 'Deep' ? 2.0 : 1.0
    weighted.push({ val: mean(window.map(s => s.value)), weight })
  }

  if (!weighted.length) return null

  const totalWeight = weighted.reduce((a, b) => a + b.weight, 0)
  return Math.round(weighted.reduce((a, b) => a + b.val * b.weight, 0) / totalWeight * 10) / 10
}
