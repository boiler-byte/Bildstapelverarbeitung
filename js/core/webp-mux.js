/**
 * RIFF-WebP-Muxer für animierte WebP-Dateien.
 * Verwendet browserseitig codierte VP8/VP8L-Frames, keine ES-Module und keine Bibliotheken.
 * Spezifikation: RFC 9649, WebP-Container (VP8X, ANIM, ANMF).
 */
(function (App) {
  'use strict';

  const decoder = new TextDecoder('ascii');
  const encoder = new TextEncoder();

  function readU32(data, offset) {
    return (data[offset] | (data[offset + 1] << 8) |
      (data[offset + 2] << 16) | (data[offset + 3] << 24)) >>> 0;
  }

  function writeU24(data, offset, value) {
    data[offset] = value & 255;
    data[offset + 1] = (value >>> 8) & 255;
    data[offset + 2] = (value >>> 16) & 255;
  }

  function writeU32(data, offset, value) {
    data[offset] = value & 255;
    data[offset + 1] = (value >>> 8) & 255;
    data[offset + 2] = (value >>> 16) & 255;
    data[offset + 3] = (value >>> 24) & 255;
  }

  function fourCC(data, at) {
    return decoder.decode(data.subarray(at, at + 4));
  }

  function chunk(tag, payload) {
    const size = payload.length;
    const out = new Uint8Array(8 + size + (size % 2));
    out.set(encoder.encode(tag), 0);
    writeU32(out, 4, size);
    out.set(payload, 8);
    return out;
  }

  /** Liest ausschließlich die Bilddaten-Chunks aus einem *statischen* WebP. */
  function readStillWebp(data, expectedWidth, expectedHeight) {
    if (!(data instanceof Uint8Array) || data.length < 20 ||
        fourCC(data, 0) !== 'RIFF' || fourCC(data, 8) !== 'WEBP' ||
        readU32(data, 4) + 8 !== data.length) {
      throw new Error('Der Browser hat keine gültige WebP-Datei codiert.');
    }

    const found = new Map();
    let pos = 12;
    while (pos + 8 <= data.length) {
      const tag = fourCC(data, pos);
      const length = readU32(data, pos + 4);
      const end = pos + 8 + length + (length % 2);
      if (end > data.length) throw new Error('Ungültige WebP-Chunk-Länge.');
      if (!found.has(tag)) found.set(tag, {
        data: data.subarray(pos + 8, pos + 8 + length),
        packed: data.subarray(pos, end),
      });
      pos = end;
    }
    if (pos !== data.length) throw new Error('Fehlerhafter WebP-Container.');

    const vp8l = found.get('VP8L');
    const vp8 = found.get('VP8 ');
    const alph = found.get('ALPH');
    if (!!vp8l === !!vp8) throw new Error('Unbekanntes WebP-Bildformat (VP8/VP8L).');

    let width, height, hasAlpha;
    if (vp8l) {
      const v = vp8l.data;
      if (v.length < 5 || v[0] !== 0x2f) throw new Error('Ungültiger VP8L-Frame.');
      const size = readU32(v, 1);
      width = (size & 0x3fff) + 1;
      height = ((size >>> 14) & 0x3fff) + 1;
      hasAlpha = !!(size & 0x10000000);
    } else {
      const v = vp8.data;
      if (v.length < 10 || v[3] !== 0x9d || v[4] !== 0x01 || v[5] !== 0x2a) {
        throw new Error('Ungültiger VP8-Frame.');
      }
      width = ((v[7] << 8) | v[6]) & 0x3fff;
      height = ((v[9] << 8) | v[8]) & 0x3fff;
      hasAlpha = !!alph;
    }
    if (width !== expectedWidth || height !== expectedHeight) {
      throw new Error('WebP-Frame hat unerwartete Abmessungen.');
    }
    if (found.has('VP8X')) {
      const header = found.get('VP8X').data;
      if (header.length < 10 ||
          (1 + header[4] + (header[5] << 8) + (header[6] << 16)) !== width ||
          (1 + header[7] + (header[8] << 8) + (header[9] << 16)) !== height) {
        throw new Error('Ungültige WebP-Rahmenmaße.');
      }
    }
    return {
      type: vp8l ? 'VP8L' : 'VP8 ',
      hasAlpha,
      imageChunks: vp8l ? [vp8l.packed] : (alph ? [alph.packed, vp8.packed] : [vp8.packed]),
      iccProfile: found.get('ICCP')?.data || null,
    };
  }

  /**
   * @param {Array<Uint8Array>} encodedFrames - vollständige WebP-Stills in Galerie-Reihenfolge
   * @returns {Blob} - tatsächlich animierte .webp-Datei mit ANMF-Frames
   */
  function mux(encodedFrames, { width, height, duration, loop, transparent, color, lossless }) {
    if (!encodedFrames.length) throw new Error('Keine Bilder für die Animation vorhanden.');
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 ||
        width > 16383 || height > 16383) throw new Error('Ungültige Animation-Abmessungen.');
    if (!Number.isInteger(duration) || duration < 1 || duration > 0xffffff) {
      throw new Error('Anzeigedauer muss zwischen 1 und 16.777.215 ms liegen.');
    }
    if (!Number.isInteger(loop) || loop < 0 || loop > 65535) {
      throw new Error('Wiederholungen müssen zwischen 0 und 65.535 liegen.');
    }

    const frames = encodedFrames.map(frame => readStillWebp(frame, width, height));
    if (lossless && frames.some(frame => frame.type !== 'VP8L')) {
      throw new Error('Der Browser unterstützt verlustfreies WebP (VP8L) nicht. Bitte einen anderen Browser verwenden.');
    }
    const icc = frames[0].iccProfile;
    const alpha = frames.some(frame => frame.hasAlpha);

    const vp8x = new Uint8Array(10);
    vp8x[0] = 0x02 | (alpha ? 0x10 : 0) | (icc ? 0x20 : 0);
    writeU24(vp8x, 4, width - 1);
    writeU24(vp8x, 7, height - 1);

    const anim = new Uint8Array(6);
    if (!transparent) {
      const rgb = /^#[0-9a-fA-F]{6}$/.test(color) ? color.slice(1) : 'ffffff';
      anim[0] = parseInt(rgb.slice(4, 6), 16); // BGRA
      anim[1] = parseInt(rgb.slice(2, 4), 16);
      anim[2] = parseInt(rgb.slice(0, 2), 16);
      anim[3] = 255;
    }
    anim[4] = loop & 255;
    anim[5] = (loop >>> 8) & 255;

    const chunks = [chunk('VP8X', vp8x)];
    if (icc) chunks.push(chunk('ICCP', icc));
    chunks.push(chunk('ANIM', anim));

    for (const frame of frames) {
      const header = new Uint8Array(16);
      // X und Y sind jeweils 0 (ein vollständiger Frame pro Bild).
      writeU24(header, 6, width - 1);
      writeU24(header, 9, height - 1);
      writeU24(header, 12, duration);
      header[15] = 0x02; // nicht überblenden: transparentes Frame ersetzt Vorgänger
      const length = 16 + frame.imageChunks.reduce((sum, c) => sum + c.length, 0);
      const frameData = new Uint8Array(length);
      frameData.set(header);
      let offset = 16;
      for (const imageChunk of frame.imageChunks) {
        frameData.set(imageChunk, offset);
        offset += imageChunk.length;
      }
      chunks.push(chunk('ANMF', frameData));
    }

    const fileSize = 12 + chunks.reduce((sum, c) => sum + c.length, 0);
    if (fileSize > 0xffffffff) throw new Error('WebP-Datei überschreitet das RIFF-Größenlimit.');
    const riff = new Uint8Array(12);
    riff.set(encoder.encode('RIFF'), 0);
    writeU32(riff, 4, fileSize - 8);
    riff.set(encoder.encode('WEBP'), 8);
    return new Blob([riff, ...chunks], { type: 'image/webp' });
  }

  App.webpMux = { mux, readStillWebp };
})(window.Bildstapel);
