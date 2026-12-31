/* ==========================================================================
   Cinema Atlas — Main Application Entry
   ========================================================================== */

import { state, onStateChange, emit, toggleFavorite, toggleCompareQueue } from './state.js';
import {
  ALL_DATA, initRawData, loadSharedCorrections, getFilteredVenues,
  countChipMatches, openPhotoDB, countAllLocalPhotos, dataById,
} from './data.js';
import { getScopeChips, trCo, trReg, t } from './i18n.js';
import { cssVar, debounce, esc, showToast } from './utils.js';
import {
  initMap, drawMarkers, highlightMarker, flyToVenue, fitVenues,
  applyTileLayer, setNearMarker, invalidateMap, lockToCurrentBounds,
  clearBoundsLock, updateSearchAreaBtn, MAP_STYLES, setMapStyle, getCurrentStyleId,
} from './map.js';
import { renderList } from './list.js';
import { renderScreensGallery, renderFavoritesView } from './gallery.js';
import {
  openInspector, closeInspector, renderInspector,
  applyPickedCoords, setInspectorCallbacks,
} from './inspector.js';
import {
  renderCompareDock, openCompareModal, closeCompareModal,
  setCompareCallbacks, checkCompareUrlParam,
} from './compare.js';
import { initPalette, openPalette } from './palette.js';

let currentFiltered = [];

/* ---- Theme & Language ---- */
function applyTheme(theme) {
  state.theme = theme === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = state.theme;
  localStorage.setItem('imaxTheme', state.theme);
  applyTileLayer();
  renderFilterChips();
  renderList(currentFiltered, ALL_DATA.length);
  drawMarkers(currentFiltered);
  if (state.view === 'screens') renderScreensGallery(document.getElementById('screensView'), viewCallbacks());
  if (state.view === 'favorites') renderFavoritesView(document.getElementById('favoritesView'), viewCallbacks());
  if (state.selectedId) renderInspector();
  updateStaticText();
}

function toggleTheme() {
  applyTheme(state.theme === 'dark' ? 'light' : 'dark');
}

function toggleLang() {
  state.lang = state.lang === 'de' ? 'en' : 'de';
  document.documentElement.lang = state.lang;
  localStorage.setItem('lang', state.lang);
  updateStaticText();
  renderFilterChips();
  renderActivePills();
  renderList(currentFiltered, ALL_DATA.length);
  drawMarkers(currentFiltered);
  renderCompareDock();
  if (state.view === 'screens') renderScreensGallery(document.getElementById('screensView'), viewCallbacks());
  if (state.view === 'favorites') renderFavoritesView(document.getElementById('favoritesView'), viewCallbacks());
  if (state.selectedId) renderInspector();
  updateSearchAreaBtn();
}

