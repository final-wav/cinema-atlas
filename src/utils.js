/* ==========================================================================
   Cinema Atlas — Utilities & Screen Geometry Math
   ========================================================================== */

import { IMAX_CATS } from './i18n.js';

export const norm = s =>
  (s || '').toString().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export const esc = s =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/** Strict URL sanitizer: prepends https:// to bare www. links, blocks non-http(s) schemes */
export function safeUrl(raw) {
  const s = (raw || '').trim();
  if (!s) return '';
  if (/^www\./i.test(s)) return 'https://' + s;
  if (/^https?:\/\//i.test(s)) return s;
  return '';
}

export function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#888';
}

export function debounce(fn, ms = 100) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

export function distKm(aLat, aLng, bLat, bLng) {
  const R = 6371;
  const toR = x => (x * Math.PI) / 180;
  const dLa = toR(bLat - aLat);
  const dLo = toR(bLng - aLng);
  const s =
    Math.sin(dLa / 2) ** 2 +
    Math.cos(toR(aLat)) * Math.cos(toR(bLat)) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

export function fmtDist(km) {
  if (km < 1) return Math.round(km * 1000) + ' m';
  if (km < 10) return km.toFixed(1) + ' km';
  return Math.round(km) + ' km';
}

/**
 * Consistent screen metrics across list sorting, screens gallery, detail view & comparison.
 * Domes use projected hemisphere silhouette area: (pi * r^2) / 2.
 */
export function getScreenInfo(d) {
  if (!d) return null;
  let w = d.w;
  let h = d.h;
  let cat = d.cat;
  let ar = d.ar || '';
  let dp = d.dp || '';
  let fp = d.fp || '';

  if (d.formats && d.formats.length) {
    const pick =
      d.formats.find(ff => IMAX_CATS.has(ff.cat) && ff.w) ||
      d.formats.find(ff => ff.w && ff.h) ||
      d.formats[0];
    if (pick) {
      if (pick.w) w = pick.w;
      if (pick.h) h = pick.h;
      if (pick.cat) cat = pick.cat;
      if (pick.ar) ar = pick.ar;
      if (pick.dp) dp = pick.dp;
      if (pick.fp) fp = pick.fp;
    }
  }

  const nw = w ? Number(w) : null;
  const nh = h ? Number(h) : null;
  const isDome = cat === 'dome';
  const effectiveW = nw || 0;
  const effectiveH = isDome ? (nw ? nw / 2 : 0) : (nh || 0);

  let area = null;
  if (isDome && nw) {
    area = Math.round(((Math.PI * (nw / 2) ** 2) / 2) * 10) / 10;
  } else if (nw && nh) {
    area = Math.round(nw * nh * 10) / 10;
  }

  const diag = nw && nh ? Math.round(Math.sqrt(nw ** 2 + nh ** 2) * 10) / 10 : null;
  const diagInch = diag ? Math.round(diag * 39.3701) : null;
  const ratio = nw && nh ? nw / nh : isDome ? 2.0 : null;

  return {
    id: d.id,
    n: d.n,
    ci: d.ci,
    co: d.co,
    reg: d.reg,
    cat,
    ar,
    dp,
    fp,
    film: !!d.film,
    w: nw,
    h: nh,
    effectiveW,
    effectiveH,
    isDome,
    area,
    diag,
    diagInch,
    ratio,
    hallSeats: d.hallSeats || null,
    hasDims: !!(nw && (nh || isDome)),
  };
}

/** Parse individual auditorium screen dimensions like "20,0 x 10,5 m" or "Ø 18 m" */
export function parseHallDims(str) {
  if (!str) return null;
  const s = String(str).replace(/,/g, '.').replace(/×/g, 'x');
  const dome = s.match(/[øØ]\s*(\d+(?:\.\d+)?)/);
  if (dome) {
    const w = parseFloat(dome[1]);
    return w > 0 ? { w, h: w / 2, isDome: true } : null;
  }
  const m = s.match(/(\d+(?:\.\d+)?)\s*(?:m)?\s*x\s*(\d+(?:\.\d+)?)/i);
  if (!m) return null;
  const w = parseFloat(m[1]);
  const h = parseFloat(m[2]);
  if (w > 0 && h > 0 && w < 80 && h < 50) return { w, h, isDome: false };
  return null;
}

export function highlightTerms(text, terms) {
  let s = esc(text);
  for (const term of terms) {
    if (!term) continue;
    const rx = new RegExp('(' + term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi');
    s = s.replace(rx, '<mark>$1</mark>');
  }
  return s;
}

export function showToast(msg, ms = 2600) {
  const wrap = document.getElementById('toastWrap');
  if (!wrap) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 180ms ease';
    setTimeout(() => el.remove(), 200);
  }, ms);
}
