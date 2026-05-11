/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: {
          primary: '#060610',
          card: '#0d0d1a',
          hover: '#121228',
        },
        accent: {
          green: '#00e5a0',
          yellow: '#f5c842',
          red: '#f54242',
          blue: '#4d9fff',
          purple: '#b06fff',
          cyan: '#00d4ff',
        },
        text: {
          primary: '#e8eaf6',
          muted: '#5a5a7a',
          dim: '#3a3a5a',
        },
        border: '#1a1a30',
        glow: {
          green: 'rgba(0, 229, 160, 0.15)',
          blue: 'rgba(77, 159, 255, 0.15)',
          purple: 'rgba(176, 111, 255, 0.15)',
          red: 'rgba(245, 66, 66, 0.15)',
        },
      },
      fontFamily: {
        display: ['"Orbitron"', 'ui-monospace', 'monospace'],
        mono: ['"Share Tech Mono"', 'ui-monospace', 'monospace'],
        sans: ['"Rajdhani"', 'ui-sans-serif', 'system-ui'],
      },
      animation: {
        'orbit': 'orbit 12s linear infinite',
        'orbit-reverse': 'orbit 18s linear infinite reverse',
        'orbit-tilt': 'orbitTilt 20s linear infinite',
        'breathe': 'breathe 4s ease-in-out infinite',
        'scan': 'scan 3s ease-in-out infinite',
        'pulse-glow': 'pulseGlow 2s ease-in-out infinite',
        'float': 'float 6s ease-in-out infinite',
        'fade-in': 'fadeIn 0.6s ease-out forwards',
        'slide-up': 'slideUp 0.5s cubic-bezier(0.23, 1, 0.32, 1) forwards',
        'reveal': 'reveal 0.8s cubic-bezier(0.23, 1, 0.32, 1) forwards',
        'shimmer': 'shimmer 3s linear infinite',
        'spin-slow': 'spin 20s linear infinite',
      },
      keyframes: {
        orbit: {
          from: { transform: 'rotateZ(0deg)' },
          to: { transform: 'rotateZ(360deg)' },
        },
        orbitTilt: {
          from: { transform: 'rotateX(65deg) rotateZ(0deg)' },
          to: { transform: 'rotateX(65deg) rotateZ(360deg)' },
        },
        breathe: {
          '0%, 100%': { opacity: '0.5', transform: 'scale(1)' },
          '50%': { opacity: '1', transform: 'scale(1.04)' },
        },
        scan: {
          '0%': { transform: 'translateY(-100%)', opacity: '0' },
          '30%': { opacity: '1' },
          '70%': { opacity: '1' },
          '100%': { transform: 'translateY(400%)', opacity: '0' },
        },
        pulseGlow: {
          '0%, 100%': { boxShadow: '0 0 20px rgba(0,229,160,0.1), inset 0 0 20px rgba(0,229,160,0.02)' },
          '50%': { boxShadow: '0 0 40px rgba(0,229,160,0.25), inset 0 0 30px rgba(0,229,160,0.05)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        fadeIn: {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        slideUp: {
          from: { opacity: '0', transform: 'translateY(20px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        reveal: {
          from: { opacity: '0', transform: 'translateY(30px) scale(0.97)' },
          to: { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% center' },
          '100%': { backgroundPosition: '200% center' },
        },
      },
      backdropBlur: {
        xs: '2px',
      },
    },
  },
  plugins: [],
}
