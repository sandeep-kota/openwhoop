/**
 * Backend API client.
 * Falls back gracefully — if backend unreachable, frontend works offline
 * from IndexedDB / sample data.
 */

const BASE = '/api'
const TIMEOUT_MS = 5000

async function fetchWithTimeout(url: string, opts: RequestInit = {}): Promise<Response> {
  const controller = new AbortController()
  const id = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    return await fetch(url, { ...opts, signal: controller.signal })
  } finally {
    clearTimeout(id)
  }
}

export interface BackendStatus {
  status: 'ok'
  uptime: number
  dbSamples: number
  computedDays: number
  lastIngest: string | null
}

/** Returns null if backend unreachable */
export async function checkBackend(): Promise<BackendStatus | null> {
  try {
    const res = await fetchWithTimeout(`${BASE}/status`)
    if (!res.ok) return null
    return res.json()
  } catch {
    return null
  }
}

/** Fetch all computed metrics from backend */
export async function fetchMetrics(from?: string, to?: string): Promise<unknown[] | null> {
  try {
    const url = from && to
      ? `${BASE}/metrics?from=${from}&to=${to}`
      : `${BASE}/metrics`
    const res = await fetchWithTimeout(url)
    if (!res.ok) return null
    const body = await res.json() as { metrics: Array<{ metrics: unknown }> }
    return body.metrics?.map(m => m.metrics) ?? null
  } catch {
    return null
  }
}

/** Upload Apple Health XML to backend for server-side parse */
export async function uploadXML(xmlText: string): Promise<{ samples: number; sleepRecords: number; dates: number } | null> {
  try {
    const res = await fetch(`${BASE}/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/xml' },
      body: xmlText,
    })
    if (!res.ok) return null
    return res.json()
  } catch {
    return null
  }
}

/** Poll for recomputed metrics after upload (backend is async) */
export async function pollMetricsReady(expectedDates: number, maxWaitMs = 30000): Promise<boolean> {
  const start = Date.now()
  while (Date.now() - start < maxWaitMs) {
    await new Promise(r => setTimeout(r, 1500))
    const status = await checkBackend()
    if (status && status.computedDays >= expectedDates) return true
  }
  return false
}

/** Trigger full recompute on backend */
export async function triggerRecompute(): Promise<boolean> {
  try {
    const res = await fetch(`${BASE}/metrics/recompute`, { method: 'POST' })
    return res.ok
  } catch {
    return false
  }
}
