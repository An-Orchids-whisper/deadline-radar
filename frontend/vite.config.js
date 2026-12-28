import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// In dev, /api goes to the FastAPI process. In production the same paths are
// served by the Vercel Python function next to the built frontend.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { '/api': 'http://127.0.0.1:8000' },
  },
})
