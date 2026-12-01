import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// The evaluator supplies API_BASE_URL / VITE_API_BASE_URL / REACT_APP_API_BASE_URL.
// Whichever is set is baked into the bundle as import.meta.env.VITE_API_BASE_URL.
// HOST and PORT control the dev server (`npm start`).
export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env }
  const apiBaseUrl = (
    env.VITE_API_BASE_URL ||
    env.API_BASE_URL ||
    env.REACT_APP_API_BASE_URL ||
    'http://127.0.0.1:8000'
  ).replace(/\/+$/, '')

  return {
    plugins: [react()],
    define: {
      'import.meta.env.VITE_API_BASE_URL': JSON.stringify(apiBaseUrl),
    },
    server: {
      host: env.HOST || '127.0.0.1',
      port: Number(env.PORT) || 5173,
      strictPort: true,
    },
    preview: {
      host: env.HOST || '127.0.0.1',
      port: Number(env.PORT) || 4173,
    },
  }
})
