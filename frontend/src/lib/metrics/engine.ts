import type { PhysiologicalDay, DayMetrics, UserProfile, HKSample } from '@/types'
import { computeDailyHRV, computeHRVBaseline, hrvDisplay } from './hrv'
import { computeRHR } from './rhr'
import { computeRecovery, recoveryZone } from './recovery'
import { computeStrain, strainZone } from './strain'
import { computeSleepMetrics, computeSleepConsistency, computeBaselineSleep } from './sleep'
import { computeStressLevel, computeTempDelta, computeSpO2 } from './stress'
import { mean, rolling } from './utils'

export function computeAllMetrics(days: PhysiologicalDay[], profile: UserProfile): DayMetrics[] {
  const dailyHRVs: (number | null)[] = []
  const dailyRHRs: (number | null)[] = []
  const dailyRRs: (number | null)[] = []
  const dailyStrains: (number | null)[] = []
  const sleepOnsets: Date[] = []
  const sleepTotalMins: number[] = []
  let accDebt = 0

  return days.map((day, idx) => {
    // ── HRV ─────────────────────────────────────────────────
    const hrv = computeDailyHRV(day.hrvSamples, day.sleepStages)
    dailyHRVs.push(hrv)
    const { baseline: hrvBaseline, sd: hrvSD, zScore: hrvZ } = computeHRVBaseline(dailyHRVs, idx)

    // ── RHR ─────────────────────────────────────────────────
    const rhr = computeRHR(
      // Use sleep HR from the preceding sleep period
      day.heartRateSamples.length
        ? day.heartRateSamples
        : [],
      day.sleepStages,
    )
    dailyRHRs.push(rhr)

    // RHR delta vs 28-day baseline
    const rhrSlice = rolling(dailyRHRs, 28, idx).filter((v): v is number => v !== null)
    const rhrBaseline = rhrSlice.length ? mean(rhrSlice) : null
    const rhrDeltaPct = (rhr != null && rhrBaseline)
      ? (rhr - rhrBaseline) / rhrBaseline * 100
      : null

    // ── Respiratory Rate ─────────────────────────────────────
    const rr = day.rrSamples.length
      ? mean(day.rrSamples.map(s => s.value))
      : null
    dailyRRs.push(rr)
    const rrSlice = rolling(dailyRRs, 28, idx).filter((v): v is number => v !== null)
    const rrBaseline = rrSlice.length ? mean(rrSlice) : null
    const rrDeltaPct = (rr != null && rrBaseline)
      ? (rr - rrBaseline) / rrBaseline * 100
      : null

    // ── Sleep ────────────────────────────────────────────────
    const baselineSleepHours = sleepTotalMins.length
      ? computeBaselineSleep(sleepTotalMins.slice(-28))
      : undefined
    const yesterdayStrain = dailyStrains[idx - 1] ?? null
    const sleepMetrics = computeSleepMetrics(
      day.sleepStages, accDebt, yesterdayStrain,
      0, baselineSleepHours,
    )
    if (sleepMetrics) {
      accDebt = sleepMetrics.debt
      sleepTotalMins.push(sleepMetrics.totalMinutes)
      sleepOnsets.push(sleepMetrics.sleepStart)
      // Inject consistency from rolling 7-day onset SD
      if (sleepOnsets.length > 1) {
        sleepMetrics.consistency = computeSleepConsistency(sleepOnsets.slice(-7))
      }
    }

    // ── Strain ───────────────────────────────────────────────
    const allDayHR: HKSample[] = [
      ...day.heartRateSamples,
      ...day.workouts.flatMap(w => w.heartRateSamples),
    ].sort((a, b) => a.startDate.getTime() - b.startDate.getTime())

    const { strain, zoneMinutes } = computeStrain(
      allDayHR, rhr ?? 55, profile.age, profile.maxHR,
    )
    dailyStrains.push(strain)

    // ── SpO₂ ─────────────────────────────────────────────────
    const spo2 = sleepMetrics
      ? computeSpO2(day.spo2Samples, sleepMetrics.sleepStart, sleepMetrics.sleepEnd)
      : null

    // ── Skin Temp ────────────────────────────────────────────
    const tempTonight = day.tempSamples.length
      ? mean(day.tempSamples.map(s => s.value))
      : null
    const tempHistory = days.slice(Math.max(0, idx - 14), idx)
      .map(d => d.tempSamples.length ? mean(d.tempSamples.map(s => s.value)) : null)
      .filter((v): v is number => v !== null)
    const skinTempDelta = tempTonight != null ? computeTempDelta(tempTonight, tempHistory) : null

    // ── VO₂ Max ──────────────────────────────────────────────
    const vo2Sample = day.workouts.length
      ? null // will use Apple Watch value loaded separately
      : null

    // ── Recovery ────────────────────────────────────────────
    const recovery = computeRecovery(
      hrvZ, rhrDeltaPct,
      sleepMetrics?.performance ?? null,
      rrDeltaPct, spo2?.avgPct, skinTempDelta,
    )

    // ── Stress ──────────────────────────────────────────────
    const rhrBaselineVal = rhrSlice.length ? mean(rhrSlice) : null
    const rrBaselineVal = rrSlice.length ? mean(rrSlice) : null
    const stressLevel = computeStressLevel(hrv, hrvBaseline, rhr, rhrBaselineVal, rr, rrBaselineVal)

    return {
      date: day.date,
      hrv,
      hrvBaseline,
      hrvSD,
      hrvZScore: hrvZ,
      hrvDisplay: hrv != null ? hrvDisplay(hrv) : null,
      rhr,
      respiratoryRate: rr,
      recovery,
      recoveryZone: recovery != null ? recoveryZone(recovery) : null,
      strain,
      strainZone: strainZone(strain),
      zoneMinutes,
      sleep: sleepMetrics,
      spo2,
      skinTempDelta,
      vo2Max: vo2Sample,
      stressLevel,
    }
  })
}
