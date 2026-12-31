/* ==========================================================================
   Cinema Atlas — Data Layer, Corrections, IndexedDB Photos & Filtering
   ========================================================================== */

import { state, persistOverrides } from './state.js';
import { getScopeChips, getFormatMeta, CO_EN, REG_EN } from './i18n.js';
import { norm, distKm, getScreenInfo, safeUrl } from './utils.js';

export const PATCH_FIELDS = ['n', 'ci', 'co', 'st', 'url', 'note', 'lat', 'lng'];

export let ALL_DATA = [];
export const dataById = {};
export const screenById = {};

export function initRawData() {
  // eslint-disable-next-line no-undef
  const raw = typeof DATA !== 'undefined' && Array.isArray(DATA) ? DATA : [];
  ALL_DATA = raw;
  for (const d of ALL_DATA) {
    if (d.url) d.url = safeUrl(d.url);
    dataById[d.id] = d;
    screenById[d.id] = getScreenInfo(d);
  }
}

function applyPatchTo(d, patch, flag) {
  if (!patch || patch._delete) return;
  for (const k of PATCH_FIELDS) {
    if (k in patch && patch[k] !== undefined && patch[k] !== '') {
      d[k] = k === 'url' ? safeUrl(patch[k]) : patch[k];
    }
  }
  d[flag] = true;
  d.exact = true;
  screenById[d.id] = getScreenInfo(d);
}

export async function loadSharedCorrections() {
  try {
    const res = await fetch('corrections.json', { cache: 'no-store' });
    if (res.ok) state.sharedCorrections = await res.json();
  } catch {
    // Offline or opened via file:// — silently skip
  }
  for (const d of ALL_DATA) {
    applyPatchTo(d, state.sharedCorrections[d.id], '_approved');
    applyPatchTo(d, state.overrides[d.id], '_edited');
  }
}

export function isDeleted(d) {
  return Boolean(
    (state.overrides[d.id] && state.overrides[d.id]._delete) ||
    (state.sharedCorrections[d.id] && state.sharedCorrections[d.id]._delete)
  );
}

export function saveOverride(d, patch) {
  const o = state.overrides[d.id] || {};
  for (const k of PATCH_FIELDS) {
    const v = patch[k];
    if (v === '' || v == null || (typeof v === 'number' && Number.isNaN(v))) continue;
    o[k] = k === 'url' ? safeUrl(v) : v;
  }
  state.overrides[d.id] = o;
  persistOverrides();
  applyPatchTo(d, o, '_edited');
}

export function countChipMatches(chip) {
  let s = 0;
  for (const d of ALL_DATA) {
    if (isDeleted(d)) continue;
    if (d.cats.some(x => chip.cats.includes(x))) s++;
  }
  return s;
}

export function getFilteredVenues() {
  const terms = norm(state.query).split(/\s+/).filter(Boolean);
  const chips = getScopeChips(state.scope, state.detailOn, state.lang);
  const allowed = new Set();
  for (const c of chips) {
    if (state.activeChips.has(c.key)) {
      for (const cat of c.cats) allowed.add(cat);
    }
  }

  // Geocoded nearby mode ignores region/country & bounds lock
  if (state.nearAnchor) {
    const arr = ALL_DATA.filter(d => {
      if (isDeleted(d)) return false;
      if (!d.cats.some(c => allowed.has(c))) return false;
      if (state.film70 && !d.film) return false;
      if (state.commercial && !d.com) return false;
      if (state.minWidth > 0) {
        const s = screenById[d.id];
        if (!s || !s.w || s.w < state.minWidth) return false;
      }
      return true;
    });
    for (const d of arr) {
      d._dist = distKm(state.nearAnchor.lat, state.nearAnchor.lng, d.lat, d.lng);
    }
    arr.sort((a, b) => a._dist - b._dist);
    return arr.slice(0, 60);
  }

  let arr = ALL_DATA.filter(d => {
    if (isDeleted(d)) return false;
    if (!d.cats.some(c => allowed.has(c))) return false;
    if (state.region && d.reg !== state.region) return false;
    if (state.country && d.co !== state.country) return false;
    if (state.film70 && !d.film) return false;
    if (state.commercial && !d.com) return false;
    if (state.minWidth > 0) {
      const s = screenById[d.id];
      if (!s || !s.w || s.w < state.minWidth) return false;
    }
    if (terms.length) {
      const hay = norm([d.n, d.ci, d.st, d.co, d.reg, CO_EN[d.co] || '', REG_EN[d.reg] || ''].join(' '));
      if (!terms.every(term => hay.includes(term))) return false;
    }
    return true;
  });

  if (state.boundsLocked) {
    arr = arr.filter(d => state.boundsLocked.contains([d.lat, d.lng]));
  }

  const k = state.sort;
  arr.sort((a, b) => {
    let va, vb;
    if (k === 'area') {
      va = (screenById[b.id] && screenById[b.id].area) || 0;
      vb = (screenById[a.id] && screenById[a.id].area) || 0;
    } else if (k === 'ar') {
      va = norm(getFormatMeta(a.cat, state.lang).ar);
      vb = norm(getFormatMeta(b.cat, state.lang).ar);
    } else {
      va = norm(a[k]);
      vb = norm(b[k]);
    }
    if (va < vb) return -1;
    if (va > vb) return 1;
    return norm(a.n) < norm(b.n) ? -1 : 1;
  });

  return arr;
}

