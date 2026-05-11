import { useState, useCallback, useEffect } from 'react'
import type { DayMetrics, TrainingLoad, HealthspanResult, UserProfile } from '@/types'
import { Dashboard } from '@/components/Dashboard'
import { ImportModal } from '@/components/ImportModal'
import { BiometricBackground } from '@/components/BiometricBackground'
import { generateSampleMetrics } from '@/lib/sampleData'
import { computeTrainingLoad } from '@/lib/metrics/trainingLoad'
import { computeHealthspan } from '@/lib/metrics/healthspan'
import { groupIntoPhysiologicalDays } from '@/lib/parser/dayGrouper'
import { computeAllMetrics } from '@/lib/metrics/engine'
import { parseAppleHealthXML } from '@/lib/parser/xmlParser'
import { parseHAEJson } from '@/lib/parser/jsonParser'
import { saveMetrics, loadMetrics } from '@/lib/storage/db'
import { checkBackend, fetchMetrics, uploadXML, type BackendStatus } from '@/lib/api'

const DEFAULT_PROFILE: UserProfile = {
  age: 32,
  sex: 'male',
  maxHR: undefined,
  baselineSleepHours: undefined,
}

function buildHealthspan(metrics: DayMetrics[], profile: UserProfile): HealthspanResult | null {
  if (metrics.length < 7) return null
  const recent = metrics.slice(-42)
  const avg = (arr: (number | null)[]) => {
    const vals = arr.filter((v): v is number => v !== null)
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null
  }
  const avgRHR = avg(recent.map(m => m.rhr))
  const avgVO2 = avg(recent.map(m => m.vo2Max))
  const avgSleep = avg(recent.map(m => m.sleep?.totalMinutes ?? null))
  const avgConsistency = avg(recent.map(m => m.sleep?.consistency ?? null))
  if (!avgRHR) return null
  return computeHealthspan({
    sleepDuration: (avgSleep ?? 420) / 60,
    sleepConsistency: avgConsistency ?? 80,
    dailySteps: 7000,
    moderateMinutes: 180,
    vigorousMinutes: 60,
    strengthSessions: 2,
    vo2Max: avgVO2 ?? 45,
    rhr: avgRHR,
    leanBodyMassPct: 75,
  }, profile.age, profile.sex)
}

