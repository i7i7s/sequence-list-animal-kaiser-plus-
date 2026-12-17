/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

const CARD_ART_PROXY = {
  '/card-art': {
    target: 'https://bandainamco-am.co.jp',
    changeOrigin: true,
    rewrite: (p: string) => p.replace(/^\/card-art/, '/am/vg/akplus/images/cardlist'),
  },
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    proxy: CARD_ART_PROXY,
  },
  preview: {
    proxy: CARD_ART_PROXY,
  },
  test: {
    include: ['src/**/*.test.ts'],
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'three'
          if (id.includes('node_modules/react')) return 'react'
          if (id.includes('/src/data/sequences') || id.includes('\\src\\data\\sequences') || id.includes('/src/data/v3') || id.includes('\\src\\data\\v3')) {
            return 'sequence-data'
          }
          if (id.includes('/src/data/classicEvoCatalog') || id.includes('\\src\\data\\classicEvoCatalog') || id.includes('/src/data/catalog') || id.includes('\\src\\data\\catalog')) {
            return 'catalog-data'
          }
        },
      },
    },
    chunkSizeWarningLimit: 600,
  },
})
