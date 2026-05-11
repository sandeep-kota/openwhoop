import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts'
import type { TrainingLoad } from '@/types'

interface Props {
  data: TrainingLoad[]
}

const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string }) => {
  if (!active || !payload?.length) return null
  return (
    <div style={{
      background: 'rgba(6,6,16,0.95)',
      border: '1px solid rgba(26,26,48,0.8)',
      borderRadius: '10px',
      padding: '12px 16px',
      fontFamily: 'Share Tech Mono, monospace',
      fontSize: '0.72rem',
      boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
    }}>
      <p style={{ color: '#5a5a7a', marginBottom: '8px', letterSpacing: '0.05em' }}>{label}</p>
      {payload.map(p => (
        <p key={p.name} style={{ color: p.color, marginBottom: '2px' }}>
          {p.name}: <span style={{ opacity: 0.9 }}>{p.value?.toFixed(2)}</span>
        </p>
      ))}
    </div>
  )
}

export function TrainingLoadChart({ data }: Props) {
  const recent = data.slice(-42)
  const chartData = recent.map(d => ({
    date: d.date.slice(5),
    CTL: d.ctl,
    ATL: d.atl,
    TSB: d.tsb,
  }))

  return (
    <div>
      <div className="flex justify-end gap-4 mb-4">
        {[
          { label: 'CTL fitness', color: '#4d9fff' },
          { label: 'ATL fatigue', color: '#f54242' },
          { label: 'TSB form', color: '#00e5a0' },
        ].map(({ label, color }) => (
          <div key={label} className="flex items-center gap-1.5">
            <div style={{ width: 20, height: 2, background: color, borderRadius: 1, boxShadow: `0 0 6px ${color}80` }} />
            <span style={{ fontFamily: 'Rajdhani, sans-serif', fontSize: '0.72rem', color: '#5a5a7a', fontWeight: 600, letterSpacing: '0.06em' }}>
              {label.toUpperCase()}
            </span>
          </div>
        ))}
      </div>

      <ResponsiveContainer width="100%" height={168}>
        <AreaChart data={chartData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
          <defs>
            <linearGradient id="ctlGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4d9fff" stopOpacity={0.3} />
              <stop offset="100%" stopColor="#4d9fff" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="atlGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f54242" stopOpacity={0.22} />
              <stop offset="100%" stopColor="#f54242" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="tsbGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#00e5a0" stopOpacity={0.12} />
              <stop offset="100%" stopColor="#00e5a0" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="2 4" stroke="rgba(26,26,48,0.6)" vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fill: '#5a5a7a', fontSize: 8, fontFamily: 'Share Tech Mono' }}
            tickLine={false}
            axisLine={{ stroke: 'rgba(26,26,48,0.6)' }}
          />
          <YAxis
            tick={{ fill: '#5a5a7a', fontSize: 8, fontFamily: 'Share Tech Mono' }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip content={<CustomTooltip />} />
          <ReferenceLine y={0} stroke="rgba(26,26,48,0.8)" strokeWidth={1} />
          <Area type="monotone" dataKey="CTL" stroke="#4d9fff" fill="url(#ctlGrad)" strokeWidth={2} dot={false} />
          <Area type="monotone" dataKey="ATL" stroke="#f54242" fill="url(#atlGrad)" strokeWidth={2} dot={false} />
          <Area type="monotone" dataKey="TSB" stroke="#00e5a0" fill="url(#tsbGrad)" strokeWidth={1.5} strokeDasharray="5 3" dot={false} />
        </AreaChart>
      </ResponsiveContainer>

      <p style={{ fontFamily: 'Rajdhani, sans-serif', fontSize: '0.7rem', color: '#3a3a5a', marginTop: '8px', letterSpacing: '0.04em' }}>
        TSB &gt; 0 = fresh · TSB &lt; −10 = fatigued · Source: Banister TRIMP (1991)
      </p>
    </div>
  )
}