export default function App() {
  const [metrics, setMetrics] = useState<DayMetrics[]>([])
  const [trainingLoad, setTrainingLoad] = useState<TrainingLoad[]>([])
  const [healthspan, setHealthspan] = useState<HealthspanResult | null>(null)
  const [selectedDate, setSelectedDate] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [showImport, setShowImport] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [profile] = useState<UserProfile>(DEFAULT_PROFILE)
  const [dataSource, setDataSource] = useState<string>('')
  const [backendStatus, setBackendStatus] = useState<BackendStatus | null>(null)

  const applyMetrics = useCallback((m: DayMetrics[], source = '') => {
    const tl = computeTrainingLoad(m.map(d => ({ date: d.date, strain: d.strain ?? 0 })))
    const hs = buildHealthspan(m, profile)
    setMetrics(m)
    setTrainingLoad(tl)
    setHealthspan(hs)
    setSelectedDate(m[m.length - 1]?.date ?? '')
    setDataSource(source)
    saveMetrics(m).catch(() => {})
  }, [profile])

  useEffect(() => {
    async function init() {
      const status = await checkBackend()
      setBackendStatus(status)
      if (status && status.computedDays > 0) {
        const backendMetrics = await fetchMetrics()
        if (backendMetrics?.length) {
          applyMetrics(backendMetrics as DayMetrics[], 'backend')
          return
        }
      }
      try {
        const m = await loadMetrics()
        if (m?.length) { applyMetrics(m, 'cached'); return }
      } catch { /* ignore */ }
      applyMetrics(generateSampleMetrics(42), 'sample')
    }
    init()
  }, [applyMetrics])

  const handleImport = useCallback(async (file: File, type: 'xml' | 'hae-json' | 'sample') => {
    setShowImport(false)
    setIsLoading(true)
    setError(null)
    try {
      if (type === 'sample') {
        applyMetrics(generateSampleMetrics(42), 'sample')
        return
      }
      let rawData
      if (type === 'xml') {
        const isZip = file.name.endsWith('.zip')
        if (isZip) {
          const { parseZipExport } = await import('@/lib/parser/jsonParser')
          rawData = await parseZipExport(file)
        } else {
          const text = await file.text()
          if (backendStatus) {
            const result = await uploadXML(text)
            if (result) {
              await new Promise(r => setTimeout(r, 2000))
              const backendMetrics = await fetchMetrics()
              if (backendMetrics?.length) {
                applyMetrics(backendMetrics as DayMetrics[], file.name)
                return
              }
            }
          }
          rawData = await parseAppleHealthXML(text)
        }
      } else {
        const text = await file.text()
        const payload = JSON.parse(text)
        rawData = parseHAEJson(payload)
      }
      const days = groupIntoPhysiologicalDays(rawData)
      if (!days.length) throw new Error('No physiological days found. Check data has sleep stages from Apple Watch.')
      const computed = computeAllMetrics(days, profile)
      applyMetrics(computed, file.name)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Import failed')
    } finally {
      setIsLoading(false)
    }
  }, [profile, applyMetrics, backendStatus])

  return (
    <div className="min-h-screen" style={{ background: '#060610', color: '#e8eaf6' }}>
      {/* Canvas particle + grid background */}
      <BiometricBackground />

      {/* ── Header ─────────────────────────────────── */}
      <header className="sticky top-0 z-40 border-b" style={{
        background: 'rgba(6,6,16,0.88)',
        borderColor: 'rgba(26,26,48,0.8)',
        backdropFilter: 'blur(16px)',
      }}>
        {/* Top accent line */}
        <div className="h-px" style={{
          background: 'linear-gradient(90deg, transparent, rgba(0,229,160,0.4), rgba(77,159,255,0.3), transparent)',
        }} />

        <div className="max-w-7xl mx-auto px-3 sm:px-4 py-2.5 sm:py-3 flex items-center gap-2 sm:gap-4">
          {/* Logo */}
          <div className="flex items-center gap-2.5 mr-4">
            <div style={{ position: 'relative', width: 24, height: 24 }}>
              <div style={{
                position: 'absolute',
                inset: 0,
                borderRadius: '50%',
                border: '1.5px solid #00e5a0',
                animation: 'breathe 3s ease-in-out infinite',
                boxShadow: '0 0 10px rgba(0,229,160,0.4)',
              }} />
              <div style={{
                position: 'absolute',
                inset: 6,
                borderRadius: '50%',
                background: '#00e5a0',
                boxShadow: '0 0 8px rgba(0,229,160,0.6)',
              }} />
            </div>
            <span style={{
              fontFamily: 'Orbitron, monospace',
              fontWeight: 600,
              fontSize: '0.85rem',
              letterSpacing: '0.12em',
              color: '#e8eaf6',
            }}>
              OPENWHOOP
            </span>
          </div>

          {/* Data source badge — hidden on mobile */}
          {dataSource && (
            <span className="hidden sm:inline" style={{
              fontFamily: 'Share Tech Mono, monospace',
              fontSize: '0.65rem',
              letterSpacing: '0.1em',
              padding: '2px 8px',
              borderRadius: '4px',
              border: '1px solid rgba(26,26,48,0.8)',
              color: '#5a5a7a',
              background: 'rgba(13,13,26,0.6)',
            }}>
              {dataSource === 'sample' ? '⚡ DEMO' : dataSource === 'cached' ? '◈ CACHED' : dataSource === 'backend' ? '▶ BACKEND' : `◈ ${dataSource.toUpperCase().slice(0, 12)}`}
            </span>
          )}

          {/* Backend status — dot only on mobile */}
          <span style={{
            fontFamily: 'Share Tech Mono, monospace',
            fontSize: '0.62rem',
            letterSpacing: '0.08em',
            padding: '2px 8px',
            borderRadius: '20px',
            border: `1px solid ${backendStatus ? 'rgba(0,229,160,0.25)' : 'rgba(26,26,48,0.8)'}`,
            color: backendStatus ? '#00e5a0' : '#5a5a7a',
            background: backendStatus ? 'rgba(0,229,160,0.06)' : 'transparent',
          }}>
            <span className="sm:hidden">{backendStatus ? '●' : '○'}</span>
            <span className="hidden sm:inline">{backendStatus ? '● BACKEND' : '○ OFFLINE'}</span>
          </span>

          <div style={{ flex: 1 }} />

          {/* Stats */}
          {metrics.length > 0 && (
            <span style={{
              fontFamily: 'Share Tech Mono, monospace',
              fontSize: '0.65rem',
              color: '#5a5a7a',
              letterSpacing: '0.06em',
            }} className="hidden sm:block">
              {metrics.length} DAYS · {metrics[0]?.date} → {metrics[metrics.length - 1]?.date}
            </span>
          )}

          {/* Import button */}
          <button
            onClick={() => setShowImport(true)}
            style={{
              fontFamily: 'Rajdhani, sans-serif',
              fontWeight: 600,
              fontSize: '0.8rem',
              letterSpacing: '0.12em',
              padding: '6px 16px',
              borderRadius: '8px',
              border: '1px solid rgba(0,229,160,0.3)',
              color: '#00e5a0',
              background: 'rgba(0,229,160,0.06)',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
            }}
            onMouseEnter={e => {
              (e.target as HTMLElement).style.background = 'rgba(0,229,160,0.12)'
              ;(e.target as HTMLElement).style.borderColor = 'rgba(0,229,160,0.5)'
              ;(e.target as HTMLElement).style.boxShadow = '0 0 16px rgba(0,229,160,0.15)'
            }}
            onMouseLeave={e => {
              (e.target as HTMLElement).style.background = 'rgba(0,229,160,0.06)'
              ;(e.target as HTMLElement).style.borderColor = 'rgba(0,229,160,0.3)'
              ;(e.target as HTMLElement).style.boxShadow = ''
            }}
          >
            ↑ IMPORT
          </button>
        </div>
      </header>

      {/* ── Main ──────────────────────────────────── */}
      <main className="max-w-7xl mx-auto px-3 sm:px-4 py-4 sm:py-6" style={{ position: 'relative', zIndex: 1 }}>
        {isLoading && (
          <div className="flex items-center justify-center py-24">
            <div className="text-center space-y-4">
              <div style={{
                width: 48, height: 48,
                border: '2px solid rgba(0,229,160,0.2)',
                borderTopColor: '#00e5a0',
                borderRadius: '50%',
                animation: 'spin 0.8s linear infinite',
                margin: '0 auto',
                boxShadow: '0 0 20px rgba(0,229,160,0.3)',
              }} />
              <p style={{ fontFamily: 'Share Tech Mono, monospace', fontSize: '0.75rem', color: '#5a5a7a', letterSpacing: '0.15em' }}>
                PARSING HEALTH DATA
              </p>
            </div>
          </div>
        )}

        {error && (
          <div style={{
            background: 'rgba(245,66,66,0.08)',
            border: '1px solid rgba(245,66,66,0.25)',
            borderRadius: '12px',
            padding: '16px',
            marginBottom: '16px',
          }}>
            <p style={{ fontFamily: 'Share Tech Mono, monospace', fontSize: '0.8rem', color: '#f54242' }}>{error}</p>
            <button
              onClick={() => setError(null)}
              style={{ fontSize: '0.7rem', color: '#5a5a7a', marginTop: '8px', fontFamily: 'Rajdhani, sans-serif', cursor: 'pointer', background: 'none', border: 'none' }}
            >
              DISMISS
            </button>
          </div>
        )}

        {!isLoading && metrics.length > 0 && (
          <Dashboard
            metrics={metrics}
            trainingLoad={trainingLoad}
            healthspan={healthspan}
            selectedDate={selectedDate}
            onDateChange={setSelectedDate}
          />
        )}
      </main>

      {/* ── Import Modal ─────────────────────────── */}
      {showImport && (
        <ImportModal onImport={handleImport} onClose={() => setShowImport(false)} />
      )}

      {/* ── Footer ──────────────────────────────── */}
      <footer style={{
        borderTop: '1px solid rgba(26,26,48,0.8)',
        marginTop: '48px',
        padding: '16px 0',
        position: 'relative',
        zIndex: 1,
      }}>
        <div className="max-w-7xl mx-auto px-4 flex justify-between items-center">
          <span style={{ fontFamily: 'Rajdhani, sans-serif', fontSize: '0.72rem', color: '#5a5a7a', letterSpacing: '0.08em' }}>
            OPENWHOOP — OPEN-SOURCE APPLE WATCH × WHOOP DASHBOARD
          </span>
          <span style={{ fontFamily: 'Share Tech Mono, monospace', fontSize: '0.65rem', color: '#3a3a5a', letterSpacing: '0.06em' }}>
            ALL ALGORITHMS CITED · NO BLACK BOXES
          </span>
        </div>
      </footer>
    </div>
  )
}
