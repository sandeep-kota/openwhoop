import type { SleepSample } from '@/types'

interface Props {
  stages: SleepSample[]
  rrSamples?: { time: Date; value: number }[]
  width?: number
  height?: number
}

const STAGE_ORDER = { Deep: 0, Core: 1, REM: 2, Awake: 3, InBed: 3 } as const
const STAGE_COLORS = {
  Deep: '#b06fff',
  Core: '#4d7ab0',
  REM: '#4d9fff',
  Awake: '#f5c842',
  InBed: '#2a2a3a',
}
const STAGE_LABELS = { Deep: 'DEEP', Core: 'LIGHT', REM: 'REM', Awake: 'AWAKE', InBed: 'IN BED' }

export function SleepHypnogram({ stages, rrSamples, width = 600, height = 160 }: Props) {
  if (!stages.length) return (
    <div className="flex items-center justify-center h-40 text-text-muted font-mono text-sm">
      No sleep data
    </div>
  )

  const start = stages[0].startDate.getTime()
  const end = stages[stages.length - 1].endDate.getTime()
  const totalMs = end - start

  const PAD = { top: 20, right: 12, bottom: 28, left: 44 }
  const chartW = width - PAD.left - PAD.right
  const chartH = height - PAD.top - PAD.bottom
  const numLevels = 4

  function xPct(ms: number) {
    return PAD.left + ((ms - start) / totalMs) * chartW
  }
  function yLevel(level: number) {
    return PAD.top + (level / (numLevels - 1)) * chartH
  }

  // Format time label
  function fmtTime(ms: number) {
    const d = new Date(ms)
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
  }

  // Tick marks every 2 hours
  const ticks: number[] = []
  const tickStart = Math.ceil(start / (2 * 3600000)) * (2 * 3600000)
  for (let t = tickStart; t <= end; t += 2 * 3600000) ticks.push(t)

  // RR overlay path (normalize to chart area)
  let rrPath = ''
  if (rrSamples?.length) {
    const rrVals = rrSamples.map(s => s.value)
    const rrMin = Math.min(...rrVals) - 1
    const rrMax = Math.max(...rrVals) + 1
    const rrRange = rrMax - rrMin || 1
    const pts = rrSamples
      .filter(s => s.time.getTime() >= start && s.time.getTime() <= end)
      .map(s => {
        const x = xPct(s.time.getTime())
        const y = PAD.top + chartH - ((s.value - rrMin) / rrRange) * chartH * 0.5
        return `${x},${y}`
      })
    if (pts.length > 1) rrPath = `M ${pts.join(' L ')}`
  }

  return (
    <svg width="100%" viewBox={`0 0 ${width} ${height}`} className="select-none" preserveAspectRatio="xMidYMid meet">
      {/* Stage rows background */}
      {([3, 2, 1, 0] as const).map(level => (
        <rect
          key={level}
          x={PAD.left} y={yLevel(level) - chartH / (numLevels * 2)}
          width={chartW} height={chartH / numLevels}
          fill={level % 2 === 0 ? '#0d0d14' : '#111118'}
        />
      ))}

      {/* Stage blocks */}
      {stages.map((s, i) => {
        if (s.stage === 'InBed') return null
        const x1 = xPct(s.startDate.getTime())
        const x2 = xPct(s.endDate.getTime())
        const level = STAGE_ORDER[s.stage]
        const y = yLevel(level)
        const blockH = chartH / numLevels * 0.75
        return (
          <rect
            key={i}
            x={x1} y={y - blockH / 2}
            width={Math.max(x2 - x1, 1)} height={blockH}
            fill={STAGE_COLORS[s.stage]}
            opacity={0.85}
            rx={1}
          />
        )
      })}

      {/* Respiratory rate overlay */}
      {rrPath && (
        <path d={rrPath} fill="none" stroke="#00e5a060" strokeWidth={1.5} strokeLinejoin="round" />
      )}

      {/* Y-axis labels */}
      {([['DEEP', 0], ['LIGHT', 1], ['REM', 2], ['AWAKE', 3]] as [string, number][]).map(([label, level]) => (
        <text
          key={label}
          x={PAD.left - 4} y={yLevel(level)}
          textAnchor="end" dominantBaseline="middle"
          fontSize={9} fill="#6b6b80" fontFamily="DM Mono, monospace"
          letterSpacing="0.05em"
        >
          {label}
        </text>
      ))}

      {/* X-axis ticks */}
      {ticks.map((t, i) => (
        <g key={i}>
          <line x1={xPct(t)} y1={PAD.top + chartH} x2={xPct(t)} y2={PAD.top + chartH + 4} stroke="#1e1e2e" strokeWidth={1} />
          <text x={xPct(t)} y={height - 4} textAnchor="middle" fontSize={8} fill="#6b6b80" fontFamily="DM Mono">
            {fmtTime(t)}
          </text>
        </g>
      ))}

      {/* Legend */}
      {Object.entries(STAGE_COLORS).filter(([k]) => k !== 'InBed').map(([stage, color], i) => (
        <g key={stage} transform={`translate(${PAD.left + i * 70}, ${height - 4})`}>
          <rect x={0} y={-6} width={6} height={6} fill={color} rx={1} />
          <text x={9} y={0} fontSize={8} fill="#6b6b80" fontFamily="Inter">{STAGE_LABELS[stage as keyof typeof STAGE_LABELS]}</text>
        </g>
      ))}
    </svg>
  )
}
