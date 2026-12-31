/* ==========================================================================
   Cinema Atlas — Tabbed Inspector Panel
   Tabs: Overview | Halls (with per-hall screen SVGs) | Photos (in-app Lightbox!) | Edit
   ========================================================================== */

import { state, emit, toggleFavorite, toggleCompareQueue, persistOverrides } from './state.js';
import {
  dataById, screenById, saveOverride, getLocalPhotos, addLocalPhoto,
  deleteLocalPhoto, countAllLocalPhotos,
} from './data.js';
import {
  familyColorVar, formatPriority, getFormatDesc, getFormatMeta,
  trCo, trReg, fmtNum, t,
} from './i18n.js';
import { cssVar, esc, parseHallDims, safeUrl, showToast } from './utils.js';
import { detailScreenSvg, hallScreenSvg, hallCompareDetailSvg } from './screens.js';
import { openLightbox } from './lightbox.js';
import { updatePickBanner, invalidateMap } from './map.js';

let objectUrls = [];
let onOpenCompareCb = null;

function revokeUrls() {
  for (const u of objectUrls) URL.revokeObjectURL(u);
  objectUrls = [];
}

export function setInspectorCallbacks({ onOpenCompare }) {
  onOpenCompareCb = onOpenCompare;
}

export function openInspector(id, tab = 'overview') {
  const d = dataById[id];
  if (!d) return;
  state.selectedId = id;
  state.inspectorTab = tab;
  state.pickMode = false;
  updatePickBanner();

  const el = document.getElementById('inspector');
  if (!el) return;
  el.classList.add('open');
  el.setAttribute('aria-hidden', 'false');
  el.removeAttribute('inert');
  document.body.classList.add('inspector-open');
  renderInspector();
  emit('selection');
}

export function closeInspector() {
  state.selectedId = null;
  state.pickMode = false;
  updatePickBanner();
  revokeUrls();
  const el = document.getElementById('inspector');
  if (!el) return;
  el.classList.remove('open');
  el.setAttribute('aria-hidden', 'true');
  el.setAttribute('inert', '');
  document.body.classList.remove('inspector-open');
  emit('selection');
}

export function applyPickedCoords(lat, lng) {
  const laEl = document.getElementById('edLat');
  const lnEl = document.getElementById('edLng');
  if (laEl) laEl.value = lat;
  if (lnEl) lnEl.value = lng;
  const hint = document.getElementById('edPickHint');
  if (hint) {
    hint.textContent = t(state.lang, `Location set: ${lat}, ${lng}`, `Standort gesetzt: ${lat}, ${lng}`);
  }
  const el = document.getElementById('inspector');
  if (el && state.selectedId) {
    el.classList.add('open');
    el.setAttribute('aria-hidden', 'false');
    el.removeAttribute('inert');
  }
  showToast(t(state.lang, 'Coordinates updated from map', 'Koordinaten von der Karte übernommen'));
}

