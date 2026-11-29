import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Security headers for the website (checklist item 18).
// The strict Content-Security-Policy only allows our own code, the Esri satellite tiles and our API.
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",           // animations and the map set inline styles
  "img-src 'self' data: blob: https://server.arcgisonline.com",
  "font-src 'self' data:",
  "connect-src 'self' https://server.arcgisonline.com",
  "worker-src 'self' blob:",                    // the map's background worker
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ')
const COMMON = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(self)',
  'Cross-Origin-Opener-Policy': 'same-origin',
}
const api = { '/api': 'http://127.0.0.1:8000' }

// The website runs on http://localhost:5173 (development) or http://localhost:4173 (demo build: npm run demo).
// Any request to /api/... is forwarded to the Python server on port 8000,
// so the browser never needs to know the server address or any secret key.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // MapLibre loads a web worker; Vite's dependency pre-bundling breaks its URL, so skip it.
  optimizeDeps: { exclude: ['maplibre-gl'] },
  worker: { format: 'es' },
  // Dev server: the strict CSP would block Vite's live-reload scripts, so it is only used in the demo build.
  server: { port: 5173, strictPort: true, proxy: api, headers: COMMON },
  preview: { port: 4173, strictPort: true, proxy: api, headers: { ...COMMON, 'Content-Security-Policy': CSP } },
})
