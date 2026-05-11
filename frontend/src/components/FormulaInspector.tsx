import { useState } from 'react'
import type { DayMetrics, SleepMetrics } from '@/types'

interface Props {
  metrics: DayMetrics
}

interface Formula {
  metric: string
  formula: string
  inputs: Record<string, string | number | null>
  output: string
  citation: string
}

function buildFormulas(m: DayMetrics): Formula[] {
  const f: Formula[] = []

  if (m.hrv != null) f.push({
    metric: 'HRV',
    formula: 'mean(SDNN samples ±15 min of last SWS epoch)\nHRV_display = ln(HRV_day)',
    inputs: { 'SDNN (ms)': m.hrv?.toFixed(1) ?? null, 'ln(SDNN)': m.hrvDisplay?.toFixed(3) ?? null, 'Baseline': m.hrvBaseline?.toFixed(1) ?? null, 'Z-score': m.hrvZScore?.toFixed(2) ?? null },
    output: `${m.hrv?.toFixed(1)} ms (ln: ${m.hrvDisplay?.toFixed(2)})`,
    citation: 'Bellenger et al. (2021) PMC8160717 · US Patent 9,750,415 · ESC Task Force (1996) Circulation 93(5)',
  })

  if (m.rhr != null) f.push({
    metric: 'RHR',
    formula: 'Σ(5-min window mean × weight) / Σ(weights)\nweight = 2.0 if Deep sleep, else 1.0',
    inputs: { 'RHR (bpm)': m.rhr },
    output: `${m.rhr} bpm`,
    citation: 'Sleep Foundation WHOOP review (2023) · Buchheit (2014) Front Physiology 5:73',
  })

  if (m.respiratoryRate != null) f.push({
    metric: 'Respiratory Rate',
    formula: 'mean(RR samples during sleep period)',
    inputs: { 'RR (br/min)': m.respiratoryRate?.toFixed(1) ?? null },
    output: `${m.respiratoryRate?.toFixed(1)} br/min`,
    citation: 'WHOOP (2021) · Apple HKQuantityTypeIdentifierRespiratoryRate',
  })

  if (m.recovery != null) f.push({
    metric: 'Recovery Score',
    formula: '0.40 × HRV_component + 0.25 × RHR_component + 0.25 × Sleep_component + 0.10 × RR_component\n+ SpO₂ modifier + Skin Temp modifier',
    inputs: {
      'HRV z-score': m.hrvZScore?.toFixed(2) ?? null,
      'Sleep perf %': m.sleep?.performance ?? null,
      'Recovery': m.recovery,
    },
    output: `${m.recovery}% (${m.recoveryZone})`,
    citation: 'WHOOP Developer Docs · Flatt et al. (2017) J Sports Sci 35(4) · US Patent 9,750,415',
  })

  if (m.strain != null) f.push({
    metric: 'Strain Score',
    formula: 'strain = 21 × ln(1 + Σ(weighted_mins) / 60) / ln(9)\nZone weights: Z1=1.0, Z2=2.0, Z3=3.0, Z4=4.5, Z5=6.0',
    inputs: {
      'Total strain': m.strain,
      'Z1 min': Math.round(m.zoneMinutes?.z1 ?? 0),
      'Z2 min': Math.round(m.zoneMinutes?.z2 ?? 0),
      'Z3 min': Math.round(m.zoneMinutes?.z3 ?? 0),
      'Z4 min': Math.round(m.zoneMinutes?.z4 ?? 0),
      'Z5 min': Math.round(m.zoneMinutes?.z5 ?? 0),
    },
    output: `${m.strain} / 21`,
    citation: 'WHOOP (2024) "WHOOP Strain Explained" · Edwards (1993) Heart Rate Monitor Book · Tanaka et al. (2001) JACC 37(1)',
  })

  if (m.sleep) {
    const s = m.sleep
    f.push({
      metric: 'Sleep Performance',
      formula: 'Sleep_Needed = baseline + strain_debt + 0.3 × debt_capped − nap_min\nPerformance = obtained / needed × 100',
      inputs: {
        'Total sleep (min)': s.totalMinutes,
        'Needed (min)': s.needed,
        'Deep (min)': s.deepMinutes,
        'REM (min)': s.remMinutes,
        'Restorative %': s.restorativePct,
        'Efficiency %': s.efficiency,
        'Debt (min)': s.debt,
      },
      output: `${s.performance}% performance`,
      citation: 'WHOOP (2024) · US Patent 12,318,226 · Van Dongen et al. (2003) Sleep 26(2)',
    })
  }

  return f
}

export function FormulaInspector({ metrics }: Props) {
  const [open, setOpen] = useState<string | null>(null)
  const formulas = buildFormulas(metrics)

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2 mb-3">
        <div className="h-px flex-1 bg-border" />
        <span className="text-xs text-text-muted font-sans tracking-widest">FORMULA TRANSPARENCY</span>
        <div className="h-px flex-1 bg-border" />
      </div>
      {formulas.map(f => (
        <div key={f.metric} className="border border-border rounded-lg overflow-hidden">
          <button
            className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-bg-hover transition-colors text-left"
            onClick={() => setOpen(open === f.metric ? null : f.metric)}
          >
            <span className="text-sm font-mono text-text-primary">{f.metric}</span>
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono text-accent-green">{f.output}</span>
              <span className="text-text-muted text-xs">{open === f.metric ? '▲' : '▼'}</span>
            </div>
          </button>
          {open === f.metric && (
            <div className="px-4 pb-4 bg-bg-primary border-t border-border">
              <div className="mt-3 space-y-3">
                <div>
                  <div className="text-xs text-text-muted mb-1 tracking-wider">FORMULA</div>
                  <pre className="text-xs text-text-primary font-mono bg-bg-card rounded p-2 overflow-x-auto leading-relaxed">
                    {f.formula}
                  </pre>
                </div>
                <div>
                  <div className="text-xs text-text-muted mb-1 tracking-wider">INPUTS TODAY</div>
                  <div className="grid grid-cols-2 gap-1">
                    {Object.entries(f.inputs).map(([k, v]) => (
                      <div key={k} className="flex justify-between text-xs py-0.5">
                        <span className="text-text-muted">{k}</span>
                        <span className="font-mono text-text-primary">{v ?? '—'}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-text-muted mb-1 tracking-wider">CITATIONS</div>
                  <p className="text-xs text-text-muted leading-relaxed">{f.citation}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
