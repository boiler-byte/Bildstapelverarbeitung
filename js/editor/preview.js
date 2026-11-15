/** Bildvorschau, Worker-Aufrufe und Zoom (klassisches Skript, kein ES-Modul). */
(function (App) {
  'use strict';
  const E = App.editor;
  const { editor } = App.state;
  const { runOps } = App.worker;
  const { bitmapToBlob } = App.bitmap;
  const {
    editorPreview, editorPreviewInfo, editorStatus, editorDims,
    zoomSlider, zoomVal, btnZoomFit, cropXEl, cropYEl, cropWEl, cropHEl,
    resizeWEl, resizeHEl,
  } = E.dom;
  const updateGridOverlay = () => E.updateGridOverlay();
  const updateCropSelectionUI = () => E.updateCropSelectionUI();
  const initGridFromPreview = () => E.initGridFromPreview();
  const clampCropSelection = () => E.clampCropSelection();
  const setupCropInteraction = (...args) => E.setupCropInteraction(...args);

  /* --- Zoom-Logik --- */

  function computeFitPercent() {
    if (!editor.previewNaturalWidth || !editor.previewNaturalHeight) return 100;
    const rect = editorPreview.getBoundingClientRect();
    const availW = Math.max(1, rect.width - 2);
    const availH = Math.max(1, rect.height - 2);
    const scale = Math.min(
      availW / editor.previewNaturalWidth,
      availH / editor.previewNaturalHeight,
      1
    );
    return scale * 100;
  }

  function updateZoomSliderRange(fitPct) {
    const minPct = Math.max(1, Math.floor(Math.min(10, fitPct / 2)));
    zoomSlider.min = minPct;
    zoomSlider.max = 400;
  }

  function updateZoomUI() {
    if (editor.zoomFit) {
      const fitPct = computeFitPercent();
      updateZoomSliderRange(fitPct);
      zoomSlider.value = Math.round(fitPct);
      zoomVal.textContent = 'Fit';
    } else {
      updateZoomSliderRange(computeFitPercent());
      zoomSlider.value = editor.zoomPercent;
      zoomVal.textContent = Math.round(editor.zoomPercent) + '%';
    }
  }

  function applyZoom() {
    const img = document.getElementById('previewImg');
    const container = document.getElementById('cropContainer');
    if (!img || !container) return;

    const pct = editor.zoomFit ? computeFitPercent() : editor.zoomPercent;
    const scale = pct / 100;
    img.style.width = (editor.previewNaturalWidth * scale) + 'px';
    img.style.height = (editor.previewNaturalHeight * scale) + 'px';

    requestAnimationFrame(() => {
      const rect = img.getBoundingClientRect();
      editor.previewDisplayWidth = rect.width;
      editor.previewDisplayHeight = rect.height;

      if (editor.mode === 'grid') updateGridOverlay();
      else updateCropSelectionUI();

      updateZoomUI();
    });
  }

  zoomSlider.addEventListener('input', () => {
    editor.zoomPercent = parseFloat(zoomSlider.value) || 100;
    editor.zoomFit = false;
    zoomVal.textContent = Math.round(editor.zoomPercent) + '%';
    applyZoom();
  });

  btnZoomFit.addEventListener('click', () => {
    editor.zoomFit = true;
    applyZoom();
  });

  /* --- Preview pipeline (debounced) --- */

  function schedulePreview() {
    clearTimeout(editor.debounceTimer);
    editor.debounceTimer = setTimeout(buildPreview, 120);
  }

  async function buildPreview() {
    if (!editor.imageId) return;
    if (editor.working) { schedulePreview(); return; }
    editor.working = true;
    editorStatus.textContent = 'Berechne Vorschau …';
    editorStatus.className = 'status';
    try {
      const src = editor.baseBitmap;
      const clone = await createImageBitmap(src);
      const ops = editor.draftOps.map(op => ({ ...op }));
      const result = await runOps(clone, ops);
      editor.previewBitmap = result;
      const blob = await bitmapToBlob(result, 'image/png');
      if (editor.previewURL) URL.revokeObjectURL(editor.previewURL);
      editor.previewURL = URL.createObjectURL(blob);

      buildPreviewWithCropOverlay(blob, result.width, result.height);

      editorPreviewInfo.textContent = `Ergebnis: ${result.width} × ${result.height} px`;
      editorDims.textContent = `${result.width} × ${result.height} px`;
      editorStatus.textContent = '';

      cropXEl.max = Math.max(0, result.width - 1);
      cropYEl.max = Math.max(0, result.height - 1);
      cropWEl.max = result.width;
      cropHEl.max = result.height;

      editor.cropSelection = { x: 0, y: 0, w: result.width, h: result.height };
      clampCropSelection();

      // Resize-Felder seitenverhältnis-bewusst initialisieren:
      // Wenn sich das Seitenverhältnis geändert hat (Rotation, Crop), beide
      // Felder neu auf die aktuellen Ergebnis-Maße setzen. Sonst nur dann
      // begrenzen, wenn der eingegebene Wert größer als das Ergebnis ist.
      const newRatio = result.width / result.height;
      const curW = parseInt(resizeWEl.value, 10) || 0;
      const curH = parseInt(resizeHEl.value, 10) || 0;
      const curRatio = curH > 0 ? curW / curH : 0;

      const ratioChanged = curW <= 0 || curH <= 0 || Math.abs(curRatio - newRatio) > 0.01;

      if (ratioChanged) {
        resizeWEl.value = result.width;
        resizeHEl.value = result.height;
      } else {
        if (curW > result.width)  resizeWEl.value = result.width;
        if (curH > result.height) resizeHEl.value = result.height;
      }

      if (editor.mode === 'grid') {
        const g = editor.grid;
        if (g.w * g.cols > result.width || g.h * g.rows > result.height || g.w < 1) {
          initGridFromPreview();
        }
        updateGridOverlay();
      }
    } catch (err) {
      console.error(err);
      editorStatus.textContent = 'Vorschau-Fehler: ' + err.message;
      editorStatus.className = 'status error';
    } finally {
      editor.working = false;
    }
  }

  function buildPreviewWithCropOverlay(blob, naturalWidth, naturalHeight) {
    editor.previewNaturalWidth = naturalWidth;
    editor.previewNaturalHeight = naturalHeight;

    editorPreview.innerHTML = '';

    const container = document.createElement('div');
    container.className = 'crop-container';
    container.id = 'cropContainer';

    const img = document.createElement('img');
    img.src = editor.previewURL;
    img.alt = 'Vorschau';
    img.id = 'previewImg';
    img.draggable = false;

    const initPct = editor.zoomFit ? computeFitPercent() : editor.zoomPercent;
    const initScale = initPct / 100;
    img.style.width = (naturalWidth * initScale) + 'px';
    img.style.height = (naturalHeight * initScale) + 'px';

    const selection = document.createElement('div');
    selection.className = 'crop-selection';
    selection.id = 'cropSelection';
    if (editor.mode === 'grid') selection.classList.add('hidden');

    const handles = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
    for (const h of handles) {
      const handle = document.createElement('div');
      handle.className = `crop-handle ${h}`;
      handle.dataset.handle = h;
      selection.appendChild(handle);
    }

    container.appendChild(img);
    container.appendChild(selection);
    editorPreview.appendChild(container);

    const onImgReady = () => {
      applyZoom();
    };

    if (img.complete) {
      requestAnimationFrame(onImgReady);
    } else {
      img.onload = () => requestAnimationFrame(onImgReady);
    }

    setupCropInteraction(container, selection, img);
  }

  Object.assign(E, { schedulePreview, applyZoom });
})(window.Bildstapel);
