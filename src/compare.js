/* ==========================================================================
   Cinema Atlas — Compare Dock + Full Comparison Modal
   Easy one-click queuing from any card, floating dock, working .active toggles,
   consistent locale formatting, and shareable ?compare=a,b URL.
   ========================================================================== */

import { state, removeFromCompareQueue, clearCompareQueue, emit } from './state.js';
import { ALL_DATA, dataById, screenById, getBenchmarkScreens } from './data.js';
import { getFormatMeta, trCo, fmtNum, t } from './i18n.js';
import { esc, showToast } from './utils.js';
import { compareSvg } from './screens.js';

let onOpenDetailCb = null;
let bound = false;

export function setCompareCallbacks({ onOpenDetail }) {
  onOpenDetailCb = onOpenDetail;
}

export function renderCompareDock() {
  const dock = document.getElementById('compareDock');
  if (!dock) return;

  const q = state.compareQueue.filter(id => dataById[id] && screenById[id]?.hasDims);
  if (!q.length) {
    dock.classList.remove('visible');
    dock.setAttribute('aria-hidden', 'true');
    return;
  }

  const slotHtml = (id, colorVar) => {
    if (!id) {
      return `<div class="dock-slot empty"><span class="label">${t(state.lang, '+ Pick 2nd screen', '+ 2. Leinwand wählen')}</span></div>`;
    }
    const d = dataById[id];
    return `<div class="dock-slot">
      <i class="dot" style="background:var(${colorVar})"></i>
      <span class="label" title="${esc(d.n)}">${esc(d.n)}</span>
      <button type="button" data-dock-rm="${esc(id)}" aria-label="Remove">&times;</button>
    </div>`;
  };

  dock.innerHTML = `
    <div class="dock-slots">
      ${slotHtml(q[0], '--cmp-a')}
      <span class="dock-vs">vs</span>
      ${slotHtml(q[1], '--cmp-b')}
    </div>
    <button class="btn btn-primary btn-sm" id="dockOpenBtn" type="button">${t(state.lang, 'Compare', 'Vergleichen')}</button>
    <button class="btn btn-ghost btn-sm" id="dockClearBtn" type="button" aria-label="${t(state.lang, 'Clear compare', 'Vergleich leeren')}">&times;</button>
  `;

  dock.classList.add('visible');
  dock.setAttribute('aria-hidden', 'false');

  dock.querySelectorAll('[data-dock-rm]').forEach(btn => {
    btn.onclick = () => removeFromCompareQueue(btn.dataset.dockRm);
  });
  dock.querySelector('#dockOpenBtn').onclick = () => openCompareModal(q[0], q[1] || null);
  dock.querySelector('#dockClearBtn').onclick = () => clearCompareQueue();
}

function populateSelects() {
  const selA = document.getElementById('cmpSelA');
  const selB = document.getElementById('cmpSelB');
  if (!selA || !selB) return;

  const list = ALL_DATA.map(d => screenById[d.id]).filter(s => s && s.hasDims);
  const de = list.filter(s => s.co === 'Deutschland').sort((a, b) => (b.area || 0) - (a.area || 0));
  const topWorld = list.filter(s => s.co !== 'Deutschland').sort((a, b) => (b.area || 0) - (a.area || 0)).slice(0, 50);
  const restWorld = list
    .filter(s => s.co !== 'Deutschland' && !topWorld.some(w => w.id === s.id))
    .sort((a, b) => a.n.localeCompare(b.n));

  const group = (label, arr) =>
    arr.length
      ? `<optgroup label="${esc(label)}">${arr
          .map(s => {
            const dim = s.isDome ? `Ø ${fmtNum(s.w, state.lang)} m` : `${fmtNum(s.w, state.lang)}×${fmtNum(s.h, state.lang)} m`;
            return `<option value="${s.id}">${esc(s.ci)}: ${esc(s.n)} (${dim}${s.area ? ` · ${fmtNum(s.area, state.lang, 0)} m²` : ''})</option>`;
          })
          .join('')}</optgroup>`
      : '';

  const html =
    group(t(state.lang, 'Germany', 'Deutschland'), de) +
    group(t(state.lang, 'World (Top 50)', 'Weltweit (Top 50)'), topWorld) +
    group(t(state.lang, 'World (Other)', 'Weltweit (Weitere)'), restWorld);

  selA.innerHTML = html;
  selB.innerHTML = html;
  if (state.compareA) selA.value = state.compareA;
  if (state.compareB) selB.value = state.compareB;
}

