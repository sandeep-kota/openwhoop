import { useState, useMemo } from 'react'
import type { DayMetrics, TrainingLoad, HealthspanResult } from '@/types'
import { RecoveryRing } from './RecoveryRing'
import { StrainArc } from './StrainArc'
import { SleepHypnogram } from './SleepHypnogram'
import { HRVTrend } from './HRVTrend'
import { HealthspanWheel } from './HealthspanWheel'
import { FormulaInspector } from './FormulaInspector'
import { MetricCard } from './MetricCard'
import { TrainingLoadChart } from './TrainingLoadChart'
import { TiltCard } from './TiltCard'
import { generateSampleSleepStages } from '@/lib/sampleData'

interface Props {
  metrics: DayMetrics[]
  trainingLoad: TrainingLoad[]
  healthspan: HealthspanResult | null
  selectedDate: string
  onDateChange: (date: string) => void
}

function fmtMin(min: number): string {
  const h = Math.floor(min / 60)
  const m = min % 60
  return h > 0 ? `${h}h ${m}m` : `${m}m`
}

const TABS = [
  { id: 'overview', label: 'OVERVIEW', icon: '◈' },
  { id: 'sleep', label: 'SLEEP', icon: '◑' },
  { id: 'healthspan', label: 'LIFESPAN', icon: '◎' },
  { id: 'training', label: 'TRAINING', icon: '▲' },
] as const

type TabId = typeof TABS[number]['id']

