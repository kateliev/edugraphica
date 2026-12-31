/*! edugraphica.org · © 2026 Vassil Kateliev
 *  PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
 *  Commercial use requires permission. See README for permitted uses. */
// Thermae story — two figures. Words come from story.json → figureText; neutral colours from the site tokens,
// the heat colours (cold, warm, hot) are fixed so they mean the same in both figures and both themes.
//   routePlan — the plan of the baths with the way of a bather. Plan metres as in thermae/model/thermae.js
//               (x east of the axis, z south of the north face), after Vacheva 2008, Fig. 8a.
//   heating   — a schematic section through the furnace corridor, the floor on pillars and the hollow wall.

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const HEAT = { none: '#cfc6b6', cold: '#8fb9d0', warm: '#ecb77c', hot: '#dd7a4d' };
const DARK = '#33261d', WATER = '#3f87a6';

export function routePlan(el, A) {
  const L = A.figureText?.routePlan || {};
  const r = (x0, z0, x1, z1, k) => `<rect x="${x0}" y="${z0}" width="${x1 - x0}" height="${z1 - z0}" fill="${HEAT[k] || k}"/>`;
  const both = (x0, z0, x1, z1, k) => r(x0, z0, x1, z1, k) + r(-x1, z0, -x0, z1, k);
  const apse = (cx, rr, k) => `<path d="M${cx - rr} 59.8 A${rr} ${rr} 0 0 0 ${cx + rr} 59.8 Z" fill="${HEAT[k] || k}"/>`;
  const shops = [...Array(12)].map((_, i) => r(-28.8 + 4.8 * i + .3, .8, -28.8 + 4.8 * (i + 1) - .3, 5.3, 'none')).join('');
  const door = (x, z, w, h) => r(x - w / 2, z - h / 2, x + w / 2, z + h / 2, 'none');
  const doors = [[-36, .4, 3, 1.4], [36, .4, 3, 1.4], [-36, 20.5, 3, 2.4], [36, 20.5, 3, 2.4], [-30, 13, 3, 4], [30, 13, 3, 4], [-10.5, 20.5, 3.6, 2.4], [10.5, 20.5, 3.6, 2.4],
    [-8.25, 32.3, 4, 2.4], [8.25, 32.3, 4, 2.4], [-5, 44.1, 3.4, 2.4], [5, 44.1, 3.4, 2.4], [-15.5, 44.1, 2, 2.4], [15.5, 44.1, 2, 2.4], [-19.1, 33.25, 6, 7], [19.1, 33.25, 6, 7],
    [-35.5, 44.1, 2.4, 2.4], [35.5, 44.1, 2.4, 2.4], [-25, 44.1, 2.4, 2.4], [25, 44.1, 2.4, 2.4], [-29.75, 52, 2, 1.8], [29.75, 52, 2, 1.8], [-19.75, 52, 2, 1.8], [19.75, 52, 2, 1.8]].map(d => door(...d)).join('');
  // the way of a bather through the west half (the east half mirrors it)
  const way = 'M-36 -5 L-36 13 L-22 13 Q-12 13 -20 16.5 L-33 16.5 Q-36 17 -36 21 L-36 27 Q-36 32 -35.5 38 L-35.5 52 L-15.5 52 L-15.5 40 Q-14.5 37.5 -8 38 Q-5 38.5 -5 44 L-5 52 Q0 57 5 52 L5 41 Q6 37 8.25 34 L8.25 29 Q7 25.5 0 26.4';
  const stops = [[-36, -5], [-22, 13], [-31, 31], [-24.75, 52], [-10, 38], [0, 54.2], [0, 26.4]];
  const dots = stops.map(([x, z], i) => `<g transform="translate(${x} ${z})"><circle r="2.5" fill="${DARK}"/><text y="1.15" font-size="3.3" font-weight="700" text-anchor="middle" fill="#fff">${i + 1}</text></g>`).join('');
  const key = [['none', L.none], ['cold', L.cold], ['warm', L.warm], ['hot', L.hot]].map(([k, t], i) =>
    `<g transform="translate(${-49 + i * 25} 81.5)"><rect width="4" height="3" rx=".6" fill="${HEAT[k]}"/><text x="5.4" y="2.6" font-size="3" style="fill:var(--ink)">${esc(t)}</text></g>`).join('');
  el.innerHTML = `<svg viewBox="-54 -11 108 98" role="img" aria-label="${esc(L.aria)}">
    <path d="M-46.5 0 H46.5 V60.6 H41.2 A6 6 0 0 1 29.3 60.6 H7.8 A7.8 7.8 0 0 1 -7.8 60.6 H-29.3 A6 6 0 0 1 -41.2 60.6 H-46.5 Z" fill="${DARK}"/>
    ${shops}${both(-45.7, 3, -40.7, 43, 'none')}${both(-39.3, .8, -31.2, 19.6, 'none')}${r(-28.8, 6.7, 28.8, 19.6, 'none')}${both(-37.5, 21.4, -21.7, 43.2, 'none')}
    ${r(-16.5, 21.4, 16.5, 31.4, 'cold')}${r(-16.5, 33.2, 16.5, 43.2, 'warm')}${r(-7.5, 45, 7.5, 60, 'hot')}${both(-10.4, 48.9, -7.4, 58.6, 'hot')}${apse(0, 6.5, 'hot')}
    ${both(-40, 45, -30.5, 60, 'warm')}${apse(-35.25, 4.75, 'warm')}${apse(35.25, 4.75, 'warm')}${both(-29, 45, -20.5, 60, 'warm')}${both(-19, 45, -12, 60, 'warm')}
    ${doors}
    ${both(-16.2, 22.6, -13.9, 30.2, WATER)}${both(-16.2, 35.4, -13.9, 42.4, WATER)}${both(-10.2, 49.2, -8, 58.3, WATER)}${apse(0, 5.5, WATER)}
    <path d="${way}" fill="none" stroke="#fff" stroke-width="1.9" stroke-linejoin="round" opacity=".75"/>
    <path d="${way}" fill="none" stroke="${DARK}" stroke-width=".8" stroke-dasharray="1.8 1.2" stroke-linejoin="round"/>
    ${dots}
    <text x="-29" y="-4" font-size="3.2" style="fill:var(--ink-2)">${esc(L.street)}</text>
    <g transform="translate(49.5 -4)"><path d="M0 -4 L1.8 1 L0 0 L-1.8 1 Z" style="fill:var(--ink)"/><text y="4.6" font-size="3.2" font-weight="700" text-anchor="middle" style="fill:var(--ink)">${esc(L.north)}</text></g>
    <g transform="translate(-49 74.5)"><path d="M0 0 V1.4 H20 V0" fill="none" style="stroke:var(--ink)" stroke-width=".4"/><text x="21.5" y="1.8" font-size="3" style="fill:var(--ink)">20 m</text></g>
    ${key}
  </svg>
  <ol class="route-stops">${(L.stops || []).map(s => `<li>${esc(s)}</li>`).join('')}</ol>`;
}