function updateCompareContent() {
  const sA = screenById[state.compareA];
  const sB = screenById[state.compareB];
  if (!sA || !sB) return;

  const lang = state.lang;
  const svgWrap = document.getElementById('cmpSvgWrap');
  if (svgWrap) svgWrap.innerHTML = compareSvg(sA, sB, state.compareMode, lang);

  const dimStr = s => (s.isDome ? `Ø ${fmtNum(s.w, lang)} m` : `${fmtNum(s.w, lang)} × ${fmtNum(s.h, lang)} m`);
  const legA = document.getElementById('cmpLegA');
  const legB = document.getElementById('cmpLegB');
  if (legA) legA.textContent = `${sA.n} (${dimStr(sA)})`;
  if (legB) legB.textContent = `${sB.n} (${dimStr(sB)})`;

  const btnOv = document.getElementById('cmpModeOverlay');
  const btnSide = document.getElementById('cmpModeSide');
  if (btnOv) btnOv.classList.toggle('active', state.compareMode === 'overlay');
  if (btnSide) btnSide.classList.toggle('active', state.compareMode === 'side');

  const specs = document.getElementById('cmpSpecs');
  if (specs) {
    let diffArea = '—', diffClass = '';
    if (sA.area && sB.area) {
      const d = sA.area - sB.area;
      const pct = Math.round((d / sB.area) * 100);
      const sign = d > 0 ? '+' : '';
      diffArea = `${sign}${pct}% (${sign}${fmtNum(d, lang)} m²)`;
      diffClass = d > 0 ? 'diff-pos' : d < 0 ? 'diff-neg' : '';
    }
    const diffW = sA.w && sB.w ? `${sA.w > sB.w ? '+' : ''}${fmtNum(sA.w - sB.w, lang)} m` : '—';
    const diffD = sA.diag && sB.diag ? `${sA.diag > sB.diag ? '+' : ''}${fmtNum(sA.diag - sB.diag, lang)} m` : '—';

    specs.innerHTML = `<table class="cmp-table">
      <thead>
        <tr>
          <th>${t(lang, 'Metric', 'Metrik')}</th>
          <th><i class="cmp-swatch" style="background:var(--cmp-a)"></i><a href="#" data-cmp-open="${esc(sA.id)}">${esc(sA.n)}</a></th>
          <th><i class="cmp-swatch" style="background:var(--cmp-b)"></i><a href="#" data-cmp-open="${esc(sB.id)}">${esc(sB.n)}</a></th>
          <th>${t(lang, 'Delta', 'Diff.')}</th>
        </tr>
      </thead>
      <tbody>
        <tr><th>${t(lang, 'Area', 'Fläche')}</th><td><strong>${sA.area ? fmtNum(sA.area, lang) + ' m²' : '—'}</strong></td><td><strong>${sB.area ? fmtNum(sB.area, lang) + ' m²' : '—'}</strong></td><td class="${diffClass}">${diffArea}</td></tr>
        <tr><th>${t(lang, 'Dimensions', 'Maße')}</th><td>${dimStr(sA)}</td><td>${dimStr(sB)}</td><td>${diffW}</td></tr>
        <tr><th>${t(lang, 'Diagonal', 'Diagonale')}</th><td>${sA.diag ? `${fmtNum(sA.diag, lang)} m (${sA.diagInch}″)` : '—'}</td><td>${sB.diag ? `${fmtNum(sB.diag, lang)} m (${sB.diagInch}″)` : '—'}</td><td>${diffD}</td></tr>
        <tr><th>${t(lang, 'Aspect ratio', 'Format')}</th><td>${esc(sA.ar || (sA.isDome ? 'Dome' : '—'))}</td><td>${esc(sB.ar || (sB.isDome ? 'Dome' : '—'))}</td><td>—</td></tr>
        <tr><th>${t(lang, 'Tech', 'Technik')}</th><td>${esc([getFormatMeta(sA.cat, lang).short, sA.dp].filter(Boolean).join(' · '))}</td><td>${esc([getFormatMeta(sB.cat, lang).short, sB.dp].filter(Boolean).join(' · '))}</td><td>—</td></tr>
        <tr><th>${t(lang, 'Location', 'Ort')}</th><td>${esc(sA.ci)}, ${esc(trCo(sA.co, lang))}</td><td>${esc(sB.ci)}, ${esc(trCo(sB.co, lang))}</td><td>—</td></tr>
      </tbody>
    </table>`;

    specs.querySelectorAll('[data-cmp-open]').forEach(a => {
      a.onclick = e => {
        e.preventDefault();
        closeCompareModal();
        if (onOpenDetailCb) onOpenDetailCb(a.dataset.cmpOpen);
      };
    });
  }

  // Shareable URL sync
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('compare', `${state.compareA},${state.compareB}`);
    history.replaceState(null, '', url);
  } catch {}
}

