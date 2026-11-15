/** Exportdialog fuer animierte WebP-Dateien (klassisches Skript, ohne import/export). */
(function (App) {
  'use strict';
  const { images, animatedWebpSettings: settings } = App.state;
  const formatEl = document.getElementById('format');
  const settingsPanel = document.getElementById('animatedWebpOptions');
  const actionsPanel = document.getElementById('animatedExportActions');
  const standardSettings = document.getElementById('standardExportOptions');
  const standardActions = document.getElementById('standardExportActions');
  const previewBtn = document.getElementById('btnWebpPreview');
  const downloadBtn = document.getElementById('btnWebpDownload');
  const previewPanel = document.getElementById('webpPreviewPanel');
  const previewImage = document.getElementById('webpPreviewImage');
  const previewMeta = document.getElementById('webpPreviewMeta');
  const status = document.getElementById('webpStatus');
  const bgMode = document.getElementById('webpBgMode');
  const bgColor = document.getElementById('webpBgColor');
  const colorRow = document.getElementById('webpColorRow');
  const losslessInput = document.getElementById('webpLossless');
  const qualityInput = document.getElementById('webpQuality');
  const qualityVal = document.getElementById('webpQualityVal');
  const losslessHint = document.getElementById('webpLosslessHint');

  const fields = {
    duration: document.getElementById('webpDuration'),
    width: document.getElementById('webpWidth'),
    height: document.getElementById('webpHeight'),
    quality: qualityInput,
    loop: document.getElementById('webpLoop'),
    fit: document.getElementById('webpFit'),
  };

  let busy = false;
  let previewUrl = null;
  let revision = 0;

  const isSelected = () => formatEl.value === 'webp-animated';

  function clearPreview() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = null;
    previewImage.removeAttribute('src');
    previewPanel.classList.add('hidden');
  }

  function invalidatePreview() {
    revision++;
    clearPreview();
    if (!busy) {
      status.textContent = '';
      status.classList.remove('error');
    }
  }

  function updateAvailability() {
    previewBtn.disabled = busy || images.length === 0;
    downloadBtn.disabled = busy || images.length === 0;
  }

  function readInteger(key, min, max, label) {
    const input = fields[key];
    const value = Number(input.value);
    if (input.value.trim() === '' || !Number.isInteger(value) || value < min || value > max) {
      throw new Error(`${label}: ganzzahligen Wert von ${min} bis ${max} eingeben.`);
    }
    return value;
  }

  function readSettings() {
    const config = {
      duration: readInteger('duration', 1, 16777215, 'Anzeigedauer'),
      width: readInteger('width', 1, 8192, 'Breite'),
      height: readInteger('height', 1, 8192, 'Höhe'),
      quality: readInteger('quality', 0, 100, 'Bildqualität'),
      loop: readInteger('loop', 0, 65535, 'Wiederholungen'),
      lossless: losslessInput.checked,
      fit: fields.fit.value,
      transparent: bgMode.value === 'transparent',
      color: bgColor.value,
    };
    if (!['width', 'cover'].includes(config.fit)) throw new Error('Ungültige Bildanpassung.');
    if (!/^#[a-fA-F0-9]{6}$/.test(config.color)) throw new Error('Ungültige Hintergrundfarbe.');
    if (config.width * config.height > 16777216) {
      throw new Error('Maximal 16 Megapixel pro Animationsbild zulässig.');
    }
    Object.assign(settings, config);
    return config;
  }

  function updateFieldVisibility() {
    colorRow.classList.toggle('hidden', bgMode.value !== 'color');
    qualityInput.disabled = losslessInput.checked;
    losslessHint.classList.toggle('hidden', !losslessInput.checked);
    qualityVal.textContent = qualityInput.value;
  }

  function show(selected) {
    settingsPanel.classList.toggle('hidden', !selected);
    actionsPanel.classList.toggle('hidden', !selected);
    standardSettings.classList.toggle('hidden', selected);
    standardActions.classList.toggle('hidden', selected);
    updateAvailability();
  }

  function getGallerySnapshot() {
    // Die Galerie rendert bei A-Z / Z-A bereits in dieser Reihenfolge.
    // Das Sortierkriterium wird hier nochmals angewandt, damit auch eine gerade
    // abgeschlossene Umbenennung zuverlässig in der Animation berücksichtigt wird.
    const ordered = images.slice();
    const mode = App.gallery.getSortMode();
    if (mode === 'name-asc' || mode === 'name-desc') {
      const collator = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });
      const direction = mode === 'name-asc' ? 1 : -1;
      ordered.sort((a, b) => direction * collator.compare(a.name, b.name));
    }
    return ordered;
  }

  function downloadBlob(blob) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'bildstapel-animiert.webp';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  async function perform(action) {
    if (busy || !isSelected()) return;
    const ordered = getGallerySnapshot();
    if (!ordered.length) return;
    let config;
    try {
      config = readSettings();
    } catch (err) {
      status.textContent = err.message;
      status.classList.add('error');
      return;
    }
    const beginRevision = revision;
    busy = true;
    updateAvailability();
    status.classList.remove('error');
    status.textContent = `Erzeuge WebP … 0/${ordered.length}`;
    if (action === 'preview') clearPreview();
    try {
      const blob = await App.webpAnimation.encode(ordered, config, (done, total) => {
        status.textContent = `Erzeuge WebP … ${done}/${total}`;
      });
      if (action === 'preview') {
        if (revision !== beginRevision || !isSelected()) {
          status.textContent = 'Galerie oder Einstellungen wurden geändert. Vorschau bitte erneut erzeugen.';
          return;
        }
        previewUrl = URL.createObjectURL(blob);
        previewImage.src = previewUrl;
        previewMeta.textContent = `${config.width} × ${config.height} px · ${ordered.length} Bilder · ` +
          `${config.duration} ms/Bild · ${config.loop === 0 ? 'Endlosschleife' : config.loop + ' Durchlauf/Durchläufe'} · ` +
          `${(blob.size / 1024).toFixed(1)} KB`;
        previewPanel.classList.remove('hidden');
        status.textContent = 'Vorschau erstellt und Wiedergabe gestartet.';
      } else {
        downloadBlob(blob);
        status.textContent = `Fertig. Animiertes WebP (${ordered.length} Bilder) heruntergeladen.`;
      }
    } catch (err) {
      console.error(err);
      status.classList.add('error');
      status.textContent = 'WebP-Fehler: ' + err.message;
    } finally {
      busy = false;
      updateAvailability();
    }
  }

  for (const [key, el] of Object.entries(fields)) {
    el.value = settings[key];
    el.addEventListener('input', () => {
      updateFieldVisibility();
      invalidatePreview();
    });
  }
  bgMode.value = settings.transparent ? 'transparent' : 'color';
  bgColor.value = settings.color;
  losslessInput.checked = settings.lossless;
  for (const el of [bgMode, bgColor, losslessInput]) {
    el.addEventListener('change', () => {
      updateFieldVisibility();
      invalidatePreview();
    });
  }
  previewBtn.addEventListener('click', () => perform('preview'));
  downloadBtn.addEventListener('click', () => perform('download'));
  document.addEventListener('bildstapel:gallery-changed', invalidatePreview);
  formatEl.addEventListener('change', () => {
    show(isSelected());
    if (!isSelected()) invalidatePreview();
  });

  updateFieldVisibility();
  show(isSelected());
  App.animatedWebpUI = { show, updateAvailability, invalidatePreview };
})(window.Bildstapel);
