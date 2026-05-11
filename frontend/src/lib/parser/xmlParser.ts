import type { NormalizedHealthData, HKSample, SleepSample, SleepStage, Workout } from '@/types'

const WATCH_SOURCES = ['apple watch', 'applewatch']
const KNOWN_SLEEP_STAGES: Record<string, SleepStage> = {
  HKCategoryValueSleepAnalysisAsleepDeep: 'Deep',
  HKCategoryValueSleepAnalysisAsleepREM: 'REM',
  HKCategoryValueSleepAnalysisAsleepCore: 'Core',
  HKCategoryValueSleepAnalysisAwake: 'Awake',
  HKCategoryValueSleepAnalysisInBed: 'InBed',
}

function isWatchSource(name: string | null): boolean {
  if (!name) return false
  const lower = name.toLowerCase()
  return WATCH_SOURCES.some(s => lower.includes(s))
}

function parseDate(str: string | null): Date | null {
  if (!str) return null
  const d = new Date(str)
  return isNaN(d.getTime()) ? null : d
}

function toSample(el: Element): HKSample | null {
  const val = parseFloat(el.getAttribute('value') ?? '')
  const start = parseDate(el.getAttribute('startDate'))
  const end = parseDate(el.getAttribute('endDate'))
  if (isNaN(val) || !start || !end) return null
  return { value: val, startDate: start, endDate: end, sourceName: el.getAttribute('sourceName') ?? undefined }
}

export async function parseAppleHealthXML(xmlText: string): Promise<NormalizedHealthData> {
  const parser = new DOMParser()
  const xml = parser.parseFromString(xmlText, 'text/xml')

  const data: NormalizedHealthData = {
    heartRate: [], hrv: [], restingHeartRate: [], respiratoryRate: [],
    bloodOxygen: [], wristTemperature: [], vo2Max: [], sleepAnalysis: [],
    stepCount: [], activeEnergy: [], basalEnergy: [], leanBodyMass: [],
    bodyFat: [], bodyMass: [], workouts: [],
  }

  const records = xml.querySelectorAll('Record')

  for (const r of Array.from(records)) {
    const type = r.getAttribute('type') ?? ''
    const src = r.getAttribute('sourceName')

    const start = parseDate(r.getAttribute('startDate'))
    const end = parseDate(r.getAttribute('endDate'))
    if (!start || !end) continue

    // Sleep stages use category values (no numeric value attribute)
    if (type === 'HKCategoryTypeIdentifierSleepAnalysis') {
      const valStr = r.getAttribute('value') ?? ''
      const stage = KNOWN_SLEEP_STAGES[valStr]
      if (stage) {
        data.sleepAnalysis.push({ startDate: start, endDate: end, stage, sourceName: src ?? undefined })
      }
      continue
    }

    // All other types: require Watch source for physiological accuracy
    if (!isWatchSource(src)) continue

    const sample = toSample(r)
    if (!sample) continue

    switch (type) {
      case 'HKQuantityTypeIdentifierHeartRate':            data.heartRate.push(sample); break
      case 'HKQuantityTypeIdentifierHeartRateVariabilitySDNN': data.hrv.push(sample); break
      case 'HKQuantityTypeIdentifierRestingHeartRate':     data.restingHeartRate.push(sample); break
      case 'HKQuantityTypeIdentifierRespiratoryRate':      data.respiratoryRate.push(sample); break
      case 'HKQuantityTypeIdentifierOxygenSaturation':     data.bloodOxygen.push(sample); break
      case 'HKQuantityTypeIdentifierAppleWatchWristTemperature': data.wristTemperature.push(sample); break
      case 'HKQuantityTypeIdentifierVO2Max':               data.vo2Max.push(sample); break
      case 'HKQuantityTypeIdentifierStepCount':            data.stepCount.push(sample); break
      case 'HKQuantityTypeIdentifierActiveEnergyBurned':   data.activeEnergy.push(sample); break
      case 'HKQuantityTypeIdentifierBasalEnergyBurned':    data.basalEnergy.push(sample); break
      case 'HKQuantityTypeIdentifierLeanBodyMass':         data.leanBodyMass.push(sample); break
      case 'HKQuantityTypeIdentifierBodyFatPercentage':    data.bodyFat.push(sample); break
      case 'HKQuantityTypeIdentifierBodyMass':             data.bodyMass.push(sample); break
    }
  }

  // Parse workouts
  const workoutEls = xml.querySelectorAll('Workout')
  for (const w of Array.from(workoutEls)) {
    const start = parseDate(w.getAttribute('startDate'))
    const end = parseDate(w.getAttribute('endDate'))
    if (!start || !end) continue
    const duration = (end.getTime() - start.getTime()) / 60000
    const energy = parseFloat(w.getAttribute('totalEnergyBurned') ?? '0') || 0
    const dist = parseFloat(w.getAttribute('totalDistance') ?? '0') || 0

    // Nested HR samples for this workout
    const hrSamples: HKSample[] = []
    const hrEls = w.querySelectorAll('WorkoutStatistics[type="HKQuantityTypeIdentifierHeartRate"]')
    for (const hr of Array.from(hrEls)) {
      const avg = parseFloat(hr.getAttribute('average') ?? '')
      const s = parseDate(hr.getAttribute('startDate'))
      const e = parseDate(hr.getAttribute('endDate'))
      if (!isNaN(avg) && s && e) hrSamples.push({ value: avg, startDate: s, endDate: e })
    }

    data.workouts.push({
      startDate: start,
      endDate: end,
      activityType: w.getAttribute('workoutActivityType') ?? 'Unknown',
      duration,
      energyBurned: energy,
      distance: dist,
      heartRateSamples: hrSamples,
    })
  }

  sortAllArrays(data)
  return data
}

function sortAllArrays(data: NormalizedHealthData) {
  const sort = (arr: HKSample[]) => arr.sort((a, b) => a.startDate.getTime() - b.startDate.getTime())
  sort(data.heartRate); sort(data.hrv); sort(data.restingHeartRate)
  sort(data.respiratoryRate); sort(data.bloodOxygen); sort(data.wristTemperature)
  sort(data.vo2Max); sort(data.stepCount); sort(data.activeEnergy)
  sort(data.basalEnergy); sort(data.leanBodyMass); sort(data.bodyFat); sort(data.bodyMass)
  data.sleepAnalysis.sort((a, b) => a.startDate.getTime() - b.startDate.getTime())
  data.workouts.sort((a, b) => a.startDate.getTime() - b.startDate.getTime())
}
