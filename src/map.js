/* ==========================================================================
   Cinema Atlas — Map Module (MapLibre GL JS + OpenFreeMap Vector Tiles)
   - Styles: 'fiord' (legible dark) & 'liberty' (clear Google-Maps-like light)
   - GPU feature-state hover/selection: zero GeoJSON rebuilds, silky 60 FPS!
   ========================================================================== */

import { state, emit } from './state.js';
import { familyColorVar, getFormatMeta, trCo, fmtNum, t } from './i18n.js';
import { cssVar, esc } from './utils.js';
import { screenById } from './data.js';

export const MAP_STYLES = [
  { id: 'fiord', group: 'dark', label: 'Fiord', sub: 'Dunkel & klar', url: 'https://tiles.openfreemap.org/styles/fiord' },
  { id: 'dark', group: 'dark', label: 'Minimal Dark', sub: 'Ruhiger Hintergrund', url: 'https://tiles.openfreemap.org/styles/dark' },
  { id: 'liberty', group: 'light', label: 'Liberty', sub: 'Städte & Straßen klar', url: 'https://tiles.openfreemap.org/styles/liberty' },
  { id: 'bright', group: 'light', label: 'Bright', sub: 'Hoher Kontrast', url: 'https://tiles.openfreemap.org/styles/bright' },
  { id: 'positron', group: 'light', label: 'Positron', sub: 'Minimalistisch grau', url: 'https://tiles.openfreemap.org/styles/positron' },
  {
    id: 'osm',
    group: 'special',
    label: 'OSM Klassisch',
    sub: 'Standard-Kartenbild',
    style: {
      version: 8,
      sources: {
        osm: {
          type: 'raster',
          tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
          tileSize: 256,
          attribution: '&copy; OpenStreetMap contributors',
        },
      },
      layers: [{ id: 'osm-tiles', type: 'raster', source: 'osm', paint: { 'raster-fade-duration': 0 } }],
    },
  },
  {
    id: 'satellite',
    group: 'special',
    label: 'Satellit',
    sub: 'Esri Luftbild',
    style: {
      version: 8,
      sources: {
        sat: {
          type: 'raster',
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
          tileSize: 256,
          attribution: '&copy; Esri, Maxar, Earthstar',
        },
      },
      layers: [{ id: 'sat-tiles', type: 'raster', source: 'sat', paint: { 'raster-fade-duration': 0 } }],
    },
  },
  {
    id: 'satellite-hybrid',
    group: 'special',
    label: 'Satellit + Grenzen',
    sub: 'Luftbild, Straßen & Orte',
    style: {
      version: 8,
      sources: {
        sat: {
          type: 'raster',
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
          tileSize: 256,
          attribution: '&copy; Esri, Maxar, Earthstar',
        },
        roads: {
          type: 'raster',
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}'],
          tileSize: 256,
        },
        labels: {
          type: 'raster',
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'],
          tileSize: 256,
        },
      },
      layers: [
        { id: 'sat-tiles', type: 'raster', source: 'sat', paint: { 'raster-fade-duration': 0 } },
        { id: 'sat-roads', type: 'raster', source: 'roads', paint: { 'raster-opacity': 0.85, 'raster-fade-duration': 0 } },
        { id: 'sat-labels', type: 'raster', source: 'labels', paint: { 'raster-fade-duration': 0 } },
      ],
    },
  },
];

function resolveStyleDef(id) {
  return MAP_STYLES.find(s => s.id === id) || MAP_STYLES.find(s => s.id === (state.theme === 'light' ? 'liberty' : 'fiord'));
}

let map = null;
let ready = false;
let currentStyleId = null;
let lastVenues = [];
let hoveredId = null;
let selectedIdApplied = null;
let nearAnchor = null;
let hoverPopup = null;
let onSelectCallback = null;
let onPickCoordsCallback = null;
let mapMovedSinceFilter = false;
let suppressMove = false;
let resizeObs = null;

export function getMap() {
  return map;
}

