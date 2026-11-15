/** Dateiauswahl, Drag & Drop und Zwischenablage (klassisches Skript, kein ES-Modul). */
(function (App) {
  'use strict';
  const { images } = App.state;
  const { uuid, stripExt, showToast } = App.utils;
  const { makeThumb, bitmapToBlob } = App.bitmap;
  const renderGallery = () => App.gallery.renderGallery();

  async function prepareImageBlob(blob, name) {
    let bitmap;
    let thumbBitmap;
    try {
      bitmap = await createImageBitmap(blob);
      thumbBitmap = await makeThumb(bitmap, 256);
      const thumbBlob = await bitmapToBlob(thumbBitmap, 'image/webp', 0.8);
      const image = {
        id: uuid(),
        name,
        sourceBlob: blob,
        sourceBitmap: bitmap,
        committedOps: [],
        draftOps: null,
        thumbnailURL: URL.createObjectURL(thumbBlob),
      };
      // Das Bitmap gehoert ab hier dem vorbereiteten Galerieeintrag.
      bitmap = null;
      return image;
    } finally {
      thumbBitmap?.close?.();
      bitmap?.close?.();
    }
  }

  async function addFiles(fileList) {
    const files = Array.from(fileList).filter(f =>
      f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(f.name || '')
    );
    for (const file of files) {
      try {
        const isWebp = file.type === 'image/webp' || /\.webp$/i.test(file.name || '');
        const frames = isWebp ? await App.webpDemux.extractAnimatedFrames(file) : null;
        if (frames !== null) {
          // Die animierte Originaldatei wird bewusst nicht uebernommen.
          const baseName = stripExt(file.name || 'Animation');
          const digits = Math.max(3, String(frames.length).length);
          // Entweder alle Frames dieses WebP uebernehmen oder gar keinen.
          const prepared = [];
          try {
            for (let i = 0; i < frames.length; i++) {
              const frameName = `${baseName}-frame-${String(i + 1).padStart(digits, '0')}`;
              prepared.push(await prepareImageBlob(frames[i], frameName));
            }
          } catch (error) {
            for (const img of prepared) {
              img.sourceBitmap.close?.();
              URL.revokeObjectURL(img.thumbnailURL);
            }
            throw error;
          }
          for (const img of prepared) images.push(img);
          showToast(`${file.name || 'Animiertes WebP'}: ${frames.length} Einzelbilder importiert`);
        } else {
          images.push(await prepareImageBlob(file, stripExt(file.name || 'Bild')));
        }
      } catch (err) {
        console.error('Fehler beim Laden', file.name, err);
        showToast(`Import fehlgeschlagen: ${file.name || 'Bild'} (${err.message})`);
      }
    }
    renderGallery();
  }

  const fileInput = document.getElementById('fileInput');
  const dropOverlay = document.getElementById('dropOverlay');

  document.getElementById('btnAdd').onclick = () => fileInput.click();
  fileInput.onchange = () => {
    if (fileInput.files && fileInput.files.length) {
      addFiles(fileInput.files);
      fileInput.value = '';
    }
  };

  // Zähler, weil dragenter/dragleave für jedes Kind-Element feuern.
  let dragDepth = 0;

  function isFileDrag(e) {
    // Drag & Drop in der Galerie ist kein Import: selbst wenn ein Browser
    // fuer Bilder beim Ziehen 'Files' meldet, darf keine Dropzone erscheinen.
    if (App.gallery.isReordering()) return false;
    const types = e.dataTransfer?.types;
    if (!types) return false;
    let hasFiles = false;
    for (const type of types) {
      if (type === 'application/x-bildstapel-id') return false;
      if (type === 'Files') hasFiles = true;
    }
    return hasFiles;
  }

  function showDropOverlay() { dropOverlay.classList.add('active'); }
  function hideDropOverlay() {
    dragDepth = 0;
    dropOverlay.classList.remove('active');
  }

  // Native und Touch-Sortierung duerfen niemals die Datei-Dropzone zeigen.
  document.addEventListener('bildstapel:gallery-sort-start', hideDropOverlay);
  window.addEventListener('dragend', hideDropOverlay);

  window.addEventListener('dragenter', (e) => {
    if (!isFileDrag(e)) return;
    e.preventDefault();
    dragDepth++;
    showDropOverlay();
  });

  window.addEventListener('dragover', (e) => {
    if (!isFileDrag(e)) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
  });

  window.addEventListener('dragleave', (e) => {
    if (!isFileDrag(e)) return;
    e.preventDefault();
    dragDepth--;
    // relatedTarget === null bedeutet: Drag hat das Fenster verlassen.
    if (dragDepth <= 0 || e.relatedTarget === null) hideDropOverlay();
  });

  window.addEventListener('drop', (e) => {
    if (!isFileDrag(e)) return;
    e.preventDefault();
    hideDropOverlay();
    if (e.dataTransfer?.files?.length) addFiles(e.dataTransfer.files);
  });

  function nameClipboardFiles(files) {
    const stamp = new Date()
      .toISOString()
      .slice(0, 23)
      .replace(/[:T]/g, '-')
      .replace('.', '-');
    return files.map((f, i) => {
      const ext = (f.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
      const base = f.name && !/^image\.(png|jpe?g|webp|gif|bmp)$/i.test(f.name)
        ? f.name
        : `eingefuegt-${stamp}${files.length > 1 ? '-' + (i + 1) : ''}.${ext}`;
      return new File([f], base, { type: f.type });
    });
  }

  const btnPaste = document.getElementById('btnPaste');
  btnPaste.addEventListener('click', async () => {
    if (!navigator.clipboard || typeof navigator.clipboard.read !== 'function') {
      alert('Zwischenablage-API nicht verfügbar. Bitte einen modernen Browser und HTTPS verwenden.');
      return;
    }
    try {
      const items = await navigator.clipboard.read();
      const files = [];
      for (const item of items) {
        for (const type of item.types) {
          if (!type.startsWith('image/')) continue;
          const blob = await item.getType(type);
          files.push(new File([blob], '', { type }));
        }
      }
      if (files.length === 0) {
        showToast('Keine Bilder in der Zwischenablage gefunden');
        return;
      }
      await addFiles(nameClipboardFiles(files));
    } catch (err) {
      console.error(err);
      alert('Einfügen aus der Zwischenablage fehlgeschlagen: ' + err.message);
    }
  });

  window.addEventListener('paste', async (e) => {
    const active = document.activeElement;
    const isEditable =
      active &&
      (active.tagName === 'INPUT' ||
       active.tagName === 'TEXTAREA' ||
       active.isContentEditable);
    if (isEditable) return;

    const items = e.clipboardData?.items;
    if (!items || items.length === 0) return;

    const files = [];
    for (const item of items) {
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) files.push(file);
      }
    }
    if (files.length === 0) return;

    e.preventDefault();
    await addFiles(nameClipboardFiles(files));
  });

  App.importer = { addFiles };
})(window.Bildstapel);
