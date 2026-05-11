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
    <div className="space-y-4 animate-reveal">

      {/* ── Tab navigation ─────────────────────────────── */}
      <div className="flex gap-1 p-1 rounded-xl border border-border bg-bg-card/60 backdrop-blur-sm relative overflow-hidden">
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

          {/* Hero row */}
          <div className="grid grid-cols-12 gap-3">

            {/* Recovery — large hero card */}
            <TiltCard
              className="col-span-4 p-5 flex flex-col items-center gap-3 hud-corners border-holo"
              glowColor={`rgba(${current.recoveryZone === 'green' ? '0,229,160' : current.recoveryZone === 'yellow' ? '245,200,66' : '245,66,66'}, 0.15)`}
              intensity={6}
            >
              <div className="data-label w-full flex justify-between items-center">
                <span>RECOVERY STATUS</span>
                <span className="font-mono text-xs" style={{ color: current.recoveryZone === 'green' ? '#00e5a0' : current.recoveryZone === 'yellow' ? '#f5c842' : current.recoveryZone === 'red' ? '#f54242' : '#5a5a7a' }}>
                  {current.date}
                </span>
              </div>
              <RecoveryRing
                score={current.recovery}
                zone={current.recoveryZone}
                hrvZ={current.hrvZScore}
                size={172}
              />
              <div className="grid grid-cols-2 gap-2 w-full">
                <MetricCard label="HRV" value={current.hrv?.toFixed(1) ?? '—'} unit="ms" color="#00e5a0" />
                <MetricCard label="RHR" value={current.rhr ?? '—'} unit="bpm" color="#f54242" />
                <MetricCard label="Resp Rate" value={current.respiratoryRate?.toFixed(1) ?? '—'} unit="br/m" />
                <MetricCard label="SpO₂" value={current.spo2?.avgPct?.toFixed(1) ?? '—'} unit="%" color="#4d9fff" />
              </div>
            </TiltCard>

            {/* Strain */}
            <TiltCard
              className="col-span-4 p-5 flex flex-col items-center gap-3"
              glowColor="rgba(77,159,255,0.12)"
              intensity={6}
            >
              <div className="data-label w-full flex justify-between items-center">
                <span>STRAIN LOAD</span>
                <span className="font-mono text-xs text-accent-blue">0 – 21</span>
              </div>
              <StrainArc
                strain={current.strain}
                zone={current.strainZone}
                zoneMinutes={current.zoneMinutes}
                size={180}
              />
              <div className="grid grid-cols-2 gap-2 w-full">
                <MetricCard label="Stress" value={current.stressLevel?.toFixed(1) ?? '—'} unit="/3" color="#b06fff" />
                <MetricCard
                  label="Skin Temp"
                  value={current.skinTempDelta != null
                    ? (current.skinTempDelta >= 0 ? '+' : '') + current.skinTempDelta
                    : '—'}
                  unit="°C"
                  color={current.skinTempDelta && current.skinTempDelta > 0.5 ? '#f54242' : '#00e5a0'}
                />
                <MetricCard label="VO₂ Max" value={current.vo2Max ?? '—'} unit="mL/kg" color="#4d9fff" className="col-span-2" />
              </div>
            </TiltCard>

            {/* Sleep summary */}
            <TiltCard
              className="col-span-4 p-5 flex flex-col gap-3"
              glowColor="rgba(176,111,255,0.12)"
              intensity={6}
            >
              <div className="data-label flex justify-between items-center">
                <span>SLEEP ANALYSIS</span>
                <span className="font-mono text-accent-purple text-lg font-bold">
                  {s ? Math.round(s.performance) : '—'}<span className="text-xs text-text-muted">%</span>
                </span>
              </div>

              {/* Visual performance bar */}
              {s && (
                <div className="relative h-2 bg-border rounded-full overflow-hidden">
                  <div
                    className="absolute inset-y-0 left-0 rounded-full transition-all duration-700"
                    style={{
                      width: `${Math.min(100, s.performance)}%`,
                      background: s.performance >= 85 ? 'linear-gradient(90deg, #6a4fff, #b06fff)' : s.performance >= 70 ? 'linear-gradient(90deg, #4d7ab0, #4d9fff)' : 'linear-gradient(90deg, #a03030, #f54242)',
                      boxShadow: `0 0 8px rgba(176,111,255,0.4)`,
                    }}
                  />
                </div>
              )}

              {/* Stage breakdown */}
              {s && (
                <div className="space-y-2">
                  {([
                    ['DEEP', s.deepMinutes, '#b06fff', 'rgba(176,111,255,0.15)'],
                    ['REM', s.remMinutes, '#4d9fff', 'rgba(77,159,255,0.15)'],
                    ['LIGHT', s.lightMinutes, '#4d7ab0', 'rgba(77,122,176,0.1)'],
                    ['AWAKE', s.awakeMinutes, '#f5c842', 'rgba(245,200,66,0.1)'],
                  ] as [string, number, string, string][]).map(([label, mins, color, bg]) => (
                    <div key={label} className="flex items-center gap-2">
                      <span className="data-label w-10 shrink-0" style={{ color }}>{label}</span>
                      <div className="flex-1 rounded-full h-1.5 overflow-hidden" style={{ background: bg || '#1a1a30' }}>
                        <div
                          className="h-full rounded-full transition-all duration-700"
                          style={{
                            width: `${Math.min(100, mins / (s.totalMinutes || 1) * 100)}%`,
                            backgroundColor: color,
                            boxShadow: `0 0 6px ${color}60`,
                          }}
                        />
                      </div>
                      <span className="font-mono text-xs text-text-muted w-12 text-right shrink-0">
                        {fmtMin(mins)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="hud-sep" />

              <div className="grid grid-cols-2 gap-2">
                <MetricCard label="Total Sleep" value={s ? fmtMin(s.totalMinutes) : '—'} color="#b06fff" />
                <MetricCard label="Sleep Need" value={s ? fmtMin(s.needed) : '—'} />
                <MetricCard label="Efficiency" value={s?.efficiency ?? '—'} unit="%" />
                <MetricCard
                  label="Debt"
                  value={s ? fmtMin(s.debt) : '—'}
                  color={s && s.debt > 60 ? '#f54242' : '#00e5a0'}
                />
              </div>
            </TiltCard>
          </div>

          {/* 28-day trend row */}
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
            <button
              className="w-full flex justify-between items-center group"
              onClick={() => setShowFormulas(v => !v)}
            >
              <span className="data-label group-hover:text-text-primary transition-colors">
                ⟨/⟩ FORMULA TRANSPARENCY
              </span>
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
      )}

      {/* ── SLEEP TAB ─────────────────────────────────────── */}
      {activeTab === 'sleep' && (
        <div className="space-y-4">
          <TiltCard className="p-5 scan-effect" glowColor="rgba(176,111,255,0.1)" intensity={2}>
            <div className="data-label mb-4">SLEEP HYPNOGRAM — STAGE TIMELINE</div>
            <SleepHypnogram stages={sleepStages} width={700} height={190} />
          </TiltCard>

          <div className="grid grid-cols-4 gap-3">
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

          <div className="grid grid-cols-3 gap-3">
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
          <div className="grid grid-cols-2 gap-4">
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
  )
}
