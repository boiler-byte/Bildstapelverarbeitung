/** Topbar-Dropdowns fuer Import und Galeriesortierung (klassisches Skript). */
(function (App) {
  'use strict';

  const menus = [
    { trigger: document.getElementById('btnAddMenu'), panel: document.getElementById('addDropdown') },
    { trigger: document.getElementById('btnSortMenu'), panel: document.getElementById('sortDropdown') },
  ];

  function closeMenus() {
    let closed = false;
    for (const menu of menus) {
      if (menu.panel.classList.contains('open')) closed = true;
      menu.panel.classList.remove('open');
      menu.trigger.setAttribute('aria-expanded', 'false');
    }
    return closed;
  }

  for (const menu of menus) {
    menu.trigger.addEventListener('click', (event) => {
      event.stopPropagation();
      const shouldOpen = !menu.panel.classList.contains('open');
      closeMenus();
      if (shouldOpen) {
        App.gallery.closeAllDropdowns();
        menu.panel.classList.add('open');
        menu.trigger.setAttribute('aria-expanded', 'true');
      }
    });
  }

  // Import wird von js/ui/import.js verarbeitet; das Menü wird vorher geschlossen.
  for (const id of ['btnAdd', 'btnPaste']) {
    document.getElementById(id).addEventListener('click', () => closeMenus());
  }

  const sortButtons = [...document.querySelectorAll('#sortDropdown [data-sort]')];
  function refreshSortSelection() {
    const currentMode = App.gallery.getSortMode();
    for (const button of sortButtons) {
      const selected = button.dataset.sort === currentMode;
      button.setAttribute('aria-checked', String(selected));
      button.classList.toggle('selected', selected);
    }
  }

  for (const button of sortButtons) {
    button.addEventListener('click', () => {
      App.gallery.setSortMode(button.dataset.sort);
      refreshSortSelection();
      closeMenus();
      document.getElementById('btnSortMenu').focus();
    });
  }
  refreshSortSelection();

  document.addEventListener('click', (event) => {
    if (!event.target.closest('.toolbar-menu')) closeMenus();
  });

  App.toolbar = { closeMenus, refreshSortSelection };
})(window.Bildstapel);
