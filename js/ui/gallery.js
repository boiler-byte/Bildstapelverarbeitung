/** Galerie, Kontextmenues, Duplizieren, Download, Kopieren (klassisches Skript, kein ES-Modul). */
(function (App) {
  'use strict';
  const { images, editor, exportSettings } = App.state;
  const { uuid, opLabelShort, showToast } = App.utils;
  const { makeThumb, bitmapToBlob, renderImageWithOps } = App.bitmap;
  const { runOps } = App.worker;
  // Abhaengigkeiten werden erst bei einer Benutzeraktion aufgeloest.
  const openEditor = (id) => App.editor.open(id);
  const closeEditor = () => App.editor.close();
  const updateApplyAllAvailability = () => App.batch.updateAvailability();

  const galleryEl = document.getElementById('gallery');
  const emptyHintEl = document.getElementById('emptyHint');
  const countInfoEl = document.getElementById('countInfo');
  const btnExport = document.getElementById('btnExport');
  const btnExportToGallery = document.getElementById('btnExportToGallery');

  // Die manuelle Reihenfolge bleibt auch waehrend einer Namenssortierung erhalten.
  let sortMode = 'manual';
  let manualOrder = [];
  const nameCollator = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });

  function reconcileManualOrder() {
    const ids = images.map(image => image.id);
    if (sortMode === 'manual') {
      manualOrder = ids;
      return;
    }

    const alive = new Set(ids);
    manualOrder = manualOrder.filter(id => alive.has(id));
    // Neu hinzugefuegte / duplizierte Bilder passend zu ihren Nachbarn vormerken.
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      if (manualOrder.includes(id)) continue;
      let inserted = false;
      for (let j = i - 1; j >= 0; j--) {
        const at = manualOrder.indexOf(ids[j]);
        if (at !== -1) {
          manualOrder.splice(at + 1, 0, id);
          inserted = true;
          break;
        }
      }
      if (!inserted) {
        for (let j = i + 1; j < ids.length; j++) {
          const at = manualOrder.indexOf(ids[j]);
          if (at !== -1) {
            manualOrder.splice(at, 0, id);
            inserted = true;
            break;
          }
        }
      }
      if (!inserted) manualOrder.push(id);
    }
  }

  function applyNameSort() {
    if (sortMode === 'manual') return;
    const direction = sortMode === 'name-desc' ? -1 : 1;
    images.sort((a, b) => direction * nameCollator.compare(a.name, b.name));
  }

  function setSortMode(mode) {
    if (!['manual', 'name-asc', 'name-desc'].includes(mode) || sortMode === mode) return;
    reconcileManualOrder();
    resetDrag();
    pointerDrag = null;
    sortMode = mode;
    if (mode === 'manual') {
      const positions = new Map(manualOrder.map((id, i) => [id, i]));
      images.sort((a, b) => (positions.get(a.id) ?? Infinity) - (positions.get(b.id) ?? Infinity));
    }
    renderGallery();
  }

  function getSortMode() { return sortMode; }

  /* Menü-Icon (drei Punkte) */
  const ICON_MENU =
    '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">' +
    '<circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>';

  /**
   * Aktualisiert den Enabled-Zustand der Export-Buttons.
   * "In Galerie exportieren" wird bei SVG-Format deaktiviert,
   * da das Format dort nicht unterstützt wird.
   */
  function updateExportButtons() {
    const has = images.length > 0;
    const isSvg = exportSettings.format === 'svg';
    const isAnimated = exportSettings.format === 'webp-animated';
    btnExport.disabled = !has || isAnimated;
    btnExportToGallery.disabled = !has || isSvg || isAnimated;
    App.animatedWebpUI?.updateAvailability();
  }

  function renderGallery() {
    reconcileManualOrder();
    applyNameSort();
    galleryEl.classList.toggle('sort-manual', sortMode === 'manual');
    countInfoEl.textContent = images.length ? `${images.length} Bild${images.length === 1 ? '' : 'er'}` : '';
    emptyHintEl.classList.toggle('hidden', images.length > 0);
    updateExportButtons();

    galleryEl.innerHTML = '';
    for (const img of images) {
      const card = document.createElement('div');
      card.className = 'card';
      card.dataset.id = img.id;
      card.draggable = sortMode === 'manual';
      if (card.draggable) card.title = 'Ziehen, um die Reihenfolge zu ändern';

      const thumb = document.createElement('div');
      thumb.className = 'thumb';
      const tImg = document.createElement('img');
      tImg.src = img.thumbnailURL;
      tImg.alt = img.name;
      tImg.draggable = false;
      thumb.appendChild(tImg);

      const meta = document.createElement('div');
      meta.className = 'meta';
      const name = document.createElement('div');
      name.className = 'name';
      name.textContent = img.name;
      name.title = img.name;
      const nameRow = document.createElement('div');
      nameRow.className = 'card-name-row';
      nameRow.appendChild(name);
      if (sortMode === 'manual') {
        const handle = document.createElement('span');
        handle.className = 'drag-handle';
        handle.textContent = '⠿';
        handle.title = 'Bild zum Sortieren ziehen';
        handle.setAttribute('aria-hidden', 'true');
        nameRow.appendChild(handle);
      }
      const opsBadge = document.createElement('div');
      opsBadge.className = 'ops-badge';
      opsBadge.textContent = img.committedOps.length
        ? img.committedOps.map(opLabelShort).join(' · ')
        : 'keine Ops';
      meta.appendChild(nameRow);
      meta.appendChild(opsBadge);

      const actions = document.createElement('div');
      actions.className = 'actions';

      const btnEdit = document.createElement('button');
      btnEdit.textContent = 'Bearbeiten';
      btnEdit.onclick = () => openEditor(img.id);

      // --- Menü-Wrapper ---
      const menuWrapper = document.createElement('div');
      menuWrapper.className = 'menu-wrapper';

      const btnMenu = document.createElement('button');
      btnMenu.className = 'icon menu-btn';
      btnMenu.innerHTML = ICON_MENU;
      btnMenu.title = 'Weitere Aktionen';
      btnMenu.setAttribute('aria-label', 'Weitere Aktionen');
      btnMenu.setAttribute('aria-haspopup', 'true');
      btnMenu.setAttribute('aria-expanded', 'false');

      const dropdown = document.createElement('div');
      dropdown.className = 'dropdown';
      dropdown.setAttribute('role', 'menu');

      const mkItem = (label, handler, danger) => {
        const b = document.createElement('button');
        b.textContent = label;
        b.setAttribute('role', 'menuitem');
        if (danger) b.classList.add('danger');
        b.onclick = async (e) => {
          e.stopPropagation();
          closeAllDropdowns();
          await handler();
        };
        return b;
      };

      dropdown.appendChild(mkItem('Kopie erstellen', () => duplicateImage(img.id)));
      dropdown.appendChild(mkItem('Herunterladen', () => downloadImage(img.id)));
      dropdown.appendChild(mkItem('In Zwischenablage kopieren', () => copyImageToClipboard(img.id)));
      dropdown.appendChild(mkItem('Entfernen', () => removeImage(img.id), true));

      btnMenu.onclick = (e) => {
        e.stopPropagation();
        App.toolbar?.closeMenus();
        const wasOpen = dropdown.classList.contains('open');
        closeAllDropdowns();
        if (!wasOpen) {
          dropdown.classList.add('open');
          btnMenu.setAttribute('aria-expanded', 'true');
          card.classList.add('menu-open');
        }
      };

      menuWrapper.appendChild(btnMenu);
      menuWrapper.appendChild(dropdown);

      actions.appendChild(btnEdit);
      actions.appendChild(menuWrapper);

      card.appendChild(thumb);
      card.appendChild(meta);
      card.appendChild(actions);
      galleryEl.appendChild(card);
    }
    document.dispatchEvent(new Event('bildstapel:gallery-changed'));
  }

  /* ============================================================
   *  Manuelles Umordnen: natives HTML5-DnD (Desktop) und Pointer (Touch).
   *  Datei-Drop bleibt unabhaengig davon im Import-Modul.
   * ============================================================ */

  let draggedId = null;
  let dropTargetId = null;
  let dropBefore = true;
  let pointerDrag = null;

  // Auch waehrend eines Touch-Drags fuer das Importmodul abfragbar.
  function isReordering() {
    return sortMode === 'manual' && draggedId !== null;
  }

  function clearDropMarkers() {
    galleryEl.querySelectorAll('.drop-before, .drop-after, .drop-vertical').forEach(card => {
      card.classList.remove('drop-before', 'drop-after', 'drop-vertical');
    });
    galleryEl.classList.remove('drop-at-end');
    dropTargetId = null;
  }

  function startDrag(id) {
    if (sortMode !== 'manual' || !images.some(image => image.id === id)) return false;
    draggedId = id;
    galleryEl.classList.add('is-dragging');
    galleryEl.querySelectorAll('.card').forEach(card => {
      card.classList.toggle('dragging', card.dataset.id === id);
    });
    // Interne Kartenbewegungen sind keine Dateiimporte. Das Importmodul
    // schliesst eine ggf. zuvor eingeblendete Datei-Dropzone sofort.
    document.dispatchEvent(new Event('bildstapel:gallery-sort-start'));
    return true;
  }

  function setDropPosition(element, clientX, clientY) {
    clearDropMarkers();
    if (!draggedId || sortMode !== 'manual') return;
    const card = element?.closest?.('.card');
    if (card && galleryEl.contains(card)) {
      if (card.dataset.id === draggedId) return;
      const bounds = card.getBoundingClientRect();
      const cards = [...galleryEl.querySelectorAll('.card')];
      const singleColumn = cards.length < 2 ||
        Math.abs(cards[0].getBoundingClientRect().top - cards[1].getBoundingClientRect().top) > 3;
      dropBefore = singleColumn
        ? clientY < bounds.top + bounds.height / 2
        : clientX < bounds.left + bounds.width / 2;
      dropTargetId = card.dataset.id;
      card.classList.add(dropBefore ? 'drop-before' : 'drop-after');
      if (singleColumn) card.classList.add('drop-vertical');
    } else if (element === galleryEl) {
      galleryEl.classList.add('drop-at-end');
    }
  }

  function finishDrag() {
    if (!draggedId) return;
    const from = images.findIndex(image => image.id === draggedId);
    if (from !== -1 && (dropTargetId || galleryEl.classList.contains('drop-at-end'))) {
      const [moved] = images.splice(from, 1);
      const target = dropTargetId
        ? images.findIndex(image => image.id === dropTargetId) + (dropBefore ? 0 : 1)
        : images.length;
      images.splice(target, 0, moved);
      renderGallery();
    }
    resetDrag();
  }

  function resetDrag() {
    clearDropMarkers();
    draggedId = null;
    galleryEl.classList.remove('is-dragging');
    galleryEl.querySelectorAll('.card.dragging').forEach(card => card.classList.remove('dragging'));
  }

  galleryEl.addEventListener('dragstart', event => {
    const card = event.target.closest?.('.card');
    if (pointerDrag || !card || !startDrag(card.dataset.id)) {
      event.preventDefault();
      return;
    }
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', card.dataset.id);
    event.dataTransfer.setData('application/x-bildstapel-id', card.dataset.id);
  });

  galleryEl.addEventListener('dragover', event => {
    if (!draggedId || sortMode !== 'manual') return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    setDropPosition(event.target, event.clientX, event.clientY);
  });

  galleryEl.addEventListener('drop', event => {
    if (!draggedId || sortMode !== 'manual') return;
    event.preventDefault();
    event.stopPropagation();
    setDropPosition(event.target, event.clientX, event.clientY);
    finishDrag();
  });

  galleryEl.addEventListener('dragend', () => resetDrag());

  galleryEl.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' || sortMode !== 'manual') return;
    const handle = event.target.closest?.('.drag-handle');
    if (!handle) return;
    const card = handle.closest('.card');
    if (!card) return;
    pointerDrag = {
      id: card.dataset.id, pointerId: event.pointerId,
      x: event.clientX, y: event.clientY, started: false,
    };
    handle.setPointerCapture(event.pointerId);
  });

  galleryEl.addEventListener('pointermove', event => {
    if (!pointerDrag || pointerDrag.pointerId !== event.pointerId) return;
    if (!pointerDrag.started) {
      if (Math.hypot(event.clientX - pointerDrag.x, event.clientY - pointerDrag.y) < 6) return;
      pointerDrag.started = startDrag(pointerDrag.id);
    }
    if (pointerDrag.started) {
      event.preventDefault();
      setDropPosition(document.elementFromPoint(event.clientX, event.clientY), event.clientX, event.clientY);
    }
  });

  function endPointerDrag(event) {
    if (!pointerDrag || pointerDrag.pointerId !== event.pointerId) return;
    if (pointerDrag.started && event.type === 'pointerup') finishDrag();
    else resetDrag();
    pointerDrag = null;
  }
  galleryEl.addEventListener('pointerup', endPointerDrag);
  galleryEl.addEventListener('pointercancel', endPointerDrag);

  function removeImage(id) {
    const i = images.findIndex(x => x.id === id);
    if (i < 0) return;
    const img = images[i];
    URL.revokeObjectURL(img.thumbnailURL);
    img.sourceBitmap.close?.();
    images.splice(i, 1);
    if (editor.imageId === id) closeEditor();
    renderGallery();
    updateApplyAllAvailability();
  }

  /**
   * Erzeugt eine Kopie des Bildes direkt hinter dem Original.
   * Bereits hinterlegte (committete) Ops werden dabei fest in die Kopie
   * eingerechnet, damit sie unabhängig vom Original weiterverwendet werden kann.
   */
  async function duplicateImage(id) {
    const idx = images.findIndex(x => x.id === id);
    if (idx < 0) return;
    const img = images[idx];

    try {
      const clone = await createImageBitmap(img.sourceBitmap);
      const bitmap = img.committedOps.length
        ? await runOps(clone, img.committedOps.map(op => ({ ...op })))
        : clone;

      const thumb = await makeThumb(bitmap, 256);
      const thumbBlob = await bitmapToBlob(thumb, 'image/webp', 0.8);
      thumb.close?.();

      const copy = {
        id: uuid(),
        name: `${img.name} (copy)`,
        sourceBlob: null,
        sourceBitmap: bitmap,
        committedOps: [],
        draftOps: null,
        thumbnailURL: URL.createObjectURL(thumbBlob),
      };

      images.splice(idx + 1, 0, copy);
      renderGallery();
      updateApplyAllAvailability();
    } catch (err) {
      console.error('Kopieren fehlgeschlagen', err);
      alert('Kopieren fehlgeschlagen: ' + err.message);
    }
  }

  /* ============================================================
   *  Dropdown-Hilfsfunktionen + Download / Clipboard
   * ============================================================ */

  function closeAllDropdowns() {
    document.querySelectorAll('.dropdown.open').forEach(d => {
      d.classList.remove('open');
      const card = d.closest('.card');
      if (card) card.classList.remove('menu-open');
      const btn = d.parentElement?.querySelector('.menu-btn');
      if (btn) btn.setAttribute('aria-expanded', 'false');
    });
  }

  /* Wählt das passende Ausgangsformat für den Download.
     PNG wird erzwungen, sobald eine Operation Transparenz erzeugt. */
  function pickMimeFor(img) {
    const needsAlpha = img.committedOps.some(op =>
      op.type === 'colorToAlpha' || op.type === 'removeColor'
    );
    if (needsAlpha) return 'image/png';
    if (img.sourceBlob && img.sourceBlob.type) {
      const t = img.sourceBlob.type;
      if (t === 'image/png' || t === 'image/jpeg' || t === 'image/webp') return t;
    }
    return 'image/png';
  }

  async function downloadImage(id) {
    const img = images.find(x => x.id === id);
    if (!img) return;
    try {
      const result = await renderImageWithOps(img);
      const mime = pickMimeFor(img);
      const ext = mime === 'image/jpeg' ? 'jpg' : mime.split('/')[1];
      const blob = await bitmapToBlob(result, mime, 0.92);
      result.close?.();

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${img.name}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);

      showToast(`Heruntergeladen: ${img.name}.${ext}`);
    } catch (err) {
      console.error(err);
      alert('Herunterladen fehlgeschlagen: ' + err.message);
    }
  }

  async function copyImageToClipboard(id) {
    const img = images.find(x => x.id === id);
    if (!img) return;

    if (!navigator.clipboard || !window.ClipboardItem) {
      alert('Zwischenablage-API nicht verfügbar. Bitte einen modernen Browser und HTTPS verwenden.');
      return;
    }

    try {
      // Blob als Promise übergeben → User-Activation bleibt erhalten
      const blobPromise = (async () => {
        const result = await renderImageWithOps(img);
        const blob = await bitmapToBlob(result, 'image/png');
        result.close?.();
        return blob;
      })();

      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blobPromise })
      ]);

      showToast('Bild in Zwischenablage kopiert');
    } catch (err) {
      console.error(err);
      alert('Kopieren in Zwischenablage fehlgeschlagen: ' + err.message);
    }
  }

  // Klick außerhalb schließt das Dropdown
  document.addEventListener('click', () => closeAllDropdowns());

  App.gallery = {
    renderGallery, updateExportButtons, closeAllDropdowns,
    setSortMode, getSortMode, isReordering,
    removeImage, duplicateImage, downloadImage, copyImageToClipboard,
  };
})(window.Bildstapel);
