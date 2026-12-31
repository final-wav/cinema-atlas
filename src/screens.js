/* ==========================================================================
   Cinema Atlas — To-Scale Screen SVG Visualizations
   Mini card silhouettes, Gallery grid SVGs, Inspector stage, Individual Halls,
   and Comparison Overlay / Side-by-Side diagrams.
   ========================================================================== */

import { familyColorVar, fmtNum, t } from './i18n.js';
import { cssVar } from './utils.js';

function humanSvg(x, ground, hh, hw, color) {
  const headR = Math.max(hh * 0.1, 1.5);
  const bodyTop = ground - hh + headR * 2;
  return `<g fill="${color}">
    <circle cx="${x}" cy="${ground - hh + headR}" r="${headR}"/>
    <rect x="${x - hw / 2}" y="${bodyTop}" width="${hw}" height="${Math.max(ground - bodyTop, 1)}" rx="${hw / 2}"/>
  </g>`;
}

/** Compact screen silhouette for list cards (shows real proportion!) */
export function miniScreenSvg(info) {
  if (!info || !info.hasDims) return '';
  const color = cssVar(familyColorVar(info.cat));
  const W = 58, H = 30, base = H - 3;
  const maxW = W - 4, maxH = base - 2;
  const sc = Math.min(maxW / info.effectiveW, maxH / info.effectiveH);
  const sw = Math.max(info.effectiveW * sc, 6);
  const sh = Math.max(info.effectiveH * sc, 4);
  const sx = (W - sw) / 2;
  const sy = base - sh;

  if (info.isDome) {
    const r = sw / 2;
    return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">
      <line x1="2" y1="${base}" x2="${W - 2}" y2="${base}" stroke="${cssVar('--border-strong')}" stroke-width="1"/>
      <path d="M ${sx} ${base} A ${r} ${r} 0 0 1 ${sx + sw} ${base} Z" fill="${color}" fill-opacity="0.22" stroke="${color}" stroke-width="1.4"/>
    </svg>`;
  }

  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">
    <line x1="2" y1="${base}" x2="${W - 2}" y2="${base}" stroke="${cssVar('--border-strong')}" stroke-width="1"/>
    <rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" rx="1" fill="${color}" fill-opacity="0.22" stroke="${color}" stroke-width="1.4"/>
  </svg>`;
}

/** Screen silhouette for the full Screens Gallery (supports true global scale vs normalized) */
export function galleryScreenSvg(info, refW = 40, refH = 24, trueScale = true) {
  const color = cssVar(familyColorVar(info.cat));
  const ink = cssVar('--text-3');
  const line = cssVar('--border-strong');
  const W = 240, H = 104, ground = H - 18;
  const availW = W - 26, availH = ground - 8;
  const human = 1.8;

  const scale = trueScale
    ? Math.min(availW / refW, availH / refH)
    : Math.min(availW / info.effectiveW, availH / Math.max(info.effectiveH, human));

  const sw = info.effectiveW * scale;
  const sh = info.effectiveH * scale;
  const sx = (W - sw) / 2;
  const sy = ground - sh;
  const hh = Math.max(human * scale, 4);
  const hw = Math.max(hh * 0.24, 1.8);
  const hx = Math.min(sx + sw + 8, W - 8);

  const shape = info.isDome
    ? `<path d="M ${sx} ${ground} A ${sw / 2} ${sw / 2} 0 0 1 ${sx + sw} ${ground} Z" fill="${color}" fill-opacity="0.22" stroke="${color}" stroke-width="1.6"/>`
    : `<rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" rx="1.5" fill="${color}" fill-opacity="0.2" stroke="${color}" stroke-width="1.6"/>`;

  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <line x1="8" y1="${ground}" x2="${W - 8}" y2="${ground}" stroke="${line}" stroke-width="1"/>
    ${shape}
    ${humanSvg(hx, ground, hh, hw, ink)}
    <text x="${W / 2}" y="${ground + 13}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9.5" fill="${ink}">${info.isDome ? 'Ø ' + info.w + ' m' : info.w + ' × ' + info.h + ' m'}</text>
  </svg>`;
}

/** Full to-scale screen diagram for the Inspector overview */
export function detailScreenSvg(info, lang) {
  const W = 400, H = 196, padL = 34, padR = 30, padT = 16, padB = 26, ground = H - padB;
  const availW = W - padL - padR;
  const availH = ground - padT;
  const human = 1.8;
  const color = cssVar(familyColorVar(info.cat));
  const ink = cssVar('--text-2');
  const line = cssVar('--border-strong');

  if (!info || !info.hasDims) {
    return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
      <rect x="${padL}" y="${padT}" width="${availW}" height="${availH}" rx="2" fill="none" stroke="${line}" stroke-dasharray="5 5"/>
      <text x="${W / 2}" y="${H / 2}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="12" fill="${ink}">${t(lang, 'No dimensions recorded', 'Keine Maßangabe vorhanden')}</text>
    </svg>`;
  }

  const sc = Math.min(availW / info.effectiveW, availH / Math.max(info.effectiveH, human));
  const sw = info.effectiveW * sc;
  const sh = info.effectiveH * sc;
  const sx = (W - sw) / 2;
  const sy = ground - sh;
  const hh = human * sc;
  const hw = Math.max(hh * 0.22, 3);
  const hx = Math.min(sx + sw + 14, W - 12);
  const humanLbl = fmtNum(1.8, lang, 2) + ' m';

  if (info.isDome) {
    const r = sw / 2;
    return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
      <line x1="12" y1="${ground}" x2="${W - 12}" y2="${ground}" stroke="${line}" stroke-width="1.2"/>
      <path d="M ${sx} ${ground} A ${r} ${r} 0 0 1 ${sx + sw} ${ground} Z" fill="${color}" fill-opacity="0.2" stroke="${color}" stroke-width="2"/>
      ${humanSvg(hx, ground, hh, hw, ink)}
      <text x="${W / 2}" y="${ground + 17}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="11" fill="${ink}">Ø ${fmtNum(info.w, lang)} m (${humanLbl})</text>
    </svg>`;
  }

  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
    <line x1="12" y1="${ground}" x2="${W - 12}" y2="${ground}" stroke="${line}" stroke-width="1.2"/>
    <rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" rx="2" fill="${color}" fill-opacity="0.18" stroke="${color}" stroke-width="2"/>
    ${humanSvg(hx, ground, hh, hw, ink)}
    <text x="${hx}" y="${ground + 15}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9" fill="${ink}">${humanLbl}</text>
    <text x="${sx + sw / 2}" y="${ground + 17}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="11" font-weight="600" fill="${color}">${fmtNum(info.w, lang)} m</text>
    <text x="${sx - 12}" y="${sy + sh / 2}" text-anchor="middle" dominant-baseline="middle" font-family="JetBrains Mono, monospace" font-size="11" font-weight="600" fill="${color}" transform="rotate(-90 ${sx - 12} ${sy + sh / 2})">${fmtNum(info.h, lang)} m</text>
  </svg>`;
}

/** Mini SVG for an individual hall card inside the Halls tab — uses shared refW/refH for true relative size! */
export function hallScreenSvg(dims, isImax, refW = null, refH = null) {
  if (!dims) return '';
  const color = isImax ? cssVar('--accent') : cssVar('--text-2');
  const W = 74, H = 40, base = H - 4;
  const maxW = refW || dims.w;
  const maxH = refH || dims.h;
  const sc = Math.min((W - 6) / maxW, (base - 4) / maxH);
  const sw = Math.max(dims.w * sc, 5);
  const sh = Math.max(dims.h * sc, 3);
  const sx = (W - sw) / 2;
  const sy = base - sh;
  const shape = dims.isDome
    ? `<path d="M ${sx} ${base} A ${sw / 2} ${sw / 2} 0 0 1 ${sx + sw} ${base} Z" fill="${color}" fill-opacity="0.22" stroke="${color}" stroke-width="1.3"/>`
    : `<rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" rx="1" fill="${color}" fill-opacity="0.2" stroke="${color}" stroke-width="1.3"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">
    <line x1="2" y1="${base}" x2="${W - 2}" y2="${base}" stroke="${cssVar('--border-strong')}" stroke-width="1"/>
    ${shape}
  </svg>`;
}

/** Expanded hall screen SVG with 1.80 m figure AND dashed outline of the cinema's largest hall */
export function hallCompareDetailSvg(info, refDims, refLabel, lang) {
  const W = 400, H = 196, padL = 34, padR = 30, padT = 18, padB = 28, ground = H - padB;
  const availW = W - padL - padR;
  const availH = ground - padT;
  const human = 1.8;
  const color = cssVar(familyColorVar(info.cat));
  const ink = cssVar('--text-2');
  const ghost = cssVar('--text-3');
  const line = cssVar('--border-strong');

  const maxW = Math.max(info.effectiveW, refDims ? refDims.w : 0);
  const maxH = Math.max(info.effectiveH, refDims ? refDims.h : 0, human);
  const sc = Math.min(availW / maxW, availH / maxH);

  const sw = info.effectiveW * sc;
  const sh = info.effectiveH * sc;
  const sx = (W - sw) / 2;
  const sy = ground - sh;
  const hh = human * sc;
  const hw = Math.max(hh * 0.22, 3);
  const humanLbl = fmtNum(1.8, lang, 2) + ' m';

  let ghostSvg = '';
  let hx = Math.min(sx + sw + 14, W - 14);
  if (refDims && (Math.abs(refDims.w - info.effectiveW) > 0.2 || Math.abs(refDims.h - info.effectiveH) > 0.2)) {
    const rw = refDims.w * sc;
    const rh = refDims.h * sc;
    const rx = (W - rw) / 2;
    const ry = ground - rh;
    hx = Math.min(rx + rw + 14, W - 14);
    ghostSvg = refDims.isDome
      ? `<path d="M ${rx} ${ground} A ${rw / 2} ${rw / 2} 0 0 1 ${rx + rw} ${ground} Z" fill="none" stroke="${ghost}" stroke-width="1.2" stroke-dasharray="4 3"/>`
      : `<rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" rx="2" fill="none" stroke="${ghost}" stroke-width="1.2" stroke-dasharray="4 3"/>`;
    if (refLabel) {
      ghostSvg += `<text x="${rx + rw / 2}" y="${Math.max(ry - 5, 11)}" text-anchor="middle" font-family="Hanken Grotesk, sans-serif" font-size="9.5" fill="${ghost}">${refLabel}</text>`;
    }
  }

  const shape = info.isDome
    ? `<path d="M ${sx} ${ground} A ${sw / 2} ${sw / 2} 0 0 1 ${sx + sw} ${ground} Z" fill="${color}" fill-opacity="0.24" stroke="${color}" stroke-width="2"/>`
    : `<rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" rx="2" fill="${color}" fill-opacity="0.22" stroke="${color}" stroke-width="2"/>`;

  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
    <line x1="12" y1="${ground}" x2="${W - 12}" y2="${ground}" stroke="${line}" stroke-width="1.2"/>
    ${ghostSvg}
    ${shape}
    ${humanSvg(hx, ground, hh, hw, ink)}
    <text x="${hx}" y="${ground + 15}" text-anchor="middle" font-family="Hanken Grotesk, sans-serif" font-size="9" fill="${ink}">${humanLbl}</text>
    <text x="${sx + sw / 2}" y="${ground + 17}" text-anchor="middle" font-family="Hanken Grotesk, sans-serif" font-size="11" font-weight="600" fill="${ink}">${info.isDome ? 'Ø ' + fmtNum(info.w, lang) + ' m' : fmtNum(info.w, lang) + ' × ' + fmtNum(info.h, lang) + ' m'}</text>
  </svg>`;
}

/** To-scale Comparison SVG (Overlay or Side-by-Side) */
export function compareSvg(sA, sB, mode, lang) {
  if (!sA || !sB) return '';
  const W = 760, H = 290, padL = 42, padR = 42, padT = 22, padB = 46, ground = H - padB;
  const availW = W - padL - padR;
  const availH = ground - padT;
  const human = 1.8;
  const humanLbl = fmtNum(1.8, lang, 2) + ' m';

  const colA = cssVar('--cmp-a');
  const colB = cssVar('--cmp-b');
  const ink = cssVar('--text-2');
  const line = cssVar('--border-strong');

  const eWA = sA.effectiveW || 1;
  const eHA = sA.effectiveH || 1;
  const eWB = sB.effectiveW || 1;
  const eHB = sB.effectiveH || 1;

  if (mode === 'side') {
    const gapM = 4;
    const sc = Math.min(availW / ((eWA + eWB + gapM) * 1.04), availH / Math.max(eHA, eHB, human));
    const swA = eWA * sc, shA = eHA * sc;
    const swB = eWB * sc, shB = eHB * sc;
    const gapPx = gapM * sc;
    const startX = (W - (swA + swB + gapPx)) / 2;
    const sxA = startX, syA = ground - shA;
    const sxB = sxA + swA + gapPx, syB = ground - shB;
    const hh = human * sc, hw = Math.max(hh * 0.22, 2.8), hx = sxA + swA + gapPx / 2;

    const shapeA = sA.isDome
      ? `<path d="M ${sxA} ${ground} A ${swA / 2} ${swA / 2} 0 0 1 ${sxA + swA} ${ground} Z" fill="${colA}" fill-opacity="0.2" stroke="${colA}" stroke-width="2.2"/>`
      : `<rect x="${sxA}" y="${syA}" width="${swA}" height="${shA}" rx="2" fill="${colA}" fill-opacity="0.2" stroke="${colA}" stroke-width="2.2"/>`;
    const shapeB = sB.isDome
      ? `<path d="M ${sxB} ${ground} A ${swB / 2} ${swB / 2} 0 0 1 ${sxB + swB} ${ground} Z" fill="${colB}" fill-opacity="0.18" stroke="${colB}" stroke-width="2.2" stroke-dasharray="6 4"/>`
      : `<rect x="${sxB}" y="${syB}" width="${swB}" height="${shB}" rx="2" fill="${colB}" fill-opacity="0.18" stroke="${colB}" stroke-width="2.2" stroke-dasharray="6 4"/>`;

    return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%">
      <line x1="${padL}" y1="${ground}" x2="${W - padR}" y2="${ground}" stroke="${line}" stroke-width="1.4"/>
      ${shapeA}
      ${shapeB}
      ${humanSvg(hx, ground, hh, hw, ink)}
      <text x="${hx}" y="${ground + 16}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9.5" fill="${ink}">${humanLbl}</text>
      <text x="${sxA + swA / 2}" y="${ground + 18}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="11.5" font-weight="600" fill="${colA}">${sA.isDome ? 'Ø ' : ''}${fmtNum(sA.w, lang)} m</text>
      ${!sA.isDome && sA.h ? `<text x="${sxA - 12}" y="${syA + shA / 2}" text-anchor="middle" dominant-baseline="middle" font-family="JetBrains Mono, monospace" font-size="11" font-weight="600" fill="${colA}" transform="rotate(-90 ${sxA - 12} ${syA + shA / 2})">${fmtNum(sA.h, lang)} m</text>` : ''}
      <text x="${sxB + swB / 2}" y="${ground + 18}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="11.5" font-weight="600" fill="${colB}">${sB.isDome ? 'Ø ' : ''}${fmtNum(sB.w, lang)} m</text>
      ${!sB.isDome && sB.h ? `<text x="${sxB + swB + 12}" y="${syB + shB / 2}" text-anchor="middle" dominant-baseline="middle" font-family="JetBrains Mono, monospace" font-size="11" font-weight="600" fill="${colB}" transform="rotate(90 ${sxB + swB + 12} ${syB + shB / 2})">${fmtNum(sB.h, lang)} m</text>` : ''}
    </svg>`;
  }

  // Overlay mode
  const sc = Math.min(availW / (Math.max(eWA, eWB) * 1.15), availH / Math.max(eHA, eHB, human));
  const swA = eWA * sc, shA = eHA * sc;
  const swB = eWB * sc, shB = eHB * sc;
  const cx = W / 2;
  const sxA = cx - swA / 2, syA = ground - shA;
  const sxB = cx - swB / 2, syB = ground - shB;
  const hh = human * sc, hw = Math.max(hh * 0.22, 2.8);
  const hx = Math.min(cx + Math.max(swA, swB) / 2 + 20, W - padR + 12);

  const shapeA = sA.isDome
    ? `<path d="M ${sxA} ${ground} A ${swA / 2} ${swA / 2} 0 0 1 ${sxA + swA} ${ground} Z" fill="${colA}" fill-opacity="0.18" stroke="${colA}" stroke-width="2.4"/>`
    : `<rect x="${sxA}" y="${syA}" width="${swA}" height="${shA}" rx="2" fill="${colA}" fill-opacity="0.18" stroke="${colA}" stroke-width="2.4"/>`;
  const shapeB = sB.isDome
    ? `<path d="M ${sxB} ${ground} A ${swB / 2} ${swB / 2} 0 0 1 ${sxB + swB} ${ground} Z" fill="${colB}" fill-opacity="0.14" stroke="${colB}" stroke-width="2.4" stroke-dasharray="6 4"/>`
    : `<rect x="${sxB}" y="${syB}" width="${swB}" height="${shB}" rx="2" fill="${colB}" fill-opacity="0.14" stroke="${colB}" stroke-width="2.4" stroke-dasharray="6 4"/>`;

  const lblA = sA.isDome ? `Ø ${fmtNum(sA.w, lang)} m` : `${fmtNum(sA.w, lang)} × ${fmtNum(sA.h, lang)} m`;
  const lblB = sB.isDome ? `Ø ${fmtNum(sB.w, lang)} m` : `${fmtNum(sB.w, lang)} × ${fmtNum(sB.h, lang)} m`;

  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%">
    <line x1="${padL}" y1="${ground}" x2="${W - padR}" y2="${ground}" stroke="${line}" stroke-width="1.4"/>
    ${shapeA}
    ${shapeB}
    ${humanSvg(hx, ground, hh, hw, ink)}
    <text x="${hx}" y="${ground + 16}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9.5" fill="${ink}">${humanLbl}</text>
    <text x="${cx}" y="${ground + 18}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="11.5" font-weight="600" fill="${colA}">A: ${lblA}</text>
    <text x="${cx}" y="${ground + 34}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="11.5" font-weight="600" fill="${colB}">B: ${lblB}</text>
  </svg>`;
}