export function initMap({ onSelect, onPickCoords }) {
  onSelectCallback = onSelect;
  onPickCoordsCallback = onPickCoords;

  const container = document.getElementById('map');
  if (!container || typeof maplibregl === 'undefined') return;

  const def = resolveStyleDef(state.mapStyle);
  currentStyleId = def.id;

  map = new maplibregl.Map({
    container,
    style: def.url || def.style,
    center: [10.45, 51.16],
    zoom: 5.4,
    minZoom: 1.2,
    maxZoom: 18,
    dragRotate: false,
    pitchWithRotate: false,
    antialias: true,
    fadeDuration: 0,
    crossSourceCollisions: false,
    refreshExpiredTiles: false,
    maxTileCacheSize: 256,
    maxTileCacheZoomLevels: 8,
    attributionControl: { compact: true },
  });

  // Tune wheel & pinch zoom curves for silky continuous zooming
  if (map.scrollZoom) {
    map.scrollZoom.setWheelZoomRate(1 / 600);
    map.scrollZoom.setZoomRate(1 / 120);
  }

  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

  hoverPopup = new maplibregl.Popup({
    closeButton: false,
    closeOnClick: false,
    offset: 12,
  });

  map.on('style.load', () => {
    ready = true;
    boostCityLabels();
    setupLayers();
    pushVenuesData();
    pushNearData();
    syncSelectedState();
  });

  map.on('click', ev => {
    if (state.pickMode) {
      state.pickMode = false;
      updatePickBanner();
      const la = Number(ev.lngLat.lat.toFixed(5));
      const ln = Number(ev.lngLat.lng.toFixed(5));
      if (onPickCoordsCallback) onPickCoordsCallback(la, ln);
      return;
    }
    if (!map.getLayer('cinemas-circles')) return;
    const feats = map.queryRenderedFeatures(ev.point, { layers: ['cinemas-circles'] });
    if (feats.length && onSelectCallback) {
      onSelectCallback(feats[0].properties.id);
    }
  });

  map.on('mousemove', 'cinemas-circles', ev => {
    if (state.pickMode || !ev.features || !ev.features.length) return;
    map.getCanvas().style.cursor = 'pointer';
    const f = ev.features[0];
    const props = f.properties;
    const coords = f.geometry.coordinates.slice();

    if (hoveredId !== props.id) {
      setHoverState(props.id);
    }

    hoverPopup
      .setLngLat(coords)
      .setHTML(
        `<div class="pp-name">${esc(props.n)}</div>
         <div class="pp-meta">${esc(props.ci)}, ${esc(props.coLabel)}</div>
         <div class="pp-meta">${esc(props.fmts)}${props.dim ? ' · ' + esc(props.dim) : ''}</div>`
      )
      .addTo(map);
  });

  map.on('mouseleave', 'cinemas-circles', () => {
    map.getCanvas().style.cursor = '';
    setHoverState(null);
    hoverPopup.remove();
  });

  map.on('moveend', () => {
    if (suppressMove) {
      suppressMove = false;
      return;
    }
    if (state.view === 'discover' && !state.nearAnchor) {
      mapMovedSinceFilter = true;
      updateSearchAreaBtn();
    }
  });

  if (typeof ResizeObserver !== 'undefined') {
    resizeObs = new ResizeObserver(() => {
      if (map) map.resize();
    });
    resizeObs.observe(container);
  }

  locateUserQuietly();
}

/** Slightly brighten/sharpen city & country label layers so geography is effortless to read */
function boostCityLabels() {
  if (!map) return;
  const def = resolveStyleDef(currentStyleId);
  if (!def || def.style) return; // raster style — no symbol layers
  const style = map.getStyle();
  if (!style || !style.layers) return;
  const isDark = def.group === 'dark';
  for (const layer of style.layers) {
    if (layer.type !== 'symbol') continue;
    const id = layer.id.toLowerCase();
    if (id.includes('place') || id.includes('city') || id.includes('town') || id.includes('label_country')) {
      try {
        map.setPaintProperty(layer.id, 'text-color', isDark ? '#f1f5f9' : '#111827');
        map.setPaintProperty(layer.id, 'text-halo-color', isDark ? 'rgba(15, 23, 42, 0.92)' : 'rgba(255, 255, 255, 0.92)');
        map.setPaintProperty(layer.id, 'text-halo-width', 1.4);
      } catch {}
    }
  }
}

function setHoverState(id) {
  if (!map || !ready || !map.getSource('cinemas')) {
    hoveredId = id;
    return;
  }
  if (hoveredId !== null) {
    try { map.setFeatureState({ source: 'cinemas', id: hoveredId }, { hover: false }); } catch {}
  }
  hoveredId = id;
  if (hoveredId !== null) {
    try { map.setFeatureState({ source: 'cinemas', id: hoveredId }, { hover: true }); } catch {}
  }
}

function syncSelectedState() {
  if (!map || !ready || !map.getSource('cinemas')) return;
  if (selectedIdApplied !== null && selectedIdApplied !== state.selectedId) {
    try { map.setFeatureState({ source: 'cinemas', id: selectedIdApplied }, { selected: false }); } catch {}
  }
  selectedIdApplied = state.selectedId || null;
  if (selectedIdApplied !== null) {
    try { map.setFeatureState({ source: 'cinemas', id: selectedIdApplied }, { selected: true }); } catch {}
  }
}

