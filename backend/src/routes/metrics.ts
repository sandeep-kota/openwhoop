import { Router, Request, Response } from 'express'
import { getAllMetrics, getMetricsRange, getDailyMetrics, countSamples, countComputedDays, getMeta } from '../db/queries.js'
import { recomputeDays } from '../metrics/compute.js'
import type { HealthCheckResponse } from '../types.js'

const router = Router()

/**
 * GET /metrics
 * Returns all computed daily metrics.
 * Optional: ?from=YYYY-MM-DD&to=YYYY-MM-DD
 */
router.get('/', (req: Request, res: Response) => {
  const { from, to } = req.query as { from?: string; to?: string }

  const metrics = from && to
    ? getMetricsRange(from, to)
    : getAllMetrics()

  res.json({ ok: true, count: metrics.length, metrics })
})

/**
 * GET /metrics/:date
 * Returns metrics for a single YYYY-MM-DD date.
 */
router.get('/:date', (req: Request, res: Response) => {
  const { date } = req.params
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    res.status(400).json({ ok: false, error: 'Invalid date format (YYYY-MM-DD required)' })
    return
  }

  const metrics = getDailyMetrics(date)
  if (!metrics) {
    res.status(404).json({ ok: false, error: `No metrics computed for ${date}` })
    return
  }

  res.json({ ok: true, date, metrics })
})

/**
 * POST /metrics/recompute
 * Trigger full recompute of all days from raw samples.
 * Useful after bulk XML import or data correction.
 */
router.post('/recompute', async (_req: Request, res: Response) => {
  res.json({ ok: true, message: 'Recompute started' })
  // Run after response is flushed
  setImmediate(async () => {
    try {
      await recomputeDays()
      console.info('[compute] full recompute complete')
    } catch (err) {
      console.error('[compute] full recompute failed:', err)
    }
  })
})

/**
 * GET /metrics/export/csv
 * Download all metrics as CSV for spreadsheet use.
 */
router.get('/export/csv', (req: Request, res: Response) => {
  const all = getAllMetrics()
  if (!all.length) {
    res.status(404).json({ ok: false, error: 'No data to export' })
    return
  }

  const headers = [
    'date', 'hrv', 'hrvBaseline', 'hrvZScore', 'rhr', 'respiratoryRate',
    'recovery', 'recoveryZone', 'strain', 'strainZone',
    'sleepTotalMin', 'sleepDeepMin', 'sleepRemMin', 'sleepPerformance',
    'sleepEfficiency', 'sleepDebt', 'restorativePct',
    'spo2Avg', 'spo2Low', 'skinTempDelta', 'vo2Max',
    'stressLevel', 'stepCount', 'activeEnergy',
  ]

  const rows = all.map(({ date, metrics: m }) => {
    const me = m as Record<string, unknown>
    const sleep = me.sleep as Record<string, unknown> | null
    const spo2 = me.spo2 as Record<string, unknown> | null
    return [
      date,
      me.hrv ?? '',
      me.hrvBaseline ?? '',
      me.hrvZScore ?? '',
      me.rhr ?? '',
      me.respiratoryRate ?? '',
      me.recovery ?? '',
      me.recoveryZone ?? '',
      me.strain ?? '',
      me.strainZone ?? '',
      sleep?.totalMinutes ?? '',
      sleep?.deepMinutes ?? '',
      sleep?.remMinutes ?? '',
      sleep?.performance ?? '',
      sleep?.efficiency ?? '',
      sleep?.debt ?? '',
      sleep?.restorativePct ?? '',
      spo2?.avgPct ?? '',
      spo2?.lowPct ?? '',
      me.skinTempDelta ?? '',
      me.vo2Max ?? '',
      me.stressLevel ?? '',
      me.stepCount ?? '',
      me.activeEnergy ?? '',
    ].join(',')
  })

  const csv = [headers.join(','), ...rows].join('\n')
  res.setHeader('Content-Type', 'text/csv')
  res.setHeader('Content-Disposition', `attachment; filename="openwhoop-${new Date().toISOString().slice(0, 10)}.csv"`)
  res.send(csv)
})

export default router