export function renderInspector() {
  const el = document.getElementById('inspector');
  const d = state.selectedId ? dataById[state.selectedId] : null;
  if (!el || !d) return;

  const s = screenById[d.id];
  const isFav = state.favorites.has(d.id);
  const isCmp = state.compareQueue.includes(d.id);
  const nHalls = d.halls ? d.halls.length : 0;
  const nPhotos = (d.rcePhotos ? d.rcePhotos.length : 0) + (state.photoCounts[d.id] || 0);
  const fm = getFormatMeta(d.cat, state.lang);
  const tab = state.inspectorTab;

  el.innerHTML = `
    <div class="insp-head">
      <div class="insp-head-top">
        <div style="min-width:0">
          <div class="insp-kicker">
            <span>${d.formats.length > 1 ? `${d.formats.length} ${t(state.lang, 'formats', 'Formate')}` : esc(fm.label)}</span>
            ${d.film ? `<span>· 15/70mm</span>` : ''}
            ${d._edited ? `<span>· ${t(state.lang, 'local draft', 'lokal geändert')}</span>` : d._approved ? `<span>· ${t(state.lang, 'verified edit', 'korrigiert')}</span>` : ''}
          </div>
          <h2 class="insp-title">${esc(d.n)}</h2>
          <div class="insp-loc">${esc(d.ci)}${d.st ? ', ' + esc(d.st) : ''} · ${esc(trCo(d.co, state.lang))} · ${esc(trReg(d.reg, state.lang))}</div>
        </div>
        <button class="insp-close" id="inspClose" type="button" aria-label="${t(state.lang, 'Close details', 'Details schließen')}">&times;</button>
      </div>

      <div class="insp-quick-actions">
        ${s && s.hasDims ? `<button class="btn btn-sm${isCmp ? ' btn-primary' : ''}" id="inspCmpBtn" type="button">${isCmp ? t(state.lang, 'In compare ✓', 'Im Vergleich ✓') : t(state.lang, 'Compare', 'Vergleichen')}</button>` : ''}
        <button class="btn btn-sm${isFav ? ' btn-primary' : ''}" id="inspFavBtn" type="button">${isFav ? t(state.lang, 'Saved', 'Gemerkt') : t(state.lang, 'Save', 'Merken')}</button>
        ${safeUrl(d.url) ? `<a class="btn btn-sm" href="${esc(safeUrl(d.url))}" target="_blank" rel="noopener">${t(state.lang, 'Website ↗', 'Website ↗')}</a>` : ''}
      </div>

      <div class="insp-tabs" role="tablist">
        <button class="insp-tab${tab === 'overview' ? ' active' : ''}" data-tab="overview" role="tab" type="button">${t(state.lang, 'Overview', 'Übersicht')}</button>
        ${nHalls ? `<button class="insp-tab${tab === 'halls' ? ' active' : ''}" data-tab="halls" role="tab" type="button">${t(state.lang, 'Auditoriums', 'Säle')} <span class="ct">${nHalls}</span></button>` : ''}
        <button class="insp-tab${tab === 'photos' ? ' active' : ''}" data-tab="photos" role="tab" type="button">${t(state.lang, 'Photos', 'Fotos')} ${nPhotos ? `<span class="ct">${nPhotos}</span>` : ''}</button>
        <button class="insp-tab${tab === 'edit' ? ' active' : ''}" data-tab="edit" role="tab" type="button">${t(state.lang, 'Edit', 'Bearbeiten')}</button>
      </div>
    </div>
    <div class="insp-body" id="inspBody"></div>
  `;

  el.querySelector('#inspClose').onclick = closeInspector;
  el.querySelector('#inspFavBtn').onclick = () => {
    toggleFavorite(d.id);
    renderInspector();
  };
  const cmpBtn = el.querySelector('#inspCmpBtn');
  if (cmpBtn) {
    cmpBtn.onclick = () => {
      toggleCompareQueue(d.id);
      renderInspector();
    };
  }
  el.querySelectorAll('[data-tab]').forEach(btn => {
    btn.onclick = () => {
      state.inspectorTab = btn.dataset.tab;
      renderInspector();
    };
  });

  const body = el.querySelector('#inspBody');
  if (tab === 'overview') renderOverviewTab(body, d, s);
  else if (tab === 'halls') renderHallsTab(body, d);
  else if (tab === 'photos') renderPhotosTab(body, d);
  else if (tab === 'edit') renderEditTab(body, d);
}

