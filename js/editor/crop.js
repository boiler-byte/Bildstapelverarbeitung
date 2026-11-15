/** Crop-Rechteck, Maus-/Touch-Interaktion und Felder (klassisches Skript, kein ES-Modul). */
(function (App) {
  'use strict';
  const E = App.editor;
  const { editor } = App.state;
  const { cropXEl, cropYEl, cropWEl, cropHEl } = E.dom;
  const applyZoom = () => E.applyZoom();
  const updateGridOverlay = () => E.updateGridOverlay();

  /* --- Crop Selection Logic --- */

  function updateCropSelectionUI() {
    if (editor.mode === 'grid') return;
    const selectionEl = document.getElementById('cropSelection');
    const img = document.getElementById('previewImg');
    if (!selectionEl || !img) return;

    const rect = img.getBoundingClientRect();
    const containerRect = img.parentElement.getBoundingClientRect();

    const scaleX = rect.width / editor.previewNaturalWidth;
    const scaleY = rect.height / editor.previewNaturalHeight;

    const sel = editor.cropSelection;

    selectionEl.style.left = (rect.left - containerRect.left + sel.x * scaleX) + 'px';
    selectionEl.style.top = (rect.top - containerRect.top + sel.y * scaleY) + 'px';
    selectionEl.style.width = (sel.w * scaleX) + 'px';
    selectionEl.style.height = (sel.h * scaleY) + 'px';
  }

  function clampCropSelection() {
    const sel = editor.cropSelection;
    const maxW = editor.previewNaturalWidth;
    const maxH = editor.previewNaturalHeight;

    sel.w = Math.max(1, Math.min(sel.w, maxW));
    sel.h = Math.max(1, Math.min(sel.h, maxH));
    sel.x = Math.max(0, Math.min(sel.x, maxW - sel.w));
    sel.y = Math.max(0, Math.min(sel.y, maxH - sel.h));

    updateCropSelectionUI();
    syncCropInputsFromSelection();
  }

  function syncCropInputsFromSelection() {
    const sel = editor.cropSelection;
    cropXEl.value = Math.round(sel.x);
    cropYEl.value = Math.round(sel.y);
    cropWEl.value = Math.round(sel.w);
    cropHEl.value = Math.round(sel.h);
  }

  function syncSelectionFromCropInputs() {
    const x = parseFloat(cropXEl.value) || 0;
    const y = parseFloat(cropYEl.value) || 0;
    const w = parseFloat(cropWEl.value) || 1;
    const h = parseFloat(cropHEl.value) || 1;

    editor.cropSelection = {
      x: Math.max(0, Math.min(x, editor.previewNaturalWidth - 1)),
      y: Math.max(0, Math.min(y, editor.previewNaturalHeight - 1)),
      w: Math.max(1, Math.min(w, editor.previewNaturalWidth)),
      h: Math.max(1, Math.min(h, editor.previewNaturalHeight)),
    };

    clampCropSelection();
    updateCropSelectionUI();
  }

  /* --- Crop Interaction (drag & resize) --- */

  let cropDragState = null;

  function setupCropInteraction(container, selectionEl, img) {
    const getImageCoords = (e) => {
      const rect = img.getBoundingClientRect();
      const scaleX = editor.previewNaturalWidth / rect.width;
      const scaleY = editor.previewNaturalHeight / rect.height;
      return {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY,
      };
    };

    const startDrag = (e, mode, handle) => {
      if (editor.mode === 'grid') return;
      e.preventDefault();
      e.stopPropagation();
      const coords = getImageCoords(e);
      cropDragState = {
        mode,
        handle,
        startX: coords.x,
        startY: coords.y,
        startSel: { ...editor.cropSelection },
      };
      container.style.cursor = mode === 'move' ? 'grabbing' : 'crosshair';
    };

    const onMouseDown = (e) => {
      if (editor.mode === 'grid') return;
      const target = e.target;
      if (target.classList.contains('crop-handle')) {
        startDrag(e, 'resize', target.dataset.handle);
      } else if (target === selectionEl || selectionEl.contains(target)) {
        startDrag(e, 'move', null);
      }
    };

    const onMouseMove = (e) => {
      if (!cropDragState || editor.mode === 'grid') return;
      e.preventDefault();

      const coords = getImageCoords(e);
      const dx = coords.x - cropDragState.startX;
      const dy = coords.y - cropDragState.startY;
      const start = cropDragState.startSel;

      let newSel = { ...editor.cropSelection };

      if (cropDragState.mode === 'move') {
        newSel.x = start.x + dx;
        newSel.y = start.y + dy;
      } else if (cropDragState.mode === 'resize') {
        const h = cropDragState.handle;
        let left = start.x;
        let top = start.y;
        let right = start.x + start.w;
        let bottom = start.y + start.h;

        if (h.includes('w')) left = start.x + dx;
        if (h.includes('e')) right = start.x + start.w + dx;
        if (h.includes('n')) top = start.y + dy;
        if (h.includes('s')) bottom = start.y + start.h + dy;

        const minSize = 10;
        if (right - left < minSize) {
          if (h.includes('w')) left = right - minSize;
          else right = left + minSize;
        }
        if (bottom - top < minSize) {
          if (h.includes('n')) top = bottom - minSize;
          else bottom = top + minSize;
        }

        newSel.x = left;
        newSel.y = top;
        newSel.w = right - left;
        newSel.h = bottom - top;
      }

      const maxW = editor.previewNaturalWidth;
      const maxH = editor.previewNaturalHeight;

      if (newSel.x < 0) { newSel.w += newSel.x; newSel.x = 0; }
      if (newSel.y < 0) { newSel.h += newSel.y; newSel.y = 0; }
      if (newSel.x + newSel.w > maxW) newSel.w = maxW - newSel.x;
      if (newSel.y + newSel.h > maxH) newSel.h = maxH - newSel.y;

      newSel.w = Math.max(1, newSel.w);
      newSel.h = Math.max(1, newSel.h);

      editor.cropSelection = newSel;
      updateCropSelectionUI();
      syncCropInputsFromSelection();
    };

    const onMouseUp = () => {
      if (cropDragState) {
        cropDragState = null;
        container.style.cursor = '';
      }
    };

    container.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);

    container.addEventListener('touchstart', (e) => {
      if (editor.mode === 'grid') return;
      if (e.touches.length === 1) {
        const touch = e.touches[0];
        const fakeEvent = { clientX: touch.clientX, clientY: touch.clientY, target: e.target, preventDefault: () => e.preventDefault(), stopPropagation: () => e.stopPropagation() };
        onMouseDown(fakeEvent);
      }
    }, { passive: false });

    window.addEventListener('touchmove', (e) => {
      if (cropDragState && e.touches.length === 1 && editor.mode !== 'grid') {
        const touch = e.touches[0];
        const fakeEvent = { clientX: touch.clientX, clientY: touch.clientY, preventDefault: () => e.preventDefault() };
        onMouseMove(fakeEvent);
      }
    }, { passive: false });

    window.addEventListener('touchend', onMouseUp);
  }

  /* --- Input field sync --- */

  [cropXEl, cropYEl, cropWEl, cropHEl].forEach(el => {
    el.addEventListener('input', () => {
      if (!editor.imageId || editor.mode === 'grid') return;
      syncSelectionFromCropInputs();
    });
  });

  window.addEventListener('resize', () => {
    if (!editor.imageId) return;
    if (editor.zoomFit) {
      applyZoom();
    } else if (editor.mode === 'grid') {
      updateGridOverlay();
    } else if (editor.previewNaturalWidth > 0) {
      updateCropSelectionUI();
    }
  });

  Object.assign(E, { updateCropSelectionUI, clampCropSelection, setupCropInteraction });
})(window.Bildstapel);