function CompactRing({
  value, max = 100, unit = '%', color, size = 112,
  label, sublabel, onTap,
}: {
  value: number | null; max?: number; unit?: string; color: string
  size?: number; label: string; sublabel?: string; onTap?: () => void
}) {
  const cx = size / 2, cy = size / 2
  const sw = Math.round(size * 0.082)
  const r = (size - sw) / 2 - 2
  const pct = value != null ? Math.max(0, Math.min(value / max, 1)) : 0
  const startDeg = 120, totalDeg = 300
  const sweepDeg = pct * totalDeg
  const toRad = (d: number) => (d - 90) * Math.PI / 180
  const ptX = (d: number) => cx + r * Math.cos(toRad(d))
  const ptY = (d: number) => cy + r * Math.sin(toRad(d))
  const sx = ptX(startDeg), sy = ptY(startDeg)
  const tex = ptX(startDeg + totalDeg), tey = ptY(startDeg + totalDeg)
  const ex = ptX(startDeg + sweepDeg), ey = ptY(startDeg + sweepDeg)
  const track = `M ${sx} ${sy} A ${r} ${r} 0 1 1 ${tex} ${tey}`
  const fill = pct > 0.002 ? `M ${sx} ${sy} A ${r} ${r} 0 ${sweepDeg > 180 ? 1 : 0} 1 ${ex} ${ey}` : ''
  const display = value != null ? (max === 21 ? value.toFixed(1) : Math.round(value).toString()) : '—'
  const fs = size * (display.length > 3 ? 0.22 : 0.27)
  return (
    <button onClick={onTap} className="flex flex-col items-center gap-1 active:scale-95 transition-transform select-none"
      style={{ WebkitTapHighlightColor: 'transparent' }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <path d={track} fill="none" stroke="#232336" strokeWidth={sw} strokeLinecap="round" />
        {fill && <path d={fill} fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round"
          style={{ filter: `drop-shadow(0 0 5px ${color}99)` }} />}
        <text x={cx} y={unit ? cy - size * 0.04 : cy} textAnchor="middle" dominantBaseline="middle"
          fontSize={fs} fontFamily="Share Tech Mono, monospace" fill="#ffffff">{display}</text>
        {unit && <text x={cx + size * 0.13} y={cy - size * 0.13} textAnchor="start" dominantBaseline="middle"
          fontSize={size * 0.1} fontFamily="Rajdhani, sans-serif" fill="#ffffff" opacity={0.72}>{unit}</text>}
      </svg>
      <div style={{ fontFamily: 'Rajdhani, sans-serif', fontWeight: 700, fontSize: '0.68rem',
        letterSpacing: '0.12em', color: '#6b6b80', display: 'flex', alignItems: 'center', gap: 2 }}>
        {label} <span style={{ opacity: 0.45 }}>›</span>
      </div>
      {sublabel && <div style={{ fontFamily: 'Rajdhani, sans-serif', fontSize: '0.6rem', color,
        letterSpacing: '0.08em', marginTop: -3 }}>{sublabel}</div>}
    </button>
  )
}

export function Dashboard({ metrics, trainingLoad, healthspan, selectedDate, onDateChange }: Props) {
  const [activeTab, setActiveTab] = useState<TabId>('overview')
  const [showFormulas, setShowFormulas] = useState(false)

  const current = useMemo(() =>
    metrics.find(m => m.date === selectedDate) ?? metrics[metrics.length - 1],
    [metrics, selectedDate]
  )

  const sampleStages = useMemo(() => generateSampleSleepStages(selectedDate), [selectedDate])
  const sleepStages = current?.sleep?.stages.length ? current.sleep.stages : sampleStages

  if (!current) return (
    <div className="flex items-center justify-center h-64 font-mono text-text-muted">No data loaded</div>
  )

  const s = current.sleep
  const allDates = metrics.map(m => m.date)
  const idx = allDates.indexOf(selectedDate)

  return (
    <>
    <div className="space-y-4 animate-reveal pb-20 md:pb-0">

      {/* ── Tab navigation (desktop top) ───────────────── */}
      <div className="hidden md:flex gap-1 p-1 rounded-xl border border-border bg-bg-card/60 backdrop-blur-sm relative overflow-hidden">
        {/* Subtle scan line on nav */}
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent-green/30 to-transparent" />
        {TABS.map(({ id, label, icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`flex-1 py-2 px-3 rounded-lg tab-nav-item transition-all relative overflow-hidden ${
              activeTab === id
                ? 'text-accent-green'
                : 'text-text-muted hover:text-text-primary'
            }`}
            style={activeTab === id ? {
              background: 'rgba(0,229,160,0.06)',
              boxShadow: '0 0 20px rgba(0,229,160,0.08), inset 0 0 12px rgba(0,229,160,0.04)',
            } : undefined}
          >
            {activeTab === id && (
              <span className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-accent-green/60 to-transparent" />
            )}
            <span className="mr-1.5 opacity-70">{icon}</span>
            {label}
          </button>
        ))}
      </div>

      {/* ── OVERVIEW TAB ─────────────────────────────────────────── */}
      {activeTab === 'overview' && (
        <div className="space-y-4">

          {/* ══ MOBILE: WHOOP-style home ══════════════════════════════ */}
          <div className="md:hidden space-y-3">

            {/* 3-ring hero row */}
            <div className="flex justify-around items-end px-1 pt-3 pb-2">
              <CompactRing
                value={s ? Math.round(s.performance) : null}
                max={100} unit="%" color="#7aaec8" size={110}
                label="SLEEP"
                sublabel={s ? fmtMin(s.totalMinutes) : undefined}
                onTap={() => setActiveTab('sleep')}
              />
              <CompactRing
                value={current.recovery}
                max={100} unit="%"
                color={current.recoveryZone === 'green' ? '#00e5a0' : current.recoveryZone === 'yellow' ? '#f5c842' : current.recoveryZone === 'red' ? '#f54242' : '#5a5a7a'}
                size={130}
                label="RECOVERY"
                sublabel={current.recoveryZone?.toUpperCase()}
              />
              <CompactRing
                value={current.strain}
                max={21} unit="" color="#4d9fff" size={110}
                label="STRAIN"
                sublabel={current.strainZone?.toUpperCase()}
                onTap={() => setActiveTab('training')}
              />
            </div>

            {/* Monitor cards */}
            <div className="grid grid-cols-2 gap-3">
              {/* Health Monitor */}
              <div className="rounded-2xl p-4" style={{ background: 'rgba(18,18,30,0.97)', border: '1px solid rgba(30,30,50,0.9)' }}>
                <div style={{ fontFamily: 'Rajdhani, sans-serif', fontWeight: 700, fontSize: '0.78rem', letterSpacing: '0.1em', color: '#b0b0c8', lineHeight: 1.4, marginBottom: 12 }}>
                  HEALTH<br/>MONITOR
                </div>
                {(() => {
                  const present = [current.hrv, current.rhr, current.respiratoryRate, current.spo2?.avgPct, current.skinTempDelta != null ? 1 : null].filter(v => v != null).length
                  const allGood = present >= 3
                  return (
                    <div className="flex items-center gap-2">
                      <div style={{
                        width: 26, height: 26, borderRadius: 7, flexShrink: 0,
                        background: allGood ? 'rgba(0,229,160,0.18)' : 'rgba(245,200,66,0.18)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: '0.85rem', color: allGood ? '#00e5a0' : '#f5c842',
                      }}>✓</div>
                      <div>
                        <div style={{ fontFamily: 'Rajdhani, sans-serif', fontWeight: 700, fontSize: '0.68rem', color: allGood ? '#00e5a0' : '#f5c842', letterSpacing: '0.06em' }}>
                          {allGood ? 'WITHIN RANGE' : 'LIMITED DATA'}
                        </div>
                        <div style={{ fontFamily: 'Rajdhani, sans-serif', fontSize: '0.62rem', color: '#5a5a7a' }}>
                          {present}/5 Metrics
                        </div>
                      </div>
                    </div>
                  )
                })()}
              </div>

              {/* Stress Monitor */}
              <div className="rounded-2xl p-4" style={{ background: 'rgba(18,18,30,0.97)', border: '1px solid rgba(30,30,50,0.9)' }}>
                <div style={{ fontFamily: 'Rajdhani, sans-serif', fontWeight: 700, fontSize: '0.78rem', letterSpacing: '0.1em', color: '#b0b0c8', lineHeight: 1.4, marginBottom: 12 }}>
                  STRESS<br/>MONITOR
                </div>
                {(() => {
                  const sl = current.stressLevel
                  const lbl = sl == null ? null : sl > 2 ? 'HIGH' : sl > 1 ? 'ELEVATED' : 'LOW'
                  const sc = sl == null ? '#5a5a7a' : sl > 2 ? '#f5c842' : sl > 1 ? '#f5a042' : '#00e5a0'
                  return (
                    <div className="flex items-baseline gap-2">
                      <span style={{ fontFamily: 'Share Tech Mono, monospace', fontSize: '1.7rem', color: sc, lineHeight: 1 }}>
                        {sl?.toFixed(1) ?? '—'}
                      </span>
                      {lbl && <div style={{ fontFamily: 'Rajdhani, sans-serif', fontWeight: 700, fontSize: '0.7rem', color: sc, letterSpacing: '0.06em' }}>{lbl}</div>}
                    </div>
                  )
                })()}
              </div>
            </div>

            {/* My Day */}
            <div className="pt-1">
              <div style={{ fontFamily: 'Rajdhani, sans-serif', fontWeight: 700, fontSize: '1.25rem', color: '#e8eaf6', marginBottom: 10 }}>My Day</div>
              <div className="space-y-2">
                {s && (
                  <button onClick={() => setActiveTab('sleep')} className="w-full flex items-center gap-3 rounded-2xl active:scale-98 transition-transform text-left"
                    style={{ background: 'rgba(18,18,30,0.97)', border: '1px solid rgba(30,30,50,0.9)', padding: '11px 14px' }}>
                    <div style={{ width: 54, height: 40, borderRadius: 12, background: 'linear-gradient(135deg, #1e2d4a, #141e38)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.25rem', flexShrink: 0 }}>🌙</div>
                    <div className="flex-1 min-w-0">
                      <div style={{ fontFamily: 'Rajdhani, sans-serif', fontWeight: 700, fontSize: '0.88rem', color: '#e8eaf6', letterSpacing: '0.05em' }}>SLEEP</div>
                      <div style={{ fontFamily: 'Share Tech Mono, monospace', fontSize: '0.62rem', color: '#5a5a7a' }}>{fmtMin(s.totalMinutes)} · {Math.round(s.performance)}% performance</div>
                    </div>
                    <div style={{ fontFamily: 'Share Tech Mono, monospace', fontSize: '0.8rem', color: '#b06fff', fontWeight: 700, flexShrink: 0 }}>{Math.round(s.performance)}%</div>
                  </button>
                )}
                {current.strain != null && current.strain > 0 && (
                  <button onClick={() => setActiveTab('training')} className="w-full flex items-center gap-3 rounded-2xl active:scale-98 transition-transform text-left"
                    style={{ background: 'rgba(18,18,30,0.97)', border: '1px solid rgba(30,30,50,0.9)', padding: '11px 14px' }}>
                    <div style={{ width: 54, height: 40, borderRadius: 12, background: 'linear-gradient(135deg, #162038, #0e1628)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Share Tech Mono, monospace', fontSize: '1rem', fontWeight: 700, color: '#4d9fff', flexShrink: 0 }}>{current.strain.toFixed(1)}</div>
                    <div className="flex-1 min-w-0">
                      <div style={{ fontFamily: 'Rajdhani, sans-serif', fontWeight: 700, fontSize: '0.88rem', color: '#e8eaf6', letterSpacing: '0.05em' }}>TODAY'S STRAIN</div>
                      <div style={{ fontFamily: 'Share Tech Mono, monospace', fontSize: '0.62rem', color: '#5a5a7a' }}>{current.strainZone?.toUpperCase() ?? 'LIGHT'} · {current.hrv?.toFixed(0) ?? '—'} ms HRV</div>
                    </div>
                    <div style={{ fontFamily: 'Share Tech Mono, monospace', fontSize: '0.8rem', color: '#4d9fff', fontWeight: 700, flexShrink: 0 }}>{current.strain.toFixed(1)}</div>
                  </button>
                )}
              </div>
            </div>

            {/* Mobile 28-day trend */}
            <TiltCard className="p-4" glowColor="rgba(0,229,160,0.05)" intensity={2}>
              <div className="data-label mb-3 flex items-center justify-between">
                <span>28-DAY TRENDS</span>
                <span className="font-mono text-xs text-text-muted">{selectedDate}</span>
              </div>
              <HRVTrend metrics={metrics} selectedDate={selectedDate} />
            </TiltCard>
          </div>

          {/* ══ DESKTOP: rich 3-card layout ══════════════════════════ */}
          <div className="hidden md:block space-y-4">

            <div className="grid md:grid-cols-3 gap-3">
              {/* Recovery */}
              <TiltCard
                className="p-5 flex flex-col items-center gap-3 hud-corners border-holo"
                glowColor={`rgba(${current.recoveryZone === 'green' ? '0,229,160' : current.recoveryZone === 'yellow' ? '245,200,66' : '245,66,66'}, 0.15)`}
                intensity={6}
              >
                <div className="data-label w-full flex justify-between items-center">
                  <span>RECOVERY STATUS</span>
                  <span className="font-mono text-xs" style={{ color: current.recoveryZone === 'green' ? '#00e5a0' : current.recoveryZone === 'yellow' ? '#f5c842' : '#f54242' }}>
                    {current.date}
                  </span>
                </div>
                <RecoveryRing score={current.recovery} zone={current.recoveryZone} hrvZ={current.hrvZScore} size={172} />
                <div className="grid grid-cols-2 gap-2 w-full">
                  <MetricCard label="HRV" value={current.hrv?.toFixed(1) ?? '—'} unit="ms" color="#00e5a0" />
                  <MetricCard label="RHR" value={current.rhr ?? '—'} unit="bpm" color="#f54242" />
                  <MetricCard label="Resp Rate" value={current.respiratoryRate?.toFixed(1) ?? '—'} unit="br/m" />
                  <MetricCard label="SpO₂" value={current.spo2?.avgPct?.toFixed(1) ?? '—'} unit="%" color="#4d9fff" />
                </div>
              </TiltCard>

              {/* Strain */}
              <TiltCard className="p-5 flex flex-col items-center gap-3" glowColor="rgba(77,159,255,0.12)" intensity={6}>
                <div className="data-label w-full flex justify-between items-center">
                  <span>STRAIN LOAD</span>
                  <span className="font-mono text-xs text-accent-blue">0 – 21</span>
                </div>
                <StrainArc strain={current.strain} zone={current.strainZone} zoneMinutes={current.zoneMinutes} size={180} />
                <div className="grid grid-cols-2 gap-2 w-full">
                  <MetricCard label="Stress" value={current.stressLevel?.toFixed(1) ?? '—'} unit="/3" color="#b06fff" />
                  <MetricCard label="Skin Temp"
                    value={current.skinTempDelta != null ? (current.skinTempDelta >= 0 ? '+' : '') + current.skinTempDelta : '—'}
                    unit="°C" color={current.skinTempDelta && current.skinTempDelta > 0.5 ? '#f54242' : '#00e5a0'} />
                  <MetricCard label="VO₂ Max" value={current.vo2Max ?? '—'} unit="mL/kg" color="#4d9fff" className="col-span-2" />
                </div>
              </TiltCard>

              {/* Sleep */}
              <TiltCard className="p-5 flex flex-col gap-3" glowColor="rgba(176,111,255,0.12)" intensity={6}>
                <div className="data-label flex justify-between items-center">
                  <span>SLEEP ANALYSIS</span>
                  <span className="font-mono text-accent-purple text-lg font-bold">
                    {s ? Math.round(s.performance) : '—'}<span className="text-xs text-text-muted">%</span>
                  </span>
                </div>
                {s && (
                  <div className="relative h-2 bg-border rounded-full overflow-hidden">
                    <div className="absolute inset-y-0 left-0 rounded-full transition-all duration-700" style={{
                      width: `${Math.min(100, s.performance)}%`,
                      background: s.performance >= 85 ? 'linear-gradient(90deg, #6a4fff, #b06fff)' : s.performance >= 70 ? 'linear-gradient(90deg, #4d7ab0, #4d9fff)' : 'linear-gradient(90deg, #a03030, #f54242)',
                      boxShadow: '0 0 8px rgba(176,111,255,0.4)',
                    }} />
                  </div>
                )}
                {s && (
                  <div className="space-y-2">
                    {([['DEEP', s.deepMinutes, '#b06fff'], ['REM', s.remMinutes, '#4d9fff'], ['LIGHT', s.lightMinutes, '#4d7ab0'], ['AWAKE', s.awakeMinutes, '#f5c842']] as [string, number, string][]).map(([lbl, mins, clr]) => (
                      <div key={lbl} className="flex items-center gap-2">
                        <span className="data-label w-10 shrink-0" style={{ color: clr }}>{lbl}</span>
                        <div className="flex-1 rounded-full h-1.5 overflow-hidden bg-bg-primary">
                          <div className="h-full rounded-full transition-all duration-700" style={{ width: `${Math.min(100, mins / (s.totalMinutes || 1) * 100)}%`, backgroundColor: clr, boxShadow: `0 0 6px ${clr}60` }} />
                        </div>
                        <span className="font-mono text-xs text-text-muted w-12 text-right shrink-0">{fmtMin(mins)}</span>
                      </div>
                    ))}
                  </div>
                )}
                <div className="hud-sep" />
                <div className="grid grid-cols-2 gap-2">
                  <MetricCard label="Total Sleep" value={s ? fmtMin(s.totalMinutes) : '—'} color="#b06fff" />
                  <MetricCard label="Sleep Need" value={s ? fmtMin(s.needed) : '—'} />
                  <MetricCard label="Efficiency" value={s?.efficiency ?? '—'} unit="%" />
                  <MetricCard label="Debt" value={s ? fmtMin(s.debt) : '—'} color={s && s.debt > 60 ? '#f54242' : '#00e5a0'} />
                </div>
              </TiltCard>
            </div>

            {/* 28-day trends */}
            <TiltCard className="p-5" glowColor="rgba(0,229,160,0.06)" intensity={3}>
              <div className="data-label mb-4 flex items-center gap-3">
                <span>28-DAY BIOMETRIC TRENDS</span>
                <div className="flex-1 hud-sep" />
                <span className="font-mono text-xs text-text-muted">{selectedDate}</span>
              </div>
              <HRVTrend metrics={metrics} selectedDate={selectedDate} />
            </TiltCard>

            {/* Formula inspector */}
            <TiltCard className="p-5" glowColor="rgba(0,229,160,0.04)" intensity={2}>
              <button className="w-full flex justify-between items-center group" onClick={() => setShowFormulas(v => !v)}>
                <span className="data-label group-hover:text-text-primary transition-colors">⟨/⟩ FORMULA TRANSPARENCY</span>
                <span className="font-mono text-xs text-accent-green opacity-60 group-hover:opacity-100 transition-opacity">
                  {showFormulas ? '▲ collapse' : '▼ expand'}
                </span>
              </button>
              {showFormulas && (
                <div className="mt-4 border-t border-border pt-4">
                  <FormulaInspector metrics={current} />
                </div>
              )}
            </TiltCard>
          </div>
        </div>
      )}

      {/* ── SLEEP TAB ─────────────────────────────────────── */}
      {activeTab === 'sleep' && (
        <div className="space-y-4">
          <TiltCard className="p-5 scan-effect" glowColor="rgba(176,111,255,0.1)" intensity={2}>
            <div className="data-label mb-4">SLEEP HYPNOGRAM — STAGE TIMELINE</div>
            <SleepHypnogram stages={sleepStages} width={700} height={190} />
          </TiltCard>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <TiltCard className="p-4" glowColor="rgba(176,111,255,0.1)">
              <MetricCard label="Performance" value={s ? `${Math.round(s.performance)}%` : '—'} color="#b06fff" />
            </TiltCard>
            <TiltCard className="p-4" glowColor="rgba(77,159,255,0.1)">
              <MetricCard label="Restorative" value={s ? `${s.restorativePct}%` : '—'} color="#4d9fff"
                sub={<span className="data-label" style={{ fontSize: '0.6rem' }}>target: 40–50%</span>} />
            </TiltCard>
            <TiltCard className="p-4">
              <MetricCard label="Efficiency" value={s ? `${s.efficiency}%` : '—'}
                sub={<span className="data-label" style={{ fontSize: '0.6rem' }}>target: ≥85%</span>} />
            </TiltCard>
            <TiltCard className="p-4" glowColor="rgba(0,229,160,0.1)">
              <MetricCard label="Consistency" value={s?.consistency ?? '—'} unit="%" color="#00e5a0" />
            </TiltCard>
          </div>

          <div className="grid grid-cols-3 md:grid-cols-3 gap-3">
            <TiltCard className="p-4" glowColor="rgba(176,111,255,0.12)">
              <MetricCard label="Deep (SWS)" value={s ? fmtMin(s.deepMinutes) : '—'} color="#b06fff" />
            </TiltCard>
            <TiltCard className="p-4" glowColor="rgba(77,159,255,0.12)">
              <MetricCard label="REM" value={s ? fmtMin(s.remMinutes) : '—'} color="#4d9fff" />
            </TiltCard>
            <TiltCard className="p-4">
              <MetricCard label="Light" value={s ? fmtMin(s.lightMinutes) : '—'} />
            </TiltCard>
          </div>

          <TiltCard className="p-5" intensity={2}>
            <div className="data-label mb-3">SLEEP DEBT ACCUMULATION</div>
            <div className="flex items-center gap-4">
              <div className="flex-1 bg-border rounded-full h-2 overflow-hidden relative">
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{
                    width: `${Math.min(100, (s?.debt ?? 0) / 300 * 100)}%`,
                    background: 'linear-gradient(90deg, #f54242, #ff6060)',
                    boxShadow: '0 0 8px rgba(245,66,66,0.5)',
                  }}
                />
              </div>
              <span className="font-mono text-sm text-text-primary whitespace-nowrap">
                {s ? fmtMin(s.debt) : '—'} behind
              </span>
            </div>
            <p className="text-xs text-text-muted mt-3 font-sans">
              Optimal: &lt;30 min debt · Capped at 5hr · Source: Van Dongen et al. (2003) Sleep 26(2)
            </p>
          </TiltCard>
        </div>
      )}

      {/* ── HEALTHSPAN TAB ──────────────────────────────────── */}
      {activeTab === 'healthspan' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <TiltCard className="p-5 flex flex-col items-center" glowColor="rgba(0,229,160,0.1)" intensity={4}>
              <div className="data-label w-full mb-3">BIOLOGICAL AGE RADAR</div>
              <HealthspanWheel result={healthspan} size={270} />
              <p className="text-xs text-text-muted mt-3 text-center leading-relaxed font-sans">
                9 contributors mapped to hazard ratios for all-cause mortality.
                Source: WHOOP Healthspan White Paper (2025)
              </p>
            </TiltCard>

            <div className="space-y-2">
              <div className="data-label mb-3">CONTRIBUTORS</div>
              {healthspan && Object.entries(healthspan.contributors).map(([key, delta]) => (
                <TiltCard
                  key={key}
                  className="px-4 py-3 flex items-center gap-3"
                  intensity={3}
                  glowColor={delta < 0 ? 'rgba(0,229,160,0.08)' : delta < 1 ? 'rgba(245,200,66,0.08)' : 'rgba(245,66,66,0.08)'}
                >
                  <div className="flex-1">
                    <div className="font-sans font-500 text-sm text-text-primary capitalize">
                      {key.replace(/([A-Z])/g, ' $1').trim()}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: delta < 0 ? '#00e5a0' : delta < 1 ? '#f5c842' : '#f54242' }}
                    />
                    <span className={`font-mono text-sm ${delta < 0 ? 'text-accent-green' : delta < 1 ? 'text-accent-yellow' : 'text-accent-red'}`}>
                      {delta >= 0 ? '+' : ''}{delta.toFixed(1)}yr
                    </span>
                  </div>
                </TiltCard>
              ))}
              {!healthspan && (
                <TiltCard className="p-4" intensity={2}>
                  <p className="text-text-muted text-sm font-sans leading-relaxed">
                    Healthspan requires 6+ weeks of data with VO₂ Max and lean body mass measurements.
                  </p>
                </TiltCard>
              )}
            </div>
          </div>

          {healthspan && (
            <div className="grid grid-cols-3 gap-3">
              <TiltCard className="p-4" glowColor={healthspan.ageDelta < 0 ? 'rgba(0,229,160,0.12)' : 'rgba(245,66,66,0.12)'}>
                <MetricCard label="WHOOP Age" value={healthspan.whoopAge} unit="yr"
                  color={healthspan.ageDelta < 0 ? '#00e5a0' : healthspan.ageDelta < 3 ? '#f5c842' : '#f54242'} />
              </TiltCard>
              <TiltCard className="p-4">
                <MetricCard label="Age Delta" value={(healthspan.ageDelta >= 0 ? '+' : '') + healthspan.ageDelta} unit="yr"
                  color={healthspan.ageDelta < 0 ? '#00e5a0' : '#f54242'} />
              </TiltCard>
              <TiltCard className="p-4">
                <MetricCard label="Pace of Aging" value={healthspan.paceOfAging.toFixed(1)} unit="×"
                  color={healthspan.paceOfAging < 1 ? '#00e5a0' : healthspan.paceOfAging < 1.5 ? '#f5c842' : '#f54242'}
                  sub={<span className="data-label" style={{ fontSize: '0.6rem' }}>{healthspan.paceOfAging < 1 ? 'aging slower ✓' : 'aging faster'}</span>} />
              </TiltCard>
            </div>
          )}
        </div>
      )}

      {/* ── TRAINING TAB ───────────────────────────────────── */}
      {activeTab === 'training' && (
        <div className="space-y-4">
          <TiltCard className="p-5" glowColor="rgba(77,159,255,0.08)" intensity={2}>
            <div className="data-label mb-4">CTL / ATL / TSB — BANISTER PERFORMANCE MODEL</div>
            <TrainingLoadChart data={trainingLoad} />
          </TiltCard>

          <div className="grid grid-cols-3 gap-3">
            {trainingLoad.length > 0 && (() => {
              const last = trainingLoad[trainingLoad.length - 1]
              return (
                <>
                  <TiltCard className="p-4" glowColor="rgba(77,159,255,0.12)">
                    <MetricCard label="CTL (Fitness)" value={last.ctl.toFixed(1)} color="#4d9fff"
                      sub={<span className="data-label" style={{ fontSize: '0.6rem' }}>42-day chronic load</span>} />
                  </TiltCard>
                  <TiltCard className="p-4" glowColor="rgba(245,66,66,0.12)">
                    <MetricCard label="ATL (Fatigue)" value={last.atl.toFixed(1)} color="#f54242"
                      sub={<span className="data-label" style={{ fontSize: '0.6rem' }}>7-day acute load</span>} />
                  </TiltCard>
                  <TiltCard className="p-4" glowColor={last.tsb > 0 ? 'rgba(0,229,160,0.12)' : last.tsb > -10 ? 'rgba(245,200,66,0.12)' : 'rgba(245,66,66,0.12)'}>
                    <MetricCard label="TSB (Form)" value={(last.tsb >= 0 ? '+' : '') + last.tsb.toFixed(1)}
                      color={last.tsb > 0 ? '#00e5a0' : last.tsb > -10 ? '#f5c842' : '#f54242'}
                      sub={<span className="data-label" style={{ fontSize: '0.6rem' }}>{last.tsb > 5 ? 'fresh' : last.tsb > -10 ? 'neutral' : 'fatigued'}</span>} />
                  </TiltCard>
                </>
              )
            })()}
          </div>

          <TiltCard className="p-5" intensity={2}>
            <div className="data-label mb-3">BANISTER MODEL FORMULA</div>
            <pre className="bg-bg-primary/60 border border-border rounded-lg p-4 text-xs font-mono text-text-muted leading-relaxed overflow-x-auto">
{`CTL(t) = CTL(t-1) × e^(-1/42) + Strain(t) × (1 - e^(-1/42))
ATL(t) = ATL(t-1) × e^(-1/7)  + Strain(t) × (1 - e^(-1/7))
TSB(t) = CTL(t) - ATL(t)

TSB > 0   → fresh  (positive form, ready to perform)
TSB −5–0  → neutral
TSB < −10 → fatigued (high load, incomplete recovery)`}
            </pre>
            <p className="text-xs text-text-muted mt-3 font-sans">
              Source: Morton RH et al. (1990) J Appl Physiol 69(3):1171–7 · Banister EW (1991)
            </p>
          </TiltCard>
        </div>
      )}

      {/* ── Date navigation ─────────────────────────────── */}
      <div className="flex items-center gap-2 bg-bg-card/60 border border-border rounded-xl px-4 py-2.5 backdrop-blur-sm">
        <button
          onClick={() => idx > 0 && onDateChange(allDates[idx - 1])}
          disabled={idx <= 0}
          className="text-text-muted hover:text-accent-green disabled:opacity-20 transition-colors font-mono text-sm px-3 py-1 rounded hover:bg-accent-green/10"
        >
          ◀
        </button>

        {/* Mini date timeline */}
        <div className="flex-1 flex items-center gap-1 overflow-hidden px-2">
          {allDates.slice(Math.max(0, idx - 4), idx + 5).map((date) => {
            const isSelected = date === selectedDate
            return (
              <button
                key={date}
                onClick={() => onDateChange(date)}
                className={`flex-1 h-1.5 rounded-full transition-all ${
                  isSelected ? 'bg-accent-green' : 'bg-border hover:bg-text-dim'
                }`}
                style={isSelected ? { boxShadow: '0 0 8px rgba(0,229,160,0.6)' } : undefined}
                title={date}
              />
            )
          })}
        </div>

        <span className="font-mono text-sm text-text-primary whitespace-nowrap px-2">
          {selectedDate}
        </span>

        <button
          onClick={() => idx < allDates.length - 1 && onDateChange(allDates[idx + 1])}
          disabled={idx >= allDates.length - 1}
          className="text-text-muted hover:text-accent-green disabled:opacity-20 transition-colors font-mono text-sm px-3 py-1 rounded hover:bg-accent-green/10"
        >
          ▶
        </button>
      </div>
    </div>

    {/* ── Mobile bottom nav bar (WHOOP-style) ─────────── */}
    <div
      className="md:hidden fixed bottom-0 left-0 right-0 z-50"
      style={{
        background: 'rgba(6,6,16,0.96)',
        borderTop: '1px solid rgba(26,26,48,0.9)',
        backdropFilter: 'blur(20px)',
      }}
    >
      {/* Top accent line */}
      <div style={{
        height: 1,
        background: 'linear-gradient(90deg, transparent, rgba(0,229,160,0.3), rgba(77,159,255,0.2), transparent)',
      }} />
      <div className="flex">
        {TABS.map(({ id, label, icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className="flex-1 flex flex-col items-center gap-0.5 py-3 transition-all relative"
            style={{
              color: activeTab === id ? '#00e5a0' : '#6b6b80',
              background: activeTab === id ? 'rgba(0,229,160,0.04)' : 'transparent',
            }}
          >
            <span style={{ fontSize: '1.1rem', lineHeight: 1 }}>{icon}</span>
            <span style={{
              fontFamily: 'Rajdhani, sans-serif',
              fontSize: '0.58rem',
              letterSpacing: '0.1em',
              fontWeight: 600,
            }}>
              {label}
            </span>
            {activeTab === id && (
              <span style={{
                position: 'absolute',
                bottom: 0,
                left: '50%',
                transform: 'translateX(-50%)',
                width: '32%',
                height: 2,
                borderRadius: '2px 2px 0 0',
                background: '#00e5a0',
                boxShadow: '0 0 8px rgba(0,229,160,0.6)',
              }} />
            )}
          </button>
        ))}
      </div>
    </div>
    </>
  )
}
