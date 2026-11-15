/** Rendert editierte Galerie-Bilder als gleich große WebP-Frames und erzeugt daraus eine Animation. */
(function (App) {
  'use strict';
  const { renderImageWithOps } = App.bitmap;

  function drawFrame(ctx, bitmap, config) {
    const { width, height, fit, transparent, color } = config;
    ctx.clearRect(0, 0, width, height);
    if (!transparent) {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, width, height);
    }
    const ratio = fit === 'cover'
      ? Math.max(width / bitmap.width, height / bitmap.height)
      : width / bitmap.width;
    const scaledWidth = bitmap.width * ratio;
    const scaledHeight = bitmap.height * ratio;
    // Zentriert zuschneiden; beim nur-breitenbezogenen Modus wird ein
    // ggf. zu niedriges Bild vertikal zentriert auf dem Hintergrund platziert.
    ctx.drawImage(bitmap, (width - scaledWidth) / 2, (height - scaledHeight) / 2,
      scaledWidth, scaledHeight);
  }

  async function encode(orderedImages, config, onProgress) {
    if (!orderedImages.length) throw new Error('Bitte zunächst Bilder zur Galerie hinzufügen.');
    if (typeof OffscreenCanvas === 'undefined') {
      throw new Error('Der Browser unterstützt OffscreenCanvas nicht.');
    }
    const canvas = new OffscreenCanvas(config.width, config.height);
    const ctx = canvas.getContext('2d', { alpha: true, willReadFrequently: false });
    if (!ctx) throw new Error('Der Browser konnte keinen 2D-Canvas erstellen.');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const frames = [];
    for (let i = 0; i < orderedImages.length; i++) {
      let bitmap;
      try {
        bitmap = await renderImageWithOps(orderedImages[i]);
        if (!bitmap || !bitmap.width || !bitmap.height) {
          throw new Error('Ein Bild konnte nicht gerendert werden.');
        }
        drawFrame(ctx, bitmap, config);
        // In Chromium erzeugt quality:1 tatsächlich VP8L. Der Muxer prüft
        // beim verlustfreien Export ausdrücklich den codierten Frame-Typ.
        const quality = config.lossless ? 1 : Math.min(config.quality / 100, 0.999);
        const blob = await canvas.convertToBlob({ type: 'image/webp', quality });
        if (blob.type !== 'image/webp') {
          throw new Error('Dieser Browser kann WebP nicht codieren.');
        }
        frames.push(new Uint8Array(await blob.arrayBuffer()));
      } finally {
        bitmap?.close?.();
      }
      onProgress?.(i + 1, orderedImages.length);
      // UI und Browser-Zurück zwischen Frames reaktionsfähig halten.
      if (i % 3 === 2) await new Promise(resolve => setTimeout(resolve, 0));
    }
    return App.webpMux.mux(frames, config);
  }

  App.webpAnimation = { encode, drawFrame };
})(window.Bildstapel);
