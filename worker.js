/** Klassischer Web-Worker. Keine ES-Module, keine Bundler. */
'use strict';
self.BildstapelWorker = Object.create(null);
importScripts('worker/operations.js', 'worker/svg-trace.js');

self.onmessage = async (event) => {
  const { id, bitmap, ops, type, options } = event.data;
  try {
    if (type === 'svg') {
      const svgString = await self.BildstapelWorker.bitmapToSvg(bitmap, options || {});
      bitmap.close?.();
      self.postMessage({ id, svgString });
      return;
    }
    const result = await self.BildstapelWorker.applyOps(bitmap, ops);
    self.postMessage({ id, bitmap: result }, [result]);
  } catch (err) {
    self.postMessage({ id, error: String(err && err.stack || err) });
  }
};
