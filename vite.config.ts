import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { zooPwa } from './scripts/pwa-config'

export default defineConfig(({ mode }) => {
  // With Firebase Storage the zoo comes from the address (/<slug>), so the app lives at the site
  // root and its files must load from "/" on every path. The bundled map stays relative ("./").
  const storageMode = Boolean({ ...loadEnv(mode, process.cwd(), 'VITE_'), ...process.env }.VITE_STORAGE_BUCKET)
  return {
    base: storageMode ? '/' : './',
    plugins: [react(), zooPwa(storageMode)],
    build: { rollupOptions: { output: { manualChunks: { map: ['leaflet'], validation: ['zod'] } } } },
  }
})