export function getBenchmarkScreens(lang) {
  const candidates = [
    { id: '316ed5e2c1', label: lang === 'de' ? 'Leonberg (38,8 m)' : 'Leonberg (38.8 m)' },
    { id: '02ab194167', label: lang === 'de' ? 'Melbourne (32,0 m)' : 'Melbourne (32.0 m)' },
    { id: '6b6a09665e', label: lang === 'de' ? 'Pooler (30,8 m)' : 'Pooler (30.8 m)' },
    { id: 'ded1d3424d', label: lang === 'de' ? 'Sinsheim (27,0 m)' : 'Sinsheim (27.0 m)' },
    { id: 'a867f14953', label: lang === 'de' ? 'BFI London (26,0 m)' : 'BFI London (26.0 m)' },
    { id: 'd8f36d31ad', label: lang === 'de' ? 'Karlsruhe (22,3 m)' : 'Karlsruhe (22.3 m)' },
  ];
  return candidates.filter(c => dataById[c.id]);
}

/* ---- IndexedDB Local Photos ---- */
let db = null;

export function openPhotoDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('imaxPhotos', 1);
    req.onupgradeneeded = e => {
      e.target.result
        .createObjectStore('photos', { keyPath: 'id', autoIncrement: true })
        .createIndex('cinema', 'cinema', { unique: false });
    };
    req.onsuccess = e => {
      db = e.target.result;
      resolve();
    };
    req.onerror = () => reject(req.error);
  });
}

function store(mode) {
  return db.transaction('photos', mode).objectStore('photos');
}

export function addLocalPhoto(cinemaId, blob) {
  return new Promise((resolve, reject) => {
    const r = store('readwrite').add({ cinema: cinemaId, blob, ts: Date.now() });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

export function deleteLocalPhoto(photoId) {
  return new Promise((resolve, reject) => {
    const r = store('readwrite').delete(photoId);
    r.onsuccess = () => resolve();
    r.onerror = () => reject(r.error);
  });
}

export function getLocalPhotos(cinemaId) {
  if (!db) return Promise.resolve([]);
  return new Promise((resolve, reject) => {
    const out = [];
    const r = store('readonly').index('cinema').openCursor(IDBKeyRange.only(cinemaId));
    r.onsuccess = e => {
      const cur = e.target.result;
      if (cur) {
        out.push({ id: cur.value.id, blob: cur.value.blob });
        cur.continue();
      } else {
        resolve(out);
      }
    };
    r.onerror = () => reject(r.error);
  });
}

export function countAllLocalPhotos() {
  if (!db) return Promise.resolve({});
  return new Promise((resolve, reject) => {
    const counts = {};
    const r = store('readonly').openCursor();
    r.onsuccess = e => {
      const cur = e.target.result;
      if (cur) {
        counts[cur.value.cinema] = (counts[cur.value.cinema] || 0) + 1;
        cur.continue();
      } else {
        resolve(counts);
      }
    };
    r.onerror = () => reject(r.error);
  });
}
