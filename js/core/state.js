/** Einziger globaler Namensraum der App. */
(function (global) {
  'use strict';
  const App = Object.create(null);
/** @type {Array<{id:string,name:string,sourceBlob:Blob,sourceBitmap:ImageBitmap,committedOps:Op[],draftOps:Op[]|null,thumbnailURL:string}>} */
const images = [];

/** @type {{format:'jpeg'|'png'|'webp'|'webp-animated'|'svg',quality:number,resizeList:number[],suffix:string,svgAlphaThreshold:number}} */
const exportSettings = {
  format: 'jpeg',
  quality: 0.9,
  resizeList: [],
  suffix: '',
  svgAlphaThreshold: 128,
};

/** Einstellungen fuer einen animierten WebP-Export (Galeriebilder in aktueller Reihenfolge). */
const animatedWebpSettings = {
  duration: 1500,
  width: 512,
  height: 512,
  quality: 85,
  loop: 0,
  lossless: false,
  fit: 'width',
  transparent: true,
  color: '#ffffff',
};

// Editor state
const editor = {
  imageId: null,
  draftOps: [],
  baseBitmap: null,
  previewBitmap: null,
  previewURL: null,
  debounceTimer: null,
  working: false,
  mode: 'ops',
  grid: { offX: 0, offY: 0, w: 1, h: 1, cols: 4, rows: 4 },
  cropSelection: { x: 0, y: 0, w: 0, h: 0 },
  previewNaturalWidth: 0,
  previewNaturalHeight: 0,
  previewDisplayWidth: 0,
  previewDisplayHeight: 0,
  zoomFit: true,
  zoomPercent: 100,
};

  App.state = { images, exportSettings, animatedWebpSettings, editor };
  global.Bildstapel = App;
})(window);
