/** Nachrichten-Protokoll zum klassischen Web-Worker (klassisches Skript, kein ES-Modul). */
(function (App) {
  'use strict';


  // Worker
  let worker = null;
  let workerMsgId = 0;
  const pendingWorker = new Map();

  function ensureWorker() {
    if (worker) return worker;
    worker = new Worker('worker.js');
    worker.onmessage = (e) => {
      const data = e.data;
      const p = pendingWorker.get(data.id);
      if (!p) return;
      pendingWorker.delete(data.id);
      if (data.error) p.reject(new Error(data.error));
      else p.resolve(data);
    };
    worker.onerror = (err) => {
      for (const [, p] of pendingWorker) p.reject(err);
      pendingWorker.clear();
    };
    return worker;
  }

  function runOps(bitmap, ops) {
    return new Promise((resolve, reject) => {
      const id = ++workerMsgId;
      pendingWorker.set(id, {
        resolve: (data) => resolve(data.bitmap),
        reject,
      });
      ensureWorker().postMessage({ id, bitmap, ops }, [bitmap]);
    });
  }

  function runSvgTrace(bitmap, options) {
    return new Promise((resolve, reject) => {
      const id = ++workerMsgId;
      pendingWorker.set(id, {
        resolve: (data) => resolve(data.svgString),
        reject,
      });
      ensureWorker().postMessage({ id, type: 'svg', bitmap, options }, [bitmap]);
    });
  }

  App.worker = { runOps, runSvgTrace };
})(window.Bildstapel);
