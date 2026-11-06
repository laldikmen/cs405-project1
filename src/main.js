/**
 * Entry point: wires GPU, painting, camera, scene and UI together and runs
 * the render loop. You will edit this file a little (camera controls, views);
 * most of your work goes into src/math/ and src/scene/.
 *
 *   p_clip = P · V · M · p_object
 */
import './ui/style.css';
import { initWebGPU, showFatal } from './render/gpu.js';
import { Renderer } from './render/renderer.js';
import { Painting } from './render/painting.js';
import { createCamera, createInspectionCamera, viewProjection, orbit, zoom, frustumLines, pickPainting,
  flyTo, updateFlight, VIEWPOINT_NAMES } from './scene/camera.js';
import * as Q from './math/quat.js';
import { createScene } from './scene/scene.js';
import { createPainterCamera } from './scene/painterView.js';
import { createPanel } from './ui/panel.js';
import { Stats } from './ui/stats.js';
import { attachPointer } from './ui/input.js';
import { PAINTINGS, DEFAULT_PAINTING, paintingURL } from './config.js';
import * as mat4 from './math/mat4.js';

async function main() {
  const canvas = document.getElementById('gfx');
  const gpu = await initWebGPU(canvas);
  const renderer = new Renderer(gpu);
  const painting = new Painting(gpu);

  const params = new URLSearchParams(location.search);
  let current = PAINTINGS.find((p) => p.id === params.get('painting'))
    ?? PAINTINGS.find((p) => p.id === DEFAULT_PAINTING);
  await painting.load(paintingURL(current));

  /* ---------------- UI ---------------- */
  const panelRoot = document.getElementById('panel');
  const panel = createPanel(panelRoot);
  const title = document.createElement('h1');
  title.textContent = 'CS405 · Project 1';
  panelRoot.appendChild(title);
  const stats = new Stats(panelRoot);

  const pf = panel.folder('Painting');
  pf.select('painting', PAINTINGS.map((p) => ({ value: p.id, label: `${p.artist} — ${p.title}` })), current.id,
    async (id) => {
      current = PAINTINGS.find((p) => p.id === id);
      await painting.load(paintingURL(current));
      history.replaceState(null, '', `?painting=${id}`);
    });

  const camera = createCamera();
  const inspection = createInspectionCamera();
  const painterCam = createPainterCamera();   // bonus: matched to the painting's own perspective
  let view = 'main';   // which camera we look through
  const cf = panel.folder('Camera');
  const camStatus = cf.text('');
  const projection = cf.select('projection', ['perspective', 'orthographic'], camera.projection, (v) => (camera.projection = v));
  const camReadout = cf.text('');
  // try a tiny near (depth precision gets worse) or a near past the objects (they get cut off)
  const nearS = cf.slider('near', camera, 'near', 0.01, 2, 0.01);
  const farS = cf.slider('far', camera, 'far', 2, 100, 0.5);

  const vf = panel.folder('View');
  const viewSelect = vf.select('view', ['main', 'inspection', 'painter'], view, (v) => (view = v));
  vf.button('reset', () => {   // puts the camera and every part back to the start
    Object.assign(camera, createCamera());
    view = 'main';
    projection.set(camera.projection);   // keep the panel in sync with the camera
    viewSelect.set(view);
    nearS.update();
    farS.update();
    scene.reset();
  });
  vf.note(gpu.encodeSRGB ? 'sRGB: encoded in shader (fallback)' : 'sRGB: canvas -srgb view');

  // bonus 3: fly the main camera to a saved viewpoint (a slerp between two quaternions)
  const qf = panel.folder('Bonus · Quaternion camera');
  for (const name of VIEWPOINT_NAMES) qf.button(`fly: ${name}`, () => { view = 'main'; viewSelect.set('main'); flyTo(camera, name); });
  const qOut = qf.text('');

  const scene = createScene({ gpu, renderer, painting, panel, paintingId: () => current.id });

  /* -------------- input --------------- */
  // Part D: where the mouse points on the painting, seen through the camera we look through
  const looking = () => (view === 'inspection' ? inspection : view === 'painter' ? painterCam : camera);   // the camera we look through
  const pick = (e) => pickPainting(looking(), canvas.width / canvas.height, e.ndc);
  let editing = false;   // true while Shift-dragging a curve point
  attachPointer(canvas, {
    down(e) {
      const hit = e.shift && pick(e);
      editing = !!hit && scene.grab(hit);
    },
    // Part C: otherwise dragging moves the main camera, also while we watch it from the inspection view
    drag(e) {
      if (!editing) { orbit(camera, e.dx, e.dy); return; }
      const hit = pick(e);
      if (hit) scene.move(hit);
    },
    up() { editing = false; scene.release(); },
    wheel(e) { zoom(camera, e.delta); },
  });

  /* ------------ render loop ----------- */
  let last = performance.now();
  function frame(now) {
    stats.begin(now);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;

    scene.update(dt);
    updateFlight(camera, dt);

    const aspect = canvas.width / canvas.height;
    const vp = viewProjection(camera, aspect, painting.aspect);
    const inspecting = view === 'inspection';
    const shown = view === 'main' ? vp : viewProjection(looking(), aspect);
    camStatus.set(vp.fallback
      ? `PLACEHOLDER view (no camera yet)\n${vp.missing}`
      : `camera: P · V (${camera.projection})${view === 'main' ? '' : `\nseen from the ${view} camera`}`);
    camStatus.el.classList.toggle('warn', vp.fallback);
    camReadout.set(
      `eye    ${camera.eye.map((x) => x.toFixed(2)).join(', ')}\n` +
      `target ${camera.target.map((x) => x.toFixed(2)).join(', ')}\n` +
      `fovY ${(camera.fovY * 180 / Math.PI).toFixed(1)}°  near ${camera.near}  far ${camera.far}`
    );
    const { axis, angle } = Q.axisAngleOf(camera.rot);
    qOut.set(
      `q    (${camera.rot.map((x) => x.toFixed(3)).join(', ')})\n` +
      `     ${(angle * 180 / Math.PI).toFixed(1)}° about (${axis.map((x) => x.toFixed(2)).join(', ')})` +
      (camera.fly ? `\nflying… ${(camera.fly.t * 100).toFixed(0)}%` : '')
    );

    const paintingMVP = shown.fallback ? shown.matrix : mat4.multiply(shown.matrix, painting.model);
    const frustum = inspecting ? frustumLines(camera, aspect) : null;   // only visible from outside
    renderer.render((pass) => {
      painting.draw(pass, paintingMVP, renderer);
      scene.draw(pass, shown.matrix, frustum);
    });

    stats.end(renderer.stats);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

main().catch((e) => {
  console.error(e);
  showFatal(e.message ?? String(e));
});
