import { useMemo } from 'react'
import type { HealthspanResult } from '@/types'

interface Props {
  result: HealthspanResult | null
  size?: number
}

const SPOKE_CONFIG = [
  { key: 'sleepDuration',    label: 'Sleep',      abbr: 'SLP' },
  { key: 'sleepConsistency', label: 'Consistency', abbr: 'CON' },
  { key: 'dailySteps',       label: 'Steps',       abbr: 'STP' },
  { key: 'moderateMinutes',  label: 'Moderate',    abbr: 'MOD' },
  { key: 'vigorousMinutes',  label: 'Vigorous',    abbr: 'VIG' },
  { key: 'strengthSessions', label: 'Strength',    abbr: 'STR' },
  { key: 'vo2Max',           label: 'VO₂ Max',     abbr: 'VO2' },
  { key: 'rhr',              label: 'RHR',         abbr: 'RHR' },
  { key: 'leanBodyMassPct',  label: 'Lean Mass',   abbr: 'LBM' },
] as const

type SpokeKey = typeof SPOKE_CONFIG[number]['key']

function yearDeltaToScore(delta: number): number {
  return Math.max(0, Math.min(100, 50 - delta / 3 * 50))
}

function spokeColor(score: number): string {
  if (score >= 70) return '#00e5a0'
  if (score >= 45) return '#f5c842'
  return '#f54242'
}

function spokeRgb(score: number): string {
  if (score >= 70) return '0,229,160'
  if (score >= 45) return '245,200,66'
  return '245,66,66'
}

