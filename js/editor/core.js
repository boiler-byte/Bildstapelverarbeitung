/** Editor-Sitzung, DOM-Referenzen, Benennung und Speichern (klassisches Skript, kein ES-Modul). */
(function (App) {
  'use strict';
  const E = App.editor = Object.create(null);
  const { images, editor } = App.state;
  const { opLabel } = App.utils;
  const { refreshThumbnail } = App.bitmap;
  const renderGallery = () => App.gallery.renderGallery();
  const updateApplyAllAvailability = () => App.batch.updateAvailability();
  const setEditorMode = (mode) => E.setMode(mode);
  const schedulePreview = () => E.schedulePreview();

  const editorModal = document.getElementById('editorModal');
  const editorTitle = document.getElementById('editorTitle');
  const editorDims = document.getElementById('editorDims');
  const editorPreview = document.getElementById('editorPreview');
  const editorPreviewInfo = document.getElementById('editorPreviewInfo');
  const stepsList = document.getElementById('stepsList');
  const editorStatus = document.getElementById('editorStatus');
  const btnEditorRemoveLast = document.getElementById('btnEditorRemoveLast');
  const btnEditorApply = document.getElementById('btnEditorApply');
  const editorNameEl = document.getElementById('editorName');

  const cropXEl = document.getElementById('cropX');
  const cropYEl = document.getElementById('cropY');
  const cropWEl = document.getElementById('cropW');
  const cropHEl = document.getElementById('cropH');

  const rmColorHex = document.getElementById('rmColorHex');
  const rmColorTol = document.getElementById('rmColorTol');
  const rmTolVal = document.getElementById('rmTolVal');

  const resizeWEl = document.getElementById('resizeW');
  const resizeHEl = document.getElementById('resizeH');
  const resizeKeepRatio = document.getElementById('resizeKeepRatio');

  const tabOps = document.getElementById('tabOps');
  const tabGrid = document.getElementById('tabGrid');
  const opsTools = document.getElementById('opsTools');
  const gridTools = document.getElementById('gridTools');
  const btnGridSplit = document.getElementById('btnGridSplit');

  const gridOffXEl = document.getElementById('gridOffX');
  const gridOffYEl = document.getElementById('gridOffY');
  const gridWEl = document.getElementById('gridW');
  const gridHEl = document.getElementById('gridH');
  const gridColsEl = document.getElementById('gridCols');
  const gridRowsEl = document.getElementById('gridRows');
  const gridInfoEl = document.getElementById('gridInfo');

  // Zoom
  const zoomSlider = document.getElementById('zoomSlider');
  const zoomVal = document.getElementById('zoomVal');
  const btnZoomFit = document.getElementById('btnZoomFit');

  E.dom = {
    editorModal, editorTitle, editorDims, editorPreview, editorPreviewInfo, stepsList, editorStatus, btnEditorRemoveLast, btnEditorApply, editorNameEl, cropXEl, cropYEl, cropWEl, cropHEl, rmColorHex, rmColorTol, rmTolVal, resizeWEl, resizeHEl, resizeKeepRatio, tabOps, tabGrid, opsTools, gridTools, btnGridSplit, gridOffXEl, gridOffYEl, gridWEl, gridHEl, gridColsEl, gridRowsEl, gridInfoEl, zoomSlider, zoomVal, btnZoomFit
  };

  function openEditor(id) {
    const img = images.find(x => x.id === id);
    if (!img) return;
    editor.imageId = id;
    editor.draftOps = img.committedOps.map(op => ({ ...op }));
    editor.baseBitmap = img.sourceBitmap;
    editor.previewBitmap = null;
    editor.zoomFit = true;
    editor.zoomPercent = 100;
    zoomSlider.value = 100;
    zoomVal.textContent = 'Fit';
    if (editor.previewURL) { URL.revokeObjectURL(editor.previewURL); editor.previewURL = null; }
    editorModal.classList.add('open');
    App.overlayHistory.open('editor');
    editorTitle.textContent = img.name || 'Bearbeiten';
    editorTitle.classList.remove('hidden');
    editorNameEl.value = img.name;
    editorNameEl.classList.add('hidden');
    editorDims.textContent = `${img.sourceBitmap.width} × ${img.sourceBitmap.height} px`;
    editorPreview.innerHTML = '<span class="loading">Lade Vorschau …</span>';
    editorPreviewInfo.textContent = '';
    editorStatus.textContent = '';
    editorStatus.className = 'status';

    cropXEl.value = 0;
    cropYEl.value = 0;
    cropWEl.value = img.sourceBitmap.width;
    cropHEl.value = img.sourceBitmap.height;

    editor.cropSelection = { x: 0, y: 0, w: img.sourceBitmap.width, h: img.sourceBitmap.height };

    // WICHTIG: previewNaturalWidth/Height sofort setzen, damit Resize-Handler
    // auch vor dem ersten buildPreview() das richtige Seitenverhältnis nutzen.
    editor.previewNaturalWidth  = img.sourceBitmap.width;
    editor.previewNaturalHeight = img.sourceBitmap.height;

    resizeWEl.value = img.sourceBitmap.width;
    resizeHEl.value = img.sourceBitmap.height;

    editor.mode = 'ops';
    editor.grid = { offX: 0, offY: 0, w: 1, h: 1, cols: 4, rows: 4 };
    setEditorMode('ops');

    renderSteps();
    schedulePreview();
    updateEditorButtons();
  }

  function closeEditor() {
    editor.imageId = null;
    editor.draftOps = [];
    editor.previewBitmap = null;
    editor.mode = 'ops';
    document.querySelector('.grid-overlay')?.remove();
    if (editor.previewURL) { URL.revokeObjectURL(editor.previewURL); editor.previewURL = null; }
    editorModal.classList.remove('open');
    App.overlayHistory.close('editor');
    updateApplyAllAvailability();
  }

  function renderSteps() {
    stepsList.innerHTML = '';
    if (!editor.draftOps.length) {
      const li = document.createElement('li');
      li.className = 'empty-step';
      li.textContent = 'Noch keine Schritte.';
      stepsList.appendChild(li);
      return;
    }
    editor.draftOps.forEach((op, idx) => {
      const li = document.createElement('li');
      const l = document.createElement('span');
      l.className = 'label';
      l.textContent = `${idx + 1}. ${opLabel(op)}`;
      const v = document.createElement('span');
      v.className = 'val';
      v.textContent = '';
      li.appendChild(l);
      li.appendChild(v);
      stepsList.appendChild(li);
    });
  }

  function updateEditorButtons() {
    btnEditorRemoveLast.disabled = editor.draftOps.length === 0;
  }

  /* --- Titel klickbar → Eingabefeld ersetzen --- */

  function endTitleEdit() {
    if (editorNameEl.classList.contains('hidden')) return;
    editorNameEl.classList.add('hidden');
    editorTitle.classList.remove('hidden');
    const val = editorNameEl.value.trim();
    editorTitle.textContent = val || 'Bearbeiten';
  }

  editorTitle.addEventListener('click', () => {
    if (!editor.imageId) return;
    if (!editorNameEl.classList.contains('hidden')) return;
    editorTitle.classList.add('hidden');
    editorNameEl.classList.remove('hidden');
    editorNameEl.focus();
    editorNameEl.select();
  });

  editorNameEl.addEventListener('blur', () => {
    endTitleEdit();
  });

  editorNameEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      endTitleEdit();
      if (!btnEditorApply.disabled) btnEditorApply.click();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      const prev = editorTitle.textContent;
      editorNameEl.value = prev === 'Bearbeiten' ? '' : prev;
      editorNameEl.blur();
    }
  });

  btnEditorApply.onclick = async () => {
    const img = images.find(x => x.id === editor.imageId);
    if (!img) return;

    const newName = editorNameEl.value.trim();
    if (newName) img.name = newName;

    btnEditorApply.disabled = true;
    editorStatus.textContent = 'Aktualisiere Vorschau …';
    editorStatus.className = 'status';

    try {
      img.committedOps = editor.draftOps.map(op => ({ ...op }));
      await refreshThumbnail(img);
      closeEditor();
      renderGallery();
      updateApplyAllAvailability();
    } catch (err) {
      console.error(err);
      editorStatus.textContent = 'Fehler beim Aktualisieren: ' + err.message;
      editorStatus.className = 'status error';
    } finally {
      btnEditorApply.disabled = false;
    }
  };

  Object.assign(E, { open: openEditor, close: closeEditor, renderSteps, updateButtons: updateEditorButtons });
})(window.Bildstapel);
