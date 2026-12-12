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
        manualChunks: {
          react: ['react', 'react-dom'],
          three: ['three'],
        },
      },
    },
    chunkSizeWarningLimit: 600,
  },
})
