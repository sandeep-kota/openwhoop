/**
 * POST /upload
 * Accepts Apple Health export.xml text upload directly.
 * Used by the dashboard "Import" button when a local backend is running.
 * Parses XML on the server, stores all rows, triggers recompute.
 */
import { Router, Request, Response } from 'express'
import { upsertSamples, upsertSleepRecords, upsertWorkouts, setMeta } from '../db/queries.js'
import { recomputeDays } from '../metrics/compute.js'

const router = Router()

const WATCH_SOURCES = ['apple watch', 'applewatch']
const SLEEP_STAGES: Record<string, string> = {
  HKCategoryValueSleepAnalysisAsleepDeep: 'Deep',
  HKCategoryValueSleepAnalysisAsleepREM: 'REM',
  HKCategoryValueSleepAnalysisAsleepCore: 'Core',
  HKCategoryValueSleepAnalysisAwake: 'Awake',
  HKCategoryValueSleepAnalysisInBed: 'InBed',
}
const METRIC_MAP: Record<string, string> = {
  HKQuantityTypeIdentifierHeartRate: 'heart_rate',
  HKQuantityTypeIdentifierHeartRateVariabilitySDNN: 'hrv',
  HKQuantityTypeIdentifierRestingHeartRate: 'resting_heart_rate',
  HKQuantityTypeIdentifierRespiratoryRate: 'respiratory_rate',
  HKQuantityTypeIdentifierOxygenSaturation: 'blood_oxygen',
  HKQuantityTypeIdentifierAppleWatchWristTemperature: 'wrist_temperature',
  HKQuantityTypeIdentifierVO2Max: 'vo2_max',
  HKQuantityTypeIdentifierStepCount: 'step_count',
  HKQuantityTypeIdentifierActiveEnergyBurned: 'active_energy',
  HKQuantityTypeIdentifierBasalEnergyBurned: 'basal_energy',
  HKQuantityTypeIdentifierLeanBodyMass: 'lean_body_mass',
  HKQuantityTypeIdentifierBodyFatPercentage: 'body_fat',
  HKQuantityTypeIdentifierBodyMass: 'body_mass',
}

router.post('/', async (req: Request, res: Response) => {
  const xmlText: string = req.body
  if (!xmlText || typeof xmlText !== 'string') {
    res.status(400).json({ ok: false, error: 'Expected raw XML body (Content-Type: text/xml)' })
    return
  }

  // Node.js has no DOMParser — use regex-based streaming parse to avoid
  // loading the full 500MB DOM. For large exports this is important.
  const samples: Array<{ metric: string; value: number; start_date: string; end_date: string }> = []
  const sleepRecords: Array<{ stage: string; start_date: string; end_date: string }> = []
  const datesAffected = new Set<string>()

  // Match <Record> elements (greedy enough for all HealthKit records)
  const recordRe = /<Record\s([^>]+?)(?:\/?>)/g
  let match: RegExpExecArray | null

  while ((match = recordRe.exec(xmlText)) !== null) {
    const attrs = match[1]
    const get = (name: string) => {
      const m = new RegExp(`${name}="([^"]*)"`, 'i').exec(attrs)
      return m ? m[1] : null
    }

    const type = get('type') ?? ''
    const src = get('sourceName') ?? ''
    const start = get('startDate')
    const end = get('endDate')
    if (!start || !end) continue

    if (type === 'HKCategoryTypeIdentifierSleepAnalysis') {
      const val = get('value') ?? ''
      const stage = SLEEP_STAGES[val]
      if (stage) {
        sleepRecords.push({ stage, start_date: start, end_date: end })
        datesAffected.add(start.slice(0, 10))
      }
      continue
    }

    const srcLower = src.toLowerCase()
    const isWatch = WATCH_SOURCES.some(s => srcLower.includes(s))
    if (!isWatch) continue

    const metric = METRIC_MAP[type]
    if (!metric) continue

    const val = parseFloat(get('value') ?? '')
    if (isNaN(val)) continue

    samples.push({ metric, value: val, start_date: start, end_date: end })
    datesAffected.add(start.slice(0, 10))
  }

  upsertSamples(samples)
  upsertSleepRecords(sleepRecords)
  setMeta('last_ingest', new Date().toISOString())

  const dates = [...datesAffected].sort()

  // Respond immediately, recompute in background
  res.json({ ok: true, samples: samples.length, sleepRecords: sleepRecords.length, dates: dates.length })

  setImmediate(async () => {
    try {
      await recomputeDays(dates)
      console.info(`[upload] recomputed ${dates.length} days`)
    } catch (err) {
      console.error('[upload] recompute failed:', err)
    }
  })
})

export default router
