/** Ops stapelweise anwenden (klassisches Skript, kein ES-Modul). */
(function (App) {
  'use strict';
  const { images } = App.state;
  const { refreshThumbnail } = App.bitmap;
  const renderGallery = () => App.gallery.renderGallery();

  const btnApplyAll = document.getElementById('btnApplyAll');
  const applyAllHint = document.getElementById('applyAllHint');

  function updateApplyAllAvailability() {
    const has = images.some(img => img.committedOps.length > 0);
    btnApplyAll.disabled = !has;
    applyAllHint.textContent = has
      ? 'Wendet die Ops des zuletzt bearbeiteten Bildes auf alle anderen an.'
      : 'Öffne ein Bild im Editor, um Ops stapelweit anzuwenden.';
  }

  btnApplyAll.onclick = async () => {
    const source = images
      .filter(img => img.committedOps.length > 0)
      .sort((a, b) => b.committedOps.length - a.committedOps.length)[0];
    if (!source) return;
    const ops = source.committedOps.map(op => ({ ...op }));
    if (!confirm(`Ops (${ops.length}) von "${source.name}" auf alle ${images.length} Bilder anwenden?`)) return;

    for (const img of images) {
      if (img === source) continue;
      img.committedOps = ops.map(op => ({ ...op }));
      await refreshThumbnail(img);
    }
    renderGallery();
  };

  App.batch = { updateAvailability: updateApplyAllAvailability };
})(window.Bildstapel);