function bindModalEvents() {
  if (bound) return;
  bound = true;

  document.getElementById('cmpClose').onclick = closeCompareModal;
  document.getElementById('cmpCloseFoot').onclick = closeCompareModal;
  document.getElementById('cmpBackdrop').onclick = closeCompareModal;

  document.getElementById('cmpSelA').onchange = e => {
    state.compareA = e.target.value;
    updateCompareContent();
  };
  document.getElementById('cmpSelB').onchange = e => {
    state.compareB = e.target.value;
    updateCompareContent();
  };
  document.getElementById('cmpSwap').onclick = () => {
    [state.compareA, state.compareB] = [state.compareB, state.compareA];
    document.getElementById('cmpSelA').value = state.compareA;
    document.getElementById('cmpSelB').value = state.compareB;
    updateCompareContent();
  };
  document.getElementById('cmpModeOverlay').onclick = () => {
    state.compareMode = 'overlay';
    updateCompareContent();
  };
  document.getElementById('cmpModeSide').onclick = () => {
    state.compareMode = 'side';
    updateCompareContent();
  };
  document.getElementById('cmpShare').onclick = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast(t(state.lang, 'Comparison link copied!', 'Vergleichslink kopiert!'));
    } catch {
      showToast(window.location.href);
    }
  };
}

export function openCompareModal(idA = null, idB = null) {
  bindModalEvents();
  const benchmarks = getBenchmarkScreens(state.lang);
  const defA = benchmarks[0]?.id || ALL_DATA.find(d => screenById[d.id]?.hasDims)?.id;
  const defB = benchmarks[benchmarks.length - 1]?.id || defA;

  state.compareA = (idA && screenById[idA]?.hasDims) ? idA : (state.compareQueue[0] && screenById[state.compareQueue[0]]?.hasDims ? state.compareQueue[0] : defA);
  state.compareB = (idB && screenById[idB]?.hasDims) ? idB : (state.compareQueue[1] && screenById[state.compareQueue[1]]?.hasDims ? state.compareQueue[1] : (state.compareA === defA ? defB : defA));

  // Translate modal chrome
  document.getElementById('cmpModalTitle').textContent = t(state.lang, 'Screen comparison', 'Leinwandvergleich');
  document.getElementById('cmpLblA').textContent = t(state.lang, 'Screen A', 'Leinwand A');
  document.getElementById('cmpLblB').textContent = t(state.lang, 'Screen B', 'Leinwand B');
  document.getElementById('cmpModeOverlay').textContent = t(state.lang, 'Overlay', 'Überlagerung');
  document.getElementById('cmpModeSide').textContent = t(state.lang, 'Side by side', 'Nebeneinander');
  document.getElementById('cmpShare').textContent = t(state.lang, 'Copy link', 'Link kopieren');
  document.getElementById('cmpCloseFoot').textContent = t(state.lang, 'Close', 'Schließen');

  // Benchmark chips
  const presets = document.getElementById('cmpPresets');
  presets.innerHTML = benchmarks
    .map(b => `<button class="btn btn-sm" data-preset="${b.id}" type="button">${esc(b.label)}</button>`)
    .join('');
  presets.querySelectorAll('[data-preset]').forEach(btn => {
    btn.onclick = () => {
      state.compareB = btn.dataset.preset;
      document.getElementById('cmpSelB').value = state.compareB;
      updateCompareContent();
    };
  });

  populateSelects();
  updateCompareContent();

  const modal = document.getElementById('compareModal');
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
}

export function closeCompareModal() {
  const modal = document.getElementById('compareModal');
  if (!modal) return;
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete('compare');
    history.replaceState(null, '', url);
  } catch {}
  emit('compare');
}

export function checkCompareUrlParam() {
  try {
    const p = new URLSearchParams(window.location.search).get('compare');
    if (p) {
      const [a, b] = p.split(',');
      if (a) openCompareModal(a, b || null);
    }
  } catch {}
}
