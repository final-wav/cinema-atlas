/* ==========================================================================
   Cinema Atlas — Internationalization (DE / EN) & Format Metadata
   ========================================================================== */

export const REG_EN = {
  'Afrika': 'Africa',
  'Asien & Naher Osten': 'Asia & Middle East',
  'Europa': 'Europe',
  'Lateinamerika & Karibik': 'Latin America & Caribbean',
  'Nordamerika': 'North America',
  'Ozeanien': 'Oceania',
};

export const CO_EN = {
  'Aruba': 'Aruba', 'Australien': 'Australia', 'Bahamas': 'Bahamas', 'Bahrain': 'Bahrain',
  'Belgien': 'Belgium', 'Brasilien': 'Brazil', 'China': 'China', 'Curaçao': 'Curaçao',
  'Dänemark': 'Denmark', 'Deutschland': 'Germany', 'Ecuador': 'Ecuador', 'Finnland': 'Finland',
  'Frankreich': 'France', 'Hongkong': 'Hong Kong', 'Indien': 'India', 'Indonesien': 'Indonesia',
  'Irland': 'Ireland', 'Italien': 'Italy', 'Japan': 'Japan', 'Kanada': 'Canada',
  'Katar': 'Qatar', 'Kolumbien': 'Colombia', 'Kuwait': 'Kuwait', 'Lettland': 'Latvia',
  'Luxemburg': 'Luxembourg', 'Malaysia': 'Malaysia', 'Marokko': 'Morocco', 'Mexiko': 'Mexico',
  'Neuseeland': 'New Zealand', 'Niederlande': 'Netherlands', 'Norwegen': 'Norway', 'Oman': 'Oman',
  'Österreich': 'Austria', 'Peru': 'Peru', 'Philippinen': 'Philippines', 'Polen': 'Poland',
  'Portugal': 'Portugal', 'Rumänien': 'Romania', 'Saudi-Arabien': 'Saudi Arabia',
  'Schweden': 'Sweden', 'Schweiz': 'Switzerland', 'Serbien': 'Serbia', 'Singapur': 'Singapore',
  'Slowakei': 'Slovakia', 'Spanien': 'Spain', 'Südafrika': 'South Africa', 'Südkorea': 'South Korea',
  'Taiwan': 'Taiwan', 'Thailand': 'Thailand', 'Tschechien': 'Czechia', 'Türkei': 'Türkiye',
  'UK': 'UK', 'Ukraine': 'Ukraine', 'Ungarn': 'Hungary', 'USA': 'USA', 'VAE': 'UAE', 'Vietnam': 'Vietnam',
};

export const IMAX_CATS = new Set([
  'film143', 'laser143', 'dome', 'gtxt190', 'cola190', 'xenon190', 'other190', 'other',
]);
export const IMAX_CATS_ARR = [...IMAX_CATS];
export const PREMIUM_CATS_ARR = [
  'dolby_cinema', 'screenx', 'fourdx', 'isense', 'atmos', 'dbox', 'classic70',
];

export const FORMAT_PRIORITY = [
  'film143', 'laser143', 'dome', 'gtxt190', 'cola190', 'xenon190', 'other190', 'other',
  'classic70', 'dolby_cinema', 'screenx', 'fourdx', 'isense', 'atmos', 'dbox', 'cinema',
];

export function formatPriority(cat) {
  const i = FORMAT_PRIORITY.indexOf(cat);
  return i < 0 ? 99 : i;
}

/** Map every category to one of 4 crisp visual families */
export function formatFamily(cat) {
  if (cat === 'film143' || cat === 'laser143') return 'imax-lg';
  if (IMAX_CATS.has(cat)) return 'imax-std';
  if (cat === 'cinema') return 'cinema';
  return 'premium';
}

export function familyColorVar(cat) {
  const known = new Set([
    'film143', 'laser143', 'dome', 'gtxt190', 'cola190', 'xenon190', 'other190', 'other',
    'classic70', 'dolby_cinema', 'screenx', 'fourdx', 'isense', 'atmos', 'dbox', 'cinema',
  ]);
  return known.has(cat) ? `--c-${cat}` : '--c-cinema';
}

