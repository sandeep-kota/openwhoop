import type { NormalizedHealthData, HKSample, SleepSample, SleepStage, HAEPayload } from '@/types'

const SLEEP_STAGE_MAP: Record<string, SleepStage> = {
  AsleepDeep: 'Deep', AsleepREM: 'REM', AsleepCore: 'Core',
  Awake: 'Awake', InBed: 'InBed',
}

function parseHAEDate(str: string): Date {
  return new Date(str.replace(' ', 'T'))
}

export function parseHAEJson(payload: HAEPayload): NormalizedHealthData {
  const data: NormalizedHealthData = {
    heartRate: [], hrv: [], restingHeartRate: [], respiratoryRate: [],
    bloodOxygen: [], wristTemperature: [], vo2Max: [], sleepAnalysis: [],
    stepCount: [], activeEnergy: [], basalEnergy: [], leanBodyMass: [],
    bodyFat: [], bodyMass: [], workouts: [],
  }

  const metrics = payload?.data?.metrics ?? []

  for (const metric of metrics) {
    const name = metric.name
    const items = metric.data ?? []

    if (name === 'sleep_analysis') {
      for (const item of items) {
        if (!item.value || !item.startDate || !item.endDate) continue
        const stage = SLEEP_STAGE_MAP[item.value]
        if (!stage) continue
        data.sleepAnalysis.push({
          startDate: parseHAEDate(item.startDate),
          endDate: parseHAEDate(item.endDate),
          stage,
        })
      }
      continue
    }

    const target = mapMetricName(name)
    if (!target) continue

    for (const item of items) {
      const val = item.qty ?? item.Avg
      if (val == null) continue
      const date = parseHAEDate(item.date)
      const start = item.startDate ? parseHAEDate(item.startDate) : date
      const end = item.endDate ? parseHAEDate(item.endDate) : new Date(date.getTime() + 60000)
      data[target].push({ value: val, startDate: start, endDate: end })
    }
  }

  return data
}

function mapMetricName(name: string): keyof Omit<NormalizedHealthData, 'sleepAnalysis' | 'workouts'> | null {
  const map: Record<string, keyof Omit<NormalizedHealthData, 'sleepAnalysis' | 'workouts'>> = {
    heart_rate: 'heartRate',
    heart_rate_variability: 'hrv',
    resting_heart_rate: 'restingHeartRate',
    respiratory_rate: 'respiratoryRate',
    blood_oxygen: 'bloodOxygen',
    apple_watch_wrist_temperature: 'wristTemperature',
    vo2_max: 'vo2Max',
    step_count: 'stepCount',
    active_energy: 'activeEnergy',
    basal_energy: 'basalEnergy',
    lean_body_mass: 'leanBodyMass',
    body_fat_percentage: 'bodyFat',
    body_mass: 'bodyMass',
  }
  return map[name] ?? null
}

export async function parseZipExport(file: File): Promise<NormalizedHealthData> {
  // Dynamically import JSZip for ZIP handling
  const JSZip = (await import('jszip')).default
  const zip = await JSZip.loadAsync(file)

  const xmlFile = zip.file('apple_health_export/export.xml')
  if (!xmlFile) throw new Error('export.xml not found in ZIP')

  const xmlText = await xmlFile.async('text')
  const { parseAppleHealthXML } = await import('./xmlParser')
  return parseAppleHealthXML(xmlText)
}
