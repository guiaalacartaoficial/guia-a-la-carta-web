import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import analyticsService from '../services/analyticsService';
import './PWAInstallPrompt.css';

/**
 * PWAInstallPrompt - Notificación no invasiva para instalar la Progressive Web App
 * Respetuosa: Guarda el rechazo por 7 días en localStorage y no interrumpe el uso.
 */
export default function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isVisible, setIsVisible] = useState(false);
  const location = useLocation();
  const isGuideProfile = location.pathname.startsWith('/guias/') && location.pathname !== '/guias';

  useEffect(() => {
    // 1. Verificar si ya corre en modo standalone / instalada
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    if (isStandalone) return;

    // 2. Verificar si el usuario lo rechazó recientemente (últimos 7 días)
    const dismissedTime = localStorage.getItem('guia_pwa_dismissed_at');
    if (dismissedTime) {
      const elapsedDays = (Date.now() - parseInt(dismissedTime, 10)) / (1000 * 60 * 60 * 24);
      if (elapsedDays < 7) {
        return; // No molestar todavía
      }
    }

    const handleBeforeInstall = (e) => {
      // Evitar que el navegador muestre su barra por defecto
      e.preventDefault();
      setDeferredPrompt(e);
      setIsVisible(true);
      analyticsService.trackPWAInstallPrompt('prompt_shown');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;

    // Mostrar el prompt nativo de instalación
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;

    if (outcome === 'accepted') {
      analyticsService.trackPWAInstallPrompt('install_accepted');
    } else {
      analyticsService.trackPWAInstallPrompt('install_dismissed');
      localStorage.setItem('guia_pwa_dismissed_at', Date.now().toString());
    }

    setDeferredPrompt(null);
    setIsVisible(false);
  };

  const handleDismiss = () => {
    analyticsService.trackPWAInstallPrompt('install_dismissed');
    localStorage.setItem('guia_pwa_dismissed_at', Date.now().toString());
    setIsVisible(false);
  };

  if (!isVisible) return null;

  return (
    <aside
      className={`pwa-install-banner ${isGuideProfile ? 'pwa-offset-dock' : ''}`}
      aria-label="Instalar aplicación móvil"
    >
      <div className="pwa-icon-wrapper">
        <img src="/logo.webp" alt="Guía a la Carta Logo" width="36" height="36" />
      </div>
      <div className="pwa-content">
        <h4 className="pwa-title">Instala Guía a la Carta</h4>
        <p className="pwa-desc">Acceso rápido a guías certificados, credencial de guía y reservas offline.</p>
      </div>
      <div className="pwa-actions">
        <button 
          type="button" 
          className="pwa-btn-install" 
          onClick={handleInstallClick}
        >
          Instalar
        </button>
        <button 
          type="button" 
          className="pwa-btn-dismiss" 
          onClick={handleDismiss}
          aria-label="Cerrar notificación de instalación"
        >
          ✕
        </button>
      </div>
    </aside>
  );
}
