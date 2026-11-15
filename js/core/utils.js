/** Allgemeine Hilfsfunktionen und UI-Benachrichtigungen (klassisches Skript, kein ES-Modul). */
(function (App) {
  'use strict';


  function uuid() {
    return crypto.randomUUID ? crypto.randomUUID() : 'id-' + Math.random().toString(36).slice(2) + Date.now();
  }

  function stripExt(name) {
    const i = name.lastIndexOf('.');
    return i > 0 ? name.slice(0, i) : name;
  }

  function extFor(format) {
    if (format === 'jpeg') return 'jpg';
    return format;
  }

  function mimeFor(format) {
    if (format === 'jpeg') return 'image/jpeg';
    if (format === 'svg')  return 'image/svg+xml';
    return 'image/' + format;
  }

  function opLabel(op) {
    switch (op.type) {
      case 'crop': return `Zuschneiden (${Math.round(op.w)}×${Math.round(op.h)} @ ${Math.round(op.x)},${Math.round(op.y)})`;
      case 'rotate': return `Rotation ${op.deg}°`;
      case 'resize': return `Resize ${Math.round(op.w)}×${Math.round(op.h)}`;
      case 'colorToAlpha': return `Farbe nach Alpha ${op.hex} (Schwelle ${op.tolerance})`;
      case 'removeColor': return `Farbe nach Alpha ${op.hex} (Schwelle ${op.tolerance})`;
      default: return op.type;
    }
  }

  function opLabelShort(op) {
    switch (op.type) {
      case 'crop': return `Crop ${Math.round(op.w)}×${Math.round(op.h)}`;
      case 'rotate': return `Rot ${op.deg}°`;
      case 'resize': return `Resize ${Math.round(op.w)}×${Math.round(op.h)}`;
      case 'colorToAlpha': return `Alpha ${op.hex}`;
      case 'removeColor': return `Alpha ${op.hex}`;
      default: return op.type;
    }
  }

  function showToast(msg) {
    const toast = document.createElement('div');
    toast.textContent = msg;
    toast.style.cssText = [
      'position:fixed', 'bottom:24px', 'left:50%', 'transform:translateX(-50%)',
      'background:#2a2a30', 'color:#e8e8ea', 'padding:8px 16px',
      'border-radius:4px', 'border:1px solid #35353a', 'z-index:200',
      'font-size:13px', 'box-shadow:0 4px 12px rgba(0,0,0,.5)',
      'opacity:0', 'transition:opacity 200ms', 'pointer-events:none',
    ].join(';') + ';';
    document.body.appendChild(toast);
    requestAnimationFrame(() => { toast.style.opacity = '1'; });
    setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 250);
    }, 1800);
  }

  App.utils = { uuid, stripExt, extFor, mimeFor, opLabel, opLabelShort, showToast };
})(window.Bildstapel);
