/*! edugraphica.org · © 2026 Vassil Kateliev
 *  PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
 *  Commercial use requires permission. See README for permitted uses. */
// Edugraphica explorer — the waiting picture. While the model loads, the page shows a picture of its opening
// view, very blurred at first and sharper with time; then the real view takes its place.
// The page loads this file as its own module, before three.js, and has <div id="loading" data-poster="poster/">.
// That folder holds the pictures (posters.js makes them, from the developer panel):
//   wide.webp, tall.webp (phones) and three blurred steps of each: wide-1 (a little) … wide-3 (most).
// Building the model keeps the page's main thread busy for seconds. So nothing here is animated by script or by a
// blur filter: the steps lie on top of each other and only their opacity changes, which browsers animate apart.
import { pickLang, loadStrings, t } from '../core/i18n.js';

/* ---------------- the opening view (also used by ui.js and posters.js) ---------------- */
// How far the camera steps back from model.home, in times of its distance to the target.
// aspect = width / height of the view; covered = the share of its width under the side panels.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const homeStep = (aspect, covered) => aspect < 1 ? clamp(.95 / aspect, 1, 2.3) : clamp(.52 / (1 - covered), 1, 1.4);
// The pictures: step = the camera's step back, zoomOut = how much more than the view they show on every side
// (so they still fill the screen when the camera steps back further), width and height in pixels.
export const POSTERS = {
  wide: { step: 1, zoomOut: 1.4, width: 2400, height: 1290 },
  tall: { step: homeStep(.42, 0), zoomOut: 1, width: 900, height: 2143 },
};
export const FOLD_KEY = 'eg.fold';   // side panels the visitor has folded (ui.js)

/* ---------------- the picture on the page ---------------- */
const STEPS = ['-3', '-2', '-1', ''];   // from the most blurred to the sharp one
const FIRST = 10;                       // seconds a first visit is expected to take; later visits use the last time
const box = document.getElementById('loading');
const timeKey = `eg.load.${location.pathname.split('/').filter(Boolean)[0] || ''}`;
const t0 = performance.now();
let ready = Promise.resolve();

function place(layers, kind) {
  const w = box.clientWidth, h = box.clientHeight, p = POSTERS[kind];
  let folded = []; try { folded = (localStorage.getItem(FOLD_KEY) || '').split(','); } catch {}
  const phone = matchMedia('(max-width: 820px), (max-height: 500px)').matches;
  const rails = phone ? 0 : 2 * Math.max(...['parts', 'cardPanel'].map(id => folded.includes(id) ? 0 : document.getElementById(id)?.offsetWidth || 0));
  // as large as the model will stand in the view, and never smaller than the screen
  const ph = Math.max(h * p.zoomOut * p.step / homeStep(w / h, rails / w), h, w * p.height / p.width);
  layers.style.height = `${ph}px`; layers.style.width = `${ph * p.width / p.height}px`;
}

function show() {
  const kind = box.clientWidth < box.clientHeight ? 'tall' : 'wide';
  let last = 0; try { last = +localStorage.getItem(timeKey); } catch {}
  const secs = clamp(last || FIRST, 1.2, 20);
  const layers = Object.assign(document.createElement('div'), { className: 'poster' });
  const imgs = STEPS.map((s, i) => {
    const img = Object.assign(new Image(), { alt: '', src: new URL(`${box.dataset.poster}${kind}${s}.webp`, document.baseURI).href });
    img.style.zIndex = STEPS.length - i;
    layers.append(img);
    return img;
  });
  place(layers, kind);
  box.prepend(layers);
  addEventListener('resize', () => place(layers, kind));
  const loaded = imgs.map(img => img.decode().then(() => true, () => false));
  loaded[0].then(ok => { if (ok) layers.classList.add('on'); });
  // A step fades when its turn comes, but never before the sharper one under it is there.
  const part = secs / (STEPS.length - 1);
  const fades = imgs.slice(0, -1).map((img, i) => loaded[i + 1].then(ok => {
    if (!ok) return;
    const late = (performance.now() - t0) / 1000;
    img.style.animation = `poster-clear ${part}s ${Math.max(0, i * part - late)}s ease-in-out both`;
  }));
  // Ready when everything is set and has been on screen once: from then on it runs without the main thread.
  ready = Promise.all(fades).then(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
}

// The words, in the visitor's language, long before the model has its own.
function words() {
  const lang = pickLang(), el = box.querySelector('[data-i18n]');
  document.documentElement.lang = lang;
  loadStrings('common', lang).then(S => { const s = t(S, el.dataset.i18n); if (s !== el.dataset.i18n) el.textContent = s; });
}

if (box) { words(); if (box.dataset.poster) show(); }

// The explorer waits for this before the heavy work (not for long: on a slow line the model matters more).
export const posterReady = () => Promise.race([ready, new Promise(r => setTimeout(r, 400))]);
// The model is on screen: the picture dissolves into it.
export function posterDone() {
  if (!box) return;
  try { if (!document.hidden) localStorage.setItem(timeKey, ((performance.now() - t0) / 1000).toFixed(1)); } catch {}
  box.classList.add('done');
  setTimeout(() => box.remove(), 900);
}
