/** Bild-Konvertierung, Rendering und Vorschaubilder (klassisches Skript, kein ES-Modul). */
(function (App) {
  'use strict';
  const { runOps } = App.worker;

  async function makeThumb(bitmap, max) {
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const c = new OffscreenCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, w, h);
    return c.transferToImageBitmap();
  }

  function bitmapToBlob(bitmap, type, quality) {
    const c = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = c.getContext('2d');
    ctx.drawImage(bitmap, 0, 0);
    return c.convertToBlob({ type, quality });
  }

  /* Führt die committed Ops auf einer Kopie des Original-Bitmaps aus. */
  async function renderImageWithOps(img) {
    const clone = await createImageBitmap(img.sourceBitmap);
    return await runOps(clone, img.committedOps.map(op => ({ ...op })));
  }

  async function refreshThumbnail(img) {
    let result = null;
    let thumb = null;
    try {
      const clone = await createImageBitmap(img.sourceBitmap);
      result = await runOps(clone, img.committedOps.map(op => ({ ...op })));

      thumb = await makeThumb(result, 256);
      const blob = await bitmapToBlob(thumb, 'image/webp', 0.8);

      URL.revokeObjectURL(img.thumbnailURL);
      img.thumbnailURL = URL.createObjectURL(blob);
    } finally {
      result?.close?.();
      thumb?.close?.();
    }
  }

  App.bitmap = { makeThumb, bitmapToBlob, renderImageWithOps, refreshThumbnail };
})(window.Bildstapel);