function updateStaticText() {
  const lang = state.lang;
  const set = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };
  const setAttr = (id, attr, val) => {
    const el = document.getElementById(id);
    if (el) el.setAttribute(attr, val);
  };

  setAttr('qInput', 'placeholder', t(lang, 'Search cinema, city or country…', 'Suche: Kino, Stadt, Land…'));
  set('modeImax', 'IMAX');
  set('modePremium', 'Premium');
  set('modeAll', t(lang, 'All cinemas', 'Alle Kinos'));
  set('filterBtnLbl', t(lang, 'Filter', 'Filter'));
  set('railLangLbl', lang.toUpperCase());

  const setTip = (id, val) => {
    const el = document.getElementById(id);
    if (el) {
      el.setAttribute('title', val);
      el.setAttribute('aria-label', val);
    }
  };
  setTip('navDiscover', t(lang, 'Map & List', 'Karte & Liste'));
  setTip('navScreens', t(lang, 'Screen Gallery', 'Leinwand-Galerie'));
  setTip('navCompare', t(lang, 'Compare screens', 'Leinwände vergleichen'));
  setTip('navFavorites', t(lang, 'Watchlist', 'Merkliste'));
  setTip('railReport', t(lang, 'Report error', 'Fehler melden'));
  setTip('railExport', t(lang, 'Export local edits', 'Änderungen exportieren'));
  setTip('railTheme', t(lang, 'Toggle theme', 'Design wechseln'));
  setTip('railLang', t(lang, 'Switch language', 'Sprache wechseln'));
  setTip('railGuide', t(lang, 'Guide', 'Anleitung'));
  setAttr('sortSelect', 'aria-label', t(lang, 'Sort results', 'Sortierung'));
  setAttr('qClear', 'aria-label', t(lang, 'Clear search', 'Suche leeren'));
  setAttr('cmdTrigger', 'title', t(lang, 'Open command palette', 'Befehlspalette öffnen'));

  set('legImaxLg', '70mm');
  set('legImaxStd', '1.90');
  set('legPremium', 'Dolby');
  set('legCinema', t(lang, 'Cinema', 'Kino'));

  const sortEl = document.getElementById('sortSelect');
  if (sortEl) {
    sortEl.options[0].textContent = t(lang, 'Area (largest)', 'Fläche (größte)');
    sortEl.options[1].textContent = t(lang, 'Country', 'Land');
    sortEl.options[2].textContent = 'Name';
    sortEl.options[3].textContent = t(lang, 'City', 'Stadt');
    sortEl.options[4].textContent = t(lang, 'Aspect ratio', 'Format');
  }
}

/* ---- View Switching ---- */
function viewCallbacks() {
  return {
    onOpenCinema: id => openCinema(id),
    onOpenCompare: (a, b) => openCompareModal(a, b),
  };
}

function setView(view) {
  state.view = view;
  const discover = document.getElementById('discoverView');
  const screens = document.getElementById('screensView');
  const favs = document.getElementById('favoritesView');

  discover.classList.toggle('hidden', view !== 'discover');
  screens.classList.toggle('active', view === 'screens');
  favs.classList.toggle('active', view === 'favorites');

  document.getElementById('navDiscover').classList.toggle('active', view === 'discover');
  document.getElementById('navScreens').classList.toggle('active', view === 'screens');
  document.getElementById('navFavorites').classList.toggle('active', view === 'favorites');

  if (view === 'discover') {
    invalidateMap();
    updateSearchAreaBtn();
  } else if (view === 'screens') {
    renderScreensGallery(screens, viewCallbacks());
  } else if (view === 'favorites') {
    renderFavoritesView(favs, viewCallbacks());
  }
}

function openCinema(id) {
  const d = dataById[id];
  if (!d) return;
  if (state.view === 'discover') flyToVenue(d, 7);
  openInspector(id, 'overview');
  if (state.view === 'discover') drawMarkers(currentFiltered);
}

/* ---- Scopes & Chips ---- */
function setScope(scope, resetChips = true) {
  state.scope = scope;
  document.querySelectorAll('[data-scope]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.scope === scope);
  });
  if (resetChips) {
    state.activeChips.clear();
    getScopeChips(state.scope, state.detailOn, state.lang).forEach(c => state.activeChips.add(c.key));
  }
  renderFilterChips();
  refreshDiscover();
}

function renderFilterChips() {
  const strip = document.getElementById('chipStrip');
  if (!strip) return;
  const chips = getScopeChips(state.scope, state.detailOn, state.lang);
  strip.innerHTML = chips
    .map(c => {
      const on = state.activeChips.has(c.key);
      const col = cssVar(c.colorVar);
      return `<button class="chip${on ? ' on' : ' off'}" data-chip="${esc(c.key)}" type="button" aria-pressed="${on}">
        <i class="dot" style="background:${col}"></i>
        <span>${esc(c.label)}</span>
        <span class="ct">${countChipMatches(c)}</span>
      </button>`;
    })
    .join('');

  strip.querySelectorAll('[data-chip]').forEach(btn => {
    btn.onclick = () => {
      const k = btn.dataset.chip;
      if (state.activeChips.has(k)) state.activeChips.delete(k);
      else state.activeChips.add(k);
      renderFilterChips();
      refreshDiscover();
    };
  });
}

