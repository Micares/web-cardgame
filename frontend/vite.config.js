import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Proxies REST + WebSocket calls to the Go backend so the frontend's dev
    // origin matches what the backend's CORS/WS allow-list (FRONTEND_ORIGIN) expects.
    proxy: {
      '/auth': 'http://localhost:8080',
      '/cards': 'http://localhost:8080',
      '/decks': 'http://localhost:8080',
      '/games': 'http://localhost:8080',
      '/matchmaking': 'http://localhost:8080',
      '/keywords': 'http://localhost:8080',
      '/effects': 'http://localhost:8080',
      '/friends': 'http://localhost:8080',
      '/messages': 'http://localhost:8080',
      '/users': 'http://localhost:8080',
      '/announcements': 'http://localhost:8080',
      '/admin/': 'http://localhost:8080',
      '/ws': {
        target: 'ws://localhost:8080',
        ws: true,
      },
    },
  },
})