function setupLayers() {
  if (!map) return;

  if (!map.getSource('cinemas')) {
    map.addSource('cinemas', {
      type: 'geojson',
      promoteId: 'id',
      data: { type: 'FeatureCollection', features: [] },
    });
  }

  if (!map.getLayer('cinemas-circles')) {
    const highlightCol = cssVar('--highlight');
    const isActive = ['any', ['boolean', ['feature-state', 'hover'], false], ['boolean', ['feature-state', 'selected'], false]];
    const bonus = ['case', isActive, 4, 0];
    // Top-level 'interpolate' is required by MapLibre GL JS spec
    const radiusExpr = [
      'interpolate', ['linear'], ['zoom'],
      2,  ['+', 1.4, ['*', ['get', 'rank'], 1.1], bonus],
      5,  ['+', 2.5, ['*', ['get', 'rank'], 1.35], bonus],
      8,  ['+', 3.8, ['*', ['get', 'rank'], 1.6], bonus],
      12, ['+', 5.8, ['*', ['get', 'rank'], 1.9], bonus],
      16, ['+', 8.5, ['*', ['get', 'rank'], 2.3], bonus],
    ];
    map.addLayer({
      id: 'cinemas-circles',
      type: 'circle',
      source: 'cinemas',
      layout: {
        'circle-sort-key': ['get', 'rank'],
      },
      paint: {
        'circle-radius': radiusExpr,
        'circle-color': ['get', 'color'],
        'circle-opacity': [
          'interpolate', ['linear'], ['zoom'],
          2, ['case', ['>=', ['get', 'rank'], 3], 0.95, 0.5],
          6, ['case', ['>=', ['get', 'rank'], 2], 0.94, 0.68],
          12, 0.95,
        ],
        'circle-stroke-width': [
          'interpolate', ['linear'], ['zoom'],
          2, ['case', isActive, 2.5, 0.8],
          10, ['case', isActive, 3, 1.8],
          16, ['case', isActive, 3.5, 2.6],
        ],
        'circle-stroke-color': [
          'case',
          isActive,
          highlightCol,
          ['get', 'strokeColor'],
        ],
      },
    });
  }

  if (!map.getSource('near-anchor')) {
    map.addSource('near-anchor', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });
  }

  if (!map.getLayer('near-anchor-circle')) {
    map.addLayer({
      id: 'near-anchor-circle',
      type: 'circle',
      source: 'near-anchor',
      paint: {
        'circle-radius': 10,
        'circle-color': cssVar('--accent'),
        'circle-opacity': 0.25,
        'circle-stroke-width': 2.5,
        'circle-stroke-color': cssVar('--accent'),
      },
    });
  }
}

function importanceRank(cat) {
  if (cat === 'film143') return 5;
  if (cat === 'laser143') return 4.2;
  if (cat === 'gtxt190' || cat === 'cola190' || cat === 'dome') return 3.2;
  if (cat === 'xenon190' || cat === 'other190' || cat === 'other') return 2.6;
  if (cat === 'classic70' || cat === 'dolby_cinema' || cat === 'screenx' || cat === 'fourdx') return 2.2;
  if (cat === 'isense' || cat === 'atmos' || cat === 'dbox') return 1.8;
  return 1;
}

