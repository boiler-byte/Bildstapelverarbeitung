/** Hilfe, mobile Export-Sidebar und Escape-Verhalten (klassisches Skript). */
(function (App) {
  'use strict';
  const historyLayer = App.overlayHistory;
  const helpModal = document.getElementById('helpModal');
  const editorModal = document.getElementById('editorModal');
  const btnHelp = document.getElementById('btnHelp');
  const btnHelpClose = document.getElementById('btnHelpClose');

  function closeMenus() {
    App.toolbar.closeMenus();
    App.gallery.closeAllDropdowns();
  }

  function openHelp() {
    if (helpModal.classList.contains('open')) return;
    closeMenus();
    helpModal.classList.add('open');
    btnHelp.setAttribute('aria-expanded', 'true');
    historyLayer.open('help');
    btnHelpClose.focus();
  }
  function closeHelp() {
    if (!helpModal.classList.contains('open')) return;
    helpModal.classList.remove('open');
    btnHelp.setAttribute('aria-expanded', 'false');
    historyLayer.close('help');
    btnHelp.focus();
  }

  btnHelp.addEventListener('click', () => {
    if (helpModal.classList.contains('open')) closeHelp();
    else openHelp();
  });
  btnHelpClose.addEventListener('click', closeHelp);
  helpModal.addEventListener('click', (event) => {
    if (event.target === helpModal) closeHelp();
  });

  /* Mobile Export-Sidebar: auf Desktop ist das Panel immer sichtbar. */
  const mobileView = window.matchMedia('(max-width: 860px)');
  const btnMenu = document.getElementById('btnMenu');
  const btnCloseMenu = document.getElementById('btnCloseMenu');
  const asideBackdrop = document.getElementById('asideBackdrop');
  const exportPanel = document.getElementById('exportPanel');

  function openExportPanel() {
    if (!mobileView.matches || exportPanel.classList.contains('open')) return;
    closeMenus();
    exportPanel.classList.add('open');
    asideBackdrop.classList.add('open');
    document.body.classList.add('aside-open');
    btnMenu.setAttribute('aria-expanded', 'true');
    historyLayer.open('sidebar');
    btnCloseMenu.focus();
  }
  function closeExportPanel() {
    if (!exportPanel.classList.contains('open')) return;
    exportPanel.classList.remove('open');
    asideBackdrop.classList.remove('open');
    document.body.classList.remove('aside-open');
    btnMenu.setAttribute('aria-expanded', 'false');
    historyLayer.close('sidebar');
    if (mobileView.matches) btnMenu.focus();
  }
  function toggleExportPanel() {
    if (exportPanel.classList.contains('open')) closeExportPanel();
    else openExportPanel();
  }
  btnMenu.addEventListener('click', toggleExportPanel);
  btnCloseMenu.addEventListener('click', closeExportPanel);
  asideBackdrop.addEventListener('click', closeExportPanel);
  mobileView.addEventListener('change', () => {
    if (!mobileView.matches) closeExportPanel();
  });

  historyLayer.register('help', closeHelp);
  historyLayer.register('editor', () => App.editor.close());
  historyLayer.register('sidebar', closeExportPanel);

  // Escape schliesst zuerst ein sichtbares Modal, dann die mobile Sidebar,
  // danach die Dropdowns. Auch im Editor bei fokussiertem Eingabefeld.
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (helpModal.classList.contains('open')) {
      event.preventDefault();
      closeHelp();
    } else if (editorModal.classList.contains('open')) {
      event.preventDefault();
      App.editor.close();
    } else if (exportPanel.classList.contains('open') && mobileView.matches) {
      event.preventDefault();
      closeExportPanel();
    } else if (App.toolbar.closeMenus()) {
      event.preventDefault();
    } else if (document.querySelector('.dropdown.open')) {
      event.preventDefault();
      App.gallery.closeAllDropdowns();
    }
  });

  App.shell = { openHelp, closeHelp, openExportPanel, closeExportPanel };
})(window.Bildstapel);
