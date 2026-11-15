/**
 * Animierte WebP-Container in vollstaendige Einzelbilder zerlegen.
 * RIFF / VP8X / ANIM / ANMF nach RFC 9649; keine ES-Module, kein WebCodecs-Zwang.
 *
 * Einzelne ANMF-Frames koennen kleinere Teilrechtecke enthalten. Darum werden
 * sie erst mit dem bisherigen Canvas-Inhalt zusammengesetzt (Blend/Dispose)
 * und dann als eigenstaendige PNG-Bilder an den Import uebergeben.
 */
(function (App) {
  'use strict';

  function readU24(data, at) {
    return data[at] | (data[at + 1] << 8) | (data[at + 2] << 16);
  }

  function readU32(data, at) {
    return (data[at] | (data[at + 1] << 8) |
      (data[at + 2] << 16) | (data[at + 3] << 24)) >>> 0;
  }

  function writeU24(data, at, n) {
    data[at] = n & 255;
    data[at + 1] = (n >>> 8) & 255;
    data[at + 2] = (n >>> 16) & 255;
  }

  function writeU32(data, at, n) {
    data[at] = n & 255;
    data[at + 1] = (n >>> 8) & 255;
    data[at + 2] = (n >>> 16) & 255;
    data[at + 3] = (n >>> 24) & 255;
  }

  function fourCC(data, at) {
    return String.fromCharCode(data[at], data[at + 1], data[at + 2], data[at + 3]);
  }

  function chunk(tag, payload) {
    const out = new Uint8Array(8 + payload.length + (payload.length & 1));
    for (let i = 0; i < 4; i++) out[i] = tag.charCodeAt(i);
    writeU32(out, 4, payload.length);
    out.set(payload, 8);
    return out;
  }

  function readChunks(bytes, start, limit) {
    const result = [];
    let at = start;
    while (at < limit) {
      if (at + 8 > limit) throw new Error('Unvollstaendiger WebP-Chunk-Header.');
      const length = readU32(bytes, at + 4);
      const end = at + 8 + length + (length & 1);
      if (end > limit) throw new Error('Ungueltige WebP-Chunk-Laenge.');
      result.push({
        tag: fourCC(bytes, at),
        data: bytes.subarray(at + 8, at + 8 + length),
        packed: bytes.subarray(at, end),
      });
      at = end;
    }
    return result;
  }

  function parseAnimated(data) {
    if (data.length < 12 || fourCC(data, 0) !== 'RIFF' ||
        fourCC(data, 8) !== 'WEBP' || readU32(data, 4) + 8 !== data.length) {
      throw new Error('Kein gueltiger RIFF-WebP-Container.');
    }
    const top = readChunks(data, 12, data.length);
    const vp8x = top.find(c => c.tag === 'VP8X');
    const animationChunks = top.filter(c => c.tag === 'ANMF');
    const isAnimated = (vp8x && vp8x.data.length >= 10 && !!(vp8x.data[0] & 0x02)) ||
      animationChunks.length > 0;
    if (!isAnimated) return null; // Normales WebP bleibt genau ein Galeriebild.
    if (!vp8x || vp8x.data.length < 10) {
      throw new Error('Animiertes WebP hat keinen gueltigen VP8X-Header.');
    }
    const width = readU24(vp8x.data, 4) + 1;
    const height = readU24(vp8x.data, 7) + 1;
    const anim = top.find(c => c.tag === 'ANIM');
    if (!anim || anim.data.length < 6 || animationChunks.length === 0) {
      throw new Error('WebP-Animation enthaelt keine gueltigen Frames.');
    }
    // ANIM speichert den Hintergrund in BGRA-Reihenfolge.
    const bg = anim.data;
    const background = `rgba(${bg[2]},${bg[1]},${bg[0]},${bg[3] / 255})`;
    const iccp = top.find(c => c.tag === 'ICCP');
    const frames = animationChunks.map(c => {
      if (c.data.length < 16) throw new Error('Beschaedigter WebP-Frame-Header.');
      const x = readU24(c.data, 0) * 2;
      const y = readU24(c.data, 3) * 2;
      const w = readU24(c.data, 6) + 1;
      const h = readU24(c.data, 9) + 1;
      if (x + w > width || y + h > height) {
        throw new Error('WebP-Frame liegt ausserhalb der Zeichenflaeche.');
      }
      const sub = readChunks(c.data, 16, c.data.length);
      const vp8 = sub.find(part => part.tag === 'VP8 ');
      const vp8l = sub.find(part => part.tag === 'VP8L');
      const alpha = sub.find(part => part.tag === 'ALPH');
      if (!!vp8 === !!vp8l || (alpha && vp8l)) {
        throw new Error('Ungueltiges VP8/VP8L-Bild in WebP-Animation.');
      }
      // Eine eigenstaendige statische WebP-Datei fuer diesen Teilframe bauen.
      const hasAlpha = !!alpha || (vp8l && vp8l.data.length >= 5 &&
        !!(readU32(vp8l.data, 1) & 0x10000000));
      const xHeader = new Uint8Array(10);
      xHeader[0] = (hasAlpha ? 0x10 : 0) | (iccp ? 0x20 : 0);
      writeU24(xHeader, 4, w - 1);
      writeU24(xHeader, 7, h - 1);
      const imageChunks = [chunk('VP8X', xHeader)];
      if (iccp) imageChunks.push(iccp.packed);
      if (alpha) imageChunks.push(alpha.packed);
      imageChunks.push((vp8 || vp8l).packed);
      const fileSize = 12 + imageChunks.reduce((sum, part) => sum + part.length, 0);
      const riff = new Uint8Array(12);
      riff.set([82, 73, 70, 70], 0); // RIFF
      writeU32(riff, 4, fileSize - 8);
      riff.set([87, 69, 66, 80], 8); // WEBP
      return {
        x, y, width: w, height: h,
        // Bit 1: nicht blenden; Bit 0: nach Anzeige Hintergrund wiederherstellen.
        noBlend: !!(c.data[15] & 0x02),
        dispose: !!(c.data[15] & 0x01),
        blob: new Blob([riff, ...imageChunks], { type: 'image/webp' }),
      };
    });
    return { width, height, background, frames };
  }

  function createCanvas(width, height) {
    if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }

  async function pngFromCanvas(canvas) {
    if (typeof canvas.convertToBlob === 'function') {
      return canvas.convertToBlob({ type: 'image/png' });
    }
    return new Promise((resolve, reject) => canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error('PNG-Frame konnte nicht erzeugt werden.'));
    }, 'image/png'));
  }

  /**
   * @returns {Promise<Blob[]|null>} null bei statischem WebP, sonst ein PNG
   *          je sichtbarem Animationsframe in Originalreihenfolge.
   */
  async function extractAnimatedFrames(file) {
    const parsed = parseAnimated(new Uint8Array(await file.arrayBuffer()));
    if (!parsed) return null;
    const canvas = createCanvas(parsed.width, parsed.height);
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) throw new Error('Canvas fuer WebP-Import nicht verfuegbar.');
    const { width, height, background, frames } = parsed;

    function restoreBackground(x, y, w, h) {
      ctx.clearRect(x, y, w, h);
      ctx.fillStyle = background;
      ctx.fillRect(x, y, w, h);
    }

    restoreBackground(0, 0, width, height);
    const result = [];
    let previous = null;
    for (let i = 0; i < frames.length; i++) {
      const frame = frames[i];
      if (previous?.dispose) {
        restoreBackground(previous.x, previous.y, previous.width, previous.height);
      }
      if (frame.noBlend) {
        // Ein Frame ohne Alpha-Blending ersetzt auch transparente Pixel.
        ctx.clearRect(frame.x, frame.y, frame.width, frame.height);
      }
      let bitmap;
      try {
        bitmap = await createImageBitmap(frame.blob);
        if (bitmap.width !== frame.width || bitmap.height !== frame.height) {
          throw new Error('Teilframe hat unerwartete Abmessungen.');
        }
        ctx.drawImage(bitmap, frame.x, frame.y);
      } finally {
        bitmap?.close?.();
      }
      result.push(await pngFromCanvas(canvas));
      previous = frame;
      // Bei langen Animationen bleibt die Bedienoberflaeche reaktionsfaehig.
      if (i % 10 === 9) await new Promise(resolve => setTimeout(resolve, 0));
    }
    return result;
  }

  App.webpDemux = { extractAnimatedFrames, parseAnimated };
})(window.Bildstapel);
