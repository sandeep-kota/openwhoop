/**
 * WHOOP Age & Healthspan — 9 contributors, hazard-ratio → years delta.
 *
 * Source: WHOOP Healthspan White Paper (2025)
 * Source: WHOOP Podcast #323 (May 2025), Emily Capodilupo
 * Source: Gadgets & Wearables (2025) "Is there real science behind WHOOP Healthspan?"
 *
 * Hazard ratios per meta-analysis:
 * - Steps:    Paluch AE et al. (2022) Lancet Public Health
 * - Sleep:    Yin J et al. (2017) BMJ Open
 * - Moderate: WHO Guidelines (2020) Bull WHO
 * - VO2Max:   Kokkinos P et al. (2022) Circulation
 * - RHR:      Zhang D et al. (2016) CMAJ
 * - LBM:      Batsis JA (2017) Mayo Clin Proc
 * - Strength: Momma H et al. (2022) Br J Sports Med
 */
import type { HealthspanContributors, HealthspanResult } from '@/types'

function hrSteps(steps: number, age: number): number {
  const threshold = age >= 60 ? 5600 : 8000
  if (steps >= threshold) return 0.65
  const deficit = (threshold - steps) / threshold
  return Math.min(1.0 + deficit * 0.7, 2.0)
}

function hrSleepDuration(hours: number): number {
  if (hours >= 7 && hours <= 9) return 1.0
  if (hours < 7) return 1.0 + (7 - hours) * 0.12
  return 1.0 + (hours - 9) * 0.05
}

function hrSleepConsistency(consistency: number): number {
  if (consistency >= 85) return 0.9
  return 1.0 + (85 - consistency) / 100
}

function hrModerateMinutes(minPerWeek: number): number {
  return minPerWeek >= 150 ? 0.65 : 1.0 + (150 - minPerWeek) / 150 * 0.5
}

function hrVigorousMinutes(minPerWeek: number): number {
  return minPerWeek >= 75 ? 0.65 : 1.0 + (75 - minPerWeek) / 75 * 0.5
}

function hrStrength(sessionsPerWeek: number): number {
  return sessionsPerWeek >= 2 ? 0.85 : 1.0 + (2 - sessionsPerWeek) * 0.075
}

function hrVO2Max(vo2: number, age: number, sex: 'male' | 'female'): number {
  const optimal = sex === 'male'
    ? (age < 40 ? 51 : age < 60 ? 46 : 40)
    : (age < 40 ? 43 : age < 60 ? 38 : 32)
  if (vo2 >= optimal) return 0.85
  const deficitMets = (optimal - vo2) / 3.5
  return Math.min(1.0 + deficitMets * (1 - 0.85), 2.5)
}

function hrRHR(rhr: number): number {
  if (rhr < 60) return 0.85
  return 1.0 + (rhr - 60) / 10 * 0.09
}

function hrLBM(lbmPct: number, sex: 'male' | 'female'): number {
  const threshold = sex === 'male' ? 80 : 67
  if (lbmPct >= threshold) return 1.0
  return Math.min(1.0 + (threshold - lbmPct) / threshold * 1.09, 2.09)
}

function deltaYears(hr: number): number {
  // 10% excess mortality = +1 year
  return Math.log(hr) / Math.log(1.1)
}

export function computeHealthspan(
  contributors: HealthspanContributors,
  chronologicalAge: number,
  sex: 'male' | 'female',
  prevAge?: number,
  weeksSincePrev = 1,
): HealthspanResult {
  const hrs: Record<keyof HealthspanContributors, number> = {
    sleepDuration:    hrSleepDuration(contributors.sleepDuration),
    sleepConsistency: hrSleepConsistency(contributors.sleepConsistency),
    dailySteps:       hrSteps(contributors.dailySteps, chronologicalAge),
    moderateMinutes:  hrModerateMinutes(contributors.moderateMinutes),
    vigorousMinutes:  hrVigorousMinutes(contributors.vigorousMinutes),
    strengthSessions: hrStrength(contributors.strengthSessions),
    vo2Max:           hrVO2Max(contributors.vo2Max, chronologicalAge, sex),
    rhr:              hrRHR(contributors.rhr),
    leanBodyMassPct:  hrLBM(contributors.leanBodyMassPct, sex),
  }

  const deltas = Object.values(hrs).map(deltaYears)

  // Approximate pairwise de-correlation: VO2Max ↔ RHR overlap correction
  const overlapCorrection = -0.3 * Math.min(Math.abs(deltaYears(hrs.vo2Max)), Math.abs(deltaYears(hrs.rhr)))

  const whoopAge = Math.round((chronologicalAge + deltas.reduce((a, b) => a + b, 0) + overlapCorrection) * 10) / 10
  const ageDelta = Math.round((whoopAge - chronologicalAge) * 10) / 10

  const prevAgeVal = prevAge ?? chronologicalAge
  const chronologicalElapsed = weeksSincePrev / 52
  const whoopElapsed = (whoopAge - prevAgeVal)
  const paceOfAging = chronologicalElapsed > 0
    ? Math.round(whoopElapsed / chronologicalElapsed * 10) / 10
    : 1.0

  return {
    whoopAge,
    chronologicalAge,
    ageDelta,
    paceOfAging,
    contributors: Object.fromEntries(
      Object.entries(hrs).map(([k, hr]) => [k, Math.round(deltaYears(hr) * 10) / 10])
    ) as Record<keyof HealthspanContributors, number>,
  }
}
