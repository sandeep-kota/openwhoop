import { useMemo } from 'react'

interface Props {
  score: number | null
  zone: 'green' | 'yellow' | 'red' | null
  hrvZ?: number | null
  size?: number
}

const ZONE_COLORS = {
  green: '#00e5a0',
  yellow: '#f5c842',
  red: '#f54242',
}

export function RecoveryRing({ score, zone, hrvZ, size = 200 }: Props) {
  const color = zone ? ZONE_COLORS[zone] : '#3a3a5a'
  const colorRgb = zone === 'green' ? '0,229,160' : zone === 'yellow' ? '245,200,66' : zone === 'red' ? '245,66,66' : '58,58,90'

  const { arc, cx, cy, r, strokeWidth } = useMemo(() => {
    const cx = size / 2
    const cy = size / 2
    const strokeWidth = size * 0.076
    const r = (size - strokeWidth) / 2 - 6

    const startAngle = 135
    const totalArc = 270
    const pct = score != null ? Math.max(0, Math.min(score, 100)) : 0
    const sweepAngle = (pct / 100) * totalArc

    const toRad = (deg: number) => (deg - 90) * Math.PI / 180

    function arcPoint(deg: number) {
      const rad = toRad(deg)
      return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) }
    }

    const start = arcPoint(startAngle)
    const end = arcPoint(startAngle + sweepAngle)
    const trackEnd = arcPoint(startAngle + totalArc)
    const large = sweepAngle > 180 ? 1 : 0
    const trackLarge = totalArc > 180 ? 1 : 0

    const trackPath = `M ${start.x} ${start.y} A ${r} ${r} 0 ${trackLarge} 1 ${trackEnd.x} ${trackEnd.y}`
    const fillPath = pct > 0
      ? `M ${start.x} ${start.y} A ${r} ${r} 0 ${large} 1 ${end.x} ${end.y}`
      : ''

    return { arc: { trackPath, fillPath }, cx, cy, r, strokeWidth }
  }, [score, size])

  const innerR = r - strokeWidth - 8
  const zClip = Math.max(-2, Math.min(2, hrvZ ?? 0))
  const zNorm = (zClip + 2) / 4
  const innerColor = zNorm > 0.55 ? '#00e5a0' : zNorm < 0.45 ? '#f54242' : '#f5c842'

  // Orbit ring radii
  const orb1R = size * 0.54
  const orb2R = size * 0.62

  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      {/* Outer orbit ring 1 — tilted ~60° on X axis, slow rotate */}
      <div
        style={{
          position: 'absolute',
          inset: `${size * 0.5 - orb1R}px`,
          borderRadius: '50%',
          border: `1px solid rgba(${colorRgb}, 0.18)`,
          transformOrigin: 'center center',
          transform: `perspective(${size}px) rotateX(65deg)`,
          animation: 'orbit 14s linear infinite',
          pointerEvents: 'none',
        }}
      />

      {/* Outer orbit ring 2 — tilted on Y axis, slower reverse */}
      <div
        style={{
          position: 'absolute',
          inset: `${size * 0.5 - orb2R}px`,
          borderRadius: '50%',
          border: `1px solid rgba(${colorRgb}, 0.1)`,
          transformOrigin: 'center center',
          transform: `perspective(${size}px) rotateX(-55deg) rotateZ(40deg)`,
          animation: 'orbit 22s linear infinite reverse',
          pointerEvents: 'none',
        }}
      />

      {/* Glow halo — subtle radial behind the ring */}
      <div
        style={{
          position: 'absolute',
          inset: size * 0.05,
          borderRadius: '50%',
          background: `radial-gradient(circle at center, rgba(${colorRgb}, 0.08) 0%, transparent 70%)`,
          animation: 'breathe 4s ease-in-out infinite',
          pointerEvents: 'none',
        }}
      />

      {/* Main SVG ring */}
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="select-none"
        style={{ position: 'relative', zIndex: 1 }}
      >
        <defs>
          <filter id={`glow-ring-${zone}`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <linearGradient id={`arc-grad-${zone}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={color} stopOpacity="0.6" />
            <stop offset="50%" stopColor={color} stopOpacity="1" />
            <stop offset="100%" stopColor={color} stopOpacity="0.6" />
          </linearGradient>
        </defs>

        {/* Track (shadow layer) */}
        <path
          d={arc.trackPath}
          fill="none"
          stroke="#1a1a30"
          strokeWidth={strokeWidth + 2}
          strokeLinecap="round"
        />
        {/* Track (visible) */}
        <path
          d={arc.trackPath}
          fill="none"
          stroke="#1e1e38"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />

        {/* HRV inner ring */}
        {hrvZ != null && (
          <>
            <circle cx={cx} cy={cy} r={innerR} fill="none" stroke="#1e1e38" strokeWidth={2.5} />
            <circle
              cx={cx} cy={cy} r={innerR}
              fill="none"
              stroke={innerColor}
              strokeWidth={2.5}
              strokeDasharray={`${zNorm * 2 * Math.PI * innerR} ${2 * Math.PI * innerR}`}
              strokeDashoffset={2 * Math.PI * innerR * 0.125}
              strokeLinecap="round"
              opacity={0.65}
              style={{ filter: `drop-shadow(0 0 4px ${innerColor})` }}
            />
          </>
        )}

        {/* Arc fill — with layered glow */}
        {arc.fillPath && (
          <>
            {/* Outer glow layer */}
            <path
              d={arc.fillPath}
              fill="none"
              stroke={color}
              strokeWidth={strokeWidth + 8}
              strokeLinecap="round"
              opacity={0.12}
            />
            {/* Mid glow layer */}
            <path
              d={arc.fillPath}
              fill="none"
              stroke={color}
              strokeWidth={strokeWidth + 2}
              strokeLinecap="round"
              opacity={0.25}
            />
            {/* Main arc */}
            <path
              d={arc.fillPath}
              fill="none"
              stroke={`url(#arc-grad-${zone})`}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              filter={`url(#glow-ring-${zone})`}
            />
          </>
        )}

        {/* Score text */}
        <text
          x={cx}
          y={cy - size * 0.06}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={size * 0.24}
          fontFamily="Share Tech Mono, monospace"
          fontWeight="400"
          fill={color}
          style={{ filter: `drop-shadow(0 0 12px rgba(${colorRgb}, 0.6))` }}
        >
          {score != null ? score : '—'}
        </text>

        {/* RECOVERY label */}
        <text
          x={cx}
          y={cy + size * 0.13}
          textAnchor="middle"
          fontSize={size * 0.06}
          fontFamily="Rajdhani, sans-serif"
          fontWeight="600"
          fill="#5a5a7a"
          letterSpacing="0.18em"
        >
          RECOVERY
        </text>

        {/* Zone label */}
        {zone && (
          <text
            x={cx}
            y={cy + size * 0.22}
            textAnchor="middle"
            fontSize={size * 0.055}
            fontFamily="Share Tech Mono, monospace"
            fill={color}
            opacity={0.7}
            letterSpacing="0.1em"
          >
            {zone.toUpperCase()}
          </text>
        )}
      </svg>
    </div>
  )
}
