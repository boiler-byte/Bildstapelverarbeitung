/** PWA-Registrierung (klassisches Skript, kein ES-Modul). */
(function () {
  'use strict';
  // Service Worker sind unter HTTPS und auf localhost verfuegbar, nicht bei file://.
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./service-worker.js', { scope: './' }).catch(error => {
      // Die Anwendung bleibt ohne Service Worker normal nutzbar.
      console.warn('PWA / Offline-Modus konnte nicht aktiviert werden:', error);
    });
  });
})();
