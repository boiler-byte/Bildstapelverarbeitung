/** Editor-Operationen: Zuschneiden, Rotation, Alpha, Resize (klassisches Skript, kein ES-Modul). */
(function (App) {
  'use strict';
  const E = App.editor;
  const { editor } = App.state;
  const {
    editorStatus, cropXEl, cropYEl, cropWEl, cropHEl,
    rmColorHex, rmColorTol, rmTolVal, resizeWEl, resizeHEl,
    resizeKeepRatio, btnEditorRemoveLast,
  } = E.dom;
  const renderSteps = () => E.renderSteps();
  const updateEditorButtons = () => E.updateButtons();
  const schedulePreview = () => E.schedulePreview();
  const closeEditor = () => E.close();

  /* --- Op-Additionen --- */

  document.getElementById('btnAddCrop').onclick = () => {
    const sel = editor.cropSelection;
    const x = Math.round(sel.x);
    const y = Math.round(sel.y);
    const w = Math.round(sel.w);
    const h = Math.round(sel.h);

    if (w <= 0 || h <= 0) {
      editorStatus.textContent = 'Ungültige Crop-Werte.';
      editorStatus.className = 'status error';
      return;
    }

    editor.draftOps.push({ type: 'crop', x, y, w, h });
    renderSteps();
    updateEditorButtons();
    schedulePreview();
  };

  document.querySelectorAll('[data-rot]').forEach(btn => {
    btn.onclick = () => {
      const deg = parseInt(btn.dataset.rot, 10);
      editor.draftOps.push({ type: 'rotate', deg });
      renderSteps();
      updateEditorButtons();
      schedulePreview();
    };
  });

  rmColorTol.oninput = () => { rmTolVal.textContent = rmColorTol.value; };

  document.getElementById('btnAddColorToAlpha').onclick = () => {
    editor.draftOps.push({
      type: 'colorToAlpha',
      hex: rmColorHex.value,
      tolerance: parseInt(rmColorTol.value, 10),
    });
    renderSteps();
    updateEditorButtons();
    schedulePreview();
  };

  // WICHTIG: Seitenverhältnis wird jetzt aus der aktuellen Vorschau gezogen
  // (berücksichtigt Rotation, Crop etc.), nicht mehr aus dem Original-Bitmap.
  resizeWEl.oninput = () => {
    if (!resizeKeepRatio.checked) return;
    if (editor.previewNaturalWidth <= 0 || editor.previewNaturalHeight <= 0) return;
    const w = parseInt(resizeWEl.value, 10);
    if (Number.isFinite(w) && w > 0) {
      const ratio = editor.previewNaturalHeight / editor.previewNaturalWidth;
      resizeHEl.value = Math.max(1, Math.round(w * ratio));
    }
  };
  resizeHEl.oninput = () => {
    if (!resizeKeepRatio.checked) return;
    if (editor.previewNaturalWidth <= 0 || editor.previewNaturalHeight <= 0) return;
    const h = parseInt(resizeHEl.value, 10);
    if (Number.isFinite(h) && h > 0) {
      const ratio = editor.previewNaturalWidth / editor.previewNaturalHeight;
      resizeWEl.value = Math.max(1, Math.round(h * ratio));
    }
  };

  document.getElementById('btnAddResizeOp').onclick = () => {
    const w = parseInt(resizeWEl.value, 10);
    const h = parseInt(resizeHEl.value, 10);
    if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
      editorStatus.textContent = 'Ungültige Resize-Werte.';
      editorStatus.className = 'status error';
      return;
    }
    editor.draftOps.push({ type: 'resize', w, h });
    renderSteps();
    updateEditorButtons();
    schedulePreview();
  };

  btnEditorRemoveLast.onclick = () => {
    editor.draftOps.pop();
    renderSteps();
    updateEditorButtons();
    schedulePreview();
  };

  document.getElementById('btnEditorCancel').onclick = () => closeEditor();

  // Ereignisse fuer die Bearbeitungswerkzeuge sind registriert.
})(window.Bildstapel);