function renderOverviewTab(body, d, s) {
  const desc = getFormatDesc(d.cat, state.lang);
  const seenFmt = new Set();
  const fmtRows = d.formats
    .slice()
    .sort((a, b) => formatPriority(a.cat) - formatPriority(b.cat))
    .filter(ff => {
      const sig = `${ff.cat}|${ff.src || ''}|${ff.w || ''}|${ff.h || ''}|${ff.note || ''}`;
      if (seenFmt.has(sig)) return false;
      seenFmt.add(sig);
      return true;
    })
    .map(ff => {
      const m = getFormatMeta(ff.cat, state.lang);
      const col = cssVar(familyColorVar(ff.cat));
      const detail = [
        ff.ar || '',
        ff.w && ff.h ? `${fmtNum(ff.w, state.lang)}×${fmtNum(ff.h, state.lang)} m` : ff.cat === 'dome' && ff.w ? `Ø ${fmtNum(ff.w, state.lang)} m` : '',
        ff.dp || '',
        ff.fp && ff.fp !== 'No' ? ff.fp : '',
        ff.note || '',
      ].filter(Boolean).join(' · ');
      const su = safeUrl(ff.srcurl);
      const srcHtml = su
        ? `<a href="${esc(su)}" target="_blank" rel="noopener">${esc(ff.src || 'Source')} ↗</a>`
        : esc(ff.src || '—');
      return `<tr>
        <th><i class="cmp-swatch" style="background:${col};border-radius:50%;width:8px;height:8px"></i>${esc(m.label)}${detail ? `<div class="muted" style="font-size:11px;font-weight:400;margin-top:2px">${esc(detail)}</div>` : ''}</th>
        <td>${srcHtml}</td>
      </tr>`;
    })
    .join('');

  body.innerHTML = `
    ${s && s.hasDims ? `
      <div class="insp-section">
        <div class="screen-stage">
          ${detailScreenSvg(s, state.lang)}
          <div class="screen-stage-cap">
            <span>${s.area ? fmtNum(s.area, state.lang) + ' m²' : ''}${s.diag ? ' · ' + fmtNum(s.diag, state.lang) + ' m diag.' : ''}</span>
            <button class="btn btn-sm" id="ovOpenCompare" type="button">${t(state.lang, 'Open full compare', 'Großvergleich öffnen')}</button>
          </div>
        </div>
      </div>` : desc ? `<div class="insp-section"><div class="screen-stage" style="font-size:13px;line-height:1.55;color:var(--text-2)">${esc(desc)}</div></div>` : ''}

    <div class="insp-section">
      <h3 class="insp-section-title">${t(state.lang, 'Formats & sources', 'Formate & Quellen')}</h3>
      <table class="kv-table">${fmtRows}</table>
    </div>

    <div class="insp-section">
      <h3 class="insp-section-title">${t(state.lang, 'Details', 'Details')}</h3>
      <table class="kv-table">
        <tr><th>${t(state.lang, 'Commercial films', 'Kommerzielle Filme')}</th><td>${d.com ? t(state.lang, 'Yes', 'Ja') : t(state.lang, 'No', 'Nein')}</td></tr>
        <tr><th>${t(state.lang, 'Coordinates', 'Koordinaten')}</th><td>${d.lat.toFixed(4)}, ${d.lng.toFixed(4)}${d.exact === false ? ' (~)' : ''}</td></tr>
        ${d.hallSeats ? `<tr><th>${t(state.lang, 'Total seats', 'Sitzplätze gesamt')}</th><td>${d.hallSeats}</td></tr>` : ''}
      </table>
    </div>

    ${safeUrl(d.rce) || safeUrl(d.pdf) ? `
      <div class="insp-section">
        <h3 class="insp-section-title">${t(state.lang, 'Events & rental', 'Event & Vermietung')}</h3>
        <div style="display:flex;flex-direction:column;gap:8px">
          ${safeUrl(d.pdf) ? `<button class="btn" id="ovPdfBtn" type="button">${t(state.lang, 'View event data sheet (PDF) here', 'Event-Datenblatt (PDF) hier ansehen')}</button>` : ''}
          ${safeUrl(d.rce) ? `<a class="btn" href="${esc(safeUrl(d.rce))}" target="_blank" rel="noopener">${t(state.lang, 'red-carpet-event.de ↗', 'red-carpet-event.de ↗')}</a>` : ''}
        </div>
        <div id="ovPdfSlot"></div>
      </div>` : ''}
  `;

  const ovCmp = body.querySelector('#ovOpenCompare');
  if (ovCmp && onOpenCompareCb) {
    ovCmp.onclick = () => onOpenCompareCb(d.id);
  }
  const pdfBtn = body.querySelector('#ovPdfBtn');
  if (pdfBtn) {
    pdfBtn.onclick = () => {
      const slot = body.querySelector('#ovPdfSlot');
      const frame = document.createElement('iframe');
      frame.src = safeUrl(d.pdf);
      frame.title = t(state.lang, 'Event data sheet', 'Event-Datenblatt');
      frame.style.cssText = 'width:100%;height:480px;border:1px solid var(--border);border-radius:6px;margin-top:10px;background:#fff';
      slot.innerHTML = '';
      slot.appendChild(frame);
      pdfBtn.style.display = 'none';
    };
  }
}

