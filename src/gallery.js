/* ==========================================================================
   Cinema Atlas — Screens Gallery View ("Leinwände")
   Visually browse EVERY measured screen in the database to scale!
   ========================================================================== */

import { state, toggleCompareQueue, toggleFavorite } from './state.js';
import { ALL_DATA, isDeleted, screenById } from './data.js';
import { fmtNum, trCo, t } from './i18n.js';
import { esc, norm } from './utils.js';
import { galleryScreenSvg } from './screens.js';

export function renderScreensGallery(container, { onOpenCinema, onOpenCompare }) {
  if (!container) return;

  const isDe = state.lang === 'de';
  let items = ALL_DATA
    .filter(d => !isDeleted(d))
    .map(d => ({ d, s: screenById[d.id] }))
    .filter(({ s }) => s && s.hasDims);

  if (state.galleryScope === 'de') items = items.filter(({ d }) => d.co === 'Deutschland');
  else if (state.galleryScope === '143') items = items.filter(({ s }) => s.ar.startsWith('1.43'));
  else if (state.galleryScope === '70mm') items = items.filter(({ d }) => d.film);
  else if (state.galleryScope === 'dome') items = items.filter(({ s }) => s.isDome);

  const q = norm(state.galleryQuery).split(/\s+/).filter(Boolean);
  if (q.length) {
    items = items.filter(({ d }) => {
      const hay = norm(`${d.n} ${d.ci} ${d.co}`);
      return q.every(term => hay.includes(term));
    });
  }

  const sortKey = state.gallerySort;
  items.sort((a, b) => {
    if (sortKey === 'w') return (b.s.w || 0) - (a.s.w || 0);
    if (sortKey === 'h') return (b.s.effectiveH || 0) - (a.s.effectiveH || 0);
    if (sortKey === 'ratio') return (b.s.ratio || 0) - (a.s.ratio || 0);
    return (b.s.area || 0) - (a.s.area || 0);
  });

  const maxW = Math.max(...items.map(x => x.s.effectiveW), 39);
  const maxH = Math.max(...items.map(x => x.s.effectiveH), 24);
  const shown = items.slice(0, 120);

  container.innerHTML = `
    <div class="view-header">
      <div class="view-header-top">
        <div>
          <h1 class="view-title">${t(state.lang, 'Screen Atlas', 'Leinwand-Galerie')}</h1>
          <p class="view-sub">${t(state.lang, `${items.length} measured screens — compare proportions visually at a glance`, `${items.length} vermessene Leinwände — Proportionen direkt auf einen Blick vergleichen`)}</p>
        </div>
        <div class="view-controls">
          <div class="search-box" style="width:220px">
            <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
            <input type="search" id="galSearch" value="${esc(state.galleryQuery)}" placeholder="${t(state.lang, 'Filter cinema or city…', 'Kino oder Stadt filtern…')}">
          </div>
          <select class="mini-select" id="galSort" style="height:36px;padding:0 10px;line-height:36px" aria-label="${t(state.lang, 'Sort screens', 'Leinwände sortieren')}">
            <option value="area"${sortKey === 'area' ? ' selected' : ''}>${t(state.lang, 'Sort: Area (m²)', 'Sort: Fläche (m²)')}</option>
            <option value="w"${sortKey === 'w' ? ' selected' : ''}>${t(state.lang, 'Sort: Width (m)', 'Sort: Breite (m)')}</option>
            <option value="h"${sortKey === 'h' ? ' selected' : ''}>${t(state.lang, 'Sort: Height (m)', 'Sort: Höhe (m)')}</option>
            <option value="ratio"${sortKey === 'ratio' ? ' selected' : ''}>${t(state.lang, 'Sort: Aspect ratio', 'Sort: Seitenverhältnis')}</option>
          </select>
          <button class="btn${state.galleryTrueScale ? ' btn-primary' : ''}" id="galScaleBtn" type="button">
            ${state.galleryTrueScale ? t(state.lang, '1:1 Scale ON', '1:1 Maßstab AN') : t(state.lang, '1:1 Scale OFF', '1:1 Maßstab AUS')}
          </button>
        </div>
      </div>
      <div class="filter-strip">
        ${[
          ['all', t(state.lang, 'All measured', 'Alle')],
          ['de', t(state.lang, 'Germany', 'Deutschland')],
          ['143', '1.43:1'],
          ['70mm', 'IMAX 70mm'],
          ['dome', 'Dome'],
        ].map(([k, lbl]) => `<button class="chip${state.galleryScope === k ? ' on' : ''}" data-gscope="${k}" type="button" style="${state.galleryScope === k ? 'border-color:var(--accent);color:var(--accent);background:var(--accent-soft)' : ''}">${lbl}</button>`).join('')}
        <span class="scale-toggle-note" style="margin-left:auto">${t(state.lang, `Figure = ${fmtNum(1.8, state.lang, 2)} m`, `Figur = ${fmtNum(1.8, state.lang, 2)} m`)}</span>
      </div>
    </div>
    <div class="gallery-body">
      ${shown.length ? `<div class="gallery-grid">
        ${shown.map(({ d, s }) => {
          const isCmp = state.compareQueue.includes(d.id);
          const isFav = state.favorites.has(d.id);
          return `<div class="screen-card" data-open="${esc(d.id)}">
            <div class="sc-svg-box">${galleryScreenSvg(s, maxW, maxH, state.galleryTrueScale)}</div>
            <div class="sc-title" title="${esc(d.n)}">${esc(d.n)}</div>
            <div class="sc-loc">${esc(d.ci)}, ${esc(trCo(d.co, state.lang))}${d.film ? ' · <strong style="color:var(--accent)">70mm</strong>' : ''}</div>
            <div class="sc-stats">
              <span><strong>${s.area ? fmtNum(s.area, state.lang, 0) + ' m²' : '—'}</strong></span>
              <span>${esc(s.ar || (s.isDome ? 'Dome' : '—'))}</span>
              <span>${s.diag ? fmtNum(s.diag, state.lang) + ' m Ø' : ''}</span>
            </div>
            <div class="sc-actions">
              <button class="btn btn-sm${isCmp ? ' btn-primary' : ''}" data-gcmp="${esc(d.id)}" type="button">${isCmp ? t(state.lang, 'In compare ✓', 'Im Vergleich ✓') : t(state.lang, '+ Compare', '+ Vergleich')}</button>
              <button class="btn btn-sm" data-gfav="${esc(d.id)}" type="button" title="${isDe ? 'Merkliste' : 'Watchlist'}">${isFav ? '★' : '☆'}</button>
            </div>
          </div>`;
        }).join('')}
      </div>` : `<div class="empty-state">${t(state.lang, 'No screens match this filter.', 'Keine Leinwände für diesen Filter.')}</div>`}
      ${items.length > 120 ? `<p class="form-hint" style="text-align:center;margin-top:18px">${t(state.lang, `Showing top 120 of ${items.length}. Use search to narrow down.`, `Zeige Top 120 von ${items.length}. Nutze die Suche zum Eingrenzen.`)}</p>` : ''}
    </div>
  `;

  const searchEl = container.querySelector('#galSearch');
  if (searchEl) {
    searchEl.addEventListener('input', e => {
      state.galleryQuery = e.target.value;
      const pos = e.target.selectionStart;
      renderScreensGallery(container, { onOpenCinema, onOpenCompare });
      const next = container.querySelector('#galSearch');
      if (next) {
        next.focus();
        next.setSelectionRange(pos, pos);
      }
    });
  }

  const sortEl = container.querySelector('#galSort');
  if (sortEl) {
    sortEl.addEventListener('change', e => {
      state.gallerySort = e.target.value;
      renderScreensGallery(container, { onOpenCinema, onOpenCompare });
    });
  }

  const scaleBtn = container.querySelector('#galScaleBtn');
  if (scaleBtn) {
    scaleBtn.addEventListener('click', () => {
      state.galleryTrueScale = !state.galleryTrueScale;
      renderScreensGallery(container, { onOpenCinema, onOpenCompare });
    });
  }

  container.querySelectorAll('[data-gscope]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.galleryScope = btn.dataset.gscope;
      renderScreensGallery(container, { onOpenCinema, onOpenCompare });
    });
  });

  container.querySelectorAll('[data-gcmp]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      toggleCompareQueue(btn.dataset.gcmp);
      renderScreensGallery(container, { onOpenCinema, onOpenCompare });
    });
  });

  container.querySelectorAll('[data-gfav]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      toggleFavorite(btn.dataset.gfav);
      renderScreensGallery(container, { onOpenCinema, onOpenCompare });
    });
  });

  container.querySelectorAll('[data-open]').forEach(card => {
    card.addEventListener('click', () => {
      if (onOpenCinema) onOpenCinema(card.dataset.open);
    });
  });
}

