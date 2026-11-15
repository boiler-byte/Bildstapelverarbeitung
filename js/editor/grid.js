/** Gitter, Raster-Anzeige und Bildzerlegung (klassisches Skript, kein ES-Modul). */
(function (App) {
  'use strict';
  const E = App.editor;
  const { images, editor } = App.state;
  const { uuid } = App.utils;
  const { runOps } = App.worker;
  const { makeThumb, bitmapToBlob } = App.bitmap;
  const {
    tabOps, tabGrid, opsTools, gridTools, btnGridSplit, btnEditorApply,
    gridOffXEl, gridOffYEl, gridWEl, gridHEl, gridColsEl, gridRowsEl,
    gridInfoEl, editorStatus,
  } = E.dom;
  const updateCropSelectionUI = () => E.updateCropSelectionUI();
  const closeEditor = () => E.close();
  const renderGallery = () => App.gallery.renderGallery();
  const updateApplyAllAvailability = () => App.batch.updateAvailability();

  /* --- Gitter auf Bild einpassen ---
   * Berechnet Zellbreite/-höhe so, dass Spalten*Breite bzw. Zeilen*Höhe
   * den verfügbaren Bereich (Bildgröße minus Offset) maximal ausfüllen.
   * Offsets bleiben unverändert. */
  function fitGridToImage() {
    const W = editor.previewNaturalWidth;
    const H = editor.previewNaturalHeight;
    if (!W || !H) return;

    const g = editor.grid;
    const availW = Math.max(1, W - g.offX);
    const availH = Math.max(1, H - g.offY);

    g.w = Math.max(1, Math.floor(availW / g.cols));
    g.h = Math.max(1, Math.floor(availH / g.rows));

    syncGridInputs();
    updateGridOverlay();
  }

  document.getElementById('btnGridFit').onclick = () => {
    if (!editor.imageId || editor.mode !== 'grid') return;
    readGridFromInputs();   // aktuelle cols/rows/offsets übernehmen
    fitGridToImage();       // w/h daraus neu berechnen
  };

  /* --- Modus-Umschaltung (Bearbeiten / Zerlegen) --- */

  function setEditorMode(mode) {
    editor.mode = mode;
    const isGrid = mode === 'grid';
    tabOps.classList.toggle('active', !isGrid);
    tabGrid.classList.toggle('active', isGrid);
    opsTools.classList.toggle('hidden', isGrid);
    gridTools.classList.toggle('hidden', !isGrid);
    btnGridSplit.style.display = isGrid ? '' : 'none';
    btnEditorApply.classList.toggle('hidden', isGrid);

    if (isGrid) {
      initGridFromPreview();
      document.getElementById('cropSelection')?.classList.add('hidden');
      updateGridOverlay();
    } else {
      document.querySelector('.grid-overlay')?.remove();
      document.getElementById('cropSelection')?.classList.remove('hidden');
      if (editor.previewNaturalWidth > 0) updateCropSelectionUI();
    }
  }

  tabOps.onclick = () => { if (editor.imageId) setEditorMode('ops'); };
  tabGrid.onclick = () => { if (editor.imageId) setEditorMode('grid'); };

  /* --- Gitter-Logik --- */

  function initGridFromPreview() {
    const W = editor.previewNaturalWidth || 1;
    const H = editor.previewNaturalHeight || 1;
    editor.grid.offX = 0;
    editor.grid.offY = 0;
    editor.grid.cols = editor.grid.cols || 4;
    editor.grid.rows = editor.grid.rows || 4;
    editor.grid.w = Math.max(1, Math.floor(W / editor.grid.cols));
    editor.grid.h = Math.max(1, Math.floor(H / editor.grid.rows));
    syncGridInputs();
  }

  function syncGridInputs() {
    const g = editor.grid;
    gridOffXEl.value = Math.round(g.offX);
    gridOffYEl.value = Math.round(g.offY);
    gridWEl.value = Math.round(g.w);
    gridHEl.value = Math.round(g.h);
    gridColsEl.value = g.cols;
    gridRowsEl.value = g.rows;
  }

  function readGridFromInputs() {
    const g = editor.grid;
    g.offX = Math.max(0, parseInt(gridOffXEl.value, 10) || 0);
    g.offY = Math.max(0, parseInt(gridOffYEl.value, 10) || 0);
    g.w = Math.max(1, parseInt(gridWEl.value, 10) || 1);
    g.h = Math.max(1, parseInt(gridHEl.value, 10) || 1);
    g.cols = Math.max(1, parseInt(gridColsEl.value, 10) || 1);
    g.rows = Math.max(1, parseInt(gridRowsEl.value, 10) || 1);
  }

  function updateGridOverlay() {
    if (editor.mode !== 'grid') return;
    const img = document.getElementById('previewImg');
    if (!img) return;
    const rect = img.getBoundingClientRect();
    const containerRect = img.parentElement.getBoundingClientRect();
    const scaleX = rect.width / editor.previewNaturalWidth;
    const scaleY = rect.height / editor.previewNaturalHeight;

    let overlay = document.querySelector('.grid-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.className = 'grid-overlay';
      img.parentElement.appendChild(overlay);
    }
    overlay.innerHTML = '';

    const g = editor.grid;
    const W = editor.previewNaturalWidth;
    const H = editor.previewNaturalHeight;

    for (let r = 0; r < g.rows; r++) {
      for (let c = 0; c < g.cols; c++) {
        const x = g.offX + c * g.w;
        const y = g.offY + r * g.h;
        if (x + g.w > W + 0.5 || y + g.h > H + 0.5) continue;
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.dataset.label = `${r + 1},${c + 1}`;
        cell.style.left = (rect.left - containerRect.left + x * scaleX) + 'px';
        cell.style.top = (rect.top - containerRect.top + y * scaleY) + 'px';
        cell.style.width = (g.w * scaleX) + 'px';
        cell.style.height = (g.h * scaleY) + 'px';
        overlay.appendChild(cell);
      }
    }

    const total = Math.max(0, Math.floor((W - g.offX) / g.w)) *
                  Math.max(0, Math.floor((H - g.offY) / g.h));
    gridInfoEl.textContent = `${g.rows}×${g.cols} · ${total} Bilder · Zelle ${g.w}×${g.h}px`;
  }

  [gridOffXEl, gridOffYEl, gridWEl, gridHEl, gridColsEl, gridRowsEl].forEach(el => {
    el.addEventListener('input', () => {
      if (!editor.imageId || editor.mode !== 'grid') return;
      readGridFromInputs();
      updateGridOverlay();
    });
  });

  /* --- Zerlegen-Button --- */

  btnGridSplit.onclick = async () => {
    if (!editor.imageId) return;
    readGridFromInputs();
    const img = images.find(x => x.id === editor.imageId);
    if (!img) return;

    const g = editor.grid;
    const W = editor.previewNaturalWidth;
    const H = editor.previewNaturalHeight;

    if (g.offX + g.w * g.cols > W || g.offY + g.h * g.rows > H) {
      editorStatus.textContent = 'Gitter passt nicht in das Bild.';
      editorStatus.className = 'status error';
      return;
    }

    btnGridSplit.disabled = true;
    editorStatus.textContent = 'Zerlege Bild …';
    editorStatus.className = 'status';

    try {
      const clone = await createImageBitmap(img.sourceBitmap);
      const edited = await runOps(clone, editor.draftOps.map(op => ({ ...op })));

      const crops = [];
      for (let r = 0; r < g.rows; r++) {
        for (let c = 0; c < g.cols; c++) {
          crops.push({
            x: g.offX + c * g.w,
            y: g.offY + r * g.h,
            w: g.w,
            h: g.h,
            r, c,
          });
        }
      }

      const newImages = [];
      for (const crop of crops) {
        const cropped = await runOps(
          await createImageBitmap(edited),
          [{ type: 'crop', x: crop.x, y: crop.y, w: crop.w, h: crop.h }]
        );
        const thumb = await makeThumb(cropped, 256);
        const thumbBlob = await bitmapToBlob(thumb, 'image/webp', 0.8);
        thumb.close?.();

        const newImg = {
          id: uuid(),
          name: `${img.name}_r${crop.r + 1}c${crop.c + 1}`,
          sourceBlob: null,
          sourceBitmap: cropped,
          committedOps: [],
          draftOps: null,
          thumbnailURL: URL.createObjectURL(thumbBlob),
        };
        newImages.push(newImg);
      }

      edited.close?.();

      const idx = images.findIndex(x => x.id === img.id);
      if (idx >= 0) {
        URL.revokeObjectURL(img.thumbnailURL);
        img.sourceBitmap.close?.();
        images.splice(idx, 1);
      }
      images.splice(idx >= 0 ? idx : images.length, 0, ...newImages);

      closeEditor();
      renderGallery();
      updateApplyAllAvailability();
    } catch (err) {
      console.error(err);
      editorStatus.textContent = 'Fehler beim Zerlegen: ' + err.message;
      editorStatus.className = 'status error';
    } finally {
      btnGridSplit.disabled = false;
    }
  };

  Object.assign(E, { setMode: setEditorMode, initGridFromPreview, updateGridOverlay });
})(window.Bildstapel);