function renderHallsTab(body, d) {
  const halls = d.halls || [];
  const parsedList = halls.map(h => parseHallDims(h.screen));
  const refW = Math.max(...parsedList.filter(Boolean).map(p => p.w), 1);
  const refH = Math.max(...parsedList.filter(Boolean).map(p => p.h), 1);

  // Find largest hall to draw as dashed ghost outline in expanded view
  let largest = null;
  let largestArea = 0;
  halls.forEach((h, i) => {
    const p = parsedList[i];
    if (!p) return;
    const a = p.isDome ? (Math.PI * (p.w / 2) ** 2) / 2 : p.w * p.h;
    if (a > largestArea) {
      largestArea = a;
      largest = { dims: p, label: h.name };
    }
  });

  body.innerHTML = `
    <div class="insp-section">
      <h3 class="insp-section-title">${halls.length} ${t(state.lang, 'auditoriums', 'Säle')}${d.hallSeats ? ` · ${d.hallSeats} ${t(state.lang, 'seats', 'Plätze')}` : ''} · ${t(state.lang, 'true relative scale', 'echter Größenvergleich')}</h3>
      ${halls.map((h, i) => {
        const isImax = /imax|maxximum/i.test(`${h.name} ${h.feat || ''}`);
        const dims = parsedList[i];
        const info = dims ? {
          cat: dims.isDome ? 'dome' : (isImax ? 'gtxt190' : 'cinema'),
          w: dims.w,
          h: dims.isDome ? null : dims.h,
          effectiveW: dims.w,
          effectiveH: dims.h,
          isDome: dims.isDome,
          hasDims: true,
        } : null;
        const area = dims ? (dims.isDome ? (Math.PI * (dims.w / 2) ** 2) / 2 : dims.w * dims.h) : null;
        const diag = dims && !dims.isDome ? Math.sqrt(dims.w ** 2 + dims.h ** 2) : null;
        return `<div class="hall-item${isImax ? ' imax' : ''}${dims ? ' expandable' : ''}" data-hall-idx="${i}">
          <div class="hall-card${isImax ? ' imax' : ''}" ${dims ? `role="button" tabindex="0" aria-expanded="false"` : ''}>
            <div>
              <div class="hall-name">${esc(h.name)}</div>
              <div class="hall-meta">${h.seats ? `${h.seats} ${t(state.lang, 'seats', 'Plätze')}` : ''}${h.screen ? ` · ${esc(h.screen)}` : h.feat ? ` · ${esc(h.feat)}` : ''}</div>
              ${dims ? `<div class="hall-expand-hint">${t(state.lang, 'Click for 1.80 m scale', 'Klicken für 1,80 m Maßstab')}</div>` : ''}
            </div>
            ${dims ? hallScreenSvg(dims, isImax, refW, refH) : ''}
          </div>
          ${info ? `<div class="hall-detail" hidden>
            <div class="screen-stage">
              ${hallCompareDetailSvg(info, largest ? largest.dims : null, largest ? esc(largest.label) : '', state.lang)}
              <div class="screen-stage-cap">
                <span>${area ? fmtNum(area, state.lang) + ' m²' : ''}${diag ? ' · ' + fmtNum(diag, state.lang) + ' m diag.' : ''}</span>
                <span>${largest ? `${t(state.lang, 'Figure = 1.80 m · dashed = ', 'Figur = 1,80 m · gestrichelt = ')}${esc(largest.label)}` : t(state.lang, 'Figure = 1.80 m', 'Figur = 1,80 m')}</span>
              </div>
            </div>
          </div>` : ''}
        </div>`;
      }).join('')}
      <p class="form-hint">${t(state.lang, 'Individual hall screen sizes come from event data sheets (including frame/masking).', 'Einzelne Saal-Leinwandmaße stammen aus Event-Datenblättern (inkl. Rahmen/Maskierung).')}</p>
    </div>
  `;

  body.querySelectorAll('.hall-item.expandable .hall-card').forEach(card => {
    const toggle = () => {
      const item = card.closest('.hall-item');
      const detail = item.querySelector('.hall-detail');
      if (!detail) return;
      const open = detail.hidden;
      detail.hidden = !open;
      item.classList.toggle('open', open);
      card.setAttribute('aria-expanded', String(open));
    };
    card.addEventListener('click', toggle);
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggle();
      }
    });
  });
}

