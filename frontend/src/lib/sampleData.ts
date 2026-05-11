import type { DayMetrics, PhysiologicalDay, SleepSample } from '@/types'

function randBetween(a: number, b: number, rng: () => number) {
  return a + rng() * (b - a)
}

// Seeded pseudo-random for reproducible demo data
function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}

function addDays(base: Date, n: number) {
  const d = new Date(base)
  d.setDate(d.getDate() + n)
  return d
}

function msFrom(date: Date, hours: number) {
  return new Date(date.getTime() + hours * 3600000)
}

export function generateSampleMetrics(days = 42): DayMetrics[] {
  const rng = mulberry32(0xdeadbeef)
  const base = new Date(Date.now() - (days - 1) * 86400000)
  base.setHours(0, 0, 0, 0)

  const result: DayMetrics[] = []
  let hrv = 45
  let debt = 0

  for (let i = 0; i < days; i++) {
    const date = addDays(base, i)
    const dateStr = date.toISOString().slice(0, 10)

    // Simulate physiological variation
    hrv = Math.max(20, Math.min(80, hrv + (rng() - 0.5) * 6))
    const rhr = Math.round(randBetween(48, 62, rng))
    const rr = randBetween(13, 17, rng)
    const strain = randBetween(4, 18, rng)
    const sleepMin = Math.round(randBetween(300, 510, rng))
    const needed = 450
    const performance = Math.min(150, sleepMin / needed * 100)
    debt = Math.max(0, debt + (needed - sleepMin) * 0.3)

    const deep = Math.round(sleepMin * 0.2)
    const rem = Math.round(sleepMin * 0.22)
    const light = sleepMin - deep - rem
    const sleepStart = msFrom(date, -7.5 - rng())
    const sleepEnd = msFrom(date, -0.5 + rng() * 0.5)

    const dummy: SleepSample[] = []

    const baseline = i >= 5 ? result.slice(i - 5, i).reduce((a, m) => a + (m.hrv ?? hrv), 0) / 5 : hrv
    const sd = 6
    const z = (hrv - baseline) / sd

    const recoveryRaw = Math.round(
      0.4 * (50 + z * 20) + 0.25 * (50 + (rhr < 55 ? 15 : rhr < 62 ? 5 : -10)) + 0.25 * (performance * 0.8) + 0.1 * 50
    )
    const recovery = Math.min(99, Math.max(1, recoveryRaw))
    const zone = recovery >= 67 ? 'green' : recovery >= 34 ? 'yellow' : 'red'

    result.push({
      date: dateStr,
      hrv,
      hrvBaseline: baseline,
      hrvSD: sd,
      hrvZScore: z,
      hrvDisplay: Math.log(hrv),
      rhr,
      respiratoryRate: Math.round(rr * 10) / 10,
      recovery,
      recoveryZone: zone as 'green' | 'yellow' | 'red',
      strain: Math.round(strain * 10) / 10,
      strainZone: strain >= 18 ? 'all-out' : strain >= 14 ? 'high' : strain >= 10 ? 'moderate' : 'light',
      zoneMinutes: {
        z1: Math.round(strain * 2 + rng() * 15),
        z2: Math.round(strain * 3 + rng() * 10),
        z3: Math.round(strain * 2 + rng() * 5),
        z4: Math.round(Math.max(0, strain - 10) * 3 + rng() * 5),
        z5: Math.round(Math.max(0, strain - 16) * 5),
      },
      sleep: {
        totalMinutes: sleepMin,
        deepMinutes: deep,
        remMinutes: rem,
        lightMinutes: light,
        awakeMinutes: Math.round(rng() * 30),
        restorativePct: Math.round((deep + rem) / sleepMin * 100),
        efficiency: Math.round(randBetween(80, 95, rng)),
        consistency: Math.round(randBetween(70, 98, rng)),
        debt: Math.round(debt),
        needed,
        performance: Math.round(performance),
        sleepStart,
        sleepEnd,
        stages: dummy,
      },
      spo2: { avgPct: Math.round(randBetween(95, 99, rng) * 10) / 10, lowPct: Math.round(randBetween(91, 95, rng) * 10) / 10, below90Events: 0 },
      skinTempDelta: Math.round((rng() - 0.5) * 1.2 * 100) / 100,
      vo2Max: 46 + Math.round((rng() - 0.5) * 4),
      stressLevel: Math.round(rng() * 2.5 * 10) / 10,
    })
  }
  return result
}

export function generateSampleSleepStages(date: string): SleepSample[] {
  const rng = mulberry32(date.split('').reduce((a, c) => a + c.charCodeAt(0), 0))
  const base = new Date(date)
  base.setHours(22, 30, 0, 0)

  const stages: SleepSample[] = []
  const pattern: Array<[string, number]> = [
    ['Core', 25], ['Deep', 55], ['Core', 20], ['REM', 30],
    ['Core', 15], ['Deep', 35], ['Core', 20], ['REM', 45],
    ['Core', 20], ['Deep', 20], ['REM', 30], ['Core', 25],
    ['Awake', 5], ['Core', 30], ['REM', 20],
  ]

  let cursor = base.getTime()
  for (const [stageName, baseMins] of pattern) {
    const dur = Math.round(baseMins + (rng() - 0.5) * 10)
    const end = cursor + dur * 60000
    stages.push({
      startDate: new Date(cursor),
      endDate: new Date(end),
      stage: stageName as SleepSample['stage'],
    })
    cursor = end
  }
  return stages
}