export function HealthspanWheel({ result, size = 280 }: Props) {
  const { spokes, center, outerR } = useMemo(() => {
    if (!result) return { spokes: [], center: { x: size / 2, y: size / 2 }, outerR: size * 0.36 }

    const cx = size / 2, cy = size / 2
    const outer = size * 0.36
    const numSpokes = SPOKE_CONFIG.length

    const spokes = SPOKE_CONFIG.map((cfg, i) => {
      const angle = (i / numSpokes) * 2 * Math.PI - Math.PI / 2
      const delta = result.contributors[cfg.key as SpokeKey] ?? 0
      const score = yearDeltaToScore(delta)
      const norm = score / 100

      const tipX = cx + outer * norm * Math.cos(angle)
      const tipY = cy + outer * norm * Math.sin(angle)
      const outerX = cx + outer * Math.cos(angle)
      const outerY = cy + outer * Math.sin(angle)
      const labelDist = outer + 22
      const labelX = cx + labelDist * Math.cos(angle)
      const labelY = cy + labelDist * Math.sin(angle)

      return { ...cfg, angle, norm, score, delta, tipX, tipY, outerX, outerY, labelX, labelY, color: spokeColor(score), rgb: spokeRgb(score) }
    })

    return { spokes, center: { x: cx, y: cy }, outerR: outer }
  }, [result, size])

  const polygonPoints = spokes.map(s => `${s.tipX},${s.tipY}`).join(' ')
  const fullPolygon = spokes.map(s => `${s.outerX},${s.outerY}`).join(' ')

  const gridRings = [0.25, 0.5, 0.75, 1.0]

  const ageDelta = result?.ageDelta ?? 0
  const ageColor = ageDelta < 0 ? '#00e5a0' : ageDelta < 3 ? '#f5c842' : '#f54242'
  const ageRgb = ageDelta < 0 ? '0,229,160' : ageDelta < 3 ? '245,200,66' : '245,66,66'

  const placeholderSpokes = SPOKE_CONFIG.map((cfg, i) => {
    const angle = (i / SPOKE_CONFIG.length) * 2 * Math.PI - Math.PI / 2
    const outer = size * 0.36
    return {
      ...cfg,
      angle,
      outerX: size / 2 + outer * Math.cos(angle),
      outerY: size / 2 + outer * Math.sin(angle),
      labelX: size / 2 + (outer + 22) * Math.cos(angle),
      labelY: size / 2 + (outer + 22) * Math.sin(angle),
    }
  })

  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      {/* 3D perspective tilt wrapper */}
      <div style={{
        position: 'absolute',
        inset: 0,
        transformStyle: 'preserve-3d',
        perspective: `${size * 3}px`,
      }}>
        {/* Outer orbit ring — 3D depth effect */}
        <div style={{
          position: 'absolute',
          inset: size * 0.06,
          borderRadius: '50%',
          border: '1px solid rgba(0,229,160,0.08)',
          transform: `rotateX(55deg)`,
          animation: 'orbit 30s linear infinite',
          pointerEvents: 'none',
        }} />
      </div>

      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="select-none"
        style={{ position: 'relative', zIndex: 1 }}
      >
        <defs>
          <filter id="spoke-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          <filter id="center-glow" x="-80%" y="-80%" width="260%" height="260%">
            <feGaussianBlur stdDeviation="6" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          <radialGradient id="poly-fill" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#00e5a0" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#00e5a0" stopOpacity="0.02" />
          </radialGradient>
        </defs>

        {/* Background grid rings */}
        {gridRings.map((ring, i) => (
          <polygon
            key={i}
            points={(result ? spokes : placeholderSpokes).map(s => {
              const x = center.x + outerR * ring * Math.cos(s.angle)
              const y = center.y + outerR * ring * Math.sin(s.angle)
              return `${x},${y}`
            }).join(' ')}
            fill="none"
            stroke={`rgba(26,26,48,${ring === 1 ? 1 : 0.8})`}
            strokeWidth={ring === 1 ? 1 : 0.5}
          />
        ))}

        {/* Outer full polygon fill (subtle) */}
        {(result ? spokes : placeholderSpokes).length > 0 && (
          <polygon
            points={fullPolygon || (result ? spokes : placeholderSpokes).map(s => `${s.outerX},${s.outerY}`).join(' ')}
            fill="rgba(26,26,48,0.3)"
            stroke="none"
          />
        )}

        {/* Spoke lines */}
        {(result ? spokes : placeholderSpokes).map((s, i) => (
          <line key={i} x1={center.x} y1={center.y} x2={s.outerX} y2={s.outerY}
            stroke="rgba(26,26,48,0.8)" strokeWidth={1} />
        ))}

        {/* Data polygon — filled */}
        {result && spokes.length > 0 && (
          <>
            {/* Glow layer */}
            <polygon
              points={polygonPoints}
              fill="none"
              stroke="#00e5a0"
              strokeWidth={4}
              opacity={0.08}
            />
            {/* Main polygon */}
            <polygon
              points={polygonPoints}
              fill="url(#poly-fill)"
              stroke="#00e5a0"
              strokeWidth={1.5}
              opacity={0.9}
            />
          </>
        )}

        {/* Spoke dots + glow */}
        {result && spokes.map((s, i) => (
          <g key={i}>
            {/* Glow ring */}
            <circle cx={s.tipX} cy={s.tipY} r={6} fill={s.color} opacity={0.12} />
            {/* Dot */}
            <circle cx={s.tipX} cy={s.tipY} r={3.5} fill={s.color}
              filter="url(#spoke-glow)"
              style={{ filter: `drop-shadow(0 0 6px rgba(${s.rgb}, 0.8))` }}
            />
          </g>
        ))}

        {/* Spoke labels */}
        {(result ? spokes : placeholderSpokes).map((s, i) => {
          const anchor = Math.cos(s.angle) > 0.15 ? 'start' : Math.cos(s.angle) < -0.15 ? 'end' : 'middle'
          return (
            <text key={i}
              x={s.labelX} y={s.labelY}
              textAnchor={anchor}
              dominantBaseline="middle"
              fontSize={7.5}
              fontFamily="Rajdhani, sans-serif"
              fontWeight="600"
              fill="#5a5a7a"
              letterSpacing="0.08em"
            >
              {s.abbr}
            </text>
          )
        })}

        {/* Center orb */}
        <circle cx={center.x} cy={center.y} r={38}
          fill="#0d0d1a"
          stroke={`rgba(${ageRgb}, 0.2)`}
          strokeWidth={1.5}
          filter="url(#center-glow)"
        />
        <circle cx={center.x} cy={center.y} r={34}
          fill="#060610"
          stroke={`rgba(${ageRgb}, 0.08)`}
          strokeWidth={1}
        />

        {result ? (
          <>
            <text x={center.x} y={center.y - 10}
              textAnchor="middle"
              fontSize={24}
              fontFamily="Share Tech Mono, monospace"
              fill={ageColor}
              style={{ filter: `drop-shadow(0 0 10px rgba(${ageRgb}, 0.7))` }}
            >
              {result.whoopAge}
            </text>
            <text x={center.x} y={center.y + 6}
              textAnchor="middle"
              fontSize={7}
              fontFamily="Rajdhani, sans-serif"
              fontWeight="600"
              fill="#5a5a7a"
              letterSpacing="0.12em"
            >
              WHOOP AGE
            </text>
            <text x={center.x} y={center.y + 18}
              textAnchor="middle"
              fontSize={10}
              fontFamily="Share Tech Mono, monospace"
              fill={ageColor}
              opacity={0.85}
            >
              {ageDelta >= 0 ? '+' : ''}{ageDelta}yr
            </text>
          </>
        ) : (
          <>
            <text x={center.x} y={center.y - 4}
              textAnchor="middle"
              fontSize={10}
              fontFamily="Rajdhani, sans-serif"
              fontWeight="600"
              fill="#5a5a7a"
              letterSpacing="0.05em"
            >
              NO DATA
            </text>
          </>
        )}
      </svg>
    </div>
  )
}
