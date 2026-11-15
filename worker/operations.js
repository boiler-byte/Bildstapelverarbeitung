/** Operationen im klassischen Worker. */
(function (W) {
  'use strict';
  async function applyOp(bitmap, op) {
    switch (op.type) {
      case 'crop':          return crop(bitmap, op);
      case 'rotate':        return rotate(bitmap, op);
      case 'resize':        return resize(bitmap, op);
      case 'removeColor':   return removeColor(bitmap, op);
      case 'colorToAlpha':  return colorToAlpha(bitmap, op);
      default: throw new Error('Unbekannte Op: ' + op.type);
    }
  }

  function makeCanvas(w, h) { return new OffscreenCanvas(w, h); }

  async function crop(bitmap, { x, y, w, h }) {
    x = Math.max(0, Math.round(x));
    y = Math.max(0, Math.round(y));
    w = Math.max(1, Math.round(w));
    h = Math.max(1, Math.round(h));
    if (x + w > bitmap.width) w = bitmap.width - x;
    if (y + h > bitmap.height) h = bitmap.height - y;
    if (w <= 0 || h <= 0) throw new Error('Crop außerhalb des Bildes');
    const canvas = makeCanvas(w, h);
    canvas.getContext('2d').drawImage(bitmap, x, y, w, h, 0, 0, w, h);
    return canvas.transferToImageBitmap();
  }

  async function rotate(bitmap, { deg }) {
    deg = ((deg % 360) + 360) % 360;
    if (deg === 0) return bitmap;
    const swap = deg === 90 || deg === 270;
    const canvas = makeCanvas(swap ? bitmap.height : bitmap.width, swap ? bitmap.width : bitmap.height);
    const ctx = canvas.getContext('2d');
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((deg * Math.PI) / 180);
    ctx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
    return canvas.transferToImageBitmap();
  }

  async function resize(bitmap, { w, h }) {
    w = Math.max(1, Math.round(w));
    h = Math.max(1, Math.round(h));
    if (w === bitmap.width && h === bitmap.height) return bitmap;
    const canvas = makeCanvas(w, h);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, w, h);
    return canvas.transferToImageBitmap();
  }

  async function colorToAlpha(bitmap, { hex, tolerance }) {
    const canvas = makeCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0);
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = img.data;
    const tr = parseInt(hex.slice(1, 3), 16) / 255;
    const tg = parseInt(hex.slice(3, 5), 16) / 255;
    const tb = parseInt(hex.slice(5, 7), 16) / 255;
    const threshold = Math.max(0, Math.min(1, tolerance / 100));
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255, a = data[i + 3] / 255;
      let minRatio = Infinity;
      if (tr > 0) minRatio = Math.min(minRatio, r / tr);
      if (tg > 0) minRatio = Math.min(minRatio, g / tg);
      if (tb > 0) minRatio = Math.min(minRatio, b / tb);
      if (!isFinite(minRatio)) minRatio = Math.min(r, g, b);
      let alpha = 1 - Math.min(1, Math.max(0, minRatio));
      if (threshold > 0) {
        const dist = Math.sqrt((r-tr)**2 + (g-tg)**2 + (b-tb)**2) / Math.sqrt(3);
        const factor = Math.max(0, Math.min(1, (dist - threshold) / Math.max(1e-6, 1 - threshold)));
        alpha *= factor;
      }
      let nr = r, ng = g, nb = b;
      if (alpha > 1e-6) {
        nr = Math.min(1, Math.max(0, (r - tr * (1 - alpha)) / alpha));
        ng = Math.min(1, Math.max(0, (g - tg * (1 - alpha)) / alpha));
        nb = Math.min(1, Math.max(0, (b - tb * (1 - alpha)) / alpha));
      }
      data[i] = Math.round(nr * 255);
      data[i + 1] = Math.round(ng * 255);
      data[i + 2] = Math.round(nb * 255);
      data[i + 3] = Math.round(alpha * a * 255);
    }
    ctx.putImageData(img, 0, 0);
    return canvas.transferToImageBitmap();
  }

  async function removeColor(bitmap, { hex, tolerance }) {
    const canvas = makeCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0);
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = img.data;
    const tr = parseInt(hex.slice(1, 3), 16);
    const tg = parseInt(hex.slice(3, 5), 16);
    const tb = parseInt(hex.slice(5, 7), 16);
    const maxDist = (tolerance / 100) * 441.67;
    const md2 = maxDist * maxDist;
    for (let i = 0; i < data.length; i += 4) {
      const dr = data[i] - tr, dg = data[i + 1] - tg, db = data[i + 2] - tb;
      if (dr*dr + dg*dg + db*db <= md2) data[i + 3] = 0;
    }
    ctx.putImageData(img, 0, 0);
    return canvas.transferToImageBitmap();
  }

  async function applyOps(bitmap, ops) {
    let current = bitmap;
    for (const op of ops) current = await applyOp(current, op);
    return current;
  }

  W.makeCanvas = makeCanvas;
  W.applyOps = applyOps;
})(self.BildstapelWorker);
