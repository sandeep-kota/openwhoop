import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'OpenWhoop',
        short_name: 'OpenWhoop',
        description: 'Apple Watch × WHOOP Dashboard',
        theme_color: '#0a0a0f',
        background_color: '#0a0a0f',
        display: 'standalone',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
  resolve: {
    alias: { '@': '/src' },
  },
  server: {
    host: true,
    proxy: {
      '/api/metrics': { target: 'http://localhost:3001', rewrite: path => path.replace('/api/metrics', '/metrics'), changeOrigin: true },
      '/api/health':  { target: 'http://localhost:3001', rewrite: path => path.replace('/api/health', '/health'), changeOrigin: true },
      '/api/upload':  { target: 'http://localhost:3001', rewrite: path => path.replace('/api/upload', '/upload'), changeOrigin: true },
      '/api/status':  { target: 'http://localhost:3001', rewrite: path => path.replace('/api/status', '/status'), changeOrigin: true },
    },
  },
})