async function renderPhotosTab(body, d) {
  revokeUrls();
  const rcePhotos = d.rcePhotos || [];
  let local = [];
  try {
    local = await getLocalPhotos(d.id);
  } catch {}

  const allLightboxItems = [];
  const rceStart = allLightboxItems.length;
  for (const p of rcePhotos) {
    const full = safeUrl(p.url);
    allLightboxItems.push({
      url: full,
      title: d.n,
      caption: p.caption || '',
      source: 'red-carpet-event.de',
      externalUrl: full,
    });
  }

  const localStart = allLightboxItems.length;
  const localWithUrls = local.map(p => {
    const url = URL.createObjectURL(p.blob);
    objectUrls.push(url);
    allLightboxItems.push({
      url,
      title: d.n,
      caption: t(state.lang, 'Your local photo', 'Eigenes Foto (lokal)'),
      source: 'IndexedDB',
      externalUrl: '',
    });
    return { ...p, url };
  });

  body.innerHTML = `
    ${rcePhotos.length ? `
      <div class="insp-section">
        <h3 class="insp-section-title">${t(state.lang, 'Location photos', 'Fotos (red-carpet-event.de)')} · ${rcePhotos.length}</h3>
        <div class="photo-grid">
          ${rcePhotos.map((p, i) => `
            <div class="photo-tile" data-lb="${rceStart + i}">
              <img src="${esc(safeUrl(p.thumb) || safeUrl(p.url))}" loading="lazy" alt="${esc(p.caption || d.n)}">
              ${p.caption ? `<div class="cap">${esc(p.caption)}</div>` : ''}
            </div>`).join('')}
        </div>
      </div>` : ''}

    <div class="insp-section">
      <h3 class="insp-section-title">${t(state.lang, 'Your own photos', 'Eigene Fotos')} · ${localWithUrls.length}</h3>
      ${localWithUrls.length ? `
        <div class="photo-grid">
          ${localWithUrls.map((p, i) => `
            <div class="photo-tile" data-lb="${localStart + i}">
              <img src="${p.url}" alt="${esc(d.n)}">
              <button class="del" data-del="${p.id}" type="button" aria-label="${t(state.lang, 'Delete photo', 'Foto löschen')}">&times;</button>
            </div>`).join('')}
        </div>` : `<p class="form-hint" style="margin-bottom:10px">${t(state.lang, 'No local photos yet. Stored only in your browser.', 'Noch keine eigenen Fotos. Speicherung erfolgt lokal im Browser.')}</p>`}
      <label class="btn btn-primary" style="margin-top:12px;cursor:pointer">
        ${t(state.lang, '+ Add photo(s)', '+ Foto(s) hinzufügen')}
        <input type="file" id="inspPhotoInput" accept="image/*" multiple hidden>
      </label>
    </div>
  `;

  body.querySelectorAll('[data-lb]').forEach(tile => {
    tile.addEventListener('click', ev => {
      if (ev.target.closest('[data-del]')) return;
      openLightbox(allLightboxItems, Number(tile.dataset.lb));
    });
  });

  body.querySelectorAll('[data-del]').forEach(btn => {
    btn.addEventListener('click', async ev => {
      ev.stopPropagation();
      await deleteLocalPhoto(Number(btn.dataset.del));
      state.photoCounts = await countAllLocalPhotos();
      renderPhotosTab(body, d);
      emit('data');
    });
  });

  const fileInput = body.querySelector('#inspPhotoInput');
  if (fileInput) {
    fileInput.addEventListener('change', async e => {
      for (const f of [...e.target.files]) {
        try {
          await addLocalPhoto(d.id, f);
        } catch (err) {
          showToast('Error: ' + err);
        }
      }
      state.photoCounts = await countAllLocalPhotos();
      renderPhotosTab(body, d);
      emit('data');
    });
  }
}

