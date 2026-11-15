/** Einzel-/Mehrfachauflosungen, ZIP, SVG und Galerie-Export (klassisches Skript, kein ES-Modul). */
(function (App) {
  'use strict';
  const { images, editor, exportSettings } = App.state;
  const { mimeFor, extFor, uuid } = App.utils;
  const { bitmapToBlob, makeThumb } = App.bitmap;
  const { runOps, runSvgTrace } = App.worker;
  const updateExportButtons = () => App.gallery.updateExportButtons();
  const renderGallery = () => App.gallery.renderGallery();
  const closeEditor = () => App.editor.close();
  const updateApplyAllAvailability = () => App.batch.updateAvailability();

  const btnExport = document.getElementById('btnExport');
  const btnExportToGallery = document.getElementById('btnExportToGallery');
  const formatEl = document.getElementById('format');
  const qualityEl = document.getElementById('quality');
  const qualityValEl = document.getElementById('qualityVal');
  const qualityField = document.getElementById('qualityField');
  const suffixEl = document.getElementById('suffix');
  const resizeInput = document.getElementById('resizeInput');
  const btnAddResize = document.getElementById('btnAddResize');
  const resizeListEl = document.getElementById('resizeList');
  const exportStatus = document.getElementById('exportStatus');

  const svgAlphaField = document.getElementById('svgAlphaField');
  const svgAlpha = document.getElementById('svgAlpha');
  const svgAlphaVal = document.getElementById('svgAlphaVal');
  const resizeField = document.getElementById('resizeField');

  formatEl.onchange = () => {
    exportSettings.format = formatEl.value;
    const f = exportSettings.format;
    const isSvg = f === 'svg';
    const isAnimated = f === 'webp-animated';
    qualityField.classList.toggle('hidden', f === 'png' || isSvg || isAnimated);
    svgAlphaField.classList.toggle('hidden', !isSvg);
    resizeField.classList.toggle('hidden', isSvg || isAnimated);
    updateExportButtons();
  };

  qualityEl.oninput = () => {
    exportSettings.quality = parseFloat(qualityEl.value);
    qualityValEl.textContent = exportSettings.quality.toFixed(2);
  };

  svgAlpha.oninput = () => {
    exportSettings.svgAlphaThreshold = parseInt(svgAlpha.value, 10);
    svgAlphaVal.textContent = svgAlpha.value;
  };

  suffixEl.oninput = () => {
    exportSettings.suffix = suffixEl.value;
  };

  function renderResizeList() {
    resizeListEl.innerHTML = '';
    for (const w of exportSettings.resizeList) {
      const chip = document.createElement('span');
      chip.className = 'chip';
      const label = document.createElement('span');
      label.textContent = w + 'px';
      const rm = document.createElement('button');
      rm.textContent = '×';
      rm.title = 'Entfernen';
      rm.onclick = () => {
        exportSettings.resizeList = exportSettings.resizeList.filter(x => x !== w);
        renderResizeList();
      };
      chip.appendChild(label);
      chip.appendChild(rm);
      resizeListEl.appendChild(chip);
    }
  }

  btnAddResize.onclick = () => {
    const w = parseInt(resizeInput.value, 10);
    if (!Number.isFinite(w) || w <= 0) return;
    if (exportSettings.resizeList.includes(w)) return;
    exportSettings.resizeList.push(w);
    exportSettings.resizeList.sort((a, b) => a - b);
    resizeInput.value = '';
    renderResizeList();
  };

  btnExport.onclick = async () => {
    if (images.length === 0 || exportSettings.format === 'webp-animated') return;
    btnExport.disabled = true;
    exportStatus.className = 'status';
    exportStatus.textContent = 'Exportiere …';

    try {
      const zip = new JSZip();
      const format = exportSettings.format;
      const quality = exportSettings.quality;
      const suffix = exportSettings.suffix;
      const mime = mimeFor(format);
      const ext = extFor(format);
      const resizeList = format === 'svg' ? [] : exportSettings.resizeList.slice();
      const totalJobs = images.length * (resizeList.length || 1);
      let done = 0;

      for (const img of images) {
        const clone = await createImageBitmap(img.sourceBitmap);
        const edited = await runOps(clone, img.committedOps.map(op => ({ ...op })));

        if (format === 'svg') {
          const svgString = await runSvgTrace(edited, {
            alphaThreshold: exportSettings.svgAlphaThreshold,
            colorThreshold: 16,
            minArea: 8,
            simplifyTolerance: 0.75,
          });
          zip.file(`${img.name}${suffix}.svg`, svgString);
          done++;
          exportStatus.textContent = `Exportiere … ${done}/${totalJobs}`;
          await new Promise(r => setTimeout(r, 0));
        } else if (resizeList.length === 0) {
          const blob = await bitmapToBlob(edited, mime, quality);
          const fname = `${img.name}${suffix}.${ext}`;
          zip.file(fname, blob);
          done++;
          exportStatus.textContent = `Exportiere … ${done}/${totalJobs}`;
          edited.close?.();
        } else {
          for (const targetW of resizeList) {
            const ratio = edited.height / edited.width;
            const targetH = Math.max(1, Math.round(targetW * ratio));
            const resized = await runOps(
              await createImageBitmap(edited),
              [{ type: 'resize', w: targetW, h: targetH }]
            );
            const blob = await bitmapToBlob(resized, mime, quality);
            const fname = `${img.name}${suffix}${targetW}.${ext}`;
            zip.file(fname, blob);
            resized.close?.();
            done++;
            exportStatus.textContent = `Exportiere … ${done}/${totalJobs}`;
          }
          edited.close?.();
        }
      }

      exportStatus.textContent = 'Erzeuge ZIP …';
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'bilder-export.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      exportStatus.textContent = 'Fertig. ZIP heruntergeladen.';
    } catch (err) {
      console.error(err);
      exportStatus.textContent = 'Export-Fehler: ' + err.message;
      exportStatus.className = 'status error';
    } finally {
      updateExportButtons();
    }
  };

  /* ============================================================
   *  "In Galerie exportieren"
   *  Ersetzt die aktuelle Galerie durch die exportierten Bilder
   *  (Ops eingerechnet, gewähltes Format/Qualität/Auflösungen).
   *  SVG wird nicht unterstützt.
   * ============================================================ */
  btnExportToGallery.onclick = async () => {
    if (images.length === 0) return;

    if (exportSettings.format === 'svg' || exportSettings.format === 'webp-animated') {
      exportStatus.textContent = 'Dieses Format wird von "In Galerie exportieren" nicht unterstützt.';
      exportStatus.className = 'status error';
      return;
    }

    const n = images.length;
    if (!confirm(
      `Aktuelle Galerie (${n} ${n === 1 ? 'Bild' : 'Bilder'}) durch Export ersetzen?\n\n` +
      `Die angewendeten Aktionen werden in die neuen Bilder eingerechnet.`
    )) return;

    btnExport.disabled = true;
    btnExportToGallery.disabled = true;
    exportStatus.className = 'status';
    exportStatus.textContent = 'Exportiere in Galerie …';

    try {
      const format     = exportSettings.format;
      const quality    = exportSettings.quality;
      const suffix     = exportSettings.suffix;
      const mime       = mimeFor(format);
      const resizeList = exportSettings.resizeList.slice();
      const totalJobs  = images.length * (resizeList.length || 1);
      let done = 0;

      const newImages = [];

      for (const img of images) {
        const clone  = await createImageBitmap(img.sourceBitmap);
        const edited = await runOps(clone, img.committedOps.map(op => ({ ...op })));

        if (resizeList.length === 0) {
          // Native Größe
          const blob      = await bitmapToBlob(edited, mime, quality);
          const newBitmap = await createImageBitmap(blob);
          const thumb     = await makeThumb(newBitmap, 256);
          const thumbBlob = await bitmapToBlob(thumb, 'image/webp', 0.8);
          thumb.close?.();

          newImages.push({
            id: uuid(),
            name: `${img.name}${suffix}`,
            sourceBlob: blob,
            sourceBitmap: newBitmap,
            committedOps: [],
            draftOps: null,
            thumbnailURL: URL.createObjectURL(thumbBlob),
          });
          edited.close?.();
          done++;
          exportStatus.textContent = `Exportiere in Galerie … ${done}/${totalJobs}`;
          await new Promise(r => setTimeout(r, 0));
        } else {
          for (const targetW of resizeList) {
            const ratio   = edited.height / edited.width;
            const targetH = Math.max(1, Math.round(targetW * ratio));
            const resized = await runOps(
              await createImageBitmap(edited),
              [{ type: 'resize', w: targetW, h: targetH }]
            );
            const blob      = await bitmapToBlob(resized, mime, quality);
            const newBitmap = await createImageBitmap(blob);
            const thumb     = await makeThumb(newBitmap, 256);
            const thumbBlob = await bitmapToBlob(thumb, 'image/webp', 0.8);
            thumb.close?.();

            newImages.push({
              id: uuid(),
              name: `${img.name}${suffix}${targetW}`,
              sourceBlob: blob,
              sourceBitmap: newBitmap,
              committedOps: [],
              draftOps: null,
              thumbnailURL: URL.createObjectURL(thumbBlob),
            });
            resized.close?.();
            done++;
            exportStatus.textContent = `Exportiere in Galerie … ${done}/${totalJobs}`;
            await new Promise(r => setTimeout(r, 0));
          }
          edited.close?.();
        }
      }

      // Editor schließen, falls das aktuell bearbeitete Bild ersetzt wird
      if (editor.imageId) closeEditor();

      // Alte Bilder freigeben
      for (const img of images) {
        URL.revokeObjectURL(img.thumbnailURL);
        img.sourceBitmap.close?.();
      }

      // Atomarer Austausch
      images.length = 0;
      for (const ni of newImages) images.push(ni);

      renderGallery();
      updateApplyAllAvailability();

      exportStatus.textContent =
        `Fertig. ${newImages.length} ${newImages.length === 1 ? 'Bild' : 'Bilder'} in Galerie übernommen.`;
    } catch (err) {
      console.error(err);
      exportStatus.textContent = 'Fehler: ' + err.message;
      exportStatus.className = 'status error';
    } finally {
      updateExportButtons();
    }
  };

  App.exporter = {
    renderResizeList,
    init() {
      svgAlphaVal.textContent = svgAlpha.value;
      formatEl.dispatchEvent(new Event('change'));
    },
  };
})(window.Bildstapel);
