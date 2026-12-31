/* ==========================================================================
   Cinema Atlas — In-App Photo Lightbox
   View RCE & local IndexedDB photos right inside the app without leaving.
   ========================================================================== */

import { state } from './state.js';
import { t } from './i18n.js';

let items = [];
let idx = 0;
let zoomed = false;
let bound = false;

function els() {
  return {
    root: document.getElementById('lightbox'),
    img: document.getElementById('lbImg'),
    title: document.getElementById('lbTitle'),
    counter: document.getElementById('lbCounter'),
    caption: document.getElementById('lbCaption'),
    openLink: document.getElementById('lbOpenLink'),
    prev: document.getElementById('lbPrev'),
    next: document.getElementById('lbNext'),
    close: document.getElementById('lbClose'),
  };
}

function render() {
  const e = els();
  const it = items[idx];
  if (!it || !e.root) return;

  zoomed = false;
  e.img.classList.remove('zoomed');
  e.img.src = it.url;
  e.img.alt = it.caption || it.title || '';
  e.title.textContent = it.title || t(state.lang, 'Photo', 'Foto');
  e.counter.textContent = items.length > 1 ? `${idx + 1} / ${items.length}` : '';

  e.caption.innerHTML = '';
  if (it.caption) {
    const cap = document.createElement('span');
    cap.textContent = it.caption;
    e.caption.appendChild(cap);
  }
  if (it.source) {
    const src = document.createElement('span');
    src.className = 'lb-source';
    src.textContent = `· ${it.source}`;
    e.caption.appendChild(src);
  }

  e.prev.style.display = items.length > 1 ? '' : 'none';
  e.next.style.display = items.length > 1 ? '' : 'none';

  if (it.externalUrl) {
    e.openLink.href = it.externalUrl;
    e.openLink.style.display = '';
    e.openLink.textContent = t(state.lang, 'Original ↗', 'Original ↗');
  } else {
    e.openLink.style.display = 'none';
  }
}

export function openLightbox(photoList, startIndex = 0) {
  if (!photoList || !photoList.length) return;
  items = photoList;
  idx = Math.max(0, Math.min(startIndex, photoList.length - 1));
  const e = els();
  if (!e.root) return;

  if (!bound) {
    bound = true;
    e.close.addEventListener('click', closeLightbox);
    e.prev.addEventListener('click', () => step(-1));
    e.next.addEventListener('click', () => step(1));
    e.img.addEventListener('click', () => {
      zoomed = !zoomed;
      e.img.classList.toggle('zoomed', zoomed);
    });
    e.root.addEventListener('click', ev => {
      if (ev.target === e.root || ev.target.classList.contains('lb-stage')) closeLightbox();
    });
    window.addEventListener('keydown', ev => {
      if (!e.root.classList.contains('open')) return;
      if (ev.key === 'Escape') closeLightbox();
      else if (ev.key === 'ArrowLeft') step(-1);
      else if (ev.key === 'ArrowRight') step(1);
    });
  }

  render();
  e.root.classList.add('open');
  e.root.setAttribute('aria-hidden', 'false');
}

export function closeLightbox() {
  const e = els();
  if (!e.root) return;
  e.root.classList.remove('open');
  e.root.setAttribute('aria-hidden', 'true');
  e.img.src = '';
}

function step(delta) {
  if (items.length <= 1) return;
  idx = (idx + delta + items.length) % items.length;
  render();
}