function renderActivePills() {
  const wrap = document.getElementById('activePills');
  const filterBtn = document.getElementById('filterBtn');
  if (!wrap) return;

  const pills = [];
  if (state.region) pills.push({ label: trReg(state.region, state.lang), clear: () => { state.region = ''; state.country = ''; } });
  if (state.country) pills.push({ label: trCo(state.country, state.lang), clear: () => { state.country = ''; } });
  if (state.film70) pills.push({ label: '15/70mm', clear: () => { state.film70 = false; } });
  if (state.commercial) pills.push({ label: t(state.lang, 'Commercial', 'Kommerziell'), clear: () => { state.commercial = false; } });
  if (state.minWidth > 0) pills.push({ label: `≥ ${state.minWidth} m`, clear: () => { state.minWidth = 0; } });
  if (state.boundsLocked) pills.push({ label: t(state.lang, 'Map area', 'Kartenbereich'), clear: () => clearBoundsLock() });

  if (filterBtn) filterBtn.classList.toggle('has-filters', pills.length > 0);

  wrap.innerHTML = pills
    .map((p, i) => `<button class="active-pill" data-pill="${i}" type="button">${esc(p.label)} ×</button>`)
    .join('');

  wrap.querySelectorAll('[data-pill]').forEach(btn => {
    btn.onclick = () => {
      pills[Number(btn.dataset.pill)].clear();
      refreshDiscover();
    };
  });
}

function refreshDiscover() {
  currentFiltered = getFilteredVenues();
  renderActivePills();
  renderList(currentFiltered, ALL_DATA.length);
  drawMarkers(currentFiltered);
  updateRailBadges();
}

function updateRailBadges() {
  const cmpBadge = document.getElementById('cmpBadge');
  const favBadge = document.getElementById('favBadge');
  if (cmpBadge) {
    const n = state.compareQueue.length;
    cmpBadge.dataset.count = String(n);
    cmpBadge.textContent = n > 0 ? String(n) : '';
  }
  if (favBadge) {
    const n = state.favorites.size;
    favBadge.dataset.count = String(n);
    favBadge.textContent = n > 0 ? String(n) : '';
  }
}

