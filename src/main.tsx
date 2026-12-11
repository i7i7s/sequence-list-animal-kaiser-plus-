import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Mode offline hanya di versi yang sudah di-build, supaya tidak mengganggu saat pengembangan.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Gagal mendaftar (mode privat, browser lama): aplikasi tetap jalan, hanya tanpa mode offline.
    })
  })
}