function buildFeatures(venues) {
  const groups = new Map();
  for (const d of venues) {
    const key = `${d.lat.toFixed(5)},${d.lng.toFixed(5)}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(d);
  }

  const offsets = new Map();
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    const R = 0.00018;
    g.forEach((d, i) => {
      const a = (2 * Math.PI * i) / g.length;
      offsets.set(d.id, [
        (R * Math.sin(a)) / Math.max(0.2, Math.cos((d.lat * Math.PI) / 180)),
        R * Math.cos(a),
      ]);
    });
  }

  const borderCol = cssVar('--surface-1');

  return venues.map(d => {
    const o = offsets.get(d.id);
    const lng = d.lng + (o ? o[0] : 0);
    const lat = d.lat + (o ? o[1] : 0);
    const fill = cssVar(familyColorVar(d.cat));
    const rank = importanceRank(d.cat);

    const s = screenById[d.id];
    const dim = s && s.hasDims
      ? (s.isDome ? `Ø ${fmtNum(s.w, state.lang)} m` : `${fmtNum(s.w, state.lang)}×${fmtNum(s.h, state.lang)} m`)
      : '';
    const fmts = d.cats.slice(0, 3).map(c => getFormatMeta(c, state.lang).short).join(' · ');

    return {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [lng, lat] },
      properties: {
        id: d.id,
        n: d.n,
        ci: d.ci,
        coLabel: trCo(d.co, state.lang),
        fmts,
        dim,
        rank,
        color: fill,
        strokeColor: d.film ? '#ffffff' : borderCol,
      },
    };
  });
}

function pushVenuesData() {
  if (!map || !ready) return;
  const src = map.getSource('cinemas');
  if (!src) return;
  src.setData({ type: 'FeatureCollection', features: buildFeatures(lastVenues) });
  syncSelectedState();
}

function pushNearData() {
  if (!map || !ready) return;
  const src = map.getSource('near-anchor');
  if (!src) return;
  const features = nearAnchor
    ? [{
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [nearAnchor.lng, nearAnchor.lat] },
        properties: {},
      }]
    : [];
  src.setData({ type: 'FeatureCollection', features });
}

export function getCurrentStyleId() {
  return currentStyleId;
}

export function setMapStyle(styleId, persist = true) {
  if (!map) return;
  const def = MAP_STYLES.find(s => s.id === styleId);
  if (!def) return;
  if (persist) {
    state.mapStyle = def.id;
    localStorage.setItem('cinemaMapStyle', def.id);
  }
  if (def.id === currentStyleId) return;
  currentStyleId = def.id;
  ready = false;
  hoveredId = null;
  selectedIdApplied = null;
  map.setStyle(def.url || def.style);
  map.once('idle', () => {
    if (!map || map.getSource('cinemas')) return;
    ready = true;
    boostCityLabels();
    setupLayers();
    pushVenuesData();
    pushNearData();
    syncSelectedState();
  });
}

export function applyTileLayer() {
  if (!map) return;
  const cur = MAP_STYLES.find(s => s.id === currentStyleId);
  // Keep special styles (satellite/osm) when user chose them explicitly
  if (cur && cur.group === 'special') return;
  const want = state.theme === 'light' ? 'liberty' : 'fiord';
  if (cur && cur.group === state.theme) return;
  setMapStyle(want, false);
}

export function updatePickBanner() {
  const b = document.getElementById('mapPickBanner');
  if (!b) return;
  b.classList.toggle('visible', state.pickMode);
  b.textContent = t(
    state.lang,
    'Click on the map to set the cinema location…',
    'Auf die Karte klicken, um den Kino-Standort zu setzen…'
  );
}

export function updateSearchAreaBtn() {
  const btn = document.getElementById('searchAreaBtn');
  if (!btn) return;
  const show = mapMovedSinceFilter && !state.nearAnchor && state.view === 'discover';
  btn.classList.toggle('visible', show);
  btn.textContent = state.boundsLocked
    ? t(state.lang, 'Update area', 'Bereich aktualisieren')
    : t(state.lang, 'Search this area', 'In diesem Bereich suchen');
}

export function lockToCurrentBounds() {
  if (!map) return;
  const b = map.getBounds();
  state.boundsLocked = {
    contains: ([lat, lng]) => b.contains([lng, lat]),
  };
  mapMovedSinceFilter = false;
  updateSearchAreaBtn();
  emit('filter');
}

export function clearBoundsLock() {
  state.boundsLocked = null;
  mapMovedSinceFilter = false;
  updateSearchAreaBtn();
}

export function drawMarkers(venues) {
  lastVenues = venues || [];
  pushVenuesData();
}

/** Zero-allocation GPU hover highlight! */
export function highlightMarker(id, on) {
  setHoverState(on ? id : null);
}

export function flyToVenue(d, minZoom = 7) {
  if (!map || !d || !Number.isFinite(d.lat) || !Number.isFinite(d.lng)) return;
  suppressMove = true;
  map.flyTo({
    center: [d.lng, d.lat],
    zoom: Math.max(map.getZoom(), minZoom),
    duration: 550,
    essential: true,
  });
}

export function fitVenues(venues) {
  if (!map || !venues.length) return;
  const bounds = new maplibregl.LngLatBounds();
  for (const d of venues) {
    if (Number.isFinite(d.lng) && Number.isFinite(d.lat)) bounds.extend([d.lng, d.lat]);
  }
  if (bounds.isEmpty()) return;
  suppressMove = true;
  map.fitBounds(bounds, { padding: 56, maxZoom: 11, duration: 550 });
}

export function setNearMarker(anchor) {
  nearAnchor = anchor || null;
  pushNearData();
  if (anchor && map) {
    suppressMove = true;
    map.flyTo({ center: [anchor.lng, anchor.lat], zoom: 10.5, duration: 600 });
  }
}

export function invalidateMap() {
  if (map) {
    setTimeout(() => map.resize(), 60);
  }
}

let located = false;
function locateUserQuietly() {
  if (located || !map || !navigator.geolocation) return;
  if (navigator.permissions && navigator.permissions.query) {
    navigator.permissions
      .query({ name: 'geolocation' })
      .then(res => {
        if (res.state === 'granted' && !located) {
          navigator.geolocation.getCurrentPosition(
            pos => {
              if (located || !map) return;
              located = true;
              suppressMove = true;
              map.jumpTo({
                center: [pos.coords.longitude, pos.coords.latitude],
                zoom: 8.5,
              });
            },
            () => {},
            { timeout: 5000, maximumAge: 600000 }
          );
        }
      })
      .catch(() => {});
  }
}
