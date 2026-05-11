import { ErrorRequestHandler } from 'express'

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  const status = err.status ?? err.statusCode ?? 500
  const message = err.message ?? 'Internal server error'
  if (status >= 500) console.error('[error]', err)
  res.status(status).json({ ok: false, error: message })
}
