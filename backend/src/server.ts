import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import { errorHandler } from './middleware/errorHandler.js'
import healthRoute from './routes/health.js'
import metricsRoute from './routes/metrics.js'
import statusRoute from './routes/status.js'
import uploadRoute from './routes/upload.js'
import { getDb } from './db/schema.js'

const PORT = parseInt(process.env.PORT ?? '3001', 10)
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN ?? 'http://localhost:5173'

const app = express()

// ── Security ──────────────────────────────────────────────────────────────────
app.use(helmet({ contentSecurityPolicy: false }))

// ── CORS — allow frontend dev server + HAE app (same LAN) ────────────────────
app.use(cors({
  origin: (origin, cb) => {
    if (!origin || origin === FRONTEND_ORIGIN || origin.startsWith('http://localhost') || origin.startsWith('http://192.168.') || origin.startsWith('http://10.') || origin.startsWith('http://172.')) {
      cb(null, true)
    } else {
      cb(new Error(`CORS: origin ${origin} not allowed`))
    }
  },
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}))

// ── Logging ───────────────────────────────────────────────────────────────────
app.use(morgan('dev'))

// ── Body parsers ──────────────────────────────────────────────────────────────
// HAE JSON payload can be large (batch mode)
app.use('/health', express.json({ limit: '50mb' }))
app.use('/metrics', express.json({ limit: '1mb' }))
// Apple Health XML upload (raw text)
app.use('/upload', express.text({ limit: '500mb', type: ['text/xml', 'application/xml', 'text/plain'] }))
app.use(express.json({ limit: '1mb' }))

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/health',  healthRoute)
app.use('/metrics', metricsRoute)
app.use('/status',  statusRoute)
app.use('/upload',  uploadRoute)

// 404
app.use((_req, res) => res.status(404).json({ ok: false, error: 'Not found' }))

// Error handler
app.use(errorHandler)

// ── Start ─────────────────────────────────────────────────────────────────────
// Initialize DB on startup
getDb()

app.listen(PORT, '0.0.0.0', () => {
  console.info(`
  ╔═══════════════════════════════════════╗
  ║  OpenWhoop Backend  —  port ${PORT}       ║
  ╠═══════════════════════════════════════╣
  ║  POST /health     HAE metric ingest   ║
  ║  GET  /metrics    All computed days   ║
  ║  POST /upload     Apple XML import    ║
  ║  GET  /status     Health check        ║
  ╚═══════════════════════════════════════╝
  `)
})

export default app