export function heating(el, A) {
  const L = A.figureText?.heating || {};
  const pillars = [...Array(11)].map((_, i) => `<rect x="${226 + i * 28}" y="236" width="11" height="44" fill="#a9634a"/>`).join('');
  const arrow = (d, w = 3) => `<path d="${d}" fill="none" stroke="${HEAT.hot}" stroke-width="${w}" stroke-linecap="round" marker-end="url(#egHeat)"/>`;
  const label = (n, x, y) => `<g transform="translate(${x} ${y})"><circle r="11" style="fill:var(--accent)"/><text y="4.5" font-size="13" font-weight="700" text-anchor="middle" style="fill:var(--accent-ink)">${n}</text></g>`;
  const man = (x, y, c) => `<g transform="translate(${x} ${y})"><circle cy="-49" r="5.5" fill="#c4946f"/><path d="M-7 -42 H7 L9 -16 H-9 Z" fill="${c}"/><path d="M-4 -16 V0 M4 -16 V0" stroke="#c4946f" stroke-width="4"/></g>`;
  el.innerHTML = `<svg viewBox="0 0 640 350" role="img" aria-label="${esc(L.aria)}">
    <defs><marker id="egHeat" viewBox="0 0 8 8" refX="5" refY="4" markerWidth="3.6" markerHeight="3.6" orient="auto"><path d="M0 0 L8 4 L0 8 Z" fill="${HEAT.hot}"/></marker></defs>
    <rect x="210" y="40" width="330" height="176" fill="#f4e3cf"/>
    <rect y="306" width="640" height="44" fill="#9b8a6e"/><rect x="560" y="216" width="80" height="92" fill="#9b8a6e"/>
    <rect x="30" y="180" width="160" height="126" fill="#4a3a30"/>
    <rect x="14" y="166" width="18" height="140" fill="#b39478"/><rect x="14" y="166" width="180" height="16" fill="#d8cdb9"/>
    <path d="M186 40 H210 V236 H186 Z M186 280 H210 V306 H186 Z" fill="#b39478"/>
    <rect x="186" y="236" width="360" height="44" fill="#4a3a30"/>
    <rect x="210" y="280" width="350" height="26" fill="#b39478"/>${pillars}
    <rect x="210" y="216" width="318" height="20" fill="#e9e3d8"/><rect x="210" y="228" width="318" height="8" fill="#a9634a"/>
    <path d="M232 214 V166 H238 V208 H318 V166 H324 V214 Z" fill="#cfd9dc"/><rect x="238" y="176" width="80" height="32" fill="${WATER}" opacity=".85"/>
    <rect x="528" y="40" width="7" height="196" fill="#f1ece3"/><rect x="535" y="40" width="11" height="240" fill="#5a463a"/><rect x="546" y="40" width="22" height="266" fill="#b39478"/>
    <path d="M150 306 V240 Q168 222 186 240 V306 Z" fill="#a9634a"/><path d="M158 304 Q154 282 166 268 Q166 280 173 272 Q184 288 178 304 Z" fill="#ff9a3d"/>
    ${arrow('M190 262 H262', 4)}${arrow('M296 262 H360', 4)}${arrow('M392 262 H456', 4)}${arrow('M488 262 H536', 4)}
    ${arrow('M540.5 250 V172')}${arrow('M540.5 150 V72')}
    ${[352, 412, 472].map(x => arrow(`M${x} 210 q-5 -8 0 -16 q5 -8 0 -16`, 2)).join('')}
    ${man(100, 304, '#b4573f')}${man(440, 216, '#f1ece0')}
    ${label(1, 134, 262)}${label(2, 246, 258)}${label(3, 390, 226)}${label(4, 508, 120)}${label(5, 278, 156)}
    <text x="624" y="340" font-size="12" text-anchor="end" fill="#fff">${esc(L.notToScale)}</text>
  </svg>
  <ol class="route-stops">${(L.stops || []).map(s => `<li>${esc(s)}</li>`).join('')}</ol>`;
}
