/**
 * Server-side metric computation — mirrors frontend engine but operates on
 * SQLite rows. Runs after every HAE ingest for affected dates.
 */
import {
  getAllSamples, getAllSleep, getWorkoutsInRange,
  saveDailyMetrics, getSamplesInRange, getSleepInRange,
} from '../db/queries.js'
import type { RawSample, SleepRecord } from '../types.js'

// ── Math helpers ──────────────────────────────────────────────────────────────

const clip = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const mean = (arr: number[]) => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0
const stdev = (arr: number[]) => {
  if (arr.length < 2) return 0
  const m = mean(arr)
  return Math.sqrt(arr.reduce((a, b) => a + (b - m) ** 2, 0) / (arr.length - 1))
}
const tanaka = (age: number) => 208 - 0.7 * age
const sigmoid = (x: number, k = 2.0) => 1 / (1 + Math.exp(-k * x))

// ── Physiological day boundary ─────────────────────────────────────────────────

interface DayWindow {
  date: string
  sleepStart: string
  sleepEnd: string
  wakeTime: string
  dayStart: string
  dayEnd: string
  sleepStages: SleepRecord[]
}

function findSleepBlocks(sleepRows: SleepRecord[]): DayWindow[] {
  if (!sleepRows.length) return []

  // Identify morning wake boundaries (end of last sleep stage between 04:00–14:00)
  const wakeEvents: string[] = []
  const sorted = [...sleepRows].sort((a, b) => a.start_date.localeCompare(b.start_date))

  for (const s of sorted) {
    if (s.stage === 'Awake' || s.stage === 'InBed') continue
    const end = new Date(s.end_date)
    const h = end.getUTCHours()
    if (h >= 4 && h <= 14) wakeEvents.push(s.end_date)
  }

  if (!wakeEvents.length) return []

  // Deduplicate wakes within 2 h
  const unique: string[] = [wakeEvents[0]]
  for (let i = 1; i < wakeEvents.length; i++) {
    const gap = new Date(wakeEvents[i]).getTime() - new Date(unique[unique.length - 1]).getTime()
    if (gap > 2 * 3600000) unique.push(wakeEvents[i])
  }

  return unique.map((wakeTime, i) => {
    const prevWake = i === 0
      ? new Date(new Date(wakeTime).getTime() - 24 * 3600000).toISOString()
      : unique[i - 1]
    const nextWake = unique[i + 1] ?? new Date().toISOString()

    // Sleep block in [prevWake, wakeTime]
    const block = sorted.filter(s =>
      s.stage !== 'InBed' && s.stage !== 'Awake' &&
      s.start_date >= prevWake && s.start_date <= wakeTime
    )
    const sleepStart = block[0]?.start_date ?? prevWake
    const sleepEnd = block[block.length - 1]?.end_date ?? wakeTime

    return {
      date: wakeTime.slice(0, 10),
      sleepStart,
      sleepEnd,
      wakeTime,
      dayStart: wakeTime,
      dayEnd: nextWake,
      sleepStages: block,
    }
  })
}

// ── HRV ──────────────────────────────────────────────────────────────────────

function computeHRV(hrvRows: RawSample[], sleepStages: SleepRecord[]): number | null {
  if (!hrvRows.length) return null
  const deepEpochs = sleepStages.filter(s => s.stage === 'Deep')
  if (!deepEpochs.length) return mean(hrvRows.map(s => s.value))

  const lastDeep = deepEpochs[deepEpochs.length - 1]
  const centerMs = new Date(lastDeep.end_date).getTime()
  const window = hrvRows.filter(s => Math.abs(new Date(s.start_date).getTime() - centerMs) <= 15 * 60000)
  return mean((window.length ? window : hrvRows).map(s => s.value))
}

// ── RHR ───────────────────────────────────────────────────────────────────────

