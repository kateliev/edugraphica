/*! edugraphica.org · © 2026 Vassil Kateliev
 *  PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
 *  Commercial use requires permission. See README for permitted uses. */
// Edugraphica explorer — makes the waiting pictures of loader.js from the model on screen (developer panel →
// Info → Loading pictures). Load the page fresh first: the pictures show the looks and controls as they are now.
// Returns [{ name, blob }]; the files go to <microsite>/poster/.
import { POSTERS } from './loader.js';

const BLUR = [['-1', 360, 1.6], ['-2', 180, 2.2], ['-3', 90, 3.2]];   // file suffix, shorter side limit by height (px), blur (px)

export async function makePosters({ THREE, stage, model }) {
  const { renderer, scene, camera } = stage, ratio = renderer.getPixelRatio(), fov = camera.fov;
  const pos = camera.position.clone(), quat = camera.quaternion.clone(), out = [];
  const toBlob = (c, q) => new Promise(r => c.toBlob(r, 'image/webp', q));
  const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  for (const [kind, p] of Object.entries(POSTERS)) {
    const target = model.home.target.clone();
    if (p.width < p.height) target.y -= (model.home.tallDrop ?? .75) * .2;   // as homeView in ui.js
    model.root.position.y = 0; model.root.rotation.set(0, 0, 0); model.root.updateMatrixWorld();   // no rocking on the waves
    renderer.setPixelRatio(1); renderer.setSize(p.width, p.height, false);
    camera.clearViewOffset();
    camera.aspect = p.width / p.height;
    camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(fov) / 2) * p.zoomOut));
    camera.position.copy(model.home.pos).sub(model.home.target).multiplyScalar(p.step).add(target);
    camera.lookAt(target); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    stage.render();
    const sharp = canvasOf(p.width, p.height);
    sharp.getContext('2d').drawImage(renderer.domElement, 0, 0);   // at once: the drawing buffer does not last
    // back to the page's own view before anything waits
    camera.fov = fov; camera.position.copy(pos); camera.quaternion.copy(quat);
    renderer.setPixelRatio(ratio); dispatchEvent(new Event('resize'));
    out.push({ name: `${kind}.webp`, blob: await toBlob(sharp, .8) });
    for (const [suffix, h, blur] of BLUR) {
      const c = canvasOf(Math.round(h * p.width / p.height), h), g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(sharp, 0, 0, c.width, h);   // under the blurred one, which is see-through at its edges
      g.filter = `blur(${blur}px)`; g.drawImage(sharp, 0, 0, c.width, h);
      out.push({ name: `${kind}${suffix}.webp`, blob: await toBlob(c, .85) });
    }
  }
  return out;
}

export async function downloadPosters(E) {
  for (const { name, blob } of await makePosters(E)) {
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    await new Promise(r => setTimeout(r, 200));   // browsers drop downloads that come all at once
  }
}