function renderEditTab(body, d) {
  body.innerHTML = `
    <div class="insp-section">
      <h3 class="insp-section-title">${t(state.lang, 'Suggest a change', 'Änderung vorschlagen')}</h3>
      <p class="form-hint" style="margin-bottom:12px">${t(state.lang, 'Sent to review via GitHub Issue. Until approved, your preview stays local.', 'Wird zur Prüfung als GitHub Issue übermittelt. Bis zur Freigabe siehst nur du die Vorschau.')}</p>
      <div class="field"><label>Name</label><input id="edName" value="${esc(d.n)}"></div>
      <div class="field-row">
        <div class="field"><label>${t(state.lang, 'City', 'Stadt')}</label><input id="edCity" value="${esc(d.ci)}"></div>
        <div class="field"><label>${t(state.lang, 'Country', 'Land')}</label><input id="edCountry" value="${esc(d.co)}"></div>
      </div>
      <div class="field"><label>Website (URL)</label><input id="edUrl" value="${esc(d.url || '')}" placeholder="https://…"></div>
      <div class="field"><label>${t(state.lang, 'Note', 'Hinweis')}</label><input id="edNote" value="${esc(d.note || '')}"></div>
      <div class="field-row">
        <div class="field"><label>Lat</label><input id="edLat" value="${d.lat}"></div>
        <div class="field"><label>Lng</label><input id="edLng" value="${d.lng}"></div>
      </div>
      <button class="btn" id="edPickBtn" type="button" style="width:100%;margin-bottom:6px">${t(state.lang, 'Pick location on map', 'Standort auf Karte anklicken')}</button>
      <p class="form-hint" id="edPickHint" style="margin-bottom:12px"></p>
      <div style="display:flex;gap:8px">
        <button class="btn btn-primary" id="edSaveBtn" type="button" style="flex:1">${t(state.lang, 'Submit suggestion', 'Vorschlag senden')}</button>
      </div>
      <p class="form-hint" id="edStatus"></p>
      <div style="display:flex;gap:8px;margin-top:16px">
        <button class="btn btn-sm" id="edResetBtn" type="button">${t(state.lang, 'Reset local edit', 'Lokal zurücksetzen')}</button>
        <button class="btn btn-sm btn-danger" id="edHideBtn" type="button">${t(state.lang, 'Hide locally', 'Lokal ausblenden')}</button>
      </div>
    </div>
  `;

  body.querySelector('#edPickBtn').onclick = () => {
    state.pickMode = true;
    updatePickBanner();
    if (window.innerWidth <= 820) {
      const el = document.getElementById('inspector');
      if (el) el.classList.remove('open');
      invalidateMap();
    }
    showToast(t(state.lang, 'Click anywhere on the map to set coordinates', 'Klicke auf die Karte, um Koordinaten zu setzen'));
  };

  body.querySelector('#edSaveBtn').onclick = async () => {
    const val = id => body.querySelector('#' + id).value.trim();
    const rawUrl = val('edUrl');
    const url = rawUrl ? safeUrl(rawUrl) : '';
    if (rawUrl && !url) {
      body.querySelector('#edStatus').textContent = t(state.lang, 'Please enter a valid http(s) URL.', 'Bitte eine gültige http(s)-URL eingeben.');
      return;
    }
    const patch = {
      n: val('edName'),
      ci: val('edCity'),
      co: val('edCountry'),
      url,
      note: val('edNote'),
      lat: parseFloat(val('edLat')),
      lng: parseFloat(val('edLng')),
    };
    const status = body.querySelector('#edStatus');
    const btn = body.querySelector('#edSaveBtn');
    if (!window.CINEMA_WORKER_BASE) {
      saveOverride(d, patch);
      emit('data');
      renderInspector();
      showToast(t(state.lang, 'Saved locally (no worker configured)', 'Lokal gespeichert (kein Worker aktiv)'));
      return;
    }
    btn.disabled = true;
    status.textContent = t(state.lang, 'Sending…', 'Wird gesendet…');
    try {
      const original = { n: d.n, ci: d.ci, co: d.co, url: d.url || '', note: d.note || '', lat: d.lat, lng: d.lng };
      const res = await fetch(window.CINEMA_WORKER_BASE.replace(/\/$/, '') + '/suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: d.id, cinema: d.n, city: d.ci, original, patch }),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      saveOverride(d, patch);
      emit('data');
      renderInspector();
      showToast(t(state.lang, 'Suggestion submitted!', 'Vorschlag eingereicht!'));
    } catch (err) {
      status.textContent = t(state.lang, 'Failed: ', 'Fehler: ') + err.message;
      btn.disabled = false;
    }
  };

  body.querySelector('#edResetBtn').onclick = () => {
    delete state.overrides[d.id];
    persistOverrides();
    location.reload();
  };

  body.querySelector('#edHideBtn').onclick = () => {
    state.overrides[d.id] = { _delete: true };
    persistOverrides();
    closeInspector();
    emit('data');
    showToast(t(state.lang, 'Cinema hidden locally', 'Kino lokal ausgeblendet'));
  };
}
