import { rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { zooPwa } from './scripts/pwa-config'

/** The bundled development map (public/data) is never used when maps come from Storage. */
function dropBundledMap(): Plugin {
  let outDir = 'dist'
  return {
    name: 'zoobroo-drop-bundled-map',
    apply: 'build',
    configResolved(config) { outDir = resolve(config.root, config.build.outDir) },
    async closeBundle() { await rm(resolve(outDir, 'data'), { recursive: true, force: true }) },
  }
}

export default defineConfig(({ mode }) => {
  // With Firebase Storage the zoo comes from the address (/<slug>), so the app lives at the site
  // root and its files must load from "/" on every path. The bundled map stays relative ("./").
  const storageMode = Boolean({ ...loadEnv(mode, process.cwd(), 'VITE_'), ...process.env }.VITE_STORAGE_BUCKET)
  return {
    base: storageMode ? '/' : './',
    plugins: [react(), zooPwa(storageMode), ...(storageMode ? [dropBundledMap()] : [])],
    build: { rollupOptions: { output: { manualChunks: { map: ['leaflet'], validation: ['zod'] } } } },
  }
})
