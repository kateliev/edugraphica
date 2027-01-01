/*! edugraphica.org · © 2026 Vassil Kateliev
 *  PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
 *  Commercial use requires permission. See README for permitted uses. */
// Edugraphica explorer — panels, info card, toolbar, labels, picking, camera moves.
// All visible text comes from the i18n dictionaries passed in:
//   S = /i18n/<lang>/common.json (UI words), W = <site>/i18n/<lang>/site.json (microsite name),
//   M = <site>/i18n/<lang>/<ns>.json (model title, part names and texts), G = glossary language names.
import * as THREE from 'three';
import { t, applyDom } from '../core/i18n.js';
import { siteHref } from '../core/sitenav.js';
import { clamp, deg } from './geometry.js';
import { homeStep, FOLD_KEY } from './loader.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function createUI({ stage, registry, model, state, S, W, M, G, parts, groups, paints, places, lang }) {
  const { camera, controls, renderer } = stage;
  const canvas = renderer.domElement;
  const { PART, partObjs, pickables } = registry;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = id => document.getElementById(id);
  const card = $('card'), tip = $('tip'), listEl = $('partList'), labelsEl = $('labels');
  const name = id => M.parts?.[id]?.name || id;
  const gloss = id => G?.parts?.[id]?.name || '';

  applyDom([M, S]);
  const title = M.title || '';
  $('modelTitle').textContent = title;
  document.title = [M.pageTitle || title, t(S, 'site.name')].join(' · ');

  /* ---------------- parts list ---------------- */
  // Of a model with places (explorer.js) the list shows the places, or the parts of the open one under its name.
  const partsNow = () => places && state.place ? parts.filter(p => p.place === state.place) : parts;
  const placeText = id => M.places?.[id] || {}, L = key => t(M, `placeList.${key}`);
  const row = (text, cls, onClick, hover) => {
    const b = document.createElement('button'); b.className = `pbtn${cls}`; b.textContent = text;
    b.addEventListener('click', onClick);
    if (hover) { b.addEventListener('mouseenter', () => { hover(true); registry.applyLook(); }); b.addEventListener('mouseleave', () => { hover(false); registry.applyLook(); }); }
    return listEl.appendChild(b);
  };
  const heading = text => { const h = document.createElement('div'); h.className = 'grp eyebrow-label'; h.textContent = text; listEl.appendChild(h); };
  function renderList() {
    listEl.replaceChildren(); state.hover = state.hoverPlace = null;
    const top = places && !state.place;
    if (top) for (const id of places) row(placeText(id).name, '', () => setPlace(id, true), on => { state.hoverPlace = on ? id : null; });
    else {
      if (places) row(`← ${L('all')}`, ' back', () => setPlace(null, true));
      for (const g of groups) {
        const own = partsNow().filter(p => p.group === g); if (!own.length) continue;
        heading(t(M, `groups.${g}`));
        for (const p of own) { const b = row(name(p.id), p.sub ? ' sub' : '', () => choose(p.id, true), on => { state.hover = on ? p.id : null; }); b.dataset.id = p.id; b.setAttribute('aria-pressed', 'false'); }
      }
    }
    $('partCount').textContent = top ? t(M, 'placeList.count', { n: places.length }) : t(S, 'ui.partsCount', { n: partsNow().length });
    if (!places) return;
    const title = top ? L('title') : placeText(state.place).name;
    for (const el of [document.querySelector('#parts header h2'), folds.parts?.firstChild]) if (el) el.textContent = title;
    const tab = document.querySelector('.sheet-toggles [data-sheet="parts"]'); if (tab) tab.textContent = top ? L('title') : t(S, 'ui.parts');
    listEl.scrollTop = 0;
  }
  /* ---------------- phone sheets ----------------
     On phones the parts list and the info card are sheets of the same kind, standing on the bottom bar:
     closed at start, opened by their buttons (or by choosing a part). The bar's fold button shows the rest of
     the controls (.toolbar.open). One of the three is open at a time. Same condition as in explorer.css. */
  const PHONE = matchMedia('(max-width: 820px), (max-height: 500px)');
  const toolbarEl = document.querySelector('.toolbar'), moreBtn = $('barMore');
  const unfold = on => { toolbarEl.classList.toggle('open', on); moreBtn?.setAttribute('aria-expanded', String(on)); };
  const sheets = { parts: $('parts'), cardPanel: $('cardPanel') };
  function openSheet(id) {   // id = 'parts' | 'cardPanel' | null (close all)
    unfold(false);
    for (const [k, el] of Object.entries(sheets)) el.classList.toggle('open', k === id);
    document.querySelectorAll('.sheet-toggles [data-sheet]').forEach(b => b.setAttribute('aria-expanded', String(b.dataset.sheet === id)));
  }
  document.querySelectorAll('.sheet-toggles [data-sheet]').forEach(b => { b.onclick = () => openSheet(sheets[b.dataset.sheet].classList.contains('open') ? null : b.dataset.sheet); });
  if (moreBtn) moreBtn.onclick = () => { const on = !toolbarEl.classList.contains('open'); openSheet(null); unfold(on); };
  document.querySelectorAll('.sheet-close').forEach(b => { b.onclick = () => openSheet(null); });
  // choosing a part (list, model, label): select it, and on phones show its card; a tap beside the model closes everything
  function choose(id, focus) { select(id, focus); if (PHONE.matches) openSheet(id ? 'cardPanel' : null); }

  /* ---------------- folding the side panels (wide screens) ----------------
     Each panel folds into a slim row with its name; the browser remembers the choice. The info panel's row
     names the selected part, so a click on the model still says what it is. */
  const folds = {};
  let folded = []; try { folded = (localStorage.getItem(FOLD_KEY) || '').split(','); } catch {}
  for (const [id, el] of Object.entries(sheets)) {
    const b = document.createElement('button'); b.className = 'fold';
    b.innerHTML = '<span></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>';
    const set = on => {
      el.classList.toggle('folded', on); b.setAttribute('aria-expanded', String(!on));
      b.title = t(S, on ? 'ui.unfold' : 'ui.fold'); b.setAttribute('aria-label', `${b.title}: ${t(S, id === 'parts' ? 'ui.parts' : 'ui.info')}`);
    };
    b.onclick = () => {
      set(!el.classList.contains('folded'));
      try { localStorage.setItem(FOLD_KEY, Object.keys(sheets).filter(k => sheets[k].classList.contains('folded')).join()); } catch {}
      if (!userMoved) resetView();   // the opening view uses the free width
    };
    b.firstChild.textContent = t(S, id === 'parts' ? 'ui.parts' : 'ui.info');
    set(folded.includes(id)); el.prepend(b); folds[id] = b;
  }
  renderList();

  /* ---------------- info card ---------------- */
  const specHtml = (rows, cls = '') => rows?.length ? `<dl class="spec ${cls}">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : '';
  const factHtml = f => f ? `<div class="callout"><div class="eyebrow-label">${esc(t(S, 'ui.didYouKnow'))}</div><p>${esc(f)}</p></div>` : '';
  function overviewCard() {
    const o = M[model.overviewKey?.() || 'overview'] || {};   // a model with more than one state can have a card for each
    card.innerHTML = `
      <div class="eyebrow"><span class="chip">${esc(o.chip)}</span><span class="count">${esc(o.badge)}</span></div>
      <h2>${esc(o.heading)}</h2>
      <p>${esc(o.text)}</p>
      ${specHtml(o.spec, 'ov-more')}
      ${factHtml(o.fact)}
      <p class="note ov-more">${esc(o.hint)}</p>
      <div class="row"><button class="btn primary" id="tour">${esc(t(S, 'ui.startTour'))}</button>
        ${o.link ? `<a class="btn" href="${esc(siteHref(o.link.href, lang))}">${esc(o.link.label)}</a>` : ''}</div>`;
    $('tour').onclick = () => places ? setPlace(places[0], true) : select(parts[0].id, true);
  }
  function placeCard(id) {
    const p = placeText(id);
    card.innerHTML = `
      <div class="eyebrow"><span class="chip">${esc(L('chip'))}</span><span class="count">${places.indexOf(id) + 1} / ${places.length}</span></div>
      <h2>${esc(p.name)}</h2><div class="gloss" lang="${esc(G?._lang || '')}">${esc(G?.places?.[id]?.name || '')}</div>
      <p>${esc(p.text)}</p>${specHtml(p.spec)}${factHtml(p.fact)}${p.note ? `<p class="note">${esc(p.note)}</p>` : ''}
      <div class="row">
        <button class="btn primary" id="enter">${esc(L('enter'))}</button>
        <button class="btn" id="prev" aria-label="${esc(L('prev'))}">${esc(t(S, 'ui.prev'))}</button>
        <button class="btn" id="next" aria-label="${esc(L('next'))}">${esc(t(S, 'ui.next'))}</button>
        <button class="btn" id="close">${esc(L('all'))}</button>
      </div>`;
    $('enter').onclick = () => select(partsNow()[0].id, true);
    $('prev').onclick = () => step(-1); $('next').onclick = () => step(1); $('close').onclick = () => setPlace(null, true);
  }
  const homeCard = () => state.place ? placeCard(state.place) : overviewCard();
  function partCard(id) {
    const p = PART[id], s = M.parts?.[id] || {}, own = partsNow(), at = own.indexOf(parts[p.index]), first = places && at === 0, last = places && at === own.length - 1;   // the ends of a place lead out of it
    card.innerHTML = `
      <div class="eyebrow"><span class="chip">${esc(t(M, `groups.${p.group}`))}</span><span class="count">${at + 1} / ${own.length}</span></div>
      <h2>${esc(name(id))}</h2><div class="gloss" lang="${esc(G?._lang || '')}">${esc(gloss(id))}</div>
      <p>${esc(s.text)}</p>${specHtml(s.spec)}${factHtml(s.fact)}${s.note ? `<p class="note">${esc(s.note)}</p>` : ''}
      <div class="row">
        <button class="btn" id="prev" aria-label="${esc(first ? placeText(state.place).name : t(S, 'ui.prevAria'))}">${esc(t(S, 'ui.prev'))}</button>
        <button class="btn" id="focus">${esc(t(S, 'ui.zoom'))}</button>
        <button class="btn" id="next" aria-label="${esc(last ? L('next') : t(S, 'ui.nextAria'))}">${esc(last ? `${L('next')} →` : t(S, 'ui.next'))}</button>
        <button class="btn" id="close" ${state.place ? `>${esc(placeText(state.place).name)}` : `aria-label="${esc(t(S, 'ui.overviewAria'))}">${esc(t(S, 'ui.overview'))}`}</button>
      </div>
      <label class="check"><input type="checkbox" id="ghost" ${state.ghost ? 'checked' : ''}> ${esc(t(S, 'ui.fade'))}</label>`;
    $('prev').onclick = () => step(-1); $('next').onclick = () => step(1);
    $('focus').onclick = () => focusOn(id); $('close').onclick = () => select(null);
    $('ghost').onchange = e => { state.ghost = e.target.checked; registry.applyLook(); };
  }
  const after = (list, now, d) => { const i = list.indexOf(now); return list[i < 0 ? (d > 0 ? 0 : list.length - 1) : (i + d + list.length) % list.length]; };
  // to the next part; with places: between them while no part is chosen, from the last part to the next place, from the first back to the card of its own
  function step(d) {
    const ids = partsNow().map(p => p.id), end = ids[d > 0 ? ids.length - 1 : 0];
    if (places && !state.selected) setPlace(after(places, state.place, d), true);
    else if (places && state.selected === end) setPlace(d > 0 ? after(places, state.place, d) : state.place, true);
    else select(after(ids, state.selected, d), true);
  }
  // open a place (null = all of them): its parts fill the list and the camera turns round it
  function setPlace(id, focus) {
    if (state.selected) { state.selected = null; model.onSelect?.(null); }
    state.place = id; model.onPlace?.(id);
    renderList(); folds.cardPanel.firstChild.textContent = id ? placeText(id).name : t(S, 'ui.info');
    homeCard(); registry.applyLook();
    if (focus) resetView();
  }
  function select(id, focus) {
    if (places && id && PART[id].place !== state.place) setPlace(PART[id].place, false);
    state.selected = id;
    folds.cardPanel.firstChild.textContent = id ? name(id) : state.place ? placeText(state.place).name : t(S, 'ui.info');
    for (const b of listEl.querySelectorAll('.pbtn')) b.setAttribute('aria-pressed', String(b.dataset.id === id));
    if (id) { model.onSelect?.(id); partCard(id); listEl.querySelector(`[data-id="${id}"]`)?.scrollIntoView({ block: 'nearest' }); if (focus) focusOn(id); }
    else { model.onSelect?.(null); homeCard(); }
    registry.applyLook();
  }

  /* ---------------- camera ---------------- */
  let tween = null, userMoved = false;
  controls.addEventListener('start', () => { userMoved = true; });
  function moveTo(pos, target) { tween = { t: 0, dur: reduceMotion ? .001 : .9, p0: camera.position.clone(), t0: controls.target.clone(), p1: pos, t1: target }; }
  function focusOn(id) {
    const own = model.viewOf?.(id);   // the model's own view of a part that a look from outside does not show
    if (own) { moveTo(own.pos, own.target); return; }
    const box = new THREE.Box3();
    model.root.updateMatrixWorld(true);
    for (const o of partObjs[id] || []) box.expandByObject(o);
    if (box.isEmpty()) return;
    const c = box.getCenter(new THREE.Vector3()), r = Math.max(box.getSize(new THREE.Vector3()).length() / 2, .12 * Math.sqrt(stage.scale));
    const dir = camera.position.clone().sub(controls.target).normalize(), narrow = clamp(camera.aspect * 1.4, .5, 1);   // tall screens: fit the part to the width
    if (dir.y < .12) { dir.y = .25; dir.normalize(); }
    moveTo(c.clone().addScaledVector(dir, clamp(r / Math.sin(deg(camera.fov / 2)) / narrow * 1.05, controls.minDistance * 1.1, controls.maxDistance * .45)), c);
  }
  // Home view (with a place open: the view of that place), pulled back on tall narrow screens so the whole model fits between the header and the toolbar,
  // and on wide ones when the two columns leave less than half of the width free.
  function homeView() {
    const home = state.place ? model.placeView(state.place) : model.home;
    const a = camera.aspect, rails = PHONE.matches ? 0 : 2 * Math.max(...Object.values(sheets).map(el => el.classList.contains('folded') ? 0 : el.offsetWidth));   // the model stands in the middle, so the wider side counts
    const k = homeStep(a, rails / canvas.clientWidth);   // in loader.js: the waiting picture is as large as this view
    const tg = home.target.clone(); if (a < 1) tg.y -= (home.tallDrop ?? .75) * .2;   // small drop: the bars of a phone cover little
    return { pos: tg.clone().add(home.pos.clone().sub(home.target).multiplyScalar(k)), target: tg };
  }
  const resetView = () => { const h = homeView(); moveTo(h.pos, h.target); };
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); lift = -1;
    if (!userMoved && !tween) { const hv = homeView(); camera.position.copy(hv.pos); controls.target.copy(hv.target); }
  }
  addEventListener('resize', resize);
  const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  // While a sheet covers the lower part of a phone screen, the picture moves up by half of the covered height,
  // so what the camera looks at stands in the middle of the free part.
  let lift = 0;   // pixels now; -1 = set again (the size has changed)
  function liftStep(dt) {
    const w = canvas.clientWidth, h = canvas.clientHeight, el = PHONE.matches && w < h && Object.values(sheets).find(s => s.classList.contains('open'));
    const goal = el ? Math.round((h - el.offsetTop) / 2) : 0;
    if (lift === goal) return;
    lift = lift < 0 || reduceMotion || Math.abs(goal - lift) < 1 ? goal : lift + (goal - lift) * Math.min(1, dt * 8);
    if (lift) camera.setViewOffset(w, h, 0, lift, w, h); else camera.clearViewOffset();
  }
  function tweenStep(dt) {
    liftStep(dt);
    if (!tween) return;
    tween.t += dt / tween.dur; const k = ease(Math.min(1, tween.t));
    camera.position.lerpVectors(tween.p0, tween.p1, k); controls.target.lerpVectors(tween.t0, tween.t1, k);
    if (tween.t >= 1) tween = null;
  }

  /* ---------------- toolbar ---------------- */
  // The CSS keeps the columns (on phones the sheets) above the toolbar with this height.
  const appEl = $('app');
  new ResizeObserver(() => appEl.style.setProperty('--toolbar-h', `${toolbarEl.offsetHeight}px`)).observe(toolbarEl);
  const press = (el, on) => el.setAttribute('aria-pressed', String(on));

  // The model's own controls go in front of the standard buttons (Explode, Labels …).
  const ctl = {}, slot = $('explode');
  for (const c of model.controls || []) {
    const label = t(M, c.label);
    if (c.type === 'range') {
      const box = document.createElement('div'); box.className = 'ctl-range';
      box.innerHTML = `<label for="ctl-${c.id}" class="eyebrow-label"><span>${esc(label)}</span> <output id="ctl-${c.id}-out" for="ctl-${c.id}"></output></label>
        <input id="ctl-${c.id}" type="range" min="${c.min}" max="${c.max}" step="${c.step || 1}" value="${c.value}">`;
      const input = box.querySelector('input'), out = box.querySelector('output');
      const set = v => { c.set(v); out.textContent = c.format ? c.format(v) : String(v); out.title = out.textContent; };
      input.addEventListener('input', e => set(+e.target.value));
      ctl[c.id] = { el: box, set: v => { input.value = v; set(+input.value); }, value: () => +input.value };
      toolbarEl.insertBefore(box, slot); set(c.value);
    } else if (c.type === 'toggle') {
      const b = Object.assign(document.createElement('button'), { className: 'tg', id: `ctl-${c.id}`, textContent: label });
      if (c.title) b.title = t(M, c.title);
      let on = !!c.value; press(b, on);
      const set = v => { on = v; press(b, on); c.set(on); };
      b.onclick = () => set(!on);
      ctl[c.id] = { el: b, set, value: () => on };
      toolbarEl.insertBefore(b, slot); if (on) c.set(on);
    } else if (c.type === 'choice') {   // one of a few: a row of joined buttons
      const box = Object.assign(document.createElement('div'), { className: 'seg', id: `ctl-${c.id}` }); box.setAttribute('role', 'group'); box.setAttribute('aria-label', label);
      let val = c.value; const bs = c.options.map(([v, key]) => { const b = document.createElement('button'); b.textContent = t(M, key); b.dataset.value = v; press(b, v === val); b.onclick = () => set(v); box.appendChild(b); return b; });
      const set = v => { val = v; bs.forEach(b => press(b, b.dataset.value === v)); c.set(v); };
      ctl[c.id] = { el: box, set, value: () => val };
      toolbarEl.insertBefore(box, slot);
    } else if (c.type === 'button') {
      const b = Object.assign(document.createElement('button'), { className: 'btn primary', id: `ctl-${c.id}`, textContent: label });
      if (c.title) b.title = t(M, c.title);
      b.onclick = () => c.run();
      ctl[c.id] = { el: b, refresh: () => { b.disabled = c.enabled ? !c.enabled() : false; } };
      toolbarEl.insertBefore(b, slot);
    }
  }
  for (const c of model.controls || []) if (c.bar) ctl[c.id].el.classList.add('bar');   // stays in the folded phone bar
  const refreshControls = () => { for (const k in ctl) ctl[k].refresh?.(); };
  refreshControls();

  $('explode').onclick = e => { state.explodeTarget = state.explodeTarget ? 0 : 1; press(e.currentTarget, !!state.explodeTarget); };
  if (model.explode === false) $('explode').style.display = 'none';   // a model with its own way of taking itself apart
  $('labelsBtn').onclick = e => { state.labels = !state.labels; press(e.currentTarget, state.labels); labelsEl.hidden = !state.labels; };
  $('spin').onclick = e => { controls.autoRotate = !controls.autoRotate; press(e.currentTarget, controls.autoRotate); };
  $('reset').onclick = resetView;
  function setMode(m) {
    state.mode = m; if (!$('sceneWater')) return;   // a page without the two buttons: the model has scenes of its own (portable-engine)
    press($('sceneWater'), m === 'water'); press($('sceneStudio'), m === 'studio');
    stage.setMode(m, getComputedStyle(document.documentElement).getPropertyValue('--stage').trim());
    if (m === 'studio') { model.root.position.set(0, 0, 0); model.root.rotation.set(0, 0, 0); }
    model.onMode?.(m);
  }
  if ($('sceneWater')) { $('sceneWater').onclick = () => setMode('water'); $('sceneStudio').onclick = () => setMode('studio'); }
  const themeWatch = () => { if (state.mode === 'studio') setMode('studio'); };
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', themeWatch);
  new MutationObserver(themeWatch).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  const swEl = $('swatches');
  paints.forEach(([key, c], i) => {
    const b = document.createElement('button'), label = t(M, `colours.${key}`);
    b.style.background = c; b.title = label; b.setAttribute('aria-label', label); press(b, i === 0);
    b.onclick = () => { registry.paint(c); swEl.querySelectorAll('button').forEach(x => press(x, x === b)); };
    swEl.appendChild(b);
  });

  // Scene colour presets (stage palettes, names in M.looks): swatches of sky over sea beside Water/Studio.
  if (stage.palettes.length > 1) {
    const lk = Object.assign(document.createElement('div'), { className: 'sw', id: 'looks' });
    lk.setAttribute('role', 'group'); lk.setAttribute('aria-label', t(S, 'ui.look'));
    for (const p of stage.palettes) {
      const b = document.createElement('button'), label = t(M, `looks.${p.key}`);
      b.style.background = p.swatch || `linear-gradient(180deg, ${p.top}, ${p.horizon} 54%, ${p.shallow} 56%, ${p.deep})`;
      b.title = label; b.setAttribute('aria-label', label); press(b, p === stage.palette);
      b.onclick = () => { stage.setPalette(p.key); lk.querySelectorAll('button').forEach(x => press(x, x === b)); };
      lk.appendChild(b);
    }
    const seg = document.querySelector('.toolbar .seg'); if (seg) seg.after(lk); else toolbarEl.prepend(lk);
  }

  /* ---------------- 3D labels ---------------- */
  labelsEl.hidden = true;
  const labelItems = [...parts.filter(p => p.label), ...(places || []).map(id => ({ id, isPlace: true }))].map(p => {
    const el = document.createElement('button'); el.className = 'lbl'; el.innerHTML = `<i></i><span>${esc(p.isPlace ? placeText(p.id).name : name(p.id))}</span>`;
    el.onclick = () => p.isPlace ? visit(p.id) : choose(p.id, true); labelsEl.appendChild(el);
    return { id: p.id, el, place: p.isPlace ? null : p.place };
  });
  const _box = new THREE.Box3(), _v = new THREE.Vector3();
  function updateLabels() {
    if (!state.labels) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    for (const it of labelItems) {
      const hidden = (places && it.place !== state.place && !(it.place === null && !state.place)) || model.labelHidden?.(it.id, state);
      if (!hidden && !model.anchor?.(it.id, _v)) { _box.makeEmpty(); for (const o of partObjs[it.id] || []) _box.expandByObject(o); _box.getCenter(_v); }
      if (!hidden) _v.project(camera);
      const vis = !hidden && _v.z < 1 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1;
      it.el.style.display = vis ? '' : 'none';
      if (vis) it.el.style.transform = `translate(${(_v.x * .5 + .5) * w - 5}px, ${(-_v.y * .5 + .5) * h}px) translateY(-50%)`;
    }
  }

  /* ---------------- picking and hover ---------------- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let downAt = null, pending = null;
  // cut away at the hit point: outside any plane, or with clipIntersection outside all of them
  const clipped = (h) => [].concat(h.object.material).some(m => m.clippingPlanes?.length &&
    m.clippingPlanes[m.clipIntersection ? 'every' : 'some'](pl => pl.distanceToPoint(h.point) < 0));
  const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };   // a hidden group hides its meshes
  // a click on another building opens that building first; its parts come with the next click
  const elsewhere = id => places && id && PART[id].place !== state.place;
  function visit(id) { setPlace(id, true); if (PHONE.matches) openSheet('cardPanel'); }
  const clicked = id => elsewhere(id) ? visit(PART[id].place) : choose(id, false);
  function pick(ev) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    for (const h of ray.intersectObjects(pickables, false)) {
      const id = h.object.userData.part; if (!id || !shown(h.object)) continue;
      if (clipped(h)) continue;   // cut away: click through to what is behind
      // with other parts faded, click through them to the highlighted one
      if (state.ghost && state.selected && id !== state.selected && [].concat(h.object.material).some(m => m.transparent && m.opacity < .3 && !m.userData.helper)) continue;
      return id;
    }
    return null;
  }
  canvas.addEventListener('pointerdown', e => { downAt = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', e => { if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) <= 6) clicked(pick(e)); });
  canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') pending = e; });
  canvas.addEventListener('pointerleave', () => { state.hover = state.hoverPlace = null; tip.style.opacity = 0; registry.applyLook(); });
  function processHover() {
    if (!pending) return; const e = pending; pending = null;
    if (e.buttons) { tip.style.opacity = 0; return; }
    const id = pick(e);
    const place = elsewhere(id) ? PART[id].place : null, part = place ? null : id;
    if (part !== state.hover || place !== (state.hoverPlace || null)) { state.hover = part; state.hoverPlace = place; registry.applyLook(); }
    canvas.style.cursor = id ? 'pointer' : 'grab';
    if (id) { const r = canvas.getBoundingClientRect(); tip.textContent = place ? placeText(place).name : name(id); tip.style.left = (e.clientX - r.left) + 'px'; tip.style.top = (e.clientY - r.top) + 'px'; tip.style.opacity = 1; }
    else tip.style.opacity = 0;
  }
  addEventListener('keydown', e => {
    if (e.target.matches('input, select')) return;
    if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1); else if (e.key === 'Escape') { if (PHONE.matches && [toolbarEl, ...Object.values(sheets)].some(el => el.classList.contains('open'))) openSheet(null); else if (places && !state.selected && state.place) setPlace(null, true); else select(null); }
  });

  resize();
  overviewCard();
  const api = { select, focusOn, resetView, setMode, updateLabels, processHover, tweenStep, controls: ctl, refreshControls, refreshOverview: () => { if (!state.selected) homeCard(); },
    setPlace, fadePlaces: on => { state.placeFade = on; registry.applyLook(); } };
  model.bindUI?.(api);
  return api;
}