export function renderFavoritesView(container, { onOpenCinema, onOpenCompare }) {
  if (!container) return;
  const items = [...state.favorites].map(id => ALL_DATA.find(d => d.id === id)).filter(Boolean);

  container.innerHTML = `
    <div class="view-header">
      <div class="view-header-top">
        <div>
          <h1 class="view-title">${t(state.lang, 'Watchlist', 'Merkliste')}</h1>
          <p class="view-sub">${t(state.lang, `${items.length} saved cinemas (stored locally in your browser)`, `${items.length} gespeicherte Kinos (lokal im Browser)`)}</p>
        </div>
      </div>
    </div>
    <div class="gallery-body">
      ${items.length ? `<div class="gallery-grid">
        ${items.map(d => {
          const s = screenById[d.id];
          const isCmp = state.compareQueue.includes(d.id);
          return `<div class="screen-card" data-open="${esc(d.id)}">
            ${s && s.hasDims ? `<div class="sc-svg-box">${galleryScreenSvg(s, 40, 24, false)}</div>` : ''}
            <div class="sc-title">${esc(d.n)}</div>
            <div class="sc-loc">${esc(d.ci)}, ${esc(trCo(d.co, state.lang))}</div>
            <div class="sc-stats">
              <span>${s && s.hasDims ? (s.isDome ? `Ø ${fmtNum(s.w, state.lang)} m` : `${fmtNum(s.w, state.lang)}×${fmtNum(s.h, state.lang)} m`) : t(state.lang, 'No screen size', 'Keine Maße')}</span>
              <span>${s && s.area ? fmtNum(s.area, state.lang, 0) + ' m²' : ''}</span>
            </div>
            <div class="sc-actions">
              ${s && s.hasDims ? `<button class="btn btn-sm${isCmp ? ' btn-primary' : ''}" data-fcmp="${esc(d.id)}" type="button">${isCmp ? '✓' : t(state.lang, '+ Compare', '+ Vergleich')}</button>` : ''}
              <button class="btn btn-sm btn-danger" data-frem="${esc(d.id)}" type="button">${t(state.lang, 'Remove', 'Entfernen')}</button>
            </div>
          </div>`;
        }).join('')}
      </div>` : `<div class="empty-state">
        <div>${t(state.lang, 'No saved cinemas yet. Tap the ★ button on any cinema to keep it here.', 'Noch keine Kinos gemerkt. Klicke bei einem Kino auf ★, um es hier abzulegen.')}</div>
      </div>`}
    </div>
  `;

  container.querySelectorAll('[data-open]').forEach(card => {
    card.addEventListener('click', () => onOpenCinema && onOpenCinema(card.dataset.open));
  });
  container.querySelectorAll('[data-fcmp]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      toggleCompareQueue(btn.dataset.fcmp);
      renderFavoritesView(container, { onOpenCinema, onOpenCompare });
    });
  });
  container.querySelectorAll('[data-frem]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      toggleFavorite(btn.dataset.frem);
      renderFavoritesView(container, { onOpenCinema, onOpenCompare });
    });
  });
}
