/* ==========================================================================
   Cinema Atlas — Result List & Cards with Mini Screen Silhouettes
   ========================================================================== */

import { state } from './state.js';
import { screenById } from './data.js';
import { familyColorVar, getFormatMeta, trCo, fmtNum, t } from './i18n.js';
import { cssVar, esc, fmtDist, highlightTerms, norm } from './utils.js';
import { miniScreenSvg } from './screens.js';

const STAR_SVG = `<svg viewBox="0 0 24 24"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>`;
const CMP_SVG = `<svg viewBox="0 0 24 24"><path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>`;

function cardHtml(d, terms, nearMode, grouped) {
  const s = screenById[d.id];
  const isFav = state.favorites.has(d.id);
  const isCmp = state.compareQueue.includes(d.id);
  const isSelected = state.selectedId === d.id;
  const nPhotos = state.photoCounts[d.id] || 0;
  const rcePhotos = d.rcePhotos ? d.rcePhotos.length : 0;
  const totalPhotos = nPhotos + rcePhotos;

  const badges = d.cats
    .slice(0, 3)
    .map(c => {
      const m = getFormatMeta(c, state.lang);
      const col = cssVar(familyColorVar(c));
      return `<span class="badge"><i class="dot" style="background:${col}"></i>${esc(m.short)}</span>`;
    })
    .join('');

  const extraCount = d.cats.length > 3 ? `<span class="badge">+${d.cats.length - 3}</span>` : '';
  const loc = grouped
    ? (d.st ? esc(d.st) : '')
    : `${highlightTerms(d.ci, terms)}${d.st ? ', ' + esc(d.st) : ''} · ${highlightTerms(trCo(d.co, state.lang), terms)}`;

  const miniDim = s && s.hasDims
    ? (s.isDome ? `Ø ${fmtNum(s.w, state.lang)} m` : `${fmtNum(s.w, state.lang)}×${fmtNum(s.h, state.lang)} m`)
    : '';

  const screenHtml = s && s.hasDims
    ? `<div class="mini-screen">${miniScreenSvg(s)}<span class="mini-screen-dim">${esc(miniDim)}</span></div>`
    : '';

  return `<article class="cinema-card${isSelected ? ' selected' : ''}" data-id="${esc(d.id)}" role="button" tabindex="0">
    <div class="cc-main">
      <div class="cc-name">${highlightTerms(d.n, terms)}${d._edited ? ' <span title="Lokal bearbeitet" style="color:var(--text-3);font-size:11px">[edited]</span>' : ''}</div>
      ${loc ? `<div class="cc-loc">${loc}</div>` : ''}
      <div class="cc-badges">
        ${nearMode && d._dist != null ? `<span class="badge badge-dist">≈ ${fmtDist(d._dist)}</span>` : ''}
        ${d.film ? `<span class="badge badge-accent">15/70mm</span>` : ''}
        ${badges}${extraCount}
        ${totalPhotos ? `<span class="badge">${totalPhotos} ${t(state.lang, 'img', 'Foto')}</span>` : ''}
      </div>
    </div>
    <div class="cc-right">
      ${screenHtml}
      <div class="cc-actions">
        ${s && s.hasDims ? `<button class="icon-act${isCmp ? ' active' : ''}" data-act="cmp" data-id="${esc(d.id)}" title="${t(state.lang, 'Add to compare', 'Zum Vergleich hinzufügen')}" aria-pressed="${isCmp}">${CMP_SVG}</button>` : ''}
        <button class="icon-act${isFav ? ' active filled' : ''}" data-act="fav" data-id="${esc(d.id)}" title="${t(state.lang, 'Save to watchlist', 'Zur Merkliste')}" aria-pressed="${isFav}">${STAR_SVG}</button>
      </div>
    </div>
  </article>`;
}

export function renderList(venues, totalCount) {
  const wrap = document.getElementById('rowsWrap');
  const countEl = document.getElementById('panelCount');
  const metaCountEl = document.getElementById('listMetaCount');
  if (!wrap) return;

  const terms = norm(state.query).split(/\s+/).filter(Boolean);
  const near = Boolean(state.nearAnchor);

  if (countEl) countEl.textContent = `${venues.length} / ${totalCount}`;
  if (metaCountEl) {
    if (state.nearBusy) {
      metaCountEl.textContent = t(state.lang, 'Searching location…', 'Suche Ort…');
    } else if (near) {
      metaCountEl.textContent = t(state.lang, `${venues.length} nearby`, `${venues.length} in der Nähe`);
    } else if (state.boundsLocked) {
      metaCountEl.textContent = t(state.lang, `${venues.length} in area`, `${venues.length} im Bereich`);
    } else {
      metaCountEl.textContent = t(state.lang, `${venues.length} results`, `${venues.length} Treffer`);
    }
  }

  if (near) {
    const groups = new Map();
    for (const d of venues) {
      const k = `${d.ci}|${d.co}`;
      if (!groups.has(k)) groups.set(k, { ci: d.ci, co: d.co, dist: d._dist, items: [] });
      const g = groups.get(k);
      g.items.push(d);
      if (d._dist < g.dist) g.dist = d._dist;
    }
    const banner = `<div class="near-banner">
      <span>${t(state.lang, 'Around', 'Um')} <strong>${esc(state.nearAnchor.label)}</strong></span>
      <button class="btn btn-sm" data-act="clearNear">${t(state.lang, 'Reset', 'Zurücksetzen')}</button>
    </div>`;
    const body = [...groups.values()]
      .sort((a, b) => a.dist - b.dist)
      .map(g => {
        const head = `<div class="city-head"><strong>${esc(g.ci)}</strong><span>${esc(trCo(g.co, state.lang))} · ≈ ${fmtDist(g.dist)} · ${g.items.length}</span></div>`;
        return head + g.items.map(d => cardHtml(d, terms, true, true)).join('');
      })
      .join('');
    wrap.innerHTML = banner + body;
    return;
  }

  if (!venues.length) {
    if (state.nearError) {
      wrap.innerHTML = `<div class="empty-state">
        <div>${t(state.lang, `Location “${esc(state.nearError)}” not found.`, `Ort „${esc(state.nearError)}“ wurde nicht gefunden.`)}</div>
        <button class="btn btn-sm" data-act="clearNear">${t(state.lang, 'Reset', 'Zurücksetzen')}</button>
      </div>`;
      return;
    }
    if (state.query.trim()) {
      wrap.innerHTML = `<div class="empty-state">
        <div>${t(state.lang, 'No direct matches.', 'Keine direkten Treffer.')}</div>
        <button class="btn btn-primary btn-sm" data-act="searchNear">${t(state.lang, 'Search cinemas near this place', 'Kinos in der Nähe dieses Orts suchen')}</button>
      </div>`;
      return;
    }
    wrap.innerHTML = `<div class="empty-state">
      <div>${t(state.lang, 'No cinemas match the current filters.', 'Keine Kinos mit den aktuellen Filtern.')}</div>
      <button class="btn btn-sm" data-act="resetFilters">${t(state.lang, 'Reset filters', 'Filter zurücksetzen')}</button>
    </div>`;
    return;
  }

  wrap.innerHTML = venues.map(d => cardHtml(d, terms, false, false)).join('');
}