function computeRHR(hrRows: RawSample[], sleepStages: SleepRecord[]): number | null {
  const sleepPeriods = sleepStages.filter(s => s.stage !== 'Awake' && s.stage !== 'InBed')
  if (!sleepPeriods.length || !hrRows.length) return null

  const sleepStart = new Date(sleepPeriods[0].start_date).getTime()
  const sleepEnd = new Date(sleepPeriods[sleepPeriods.length - 1].end_date).getTime()
  const inSleep = hrRows.filter(s => {
    const t = new Date(s.start_date).getTime()
    return t >= sleepStart && t <= sleepEnd
  })
  if (!inSleep.length) return null

  const windowMs = 5 * 60000, stepMs = 60000
  const weighted: { val: number; weight: number }[] = []

  for (let t = sleepStart; t <= sleepEnd - windowMs; t += stepMs) {
    const wEnd = t + windowMs
    const w = inSleep.filter(s => {
      const ms = new Date(s.start_date).getTime()
      return ms >= t && ms <= wEnd
    })
    if (!w.length) continue

    // Find dominant stage in window
    let deepOverlap = 0
    for (const stage of sleepPeriods) {
      if (stage.stage !== 'Deep') continue
      const lo = Math.max(new Date(stage.start_date).getTime(), t)
      const hi = Math.min(new Date(stage.end_date).getTime(), wEnd)
      if (hi > lo) deepOverlap += hi - lo
    }
    const weight = deepOverlap > windowMs * 0.5 ? 2.0 : 1.0
    weighted.push({ val: mean(w.map(s => s.value)), weight })
  }

  if (!weighted.length) return null
  const totalW = weighted.reduce((a, b) => a + b.weight, 0)
  return Math.round(weighted.reduce((a, b) => a + b.val * b.weight, 0) / totalW * 10) / 10
}

// ── Strain ────────────────────────────────────────────────────────────────────

interface ZoneMinutes { z1: number; z2: number; z3: number; z4: number; z5: number }

function computeStrain(hrRows: RawSample[], rhr: number, age: number): { strain: number; zoneMinutes: ZoneMinutes } {
  const hmax = tanaka(age)
  const hrr = hmax - rhr
  const zoneWeights = [0, 1.0, 2.0, 3.0, 4.5, 6.0]
  const zoneMins: ZoneMinutes = { z1: 0, z2: 0, z3: 0, z4: 0, z5: 0 }
  let weightedMins = 0

  for (let i = 0; i < hrRows.length; i++) {
    const bpm = hrRows[i].value
    const next = hrRows[i + 1]
    const durationMs = next
      ? Math.min(new Date(next.start_date).getTime() - new Date(hrRows[i].start_date).getTime(), 120000)
      : 60000
    const durationMin = durationMs / 60000
    const hrPct = Math.max(0, (bpm - rhr) / hrr)
    const zone = hrPct >= 0.9 ? 5 : hrPct >= 0.8 ? 4 : hrPct >= 0.7 ? 3 : hrPct >= 0.6 ? 2 : hrPct >= 0.5 ? 1 : 0
    if (!zone) continue
    weightedMins += durationMin * zoneWeights[zone]
    zoneMins[`z${zone}` as keyof ZoneMinutes] += durationMin
  }

  const strain = clip(21 * Math.log(1 + weightedMins / 60) / Math.log(9), 0, 21)
  return { strain: Math.round(strain * 10) / 10, zoneMinutes: zoneMins }
}

// ── Sleep metrics ─────────────────────────────────────────────────────────────

function computeSleep(stages: SleepRecord[], accDebt: number, yesterdayStrain: number | null) {
  if (!stages.length) return null

  const sleepStart = new Date(stages[0].start_date)
  const sleepEnd = new Date(stages[stages.length - 1].end_date)
  const timeInBedMin = (sleepEnd.getTime() - sleepStart.getTime()) / 60000

  let deep = 0, rem = 0, light = 0, awake = 0
  for (const s of stages) {
    const dur = (new Date(s.end_date).getTime() - new Date(s.start_date).getTime()) / 60000
    if (s.stage === 'Deep') deep += dur
    else if (s.stage === 'REM') rem += dur
    else if (s.stage === 'Core') light += dur
    else if (s.stage === 'Awake') awake += dur
  }

  const total = deep + rem + light
  if (!total) return null

  const baseline = 7.5
  const strainDebt = Math.max(0, ((yesterdayStrain ?? 8) - 8) * 5.0)
  const needed = Math.max(300, baseline * 60 + strainDebt + Math.min(accDebt, 300) * 0.3)
  const performance = clip(total / needed * 100, 0, 150)
  const debt = Math.max(0, accDebt + (needed - total))

  return {
    totalMinutes: Math.round(total),
    deepMinutes: Math.round(deep),
    remMinutes: Math.round(rem),
    lightMinutes: Math.round(light),
    awakeMinutes: Math.round(awake),
    restorativePct: Math.round((deep + rem) / total * 100),
    efficiency: Math.round(clip(total / timeInBedMin * 100, 0, 100)),
    debt: Math.round(debt),
    needed: Math.round(needed),
    performance: Math.round(performance),
    sleepStart: stages[0].start_date,
    sleepEnd: stages[stages.length - 1].end_date,
  }
}

