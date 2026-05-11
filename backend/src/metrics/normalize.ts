import type { HAEPayload, RawSample, SleepRecord, WorkoutRecord } from '../types.js'

const SLEEP_STAGE_MAP: Record<string, string> = {
  AsleepDeep: 'Deep',
  AsleepREM: 'REM',
  AsleepCore: 'Core',
  Awake: 'Awake',
  InBed: 'InBed',
}

// HAE v2 metric names → internal DB key
// Multiple HAE name variants map to the same internal key (HAE changed names across versions)
const METRIC_MAP: Record<string, string> = {
  // Heart rate
  heart_rate:                          'heart_rate',
  // HRV — HAE v2 uses the SDNN suffix; older HAE used the short name
  heart_rate_variability_sdnn:         'hrv',
  heart_rate_variability:              'hrv',
  // Resting HR
  resting_heart_rate:                  'resting_heart_rate',
  // Respiratory rate
  respiratory_rate:                    'respiratory_rate',
  // Blood oxygen — HAE exports fractional (0.97 = 97%)
  blood_oxygen_saturation:             'blood_oxygen',
  oxygen_saturation:                   'blood_oxygen',
  blood_oxygen:                        'blood_oxygen',
  // Wrist temperature — HAE strips the apple_watch_ prefix in v2
  wrist_temperature:                   'wrist_temperature',
  apple_watch_wrist_temperature:       'wrist_temperature',
  // VO₂ Max
  vo2_max:                             'vo2_max',
  // Steps & energy
  step_count:                          'step_count',
  active_energy:                       'active_energy',
  active_energy_burned:                'active_energy',
  basal_energy_burned:                 'basal_energy',
  basal_energy:                        'basal_energy',
  // Body composition
  lean_body_mass:                      'lean_body_mass',
  body_fat_percentage:                 'body_fat',
  body_mass:                           'body_mass',
  weight_body_mass:                    'body_mass',
}

function parseHAEDate(str: string): string {
  if (str.includes('T')) return str
  // HAE v2 formats:
  //   "2026-05-10 02:34:00"          — no timezone (local)
  //   "2026-05-10 02:34:00 +0000"    — with UTC offset (no colon)
  //   "2026-05-10 02:34:00 +00:00"   — with UTC offset (with colon)
  const m = str.match(/^(\d{4}-\d{2}-\d{2})\s(\d{2}:\d{2}:\d{2})(?:\s([+-]\d{2}:?\d{2}))?/)
  if (!m) return str
  const tz = m[3] ? (m[3].includes(':') ? m[3] : `${m[3].slice(0, 3)}:${m[3].slice(3)}`) : ''
  return `${m[1]}T${m[2]}${tz}`
}

export interface NormalizeResult {
  samples: RawSample[]
  sleepRecords: SleepRecord[]
  workouts: WorkoutRecord[]
  datesAffected: Set<string>
  unrecognizedMetrics: string[]
}

export function normalizeHAEPayload(payload: HAEPayload): NormalizeResult {
  const samples: RawSample[] = []
  const sleepRecords: SleepRecord[] = []
  const workouts: WorkoutRecord[] = []
  const datesAffected = new Set<string>()
  const unrecognizedMetrics: string[] = []

  const metrics = payload?.data?.metrics ?? []

  for (const metric of metrics) {
    const metricKey = METRIC_MAP[metric.name]

    if (metric.name === 'sleep_analysis') {
      for (const item of metric.data) {
        if (!item.value || !item.startDate || !item.endDate) continue
        const stage = SLEEP_STAGE_MAP[item.value]
        if (!stage) {
          // Log unmapped sleep stages so users can report them
          console.warn(`[normalize] Unknown sleep stage value: "${item.value}"`)
          continue
        }
        const start = parseHAEDate(item.startDate)
        sleepRecords.push({ stage, start_date: start, end_date: parseHAEDate(item.endDate) })
        datesAffected.add(start.slice(0, 10))
      }
      continue
    }

    if (!metricKey) {
      unrecognizedMetrics.push(metric.name)
      continue
    }

    for (const item of metric.data) {
      const val = item.qty ?? item.Avg
      if (val == null) continue
      const date = parseHAEDate(item.date)
      const start = item.startDate ? parseHAEDate(item.startDate) : date
      const end = item.endDate ? parseHAEDate(item.endDate) : new Date(new Date(date).getTime() + 60000).toISOString()
      samples.push({ metric: metricKey, value: val, start_date: start, end_date: end })
      datesAffected.add(date.slice(0, 10))
    }
  }

  // Workouts
  for (const w of payload?.data?.workouts ?? []) {
    const hrSamples = (w.heartRateData ?? []).map(h => ({ date: h.date, bpm: h.qty }))
    workouts.push({
      activity_type: w.name,
      start_date: parseHAEDate(w.start),
      end_date: parseHAEDate(w.end),
      duration_min: w.duration,
      energy_burned: w.activeEnergy,
      distance: w.distance,
      hr_samples: hrSamples.length ? JSON.stringify(hrSamples) : undefined,
    })
    datesAffected.add(parseHAEDate(w.start).slice(0, 10))
  }

  return { samples, sleepRecords, workouts, datesAffected, unrecognizedMetrics }
}
