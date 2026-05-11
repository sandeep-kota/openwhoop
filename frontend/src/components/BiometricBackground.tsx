import { useEffect, useRef } from 'react'

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  opacity: number
  maxOpacity: number
  size: number
  color: string
  trail: { x: number; y: number; o: number }[]
  type: 'dot' | 'cross' | 'ring'
}

const COLORS = ['#00e5a0', '#4d9fff', '#b06fff', '#00d4ff', '#f5c842']

function randomColor() {
  return COLORS[Math.floor(Math.random() * COLORS.length)]
}

function makeParticle(W: number, H: number): Particle {
  const type = Math.random() < 0.7 ? 'dot' : Math.random() < 0.5 ? 'cross' : 'ring'
  return {
    x: Math.random() * W,
    y: H + 10,
    vx: (Math.random() - 0.5) * 0.4,
    vy: -(Math.random() * 0.6 + 0.2),
    opacity: 0,
    maxOpacity: Math.random() * 0.5 + 0.2,
    size: type === 'dot' ? Math.random() * 2 + 0.8 : Math.random() * 4 + 2,
    color: randomColor(),
    trail: [],
    type,
  }
}

export function BiometricBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let animId: number
    let W = window.innerWidth
    let H = window.innerHeight

    function resize() {
      W = window.innerWidth
      H = window.innerHeight
      canvas!.width = W
      canvas!.height = H
    }
    resize()
    window.addEventListener('resize', resize)

    const particles: Particle[] = Array.from({ length: 55 }, () => {
      const p = makeParticle(W, H)
      p.y = Math.random() * H
      p.opacity = Math.random() * p.maxOpacity
      return p
    })

    function drawGrid() {
      if (!ctx) return
      const COLS = 16
      const vanishX = W / 2
      const vanishY = H * 0.38

      ctx.save()

      // Perspective convergence lines from bottom
      for (let i = 0; i <= COLS; i++) {
        const x = (i / COLS) * W
        const alpha = 0.5 - Math.abs(i / COLS - 0.5)
        ctx.strokeStyle = `rgba(0, 229, 160, ${alpha * 0.05})`
        ctx.lineWidth = 0.5
        ctx.beginPath()
        ctx.moveTo(x, H)
        ctx.lineTo(vanishX, vanishY)
        ctx.stroke()
      }

      // Horizontal lines (floor grid)
      const ROWS = 9
      for (let row = 0; row <= ROWS; row++) {
        const t = Math.pow(row / ROWS, 1.4)
        const lx = vanishX + (0 - vanishX) * (1 - t)
        const rx = vanishX + (W - vanishX) * (1 - t)
        const y = vanishY + (H - vanishY) * t
        const alpha = t * 0.06
        ctx.strokeStyle = `rgba(77, 159, 255, ${alpha})`
        ctx.lineWidth = 0.5
        ctx.beginPath()
        ctx.moveTo(lx, y)
        ctx.lineTo(rx, y)
        ctx.stroke()
      }

      ctx.restore()
    }

    function drawParticle(p: Particle) {
      if (!ctx) return
      ctx.save()

      // Trail
      if (p.trail.length > 1) {
        for (let i = 1; i < p.trail.length; i++) {
          const t = i / p.trail.length
          ctx.globalAlpha = p.trail[i].o * t * 0.3
          ctx.strokeStyle = p.color
          ctx.lineWidth = p.size * 0.4
          ctx.beginPath()
          ctx.moveTo(p.trail[i - 1].x, p.trail[i - 1].y)
          ctx.lineTo(p.trail[i].x, p.trail[i].y)
          ctx.stroke()
        }
      }

      ctx.globalAlpha = p.opacity
      ctx.fillStyle = p.color
      ctx.strokeStyle = p.color
      ctx.shadowColor = p.color
      ctx.shadowBlur = 8

      if (p.type === 'dot') {
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
        ctx.fill()
      } else if (p.type === 'cross') {
        const s = p.size
        ctx.lineWidth = 0.8
        ctx.shadowBlur = 6
        ctx.beginPath()
        ctx.moveTo(p.x - s, p.y)
        ctx.lineTo(p.x + s, p.y)
        ctx.moveTo(p.x, p.y - s)
        ctx.lineTo(p.x, p.y + s)
        ctx.stroke()
      } else {
        ctx.lineWidth = 0.8
        ctx.shadowBlur = 10
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
        ctx.stroke()
      }

      ctx.restore()
    }

    let frame = 0

    function animate() {
      if (!ctx) return
      ctx.clearRect(0, 0, W, H)
      frame++

      drawGrid()

      particles.forEach((p, idx) => {
        drawParticle(p)

        p.trail.push({ x: p.x, y: p.y, o: p.opacity })
        if (p.trail.length > 10) p.trail.shift()

        p.x += p.vx
        p.y += p.vy
        p.opacity = Math.min(p.maxOpacity, p.opacity + 0.008)

        if (p.y < -30) {
          particles[idx] = makeParticle(W, H)
        }
      })

      // Occasionally pulse a random data burst (faint horizontal line)
      if (frame % 90 === 0) {
        const burstY = Math.random() * H * 0.8
        ctx.save()
        ctx.strokeStyle = `rgba(0, 229, 160, 0.08)`
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(0, burstY)
        ctx.lineTo(W, burstY)
        ctx.stroke()
        ctx.restore()
      }

      animId = requestAnimationFrame(animate)
    }

    animate()

    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none"
      style={{ zIndex: 0, opacity: 0.7 }}
      aria-hidden="true"
    />
  )
}
