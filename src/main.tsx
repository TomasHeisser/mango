import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
// Primero la base: define el orden de las capas de estilos.
import './styles/tokens.css'
import './styles/base.css'
import { App } from './App.tsx'
import { applyTheme } from './shared/theme.ts'

const root = document.getElementById('root')

if (!root) {
  throw new Error('No se encontró el elemento #root en index.html')
}

// `public/theme.js` ya lo hizo antes del primer dibujo. Se repite por si ese archivo no llegó.
applyTheme()

// Safari en iPhone solo aplica `:active` si la página escucha los toques.
document.addEventListener('touchstart', () => {}, { passive: true })

// Un enlace arrastrado dejaría su dirección en el campo donde se lo suelte. No alcanza con los estilos
// en todos los navegadores.
document.addEventListener('dragstart', (event) => {
  if (event.target instanceof Element && event.target.closest('a')) event.preventDefault()
})

// Lo resuelve `useScroll`, que espera a que lleguen los datos.
history.scrollRestoration = 'manual'

createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
