import { Router, Request, Response } from 'express'
import { countSamples, countComputedDays, getMeta } from '../db/queries.js'
import type { HealthCheckResponse } from '../types.js'

const router = Router()

/** GET /status — health check for HAE ping + monitoring */
router.get('/', (_req: Request, res: Response) => {
  const body: HealthCheckResponse = {
    status: 'ok',
    uptime: Math.round(process.uptime()),
    dbSamples: countSamples(),
    computedDays: countComputedDays(),
    lastIngest: getMeta('last_ingest'),
  }
  res.json(body)
})

export default router