// ── Recovery ──────────────────────────────────────────────────────────────────

function computeRecovery(
  hrvZ: number | null, rhrDeltaPct: number | null,
  sleepPerf: number | null, rrDeltaPct: number | null,
  spo2?: number | null, tempDelta?: number | null,
): number | null {
  if (hrvZ == null && sleepPerf == null) return null
  const hrv_c = hrvZ != null ? clip(sigmoid(hrvZ, 2) * 90 + 5, 5, 95) : 50
  const rhr_c = rhrDeltaPct != null ? clip(50 - rhrDeltaPct * 4, 5, 95) : 50
  const sleep_c = sleepPerf != null ? clip(sleepPerf * 0.8, 5, 95) : 50
  const rr_c = rrDeltaPct != null ? clip(50 - rrDeltaPct * 3, 5, 95) : 50
  let base = 0.40 * hrv_c + 0.25 * rhr_c + 0.25 * sleep_c + 0.10 * rr_c
  let mod = 0
  if (spo2 != null && spo2 < 95) mod -= (95 - spo2) * 3
  if (tempDelta != null) {
    if (tempDelta > 0.5) mod -= (tempDelta - 0.5) * 10
    else if (tempDelta < -0.5) mod += 5
  }
  return Math.round(clip(base + mod, 1, 100))
}

// ── Main compute function ──────────────────────────────────────────────────────

const USER_AGE = parseInt(process.env.USER_AGE ?? '32', 10)

