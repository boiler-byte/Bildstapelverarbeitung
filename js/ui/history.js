/** Browser-Zurueck fuer App-Overlays ohne URL-Wechsel oder ES-Module. */
(function (App) {
  'use strict';

  // Jede neue Overlay-Oeffnung bekommt genau einen History-Eintrag.
  // Nur Eintraege dieser Laufzeit duerfen beim Zurueck abgefangen werden.
  const STATE_KEY = '__bildstapelOverlay';
  const SESSION = App.utils.uuid();
  let sequence = 0;
  const stack = [];
  const dismissHandlers = new Map();
  // Browser-Zurueck ist asynchron. Neue Oeffnungen in derselben Tickfolge
  // duerfen erst nach dem zugehoerigen popstate gepusht werden.
  let pendingBack = 0;
  const queuedOpens = new Set();

  function register(name, dismiss) {
    dismissHandlers.set(name, dismiss);
  }

  function open(name) {
    if (stack.some(entry => entry.name === name) || queuedOpens.has(name)) return;
    if (pendingBack) {
      queuedOpens.add(name);
      return;
    }
    const token = `${SESSION}:${++sequence}`;
    try {
      history.pushState({ ...history.state, [STATE_KEY]: token }, '');
      stack.push({ name, token });
    } catch (error) {
      // Ohne History-Unterstuetzung bleiben normale Close-Buttons und Escape nutzbar.
      console.warn('Overlay-History nicht verfuegbar:', error);
    }
  }

  function close(name) {
    if (queuedOpens.delete(name)) return;
    const index = stack.findIndex(entry => entry.name === name);
    if (index < 0) return;
    const entry = stack[index];
    stack.splice(index, 1);
    if (index === stack.length && history.state?.[STATE_KEY] === entry.token) {
      // Den durch open() erzeugten History-Eintrag auch bei Klick/Escape abbauen.
      pendingBack++;
      history.back();
    }
  }

  window.addEventListener('popstate', () => {
    const token = history.state?.[STATE_KEY];
    const destinationIndex = stack.findIndex(entry => entry.token === token);
    while (stack.length > destinationIndex + 1) {
      const entry = stack.pop();
      dismissHandlers.get(entry.name)?.();
    }
    if (pendingBack) pendingBack--;
    if (!pendingBack && queuedOpens.size) {
      const names = [...queuedOpens];
      queuedOpens.clear();
      for (const name of names) open(name);
    }
  });

  App.overlayHistory = { register, open, close };
})(window.Bildstapel);
