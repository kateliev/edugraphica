/*! edugraphica.org · © 2026 Vassil Kateliev
 *  PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
 *  Commercial use requires permission. See README for permitted uses. */
// Scriptorium story — two figures. Words come from story.json → figureText.
//   plan  — the building with the places of the work, in the plan metres of scriptorium/model/scriptorium.js
//   quire — four folded sheets, one inside the other, make a quire of 8 leaves; quires make a book

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const DARK = '#33261d', FLOOR = '#e6dcc8', WORK = '#ecb77c', PAGE = '#f4ead0', LEATHER = '#7a3f2a', BRONZE = '#a98243', TABLE = '#a9784c';
const list = L => `<ol class="route-stops">${(L.stops || []).map(s => `<li>${esc(s)}</li>`).join('')}</ol>`;

export function plan(el, A) {
  const L = A.figureText?.plan || {}, r = (x0, z0, x1, z1, f) => `<rect x="${x0}" y="${z0}" width="${x1 - x0}" height="${z1 - z0}" fill="${f}"/>`;
  const BAY = 4.24, bay = i => .7 + i * (BAY + .6), pier = [0, 1, 2, 3].map(i => bay(i + 1) - .3);
  const stops = [[bay(1) + 2.12, 1.9], [bay(1) + 2.12, 9.3], [bay(3) + 2.12, 9.3], [13, 5.6], [bay(3) + 2.12, 1.9], [bay(4) + 2.12, 1.9]];
  el.innerHTML = `<svg viewBox="-17 -3.5 45 21" role="img" aria-label="${esc(L.aria)}">
    ${r(-15, 1.2, .2, 7.6, DARK)}${r(0, 0, 25, 11.2, DARK)}
    ${r(-14.3, 1.9, -9.4, 6.9, FLOOR)}${r(-8.7, 1.9, 0, 6.9, FLOOR)}${r(-9.5, 4.2, -8.6, 5.6, FLOOR)}
    ${r(.7, 3.1, 24.3, 8.1, WORK)}${[0, 1, 2, 3, 4].map(i => r(bay(i), .7, bay(i) + BAY, 3.2, FLOOR) + r(bay(i), 8, bay(i) + BAY, 10.5, FLOOR)).join('')}
    ${r(-.1, 4.1, .8, 5.9, FLOOR)}${r(24.2, 4.7, 25.1, 6.5, FLOOR)}
    ${pier.map(x => r(x - 1.25, 3.2, x + 1.25, 3.95, TABLE) + r(x - 1.25, 7.25, x + 1.25, 8, TABLE)).join('')}
    ${stops.map(([x, z], i) => `<g transform="translate(${x} ${z})"><circle r="1" fill="${DARK}"/><text y=".48" font-size="1.35" font-weight="700" text-anchor="middle" fill="#fff">${i + 1}</text></g>`).join('')}
    <text x="-4.4" y="4.2" font-size="1" text-anchor="middle" fill="${DARK}">${esc(L.antechamber)}</text><text x="-11.85" y="4.2" font-size=".84" text-anchor="middle" fill="${DARK}">${esc(L.store)}</text>
    <text x="25" y="13" font-size="1" text-anchor="end" style="fill:var(--ink-2)">${esc(L.yard)}</text>
    <g transform="translate(26.5 -.8)"><path d="M0 -1.8 L.8 .5 L0 0 L-.8 .5 Z" style="fill:var(--ink)"/><text y="2" font-size="1.3" font-weight="700" text-anchor="middle" style="fill:var(--ink)">${esc(L.north)}</text></g>
    <g transform="translate(-15 14.5)"><path d="M0 0 V.6 H10 V0" fill="none" style="stroke:var(--ink)" stroke-width=".15"/><text x="10.7" y=".8" font-size="1.2" style="fill:var(--ink)">10 m</text></g>
  </svg>${list(L)}`;
}

export function quire(el, A) {
  const L = A.figureText?.quire || {};
  const num = (n, x) => `<g transform="translate(${x} 186)"><circle r="12" style="fill:var(--accent)"/><text y="5" font-size="14" font-weight="700" text-anchor="middle" style="fill:var(--accent-ink)">${n}</text></g>`;
  const rules = (x, y, w, n) => [...Array(n)].map((_, i) => `<path d="M${x} ${y + i * 8} h${w}" stroke="#8a6f58" stroke-width="1.6"/>`).join('');
  const arrow = x => `<path d="M${x} 96 h22 m-7 -6 l7 6 l-7 6" fill="none" style="stroke:var(--ink-2)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  const fold = (d, k) => `<path d="M${292 - 48 + d} ${60 + d * .9} L292 ${126 + d * .2 - k} L${292 + 48 - d} ${60 + d * .9}" fill="none" stroke="${DARK}" stroke-width="5.5" stroke-linejoin="round"/><path d="M${292 - 48 + d} ${60 + d * .9} L292 ${126 + d * .2 - k} L${292 + 48 - d} ${60 + d * .9}" fill="none" stroke="${PAGE}" stroke-width="3.4" stroke-linejoin="round"/>`;
  el.innerHTML = `<svg viewBox="0 0 640 206" role="img" aria-label="${esc(L.aria)}">
    <rect x="24" y="56" width="140" height="88" fill="${PAGE}" stroke="${DARK}" stroke-width="1.5"/><path d="M94 56 V144" stroke="${DARK}" stroke-width="1.5" stroke-dasharray="5 4"/>${rules(34, 70, 48, 8)}${rules(106, 70, 48, 8)}
    ${arrow(190)}${[0, 9, 18, 27].map((d, i) => fold(d, i * 9)).join('')}
    ${arrow(362)}
    ${[0, 1, 2, 3, 4].map(i => `<rect x="410" y="${64 + i * 15}" width="70" height="12" rx="5" fill="${PAGE}" stroke="${DARK}" stroke-width="1.5"/>`).join('')}${[424, 445, 466].map(x => `<path d="M${x} 58 V146" stroke="${LEATHER}" stroke-width="3"/>`).join('')}
    ${arrow(500)}
    <rect x="540" y="48" width="76" height="102" rx="3" fill="${LEATHER}"/><rect x="616" y="54" width="7" height="90" fill="${PAGE}" stroke="${DARK}" stroke-width="1"/>
    <rect x="600" y="70" width="27" height="7" rx="2" fill="${BRONZE}"/><rect x="600" y="120" width="27" height="7" rx="2" fill="${BRONZE}"/><path d="M570 76 V122 M556 92 H584" stroke="${BRONZE}" stroke-width="5"/>
    ${num(1, 94)}${num(2, 292)}${num(3, 445)}${num(4, 580)}
  </svg>${list(L)}`;
}
