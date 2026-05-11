import { useRef, useCallback, type ReactNode } from 'react'

interface Props {
  children: ReactNode
  className?: string
  glowColor?: string
  intensity?: number
  disabled?: boolean
}

export function TiltCard({
  children,
  className = '',
  glowColor = 'rgba(0, 229, 160, 0.12)',
  intensity = 7,
  disabled = false,
}: Props) {
  const ref = useRef<HTMLDivElement>(null)

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (disabled || !ref.current) return
    const rect = ref.current.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    const dx = (e.clientX - cx) / (rect.width / 2)
    const dy = (e.clientY - cy) / (rect.height / 2)
    ref.current.style.transform = `perspective(900px) rotateX(${-dy * intensity}deg) rotateY(${dx * intensity}deg) scale3d(1.02, 1.02, 1.02)`
    ref.current.style.boxShadow = `
      ${-dx * 8}px ${-dy * 8}px 30px ${glowColor},
      0 0 0 1px rgba(255,255,255,0.04) inset
    `
    ref.current.style.transition = 'transform 0.08s ease, box-shadow 0.08s ease'
  }, [disabled, intensity, glowColor])

  const handleMouseLeave = useCallback(() => {
    if (!ref.current) return
    ref.current.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)'
    ref.current.style.boxShadow = ''
    ref.current.style.transition = 'transform 0.5s cubic-bezier(0.23, 1, 0.32, 1), box-shadow 0.5s ease'
  }, [])

  return (
    <div
      ref={ref}
      className={`card-3d ${className}`}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ transformStyle: 'preserve-3d' }}
    >
      {children}
    </div>
  )
}
