/* ==========================================================================
   Cinema Atlas — Central Reactive State
   Persists theme, lang, favorites, overrides, and compare queue.
   ========================================================================== */

function readJson(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
}

export const state = {
  // Appearance & language
  theme: localStorage.getItem('imaxTheme') || 'dark',
  mapStyle: localStorage.getItem('cinemaMapStyle') || '',
  lang: localStorage.getItem('lang') || 'de',

  // Active top-level workspace view: 'discover' | 'screens' | 'favorites'
  view: 'discover',

  // Filters (discover)
  scope: 'imax', // 'imax' | 'premium' | 'cinema' — start showing the star attraction!
  detailOn: false,
  activeChips: new Set(),
  query: '',
  region: '',
  country: '',
  sort: 'area', // 'area' | 'co' | 'n' | 'ci' | 'ar'
  film70: false,
  commercial: false,
  minWidth: 0,
  coupled: false, // manual "Search this area" button keeps list calm while panning
  boundsLocked: null, // Leaflet LatLngBounds when user clicks "Search this area"

  // Nearby search (geocoded place)
  nearAnchor: null, // { lat, lng, label }
  nearError: '',
  nearBusy: false,

  // Gallery view filters
  galleryQuery: '',
  galleryScope: 'all', // 'all' | 'de' | '143' | '70mm' | 'dome'
  gallerySort: 'area', // 'area' | 'w' | 'h' | 'ratio'
  galleryTrueScale: true,

  // Inspector
  selectedId: null,
  inspectorTab: 'overview', // 'overview' | 'halls' | 'photos' | 'edit'
  pickMode: false,

  // Compare queue & modal
  compareQueue: readJson('cinemaCompareQueue', []).slice(0, 2),
  compareA: null,
  compareB: null,
  compareMode: 'overlay', // 'overlay' | 'side'

  // Persisted user data
  favorites: new Set(readJson('cinemaFavorites', [])),
  overrides: readJson('cinemaOverrides', {}),
  sharedCorrections: {},
  photoCounts: {},
};

const listeners = new Set();

export function onStateChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function emit(topic = 'all') {
  for (const fn of listeners) fn(topic);
}

export function persistFavorites() {
  localStorage.setItem('cinemaFavorites', JSON.stringify([...state.favorites]));
}

export function persistOverrides() {
  localStorage.setItem('cinemaOverrides', JSON.stringify(state.overrides));
}

export function persistCompareQueue() {
  localStorage.setItem('cinemaCompareQueue', JSON.stringify(state.compareQueue.slice(0, 2)));
}

export function toggleFavorite(id) {
  if (state.favorites.has(id)) state.favorites.delete(id);
  else state.favorites.add(id);
  persistFavorites();
  emit('favorites');
}

export function toggleCompareQueue(id) {
  const idx = state.compareQueue.indexOf(id);
  if (idx >= 0) {
    state.compareQueue.splice(idx, 1);
  } else {
    if (state.compareQueue.length >= 2) state.compareQueue.shift();
    state.compareQueue.push(id);
  }
  persistCompareQueue();
  emit('compare');
}

export function removeFromCompareQueue(id) {
  state.compareQueue = state.compareQueue.filter(x => x !== id);
  persistCompareQueue();
  emit('compare');
}

export function clearCompareQueue() {
  state.compareQueue = [];
  persistCompareQueue();
  emit('compare');
}
