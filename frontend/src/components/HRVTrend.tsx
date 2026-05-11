import { useMemo } from 'react'
import type { DayMetrics } from '@/types'

interface Props {
  metrics: DayMetrics[]
  selectedDate?: string
}

type MetricKey = 'hrv' | 'rhr' | 'recovery' | 'strain'

const CONFIGS: Record<MetricKey, { label: string; color: string; unit: string; rgb: string }> = {
  hrv:      { label: 'HRV', color: '#00e5a0', unit: 'ms', rgb: '0,229,160' },
  rhr:      { label: 'RHR', color: '#f54242', unit: 'bpm', rgb: '245,66,66' },
  recovery: { label: 'RECOVERY', color: '#f5c842', unit: '%', rgb: '245,200,66' },
  strain:   { label: 'STRAIN', color: '#4d9fff', unit: '', rgb: '77,159,255' },
}

function VolumetricSparkline({
  data, color, rgb, width, height, selectedIdx, baseline, baselineSD,
}: {
  data: (number | null)[]
  color: string
  rgb: string
  width: number
  height: number
  selectedIdx: number
  baseline?: number | null
  baselineSD?: number | null
}) {
  const vals = data.filter((v): v is number => v !== null)
  if (!vals.length) return null

  const min = Math.min(...vals)
  const max = Math.max(...vals)
  const range = max - min || 1

  const PAD = { t: 10, b: 10, l: 2, r: 2 }
  const w = width - PAD.l - PAD.r
  const h = height - PAD.t - PAD.b

  function x(i: number) { return PAD.l + (i / Math.max(data.length - 1, 1)) * w }
  function y(v: number) { return PAD.t + h - ((v - min) / range) * h }

  const points = data.map((v, i) => ({ i, v })).filter(p => p.v !== null) as { i: number; v: number }[]
  if (points.length < 2) return null

  const linePoints = points.map(p => `${x(p.i)},${y(p.v)}`).join(' ')
  const areaPath = [
    `M ${x(points[0].i)} ${PAD.t + h}`,
    `L ${x(points[0].i)} ${y(points[0].v)}`,
    ...points.slice(1).map(p => `L ${x(p.i)} ${y(p.v)}`),
    `L ${x(points[points.length - 1].i)} ${PAD.t + h}`,
    'Z',
  ].join(' ')

  const gradId = `vgrad-${color.replace('#', '')}`
  const selVal = data[selectedIdx]

  return (
    <svg width={width} height={height} className="overflow-visible" style={{ display: 'block' }}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="60%" stopColor={color} stopOpacity="0.06" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
        {/* Glow filter for line */}
        <filter id={`line-glow-${gradId}`} x="-20%" y="-80%" width="140%" height="260%">
          <feGaussianBlur stdDeviation="2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Baseline band */}
      {baseline != null && baselineSD != null && (
        <rect
          x={PAD.l}
          y={y(baseline + baselineSD)}
          width={w}
          height={Math.abs(y(baseline - baselineSD) - y(baseline + baselineSD))}
          fill={color}
          opacity={0.05}
          rx={2}
        />
      )}

      {/* Baseline dashed line */}
      {baseline != null && (
        <line
          x1={PAD.l} y1={y(baseline)} x2={PAD.l + w} y2={y(baseline)}
          stroke={color} strokeWidth={1} strokeDasharray="4 3" opacity={0.25}
        />
      )}

      {/* Volumetric area fill */}
      <path d={areaPath} fill={`url(#${gradId})`} />

      {/* Bottom glow line (extra depth) */}
      <line
        x1={PAD.l} y1={PAD.t + h}
        x2={PAD.l + w} y2={PAD.t + h}
        stroke={color} strokeWidth={1} opacity={0.08}
      />

      {/* Main line — with glow */}
      <polyline
        points={linePoints}
        fill="none"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
        strokeLinecap="round"
        filter={`url(#line-glow-${gradId})`}
      />

      {/* Selected dot with pulse ring */}
      {selVal != null && (
        <>
          <circle
            cx={x(selectedIdx)} cy={y(selVal)}
            r={7} fill={color} opacity={0.12}
          />
          <circle
            cx={x(selectedIdx)} cy={y(selVal)}
            r={3.5} fill={color}
            style={{ filter: `drop-shadow(0 0 5px rgba(${rgb}, 0.9))` }}
          />
        </>
      )}

      {/* Vertical line at selected */}
      {selVal != null && (
        <line
          x1={x(selectedIdx)} y1={PAD.t}
          x2={x(selectedIdx)} y2={PAD.t + h}
          stroke={color} strokeWidth={1} opacity={0.2} strokeDasharray="2 3"
        />
      )}
    </svg>
  )
}

export function HRVTrend({ metrics, selectedDate }: Props) {
  const { data, selectedIdx } = useMemo(() => {
    const si = selectedDate
      ? metrics.findIndex(m => m.date === selectedDate)
      : metrics.length - 1
    const recent = metrics.slice(-28)
    return {
      data: {
        hrv: recent.map(m => m.hrv),
        rhr: recent.map(m => m.rhr),
        recovery: recent.map(m => m.recovery),
        strain: recent.map(m => m.strain),
      },
      selectedIdx: Math.max(0, si - (metrics.length - recent.length)),
    }
  }, [metrics, selectedDate])

  const baselines = metrics[metrics.length - 1]

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {(Object.keys(CONFIGS) as MetricKey[]).map(key => {
        const cfg = CONFIGS[key]
        const vals = data[key].filter((v): v is number => v !== null)
        const latest = vals[vals.length - 1]
        const prev = vals[vals.length - 2]
        const delta = latest != null && prev != null ? latest - prev : null

        return (
          <div
            key={key}
            className="rounded-xl p-3 border border-border relative overflow-hidden transition-colors hover:border-opacity-50"
            style={{
              background: `linear-gradient(145deg, #0d0d1a 0%, rgba(${cfg.rgb}, 0.03) 100%)`,
              borderColor: `rgba(${cfg.rgb}, 0.15)`,
            }}
          >
            {/* Top accent line */}
            <div
              className="absolute top-0 left-0 right-0 h-px"
              style={{ background: `linear-gradient(90deg, transparent, rgba(${cfg.rgb}, 0.4), transparent)` }}
            />

            <div className="flex justify-between items-baseline mb-1">
              <span className="data-label">{cfg.label}</span>
              <span className="font-mono text-xs text-text-muted">{cfg.unit}</span>
            </div>

            <div className="flex items-baseline gap-2 mb-2">
              <span className="font-mono text-xl" style={{
                color: cfg.color,
                textShadow: `0 0 16px rgba(${cfg.rgb}, 0.5)`,
              }}>
                {latest != null ? (
                  key === 'hrv' || key === 'strain' ? latest.toFixed(1) : Math.round(latest)
                ) : '—'}
              </span>
              {delta != null && (
                <span className="font-mono text-xs" style={{
                  color: (key === 'rhr' ? delta < 0 : delta > 0) ? '#00e5a0' : '#f54242',
                  opacity: 0.7,
                }}>
                  {delta > 0 ? '+' : ''}{delta.toFixed(1)}
                </span>
              )}
            </div>

            <VolumetricSparkline
              data={data[key]}
              color={cfg.color}
              rgb={cfg.rgb}
              width={140}
              height={52}
              selectedIdx={selectedIdx}
              baseline={key === 'hrv' ? baselines?.hrvBaseline : undefined}
              baselineSD={key === 'hrv' ? baselines?.hrvSD : undefined}
            />
          </div>
        )
      })}
    </div>
  )
}
