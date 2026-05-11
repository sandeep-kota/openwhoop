import { useMemo } from 'react'
import type { ZoneMinutes } from '@/types'

interface Props {
  strain: number | null
  zone: 'light' | 'moderate' | 'high' | 'all-out' | null
  zoneMinutes?: ZoneMinutes
  size?: number
}

const ZONE_SEGMENTS = [
  { start: 0, end: 9, color: '#1a3550', glow: '#1a4a7a', label: 'LIGHT' },
  { start: 9, end: 14, color: '#1a4a7a', glow: '#2060a0', label: 'MOD' },
  { start: 14, end: 18, color: '#2060b0', glow: '#3080d0', label: 'HIGH' },
  { start: 18, end: 21, color: '#4d9fff', glow: '#70b8ff', label: 'MAX' },
]

export function StrainArc({ strain, zone: _zone, zoneMinutes, size = 200 }: Props) {
  const strainVal = strain ?? 0
  const strainColor = strainVal >= 18 ? '#4d9fff'
    : strainVal >= 14 ? '#3080d0'
    : strainVal >= 10 ? '#2060b0'
    : '#2a4a7a'

  const strainColorRgb = strainVal >= 18 ? '77,159,255'
    : strainVal >= 14 ? '48,128,208'
    : strainVal >= 10 ? '32,96,176'
    : '42,74,122'

  const { segments, needle, fillPath, r, strokeW } = useMemo(() => {
    const cx = size / 2
    const cy = size / 2 + size * 0.06
    const r = size * 0.38
    const strokeW = size * 0.072
    const maxStrain = 21
    const arcSpan = 220
    const startDeg = 250

    const toRad = (deg: number) => (deg - 90) * Math.PI / 180
    function pt(deg: number, radius = r) {
      const rad = toRad(deg)
      return { x: cx + radius * Math.cos(rad), y: cy + radius * Math.sin(rad) }
    }
    function strainToDeg(s: number) {
      const norm = Math.log(1 + s / 21 * 8) / Math.log(9)
      return startDeg + norm * arcSpan
    }

    const segments = ZONE_SEGMENTS.map((seg, i) => {
      const s1 = strainToDeg(seg.start)
      const s2 = strainToDeg(seg.end)
      const p1 = pt(s1)
      const p2 = pt(s2)
      const large = (s2 - s1) > 180 ? 1 : 0
      const lcap = i === 0 ? 'round' : 'butt'
      const rcap = i === ZONE_SEGMENTS.length - 1 ? 'round' : 'butt'
      return {
        path: `M ${p1.x} ${p1.y} A ${r} ${r} 0 ${large} 1 ${p2.x} ${p2.y}`,
        // Shadow path offset for 3D depth effect
        shadowPath: `M ${p1.x + 2} ${p1.y + 3} A ${r} ${r} 0 ${large} 1 ${p2.x + 2} ${p2.y + 3}`,
        color: seg.color,
        glow: seg.glow,
        label: seg.label,
        lcap, rcap,
        strokeW,
      }
    })

    // Fill arc from 0 to current strain
    const fp1 = pt(strainToDeg(0))
    const fp2 = pt(strainToDeg(Math.min(strainVal, maxStrain)))
    const fillLarge = strainToDeg(Math.min(strainVal, maxStrain)) - strainToDeg(0) > 180 ? 1 : 0
    const fillPath = `M ${fp1.x} ${fp1.y} A ${r} ${r} 0 ${fillLarge} 1 ${fp2.x} ${fp2.y}`

    const needleDeg = strainToDeg(Math.min(strainVal, maxStrain))
    const np = pt(needleDeg, r + strokeW / 2 + 4)
    const nm = pt(needleDeg - 180, 10)

    return { segments, needle: { x1: nm.x, y1: nm.y, x2: np.x, y2: np.y }, fillPath, r, strokeW }
  }, [strain, size, strainVal])

  return (
    <div style={{ position: 'relative', width: size, height: size * 0.88, overflow: 'visible' }}>
      {/* Background glow halo */}
      <div
        style={{
          position: 'absolute',
          bottom: size * 0.1,
          left: '50%',
          transform: 'translateX(-50%)',
          width: size * 0.7,
          height: size * 0.5,
          borderRadius: '50%',
          background: `radial-gradient(ellipse at center bottom, rgba(${strainColorRgb}, 0.12) 0%, transparent 70%)`,
          pointerEvents: 'none',
        }}
      />

      <svg
        width={size}
        height={size * 0.88}
        viewBox={`0 0 ${size} ${size * 0.88}`}
        className="select-none"
        style={{ position: 'relative', zIndex: 1 }}
      >
        <defs>
          <filter id="strain-deep-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <linearGradient id="strain-fill-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={strainColor} stopOpacity="0.5" />
            <stop offset="50%" stopColor={strainColor} stopOpacity="1" />
            <stop offset="100%" stopColor={strainColor} stopOpacity="0.7" />
          </linearGradient>
        </defs>

        {/* 3D depth shadow (offset slightly) */}
        {segments.map((seg, i) => (
          <path
            key={`shadow-${i}`}
            d={seg.shadowPath}
            fill="none"
            stroke="rgba(0,0,0,0.5)"
            strokeWidth={seg.strokeW + 4}
            strokeLinecap={i === 0 ? 'round' : i === segments.length - 1 ? 'round' : 'butt'}
          />
        ))}

        {/* Base track segments */}
        {segments.map((seg, i) => (
          <path
            key={`track-${i}`}
            d={seg.path}
            fill="none"
            stroke={seg.color}
            strokeWidth={seg.strokeW}
            strokeLinecap={i === 0 ? 'round' : i === segments.length - 1 ? 'round' : 'butt'}
          />
        ))}

        {/* Subtle inner beveled edge */}
        {segments.map((seg, i) => (
          <path
            key={`bevel-${i}`}
            d={seg.path}
            fill="none"
            stroke="rgba(255,255,255,0.04)"
            strokeWidth={2}
            strokeLinecap={i === 0 ? 'round' : i === segments.length - 1 ? 'round' : 'butt'}
          />
        ))}

        {/* Active fill — outer glow */}
        {strainVal > 0 && (
          <>
            <path
              d={fillPath}
              fill="none"
              stroke={strainColor}
              strokeWidth={strokeW + 10}
              strokeLinecap="round"
              opacity={0.1}
            />
            <path
              d={fillPath}
              fill="none"
              stroke={strainColor}
              strokeWidth={strokeW + 4}
              strokeLinecap="round"
              opacity={0.2}
            />
            <path
              d={fillPath}
              fill="none"
              stroke="url(#strain-fill-grad)"
              strokeWidth={strokeW}
              strokeLinecap="round"
              filter="url(#strain-deep-glow)"
            />
          </>
        )}

        {/* Needle */}
        {/* Needle shadow */}
        <line
          x1={needle.x1 + 1} y1={needle.y1 + 1} x2={needle.x2 + 1} y2={needle.y2 + 1}
          stroke="rgba(0,0,0,0.4)" strokeWidth={2.5} strokeLinecap="round"
        />
        <line
          x1={needle.x1} y1={needle.y1} x2={needle.x2} y2={needle.y2}
          stroke="#e8eaf6" strokeWidth={2} strokeLinecap="round"
          style={{ filter: `drop-shadow(0 0 6px rgba(${strainColorRgb}, 0.8))` }}
        />
        <circle
          cx={needle.x1} cy={needle.y1} r={4}
          fill={strainColor}
          style={{ filter: `drop-shadow(0 0 8px ${strainColor})` }}
        />

        {/* Center value */}
        <text
          x={size / 2}
          y={size / 2 + size * 0.1}
          textAnchor="middle"
          fontSize={size * 0.22}
          fontFamily="Share Tech Mono, monospace"
          fill={strainColor}
          style={{ filter: `drop-shadow(0 0 10px rgba(${strainColorRgb}, 0.6))` }}
        >
          {strain != null ? strain.toFixed(1) : '—'}
        </text>
        <text
          x={size / 2}
          y={size / 2 + size * 0.1 + size * 0.12}
          textAnchor="middle"
          fontSize={size * 0.058}
          fontFamily="Rajdhani, sans-serif"
          fontWeight="600"
          fill="#5a5a7a"
          letterSpacing="0.18em"
        >
          STRAIN
        </text>

        {/* Zone minute bars */}
        {zoneMinutes && (
          <g transform={`translate(${size * 0.08}, ${size * 0.78})`}>
            {(['z1', 'z2', 'z3', 'z4', 'z5'] as const).map((z, i) => {
              const mins = zoneMinutes[z]
              const barW = size * 0.13
              const maxBarH = 18
              const barH = Math.min(mins / 60 * maxBarH + 1, maxBarH)
              const barColors = ['#1a3550', '#1a4a7a', '#2060b0', '#3080d0', '#4d9fff']
              const barGlows = ['transparent', 'transparent', 'rgba(32,96,176,0.4)', 'rgba(48,128,208,0.5)', 'rgba(77,159,255,0.6)']
              return (
                <g key={z} transform={`translate(${i * (barW + 5)}, 0)`}>
                  {/* Bar shadow */}
                  <rect x={1} y={maxBarH - barH + 1} width={barW} height={barH}
                    fill="rgba(0,0,0,0.3)" rx={2} />
                  {/* Bar */}
                  <rect x={0} y={maxBarH - barH} width={barW} height={barH}
                    fill={barColors[i]} rx={2}
                    style={i >= 2 ? { filter: `drop-shadow(0 0 4px ${barGlows[i]})` } : undefined}
                  />
                  {/* Highlight */}
                  <rect x={1} y={maxBarH - barH} width={barW - 2} height={2}
                    fill="rgba(255,255,255,0.08)" rx={1} />
                  <text x={barW / 2} y={maxBarH + 9} textAnchor="middle"
                    fontSize={7} fill="#5a5a7a" fontFamily="Rajdhani, sans-serif" fontWeight="600"
                    letterSpacing="0.05em">
                    Z{i + 1}
                  </text>
                </g>
              )
            })}
          </g>
        )}
      </svg>
    </div>
  )
}
