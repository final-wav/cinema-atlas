/* ==========================================================================
   Cinema Atlas — Command Palette (Cmd/Ctrl + K)
   Central hub for power users & future extensible features!
   ========================================================================== */

import { state } from './state.js';
import { ALL_DATA, screenById } from './data.js';
import { trCo, fmtNum, t } from './i18n.js';
import { esc, norm } from './utils.js';

let handlers = {};
let activeIndex = 0;
let currentItems = [];
let bound = false;

export function initPalette(cbs) {
  handlers = cbs;
  if (bound) return;
  bound = true;

  const modal = document.getElementById('palette');
  const input = document.getElementById('palInput');
  const backdrop = document.getElementById('palBackdrop');

  backdrop.addEventListener('click', closePalette);
  input.addEventListener('input', () => {
    activeIndex = 0;
    renderResults(input.value);
  });
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      activeIndex = Math.min(activeIndex + 1, Math.max(0, currentItems.length - 1));
      highlightActive();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      activeIndex = Math.max(0, activeIndex - 1);
      highlightActive();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const it = currentItems[activeIndex];
      if (it && it.run) {
        closePalette();
        it.run();
      }
    } else if (e.key === 'Escape') {
      closePalette();
    }
  });

  window.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (modal.classList.contains('open')) closePalette();
      else openPalette();
    }
  });
}

export function openPalette() {
  const modal = document.getElementById('palette');
  const input = document.getElementById('palInput');
  if (!modal || !input) return;
  input.value = '';
  input.placeholder = t(state.lang, 'Search cinemas, cities or actions…', 'Kinos, Städte oder Aktionen suchen…');
  activeIndex = 0;
  renderResults('');
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  setTimeout(() => input.focus(), 20);
}

export function closePalette() {
  const modal = document.getElementById('palette');
  if (!modal) return;
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
}

function buildCommands(query) {
  const lang = state.lang;
  const actions = [
    { group: t(lang, 'Actions', 'Aktionen'), label: t(lang, 'Open Map & List', 'Karte & Liste öffnen'), sub: 'View', run: () => handlers.setView('discover') },
    { group: t(lang, 'Actions', 'Aktionen'), label: t(lang, 'Open Screen Gallery', 'Leinwand-Galerie öffnen'), sub: 'View', run: () => handlers.setView('screens') },
    { group: t(lang, 'Actions', 'Aktionen'), label: t(lang, 'Open Watchlist', 'Merkliste öffnen'), sub: 'View', run: () => handlers.setView('favorites') },
    { group: t(lang, 'Actions', 'Aktionen'), label: t(lang, 'Compare two screens', 'Zwei Leinwände vergleichen'), sub: 'Compare', run: () => handlers.openCompare() },
    { group: t(lang, 'Actions', 'Aktionen'), label: t(lang, 'Toggle Dark / Light theme', 'Dunkel / Hell umschalten'), sub: state.theme, run: () => handlers.toggleTheme() },
    { group: t(lang, 'Actions', 'Aktionen'), label: t(lang, 'Switch language (DE / EN)', 'Sprache wechseln (DE / EN)'), sub: state.lang.toUpperCase(), run: () => handlers.toggleLang() },
    { group: t(lang, 'Actions', 'Aktionen'), label: t(lang, 'Report missing or wrong cinema', 'Kino melden / Fehler melden'), sub: 'Report', run: () => handlers.openReport() },
    { group: t(lang, 'Actions', 'Aktionen'), label: t(lang, 'Export local edits (JSON)', 'Eigene Änderungen exportieren'), sub: 'Export', run: () => handlers.exportEdits() },
  ];

  const q = norm(query);
  const filteredActions = q ? actions.filter(a => norm(a.label + ' ' + a.sub).includes(q)) : actions;

  let cinemaMatches = [];
  if (q) {
    cinemaMatches = ALL_DATA
      .filter(d => norm(`${d.n} ${d.ci} ${d.co}`).includes(q))
      .slice(0, 12)
      .map(d => {
        const s = screenById[d.id];
        const dim = s && s.hasDims ? (s.isDome ? `Ø ${fmtNum(s.w, lang)} m` : `${fmtNum(s.w, lang)}×${fmtNum(s.h, lang)} m`) : trCo(d.co, lang);
        return {
          group: t(lang, 'Cinemas', 'Kinos'),
          label: `${d.n} — ${d.ci}`,
          sub: dim,
          run: () => handlers.openCinema(d.id),
        };
      });
  } else {
    cinemaMatches = ALL_DATA
      .filter(d => screenById[d.id]?.hasDims)
      .sort((a, b) => (screenById[b.id].area || 0) - (screenById[a.id].area || 0))
      .slice(0, 5)
      .map(d => {
        const s = screenById[d.id];
        return {
          group: t(lang, 'Largest screens', 'Größte Leinwände'),
          label: `${d.n} (${d.ci})`,
          sub: s.isDome ? `Ø ${fmtNum(s.w, lang)} m` : `${fmtNum(s.w, lang)}×${fmtNum(s.h, lang)} m`,
          run: () => handlers.openCinema(d.id),
        };
      });
  }

  return [...filteredActions, ...cinemaMatches];
}

function renderResults(query) {
  const list = document.getElementById('palList');
  if (!list) return;
  currentItems = buildCommands(query);

  if (!currentItems.length) {
    list.innerHTML = `<div class="empty-state" style="padding:20px">${t(state.lang, 'No results', 'Keine Treffer')}</div>`;
    return;
  }

  let html = '';
  let lastGroup = '';
  currentItems.forEach((it, i) => {
    if (it.group !== lastGroup) {
      lastGroup = it.group;
      html += `<div class="pal-group-label">${esc(it.group)}</div>`;
    }
    html += `<button class="pal-item${i === activeIndex ? ' selected' : ''}" data-idx="${i}" type="button">
      <span>${esc(it.label)}</span>
      <span class="pal-sub">${esc(it.sub || '')}</span>
    </button>`;
  });
  list.innerHTML = html;

  list.querySelectorAll('[data-idx]').forEach(btn => {
    btn.onclick = () => {
      const it = currentItems[Number(btn.dataset.idx)];
      if (it && it.run) {
        closePalette();
        it.run();
      }
    };
  });
}

function highlightActive() {
  const list = document.getElementById('palList');
  if (!list) return;
  list.querySelectorAll('[data-idx]').forEach((btn, i) => {
    btn.classList.toggle('selected', i === activeIndex);
    if (i === activeIndex) btn.scrollIntoView({ block: 'nearest' });
  });
}