export function getFormatMeta(cat, lang) {
  const isDe = lang === 'de';
  const map = {
    film143: { label: isDe ? 'IMAX 70 mm Film' : 'IMAX 70 mm film', short: '70mm · 1.43', ar: '1.43:1' },
    laser143: { label: 'IMAX 1.43:1 Laser', short: '1.43 Laser', ar: '1.43:1' },
    dome: { label: 'IMAX Dome', short: 'Dome', ar: 'Dome' },
    gtxt190: { label: 'IMAX 1.90:1 GT/XT', short: '1.90 GT/XT', ar: '1.90:1' },
    cola190: { label: 'IMAX 1.90:1 CoLa', short: '1.90 CoLa', ar: '1.90:1' },
    xenon190: { label: 'IMAX 1.90:1 Xenon', short: '1.90 Xenon', ar: '1.90:1' },
    other190: { label: 'IMAX 1.90:1 ?', short: '1.90 ?', ar: '1.90:1' },
    other: { label: isDe ? 'IMAX Sonstige' : 'IMAX other', short: isDe ? 'IMAX' : 'IMAX', ar: '—' },
    classic70: { label: isDe ? '70 mm (klassisch, 5-Perf)' : '70 mm (classic, 5-perf)', short: '70mm · 2.20', ar: '2.20:1' },
    dolby_cinema: { label: 'Dolby Cinema', short: 'Dolby Cinema', ar: '—' },
    screenx: { label: 'ScreenX 270°', short: 'ScreenX', ar: '—' },
    fourdx: { label: '4DX', short: '4DX', ar: '—' },
    isense: { label: 'iSense (UCI)', short: 'iSense', ar: '—' },
    atmos: { label: 'Dolby Atmos', short: 'Atmos', ar: '—' },
    dbox: { label: 'D-BOX Motion', short: 'D-BOX', ar: '—' },
    cinema: { label: isDe ? 'Kino (allgemein)' : 'Cinema (general)', short: isDe ? 'Kino' : 'Cinema', ar: '—' },
  };
  return map[cat] || { label: cat, short: cat, ar: '—' };
}

export function getFormatDesc(cat, lang) {
  const isDe = lang === 'de';
  const desc = {
    classic70: isDe
      ? 'Klassisches 70 mm — analoge 5-Perf-Filmprojektion (Todd-AO, ~2,20:1) auf großer, teils gekrümmter Leinwand. Nicht zu verwechseln mit IMAX 70 mm (15/70, 1,43:1).'
      : 'Classic 70 mm — analogue 5-perf film projection (Todd-AO, ~2.20:1) on a wide, sometimes curved screen. Not IMAX 70 mm (15/70, 1.43:1).',
    dolby_cinema: isDe
      ? 'Dolby Cinema — Dolby-Vision-Laserprojektion (extrem hoher Kontrast, HDR) kombiniert mit Dolby Atmos.'
      : 'Dolby Cinema — Dolby Vision laser projection (high contrast, HDR) combined with Dolby Atmos.',
    screenx: isDe
      ? 'ScreenX (CJ 4DPLEX) — 270°-Panorama mit Bildprojektion auf linker und rechter Seitenwand.'
      : 'ScreenX (CJ 4DPLEX) — 270° panorama extending the picture onto the left and right side walls.',
    fourdx: isDe
      ? '4DX (CJ 4DPLEX) — Bewegungssitze plus Wind-, Wasser-, Nebel- und Dufteffekte.'
      : '4DX (CJ 4DPLEX) — motion seats plus wind, water, fog and scent effects.',
    isense: isDe
      ? 'iSense — UCI-Premiumsaal mit großer Leinwand und Dolby Atmos.'
      : 'iSense — UCI premium auditorium with a large screen and Dolby Atmos.',
    atmos: isDe
      ? 'Dolby Atmos — objektbasierter 3D-Ton mit Deckenlautsprechern.'
      : 'Dolby Atmos — object-based 3D sound with overhead speakers.',
    dbox: isDe
      ? 'D-BOX Motion-Seats — einzeln bewegliche Sitze synchron zum Film (ohne Wind/Wasser/Duft).'
      : 'D-BOX motion seats — seats move in sync with the film (without wind/water/scent).',
    cinema: isDe
      ? 'Reguläres Kino — Standort & Website aus OpenStreetMap. Evtl. vorhandene Premium-Formate sind hier nicht separat erfasst.'
      : 'Regular cinema — location and website from OpenStreetMap. Any premium format is not tracked separately here.',
  };
  return desc[cat] || '';
}

