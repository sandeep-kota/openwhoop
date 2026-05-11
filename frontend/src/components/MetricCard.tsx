import { ReactNode } from 'react'

interface Props {
  label: string
  value: string | number | null
  unit?: string
  color?: string
  sub?: ReactNode
  className?: string
}

export function MetricCard({ label, value, unit, color = '#e8eaf6', sub, className = '' }: Props) {
  return (
    <div className={`rounded-lg p-3 flex flex-col gap-1 ${className}`} style={{
      background: 'rgba(6,6,16,0.4)',
      border: '1px solid rgba(26,26,48,0.6)',
    }}>
      <span className="data-label">{label}</span>
      <div className="flex items-baseline gap-1">
        <span className="font-mono text-2xl" style={{
          color,
          textShadow: color !== '#e8eaf6' ? `0 0 12px ${color}60` : undefined,
        }}>
          {value ?? '—'}
        </span>
        {unit && (
          <span className="font-mono text-xs" style={{ color: '#5a5a7a' }}>{unit}</span>
        )}
      </div>
      {sub && <div style={{ color: '#5a5a7a' }}>{sub}</div>}
    </div>
  )
}