export async function recomputeDays(datesToRecompute?: string[]): Promise<void> {
  const allSleep = getAllSleep()
  const windows = findSleepBlocks(allSleep)
  if (!windows.length) return

  // Rolling state
  const dailyHRVs: (number | null)[] = []
  const dailyRHRs: (number | null)[] = []
  const dailyRRs: (number | null)[] = []
  const dailyStrains: (number | null)[] = []
  let accDebt = 0

  for (let i = 0; i < windows.length; i++) {
    const win = windows[i]

    // Skip if not in target set (but still accumulate rolling state)
    const shouldSave = !datesToRecompute || datesToRecompute.includes(win.date)

    // Fetch samples for this window
    const hrv = computeHRV(
      getSamplesInRange('hrv', win.sleepStart, win.sleepEnd),
      win.sleepStages,
    )
    const rhr = computeRHR(
      getSamplesInRange('heart_rate', win.sleepStart, win.sleepEnd),
      win.sleepStages,
    )
    const rrRows = getSamplesInRange('respiratory_rate', win.sleepStart, win.sleepEnd)
    const rr = rrRows.length ? mean(rrRows.map(s => s.value)) : null

    dailyHRVs.push(hrv)
    dailyRHRs.push(rhr)
    dailyRRs.push(rr)

    // 28-day rolling baselines
    const hrvSlice = dailyHRVs.slice(-28).filter((v): v is number => v !== null)
    const rhrSlice = dailyRHRs.slice(-28).filter((v): v is number => v !== null)
    const rrSlice = dailyRRs.slice(-28).filter((v): v is number => v !== null)

    const hrvBaseline = hrvSlice.length >= 3 ? mean(hrvSlice) : null
    const hrvSD = hrvSlice.length >= 3 ? stdev(hrvSlice) : null
    const hrvZ = (hrv != null && hrvBaseline && hrvSD && hrvSD > 0) ? (hrv - hrvBaseline) / hrvSD : null

    const rhrBaseline = rhrSlice.length ? mean(rhrSlice) : null
    const rhrDeltaPct = (rhr != null && rhrBaseline) ? (rhr - rhrBaseline) / rhrBaseline * 100 : null
    const rrBaseline = rrSlice.length ? mean(rrSlice) : null
    const rrDeltaPct = (rr != null && rrBaseline) ? (rr - rrBaseline) / rrBaseline * 100 : null

    // Strain (waking HR + workouts)
    const dayHR = getSamplesInRange('heart_rate', win.dayStart, win.dayEnd)
    const workouts = getWorkoutsInRange(win.dayStart, win.dayEnd)
    const workoutHR: RawSample[] = workouts.flatMap(w => {
      if (!w.hr_samples) return []
      return (JSON.parse(w.hr_samples) as Array<{ date: string; bpm: number }>)
        .map(h => ({ metric: 'heart_rate', value: h.bpm, start_date: h.date, end_date: h.date }))
    })
    const allHR = [...dayHR, ...workoutHR].sort((a, b) => a.start_date.localeCompare(b.start_date))
    const { strain, zoneMinutes } = computeStrain(allHR, rhr ?? 55, USER_AGE)
    dailyStrains.push(strain)

    // Sleep
    const sleep = computeSleep(win.sleepStages, accDebt, dailyStrains[i - 1] ?? null)
    if (sleep) accDebt = sleep.debt

    // SpO2
    const spo2Rows = getSamplesInRange('blood_oxygen', win.sleepStart, win.sleepEnd)
    const spo2Avg = spo2Rows.length ? mean(spo2Rows.map(s => s.value)) * 100 : null
    const spo2Low = spo2Rows.length ? Math.min(...spo2Rows.map(s => s.value)) * 100 : null
    const below90 = spo2Rows.filter(s => s.value < 0.9).length

    // Skin temp
    const tempRows = getSamplesInRange('wrist_temperature', win.sleepStart, win.sleepEnd)
    let tempDelta: number | null = null
    if (tempRows.length) {
      const tonight = mean(tempRows.map(s => s.value))
      const historyRows = getAllSamples('wrist_temperature')
        .filter(s => s.start_date < win.sleepStart)
        .slice(-14)
      if (historyRows.length) {
        const baseline14 = mean(historyRows.map(s => s.value))
        tempDelta = Math.round((tonight - baseline14) * 100) / 100
      }
    }

    // VO2 Max
    const vo2Rows = getSamplesInRange('vo2_max', win.dayStart, win.dayEnd)
    const vo2Max = vo2Rows.length ? vo2Rows[vo2Rows.length - 1].value : null

    // Steps / energy
    const stepRows = getSamplesInRange('step_count', win.dayStart, win.dayEnd)
    const stepCount = stepRows.reduce((a, b) => a + b.value, 0)
    const energyRows = getSamplesInRange('active_energy', win.dayStart, win.dayEnd)
    const activeEnergy = energyRows.reduce((a, b) => a + b.value, 0)

    // Recovery
    const recovery = computeRecovery(hrvZ, rhrDeltaPct, sleep?.performance ?? null, rrDeltaPct, spo2Avg, tempDelta)
    const recoveryZone = recovery != null ? (recovery >= 67 ? 'green' : recovery >= 34 ? 'yellow' : 'red') : null

    // Stress
    let stressLevel: number | null = null
    if (hrv != null && hrvBaseline) {
      const hrvStress = Math.max(0, (hrvBaseline - hrv) / hrvBaseline)
      const rhrStress = (rhr != null && rhrBaseline) ? Math.max(0, (rhr - rhrBaseline) / rhrBaseline) : 0
      const rrStress = (rr != null && rrBaseline) ? Math.max(0, (rr - rrBaseline) / rrBaseline) : 0
      stressLevel = Math.round(Math.min((0.5 * hrvStress + 0.3 * rhrStress + 0.2 * rrStress) * 10, 3) * 10) / 10
    }

    const dayMetrics = {
      date: win.date,
      hrv,
      hrvBaseline,
      hrvSD,
      hrvZScore: hrvZ,
      hrvDisplay: hrv != null ? Math.log(hrv) : null,
      rhr,
      respiratoryRate: rr != null ? Math.round(rr * 10) / 10 : null,
      recovery,
      recoveryZone,
      strain,
      strainZone: strain >= 18 ? 'all-out' : strain >= 14 ? 'high' : strain >= 10 ? 'moderate' : 'light',
      zoneMinutes,
      sleep,
      spo2: spo2Avg != null ? { avgPct: Math.round(spo2Avg * 10) / 10, lowPct: Math.round((spo2Low ?? spo2Avg) * 10) / 10, below90Events: below90 } : null,
      skinTempDelta: tempDelta,
      vo2Max,
      stressLevel,
      stepCount: Math.round(stepCount),
      activeEnergy: Math.round(activeEnergy),
    }

    if (shouldSave) saveDailyMetrics(win.date, dayMetrics)
  }
}