export function getScopeChips(scope, detailOn, lang) {
  const isDe = lang === 'de';
  if (scope === 'imax') {
    const base = [
      { key: '70', label: isDe ? '70 mm Film' : '70 mm film', cats: ['film143'], colorVar: '--c-film143' },
      { key: 'l143', label: '1.43 Laser', cats: ['laser143'], colorVar: '--c-laser143' },
      { key: '190', label: '1.90:1', cats: ['gtxt190', 'cola190', 'xenon190', 'other190', 'other'], colorVar: '--c-gtxt190' },
      { key: 'dome', label: 'Dome', cats: ['dome'], colorVar: '--c-dome' },
    ];
    if (detailOn) {
      const idx = base.findIndex(c => c.key === '190');
      base.splice(idx, 1,
        { key: 'gtxt190', label: '1.90 GT/XT', cats: ['gtxt190'], colorVar: '--c-gtxt190' },
        { key: 'cola190', label: '1.90 CoLa', cats: ['cola190'], colorVar: '--c-cola190' },
        { key: 'xenon190', label: '1.90 Xenon', cats: ['xenon190', 'other190', 'other'], colorVar: '--c-xenon190' },
      );
    }
    return base;
  }
  if (scope === 'premium') {
    return [
      { key: 'imax', label: 'IMAX', cats: IMAX_CATS_ARR, colorVar: '--c-film143' },
      { key: 'classic70', label: '70 mm', cats: ['classic70'], colorVar: '--c-classic70' },
      { key: 'dolby_cinema', label: 'Dolby Cinema', cats: ['dolby_cinema'], colorVar: '--c-dolby_cinema' },
      { key: 'screenx', label: 'ScreenX', cats: ['screenx'], colorVar: '--c-screenx' },
      { key: 'fourdx', label: '4DX', cats: ['fourdx'], colorVar: '--c-fourdx' },
      { key: 'isense', label: 'iSense', cats: ['isense'], colorVar: '--c-isense' },
      { key: 'atmos', label: 'Atmos', cats: ['atmos'], colorVar: '--c-atmos' },
      { key: 'dbox', label: 'D-BOX', cats: ['dbox'], colorVar: '--c-dbox' },
    ];
  }
  return [
    { key: 'imax', label: 'IMAX', cats: IMAX_CATS_ARR, colorVar: '--c-film143' },
    { key: 'premium', label: 'Premium', cats: PREMIUM_CATS_ARR, colorVar: '--c-dolby_cinema' },
    { key: 'cinema', label: isDe ? 'Kinos' : 'Cinemas', cats: ['cinema'], colorVar: '--c-cinema' },
  ];
}

export function t(lang, en, de) {
  return lang === 'de' ? de : en;
}

export function trReg(r, lang) {
  return lang === 'de' ? r : (REG_EN[r] || r);
}

export function trCo(c, lang) {
  return lang === 'de' ? c : (CO_EN[c] || c);
}

export function fmtNum(n, lang, decimals = 1) {
  if (n == null || Number.isNaN(Number(n))) return '—';
  const s = Number(n).toFixed(decimals);
  return lang === 'de' ? s.replace('.', ',') : s;
}