/* ---- Nearby Search (Geocoding) ---- */
async function searchNearest(raw) {
  const q = (raw || '').trim();
  if (!q || state.nearBusy) return;
  state.nearBusy = true;
  state.nearError = '';
  renderList([], ALL_DATA.length);
  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?count=1&language=${state.lang}&format=json&name=${encodeURIComponent(q)}`;
    const r = await fetch(url);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    if (!j.results || !j.results.length) {
      state.nearAnchor = null;
      state.nearError = q;
      state.nearBusy = false;
      refreshDiscover();
      return;
    }
    const g = j.results[0];
    state.nearAnchor = {
      lat: g.latitude,
      lng: g.longitude,
      label: [g.name, g.admin1, g.country].filter(Boolean).join(', '),
    };
    state.nearBusy = false;
    clearBoundsLock();
    setNearMarker(state.nearAnchor);
    refreshDiscover();
  } catch {
    state.nearAnchor = null;
    state.nearError = q;
    state.nearBusy = false;
    refreshDiscover();
  }
}

function clearNear() {
  state.nearAnchor = null;
  state.nearError = '';
  setNearMarker(null);
  refreshDiscover();
}

/* ---- Filter Drawer Modal ---- */
function openFilterDrawer() {
  const lang = state.lang;
  const modal = document.getElementById('filterModal');
  const body = document.getElementById('filterBody');
  document.getElementById('filterTitle').textContent = t(lang, 'Advanced filters', 'Erweiterte Filter');
  document.getElementById('filterApplyBtn').textContent = t(lang, 'Apply', 'Übernehmen');
  document.getElementById('filterResetBtn').textContent = t(lang, 'Reset all', 'Zurücksetzen');

  const regions = [...new Set(ALL_DATA.map(d => d.reg))].sort((a, b) => a.localeCompare(b, lang));
  const countryCounts = {};
  ALL_DATA.filter(d => !state.region || d.reg === state.region).forEach(d => {
    countryCounts[d.co] = (countryCounts[d.co] || 0) + 1;
  });
  const countries = Object.keys(countryCounts).sort((a, b) => trCo(a, lang).localeCompare(trCo(b, lang), lang));

  body.innerHTML = `
    <div class="field-row">
      <div class="field">
        <label for="fRegion">${t(lang, 'Region', 'Region')}</label>
        <select id="fRegion">
          <option value="">${t(lang, 'All regions', 'Alle Regionen')}</option>
          ${regions.map(r => `<option value="${esc(r)}"${state.region === r ? ' selected' : ''}>${esc(trReg(r, lang))}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label for="fCountry">${t(lang, 'Country', 'Land')}</label>
        <select id="fCountry">
          <option value="">${t(lang, 'All countries', 'Alle Länder')}</option>
          ${countries.map(c => `<option value="${esc(c)}"${state.country === c ? ' selected' : ''}>${esc(trCo(c, lang))} (${countryCounts[c]})</option>`).join('')}
        </select>
      </div>
    </div>

    <div class="field">
      <label for="fMinWidth">${t(lang, 'Minimum screen width', 'Mindest-Leinwandbreite')}</label>
      <div class="range-wrap">
        <input type="range" id="fMinWidth" min="0" max="35" step="1" value="${state.minWidth}">
        <span class="range-val" id="fMinWidthVal">${state.minWidth > 0 ? `≥ ${state.minWidth} m` : t(lang, 'Any', 'Egal')}</span>
      </div>
    </div>

    <div class="field">
      <label>${t(lang, 'Options', 'Optionen')}</label>
      <label class="check-row"><input type="checkbox" id="f70"${state.film70 ? ' checked' : ''}> ${t(lang, 'Only IMAX 70 mm film (15/70, 1.43:1)', 'Nur echte IMAX-70-mm-Projektion (15/70)')}</label>
      <label class="check-row"><input type="checkbox" id="fCom"${state.commercial ? ' checked' : ''}> ${t(lang, 'Only commercial cinemas', 'Nur kommerzielle Kinos')}</label>
      <label class="check-row"><input type="checkbox" id="fDetail"${state.detailOn ? ' checked' : ''}> ${t(lang, 'Break down IMAX 1.90 tech (GT/CoLa/Xenon)', 'IMAX-1.90-Technik aufschlüsseln (GT/CoLa/Xenon)')}</label>
    </div>

    <div style="display:flex;gap:8px;margin-top:8px">
      <button class="btn btn-sm" id="fAllChips" type="button">${t(lang, 'All formats ON', 'Alle Formate AN')}</button>
      <button class="btn btn-sm" id="fNoChips" type="button">${t(lang, 'All formats OFF', 'Alle Formate AUS')}</button>
    </div>
  `;

  body.querySelector('#fMinWidth').oninput = e => {
    const v = Number(e.target.value);
    body.querySelector('#fMinWidthVal').textContent = v > 0 ? `≥ ${v} m` : t(lang, 'Any', 'Egal');
  };
  body.querySelector('#fRegion').onchange = e => {
    state.region = e.target.value;
    state.country = '';
    openFilterDrawer();
  };
  body.querySelector('#fAllChips').onclick = () => {
    getScopeChips(state.scope, state.detailOn, state.lang).forEach(c => state.activeChips.add(c.key));
    renderFilterChips();
    refreshDiscover();
  };
  body.querySelector('#fNoChips').onclick = () => {
    state.activeChips.clear();
    renderFilterChips();
    refreshDiscover();
  };

  document.getElementById('filterApplyBtn').onclick = () => {
    state.region = body.querySelector('#fRegion').value;
    state.country = body.querySelector('#fCountry').value;
    state.minWidth = Number(body.querySelector('#fMinWidth').value);
    state.film70 = body.querySelector('#f70').checked;
    state.commercial = body.querySelector('#fCom').checked;
    const detailChanged = state.detailOn !== body.querySelector('#fDetail').checked;
    state.detailOn = body.querySelector('#fDetail').checked;
    if (detailChanged) {
      state.activeChips.clear();
      getScopeChips(state.scope, state.detailOn, state.lang).forEach(c => state.activeChips.add(c.key));
    }
    closeFilterDrawer();
    renderFilterChips();
    refreshDiscover();
    if (state.region || state.country) fitVenues(currentFiltered);
  };

  document.getElementById('filterResetBtn').onclick = () => {
    resetAllFilters();
    closeFilterDrawer();
  };

  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
}

function closeFilterDrawer() {
  const modal = document.getElementById('filterModal');
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
}

function resetAllFilters() {
  state.region = '';
  state.country = '';
  state.film70 = false;
  state.commercial = false;
  state.minWidth = 0;
  state.query = '';
  clearBoundsLock();
  clearNear();
  const qEl = document.getElementById('qInput');
  if (qEl) qEl.value = '';
  document.getElementById('qClear')?.classList.remove('visible');
  getScopeChips(state.scope, state.detailOn, state.lang).forEach(c => state.activeChips.add(c.key));
  renderFilterChips();
  refreshDiscover();
}

/* ---- Report Modal ---- */
function openReportModal() {
  const lang = state.lang;
  const modal = document.getElementById('reportModal');
  document.getElementById('reportTitle').textContent = t(lang, 'Report a cinema', 'Kino melden');
  const body = document.getElementById('reportBody');
  const cur = state.selectedId ? dataById[state.selectedId] : null;

  body.innerHTML = `
    <p class="form-hint" style="margin-bottom:12px">${t(lang, 'Missing cinema or wrong info? Every report is checked manually.', 'Fehlt ein Kino oder stimmt eine Info nicht? Jede Meldung wird von Hand geprüft.')}</p>
    <div class="field-row">
      <div class="field"><label>${t(lang, 'Cinema name', 'Kino-Name')}</label><input id="repName" value="${cur ? esc(cur.n) : ''}"></div>
      <div class="field"><label>${t(lang, 'City', 'Stadt')}</label><input id="repCity" value="${cur ? esc(cur.ci) : ''}"></div>
    </div>
    <div class="field"><label>${t(lang, 'Category', 'Art der Meldung')}</label>
      <select id="repKind">
        <option value="fehlt">${t(lang, 'Cinema is missing', 'Kino fehlt komplett')}</option>
        <option value="standort">${t(lang, 'Location is wrong', 'Standort ist falsch')}</option>
        <option value="format">${t(lang, 'Format/screen size wrong', 'Format/Leinwandmaß falsch')}</option>
        <option value="sonstiges">${t(lang, 'Other', 'Sonstiges')}</option>
      </select>
    </div>
    <div class="field"><label>${t(lang, 'Description', 'Beschreibung')}</label><textarea id="repMsg" placeholder="${t(lang, 'Address, screen size, format…', 'Adresse, Leinwandmaß, Format…')}"></textarea></div>
    <div class="field"><label>${t(lang, 'Contact (optional)', 'Kontakt (optional)')}</label><input id="repContact" placeholder="E-Mail"></div>
    <input type="text" id="repHp" autocomplete="off" tabindex="-1" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px">
    <p class="form-hint" id="repStatus"></p>
  `;

  document.getElementById('reportSendBtn').textContent = t(lang, 'Send report', 'Meldung senden');
  document.getElementById('reportSendBtn').disabled = false;
  document.getElementById('reportSendBtn').onclick = async () => {
    const val = id => body.querySelector('#' + id).value.trim();
    const payload = {
      cinema: val('repName'),
      city: val('repCity'),
      kind: body.querySelector('#repKind').value,
      message: val('repMsg'),
      contact: val('repContact'),
      website: val('repHp'),
    };
    const status = body.querySelector('#repStatus');
    if (!payload.message) {
      status.textContent = t(lang, 'Please enter a short description.', 'Bitte kurz beschreiben, worum es geht.');
      return;
    }
    if (!window.CINEMA_WORKER_BASE) {
      status.textContent = t(lang, 'Worker URL missing in config.js.', 'Worker-URL fehlt in config.js.');
      return;
    }
    const btn = document.getElementById('reportSendBtn');
    btn.disabled = true;
    status.textContent = t(lang, 'Sending…', 'Wird gesendet…');
    try {
      const res = await fetch(window.CINEMA_WORKER_BASE.replace(/\/$/, '') + '/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      closeReportModal();
      showToast(t(lang, 'Report submitted — thank you!', 'Meldung übermittelt — danke!'));
    } catch (e) {
      status.textContent = t(lang, 'Failed: ', 'Fehler: ') + e.message;
      btn.disabled = false;
    }
  };

  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
}

function closeReportModal() {
  const modal = document.getElementById('reportModal');
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
}

function exportEdits() {
  const keys = Object.keys(state.overrides);
  if (!keys.length) {
    showToast(t(state.lang, 'No local edits yet — edit a cinema first.', 'Noch keine eigenen Änderungen vorhanden.'));
    return;
  }
  const blob = new Blob([JSON.stringify(state.overrides, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'corrections.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  showToast(t(state.lang, `Exported ${keys.length} edits`, `${keys.length} Änderungen exportiert`));
}

/* ---- Desktop Resizer & Mobile Bottom Sheet ---- */
function initPanelResizers() {
  const side = document.getElementById('sideList');
  const resizer = document.getElementById('resizer');
  const handle = document.getElementById('mobileSheetHandle');

  // Desktop horizontal drag
  if (resizer && side) {
    const saved = parseInt(localStorage.getItem('listpaneWidth'), 10);
    if (saved >= 310 && saved <= 580) side.style.width = saved + 'px';
    let dragging = false;
    resizer.addEventListener('pointerdown', e => {
      if (window.innerWidth <= 820) return;
      dragging = true;
      resizer.classList.add('dragging');
      resizer.setPointerCapture(e.pointerId);
      document.body.style.userSelect = 'none';
    });
    resizer.addEventListener('pointermove', e => {
      if (!dragging) return;
      const w = Math.max(310, Math.min(580, Math.round(e.clientX - 56)));
      side.style.width = w + 'px';
    });
    const stop = () => {
      if (!dragging) return;
      dragging = false;
      resizer.classList.remove('dragging');
      document.body.style.userSelect = '';
      localStorage.setItem('listpaneWidth', parseInt(side.style.width, 10));
      invalidateMap();
    };
    resizer.addEventListener('pointerup', stop);
    resizer.addEventListener('pointercancel', stop);
  }

  // Mobile vertical sheet drag
  if (handle && side) {
    let dragging = false, startY = 0, startH = 0;
    const stageH = () => document.getElementById('stage').clientHeight || window.innerHeight;
    handle.addEventListener('pointerdown', e => {
      dragging = true;
      startY = e.clientY;
      startH = side.getBoundingClientRect().height;
      side.classList.add('dragging');
      handle.setPointerCapture(e.pointerId);
    });
    handle.addEventListener('pointermove', e => {
      if (!dragging) return;
      const h = Math.max(112, Math.min(stageH() * 0.92, startH + (startY - e.clientY)));
      side.style.setProperty('--sheet-h', `${h}px`);
    });
    const end = () => {
      if (!dragging) return;
      dragging = false;
      side.classList.remove('dragging');
      const cur = side.getBoundingClientRect().height;
      const H = stageH();
      const snaps = [0.22 * H, 0.46 * H, 0.88 * H];
      const target = snaps.reduce((a, b) => (Math.abs(b - cur) < Math.abs(a - cur) ? b : a));
      side.style.setProperty('--sheet-h', `${Math.round(target)}px`);
    };
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  }
}

/* ---- Wire Events & Boot ---- */
function bindEvents() {
  // Activity Rail
  document.getElementById('navDiscover').onclick = () => setView('discover');
  document.getElementById('navScreens').onclick = () => setView('screens');
  document.getElementById('navFavorites').onclick = () => setView('favorites');
  document.getElementById('navCompare').onclick = () => openCompareModal();
  document.getElementById('railReport').onclick = openReportModal;
  document.getElementById('railExport').onclick = exportEdits;
  document.getElementById('railTheme').onclick = toggleTheme;
  document.getElementById('railLang').onclick = toggleLang;
  document.getElementById('cmdTrigger').onclick = openPalette;

  // Scope switch
  document.querySelectorAll('[data-scope]').forEach(btn => {
    btn.onclick = () => setScope(btn.dataset.scope);
  });

  // Search
  const qEl = document.getElementById('qInput');
  const qClear = document.getElementById('qClear');
  const runSearch = debounce(() => refreshDiscover(), 90);
  qEl.addEventListener('input', () => {
    state.query = qEl.value;
    qClear.classList.toggle('visible', qEl.value.length > 0);
    if (state.nearAnchor || state.nearError) clearNear();
    else runSearch();
  });
  qEl.addEventListener('keydown', e => {
    if (e.key === 'Enter' && qEl.value.trim()) {
      e.preventDefault();
      searchNearest(qEl.value);
    }
  });
  qClear.onclick = () => {
    qEl.value = '';
    state.query = '';
    qClear.classList.remove('visible');
    clearNear();
    qEl.focus();
  };

  // Sort
  document.getElementById('sortSelect').onchange = e => {
    state.sort = e.target.value;
    refreshDiscover();
  };

  // Filter modal
  document.getElementById('filterBtn').onclick = openFilterDrawer;
  document.getElementById('filterClose').onclick = closeFilterDrawer;
  document.getElementById('filterBackdrop').onclick = closeFilterDrawer;

  // Report modal
  document.getElementById('reportClose').onclick = closeReportModal;
  document.getElementById('reportBackdrop').onclick = closeReportModal;
  document.getElementById('reportCancelBtn').onclick = closeReportModal;

  // Map style switcher menu
  initMapStyleSwitcher();

  // Map "Search this area"
  document.getElementById('searchAreaBtn').onclick = lockToCurrentBounds;

  // List card delegation
  const rows = document.getElementById('rowsWrap');
  rows.addEventListener('click', e => {
    const act = e.target.closest('[data-act]');
    if (act) {
      e.stopPropagation();
      const action = act.dataset.act;
      if (action === 'fav') toggleFavorite(act.dataset.id);
      else if (action === 'cmp') toggleCompareQueue(act.dataset.id);
      else if (action === 'clearNear') clearNear();
      else if (action === 'searchNear') searchNearest(state.query);
      else if (action === 'resetFilters') resetAllFilters();
      return;
    }
    const card = e.target.closest('.cinema-card');
    if (card) openCinema(card.dataset.id);
  });
  rows.addEventListener('mouseover', e => {
    const card = e.target.closest('.cinema-card');
    if (card) highlightMarker(card.dataset.id, true);
  });
  rows.addEventListener('mouseout', e => {
    const card = e.target.closest('.cinema-card');
    if (card) highlightMarker(card.dataset.id, false);
  });

  // Global Escape handler
  window.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (document.getElementById('lightbox').classList.contains('open')) return;
    if (document.getElementById('palette').classList.contains('open')) return;
    if (document.getElementById('compareModal').classList.contains('open')) closeCompareModal();
    else if (document.getElementById('filterModal').classList.contains('open')) closeFilterDrawer();
    else if (document.getElementById('reportModal').classList.contains('open')) closeReportModal();
    else if (state.selectedId) closeInspector();
  });

  // React to state updates
  onStateChange(topic => {
    updateRailBadges();
    renderCompareDock();
    if (topic === 'favorites' || topic === 'compare' || topic === 'data' || topic === 'filter') {
      refreshDiscover();
      if (state.view === 'screens') renderScreensGallery(document.getElementById('screensView'), viewCallbacks());
      if (state.view === 'favorites') renderFavoritesView(document.getElementById('favoritesView'), viewCallbacks());
    }
    if (topic === 'selection') {
      renderList(currentFiltered, ALL_DATA.length);
      drawMarkers(currentFiltered);
    }
  });
}

function initMapStyleSwitcher() {
  const btn = document.getElementById('mapStyleBtn');
  const menu = document.getElementById('mapStyleMenu');
  if (!btn || !menu) return;

  const groupLabels = {
    dark: () => t(state.lang, 'Dark', 'Dunkel'),
    light: () => t(state.lang, 'Light', 'Hell'),
    special: () => t(state.lang, 'Special', 'Spezial'),
  };

  function renderMenu() {
    const cur = getCurrentStyleId();
    const groups = ['dark', 'light', 'special'];
    menu.innerHTML = groups
      .map(g => {
        const items = MAP_STYLES.filter(s => s.group === g);
        return `<div class="ms-group">${esc(groupLabels[g]())}</div>` +
          items.map(s => `<button class="ms-item${s.id === cur ? ' active' : ''}" data-mstyle="${s.id}" type="button">
            <span>${esc(s.label)}</span>
            <small>${esc(s.sub)}</small>
          </button>`).join('');
      })
      .join('');

    menu.querySelectorAll('[data-mstyle]').forEach(el => {
      el.onclick = () => {
        setMapStyle(el.dataset.mstyle, true);
        renderMenu();
        menu.hidden = true;
        btn.setAttribute('aria-expanded', 'false');
      };
    });
  }

  btn.onclick = e => {
    e.stopPropagation();
    const willOpen = menu.hidden;
    if (willOpen) renderMenu();
    menu.hidden = !willOpen;
    btn.setAttribute('aria-expanded', String(willOpen));
  };
  document.addEventListener('click', e => {
    if (!menu.hidden && !e.target.closest('.map-style-ctrl')) {
      menu.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
    }
  });
}

async function boot() {
  document.documentElement.dataset.theme = state.theme;
  document.documentElement.lang = state.lang;

  initRawData();
  await loadSharedCorrections();

  setInspectorCallbacks({ onOpenCompare: id => openCompareModal(id, null) });
  setCompareCallbacks({ onOpenDetail: id => openCinema(id) });

  initMap({
    onSelect: id => openCinema(id),
    onPickCoords: (lat, lng) => applyPickedCoords(lat, lng),
  });

  initPalette({
    setView,
    openCinema,
    openCompare: () => openCompareModal(),
    toggleTheme,
    toggleLang,
    openReport: openReportModal,
    exportEdits,
  });

  initPanelResizers();
  bindEvents();
  updateStaticText();
  setScope(state.scope, true);
  renderCompareDock();
  updateRailBadges();

  openPhotoDB()
    .then(async () => {
      state.photoCounts = await countAllLocalPhotos();
      renderList(currentFiltered, ALL_DATA.length);
    })
    .catch(() => {});

  checkCompareUrlParam();
}

boot();
