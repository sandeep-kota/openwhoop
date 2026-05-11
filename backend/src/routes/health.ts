import { Router, Request, Response } from 'express'
import { upsertSamples, upsertSleepRecords, upsertWorkouts, setMeta } from '../db/queries.js'
import { normalizeHAEPayload } from '../metrics/normalize.js'
import { recomputeDays } from '../metrics/compute.js'
import type { HAEPayload, IngestResponse } from '../types.js'

const router = Router()

/**
 * POST /health
 * Health Auto Export app pushes metrics here on schedule.
 * Body: HAE Export Version 2 JSON
 */
router.post('/', async (req: Request, res: Response) => {
  const payload = req.body as HAEPayload

  if (!payload?.data) {
    res.status(400).json({ ok: false, error: 'Missing data field' })
    return
  }

  const { samples, sleepRecords, workouts, datesAffected, unrecognizedMetrics } = normalizeHAEPayload(payload)

  const samplesInserted = upsertSamples(samples)
  const sleepInserted = upsertSleepRecords(sleepRecords)
  const workoutsInserted = upsertWorkouts(workouts)

  setMeta('last_ingest', new Date().toISOString())
  setMeta('last_ingest_samples', String(samplesInserted))

  // Recompute metrics for affected dates (async — don't block response)
  const dates = [...datesAffected].sort()
  recomputeDays(dates).catch(err => {
    console.error('[compute] recompute failed:', err)
  })

  if (unrecognizedMetrics.length) {
    console.warn('[health] unrecognized HAE metric names (add to METRIC_MAP):', unrecognizedMetrics)
  }

  const response: IngestResponse = {
    ok: true,
    received: samplesInserted,
    sleepRecords: sleepInserted,
    workouts: workoutsInserted,
    datesAffected: dates,
    unrecognized: unrecognizedMetrics.length ? unrecognizedMetrics : undefined,
  }

  res.json(response)
})

export default router
