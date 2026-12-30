import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// Recarga automática (máximo 1 vez cada 30 s) cuando un nuevo despliegue invalida chunks CSS/JS en caché
window.addEventListener('vite:preloadError', (event) => {
  const reloadKey = 'gac_vite_preload_reloaded_at';
  const lastReload = Number(sessionStorage.getItem(reloadKey) || 0);
  if (Date.now() - lastReload > 30000) {
    sessionStorage.setItem(reloadKey, String(Date.now()));
    event.preventDefault();
    window.location.reload();
  }
});

// Registro del Service Worker para experiencia offline y PWA
if ('serviceWorker' in navigator && (import.meta.env.PROD || window.location.hostname === 'localhost')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((registration) => {
        if (import.meta.env.DEV) {
          console.log('[PWA] Service Worker registrado con éxito:', registration.scope);
        }
      })
      .catch((err) => {
        console.warn('[PWA] Fallo en registro de Service Worker:', err);
      });
  });
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
