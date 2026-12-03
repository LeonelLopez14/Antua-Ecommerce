import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { loadAccentFont } from './lib/accentFont'

const root = document.getElementById('root')
if (!root) throw new Error('No se encontró el elemento #root')

// La fuente de acento (Caveat) no es crítica: se carga un rato después de que la página terminó, así
// no compite con el primer pintado. El paquete 3D la pide antes si la necesita (lib/accentFont.ts).
window.addEventListener('load', () => window.setTimeout(() => void loadAccentFont(), 2000), { once: true })

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
