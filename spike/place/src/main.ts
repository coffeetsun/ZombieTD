import * as THREE from 'three';
import { Raw, P, build, loadLast, saveLast, search } from './place';
import { fetchPlace } from './overture';
import { Buildings, Walls, flatMesh, tagMesh, treeMesh } from './world';
import { CH, COLS, CW, IDLE, WALK, personSheet } from './person';
import { fixture } from './fixture';
import { S } from './strings';

const app = document.getElementById('app')!;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, any> = {}, ...kids: (Node | string)[]) => {
  const e = document.createElement(tag); Object.assign(e, props); e.append(...kids); return e;
};
const credit = () => el('div', { className: 'credit' }, el('a', { href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noopener', textContent: '© OpenStreetMap contributors' }), ', ', el('a', { href: 'https://overturemaps.org', target: '_blank', rel: 'noopener', textContent: 'Overture Maps Foundation' }));

// ================= start screen =================
const SPARSE = 30; // fewer buildings than this is a field, a sea or the middle of a region
let radius = 600, busy = false, asked = 0, stopWorld: (() => void) | undefined;
const status = el('p', { id: 'status' }), results = el('div', { id: 'results' });
status.setAttribute('role', 'status');
const say = (t: string, err = false) => { status.textContent = t; status.className = err ? 'err' : ''; };
const q = el('input', { type: 'search', enterKeyHint: 'search', autocomplete: 'off', id: 'q' });
const lat = el('input', { inputMode: 'text', placeholder: S.lat, autocomplete: 'off', ariaLabel: S.lat }), lon = el('input', { inputMode: 'text', placeholder: S.lon, autocomplete: 'off', ariaLabel: S.lon });
const searchBtn = el('button', { type: 'submit', className: 'main', textContent: S.searchBtn });
const searchForm = el('form', {}, el('label', { htmlFor: 'q', textContent: S.search }), el('div', { className: 'row' }, q, searchBtn));
const coordForm = el('form', {}, el('label', { textContent: S.coords }), el('div', { className: 'row' }, lat, lon, el('button', { type: 'submit', textContent: S.go })));
const radii = el('div', { className: 'row' }, ...[400, 600, 1000].map(r => el('button', { type: 'button', textContent: r + ' 米', className: r === radius ? 'on' : '', onclick: (e: Event) => { radius = r; for (const b of radii.children) b.className = ''; (e.target as HTMLElement).className = 'on'; } })));
const resume = el('button', { type: 'button', className: 'main', textContent: S.resume, hidden: true });
const demo = el('button', { type: 'button', textContent: S.demo, onclick: () => guard(async () => { await enter(fixture('small')); }) });
const start = el('div', { id: 'start' }, el('div', {}, el('h1', { textContent: S.title }), el('p', { textContent: S.intro }), resume, searchForm, results, coordForm,
  el('div', {}, el('label', { textContent: S.radius }), radii), status, el('p', { textContent: S.private }), el('div', { className: 'row' }, demo), credit()));
app.append(start);

async function guard(f: () => Promise<void>) {
  if (busy) return; busy = true;
  start.querySelectorAll('button').forEach(b => b.disabled = true);
  try { await f(); } catch (e) { say((e as Error).message, true); }
  finally { busy = false; start.querySelectorAll('button').forEach(b => b.disabled = false); }
}
let lastSearch = 0;
searchForm.onsubmit = e => {
  e.preventDefault(); const text = q.value.trim(); if (!text) return; q.blur();
  guard(async () => {
    say(S.searching); results.replaceChildren();
    await new Promise(r => setTimeout(r, Math.max(0, lastSearch + 1100 - Date.now()))); lastSearch = Date.now(); // one request a second at most
    const found = await search(text).catch(() => { throw new Error(S.searchFail); });
    if (!found.length) return say(S.noResults, true);
    say(''); results.replaceChildren(...found.map(f => el('button', { type: 'button', textContent: f.name + (f.wide ? S.wide : ''), onclick: () => go(f.lat, f.lon, f.name) })));
  });
};
coordForm.onsubmit = e => {
  e.preventDefault(); const a = parseFloat(lat.value), b = parseFloat(lon.value);
  if (!(Math.abs(a) <= 85 && Math.abs(b) <= 180)) return say(S.badCoords, true);
  lat.blur(); lon.blur(); go(a, b, '');
};
const go = (a: number, b: number, name: string) => guard(async () => {
  const last = await loadLast().catch(() => undefined);
  asked = performance.now();
  if (last && last.lat === a && last.lon === b && last.radius === radius) { await enter({ ...last, from: 'cache' }); return; }
  const raw = await fetchPlace(a, b, radius, name, say);
  if (!await enter(raw)) return;
  await saveLast(raw).catch(() => {}); refreshResume();
});
async function refreshResume() { const l = await loadLast().catch(() => undefined); resume.hidden = !l; }
resume.onclick = () => guard(async () => { asked = performance.now(); const l = await loadLast(); if (l) await enter({ ...l, from: 'cache' }); });
refreshResume();

async function enter(raw: Raw, force = false): Promise<boolean> {
  say(S.building); await new Promise(r => setTimeout(r, 30));
  const place = build(raw), n = place.buildings.length;
  if (n < SPARSE && !force) {
    say(S.sparse(raw.radius, n), true);
    if (n) results.replaceChildren(el('button', { type: 'button', textContent: S.anyway, onclick: () => guard(async () => { await enter(raw, true); }) }));
    return false;
  }
  stopWorld?.(); stopWorld = world(raw, place); say(''); results.replaceChildren(); start.hidden = true;
  return true;
}

// ================= the world =================
type Q = 'high' | 'medium' | 'low';
const QUALITY = { high: { pr: 2, shadow: 2048, box: 170, far: 900 }, medium: { pr: 1.5, shadow: 1024, box: 110, far: 550 }, low: { pr: 1, shadow: 0, box: 0, far: 320 } };

function world(raw: Raw, place: ReturnType<typeof build>) {
  const ac = new AbortController(), on = { signal: ac.signal };
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.info.autoReset = false;
  const canvas = renderer.domElement, scene = new THREE.Scene(), sky = new THREE.Color('#3a3643');
  scene.background = sky; const fog = scene.fog = new THREE.Fog(sky, 100, 900);
  const cam = new THREE.PerspectiveCamera(40, 1, 1, 1500);
  scene.add(new THREE.HemisphereLight('#a9b4d6', '#4a4036', 1.7));
  const sun = new THREE.DirectionalLight('#ffb377', 2.6), SUN = new THREE.Vector3(-0.62, 0.62, 0.5).normalize();
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.35; scene.add(sun, sun.target);

  const flat = flatMesh(place), blds = new Buildings(place.bodies, place.buildings.length, scene), trees = treeMesh(place.trees), tags = tagMesh(place), walls = new Walls(place);
  scene.add(flat, tags); if (trees) scene.add(trees);

  // person
  const tex = new THREE.CanvasTexture(personSheet()); tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace; tex.repeat.set(1 / COLS, 1 / 3);
  const me = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, fog: false }));
  const gc = document.createElement('canvas'); gc.width = gc.height = 128; const gg = gc.getContext('2d')!, gr = gg.createRadialGradient(64, 64, 2, 64, 64, 64);
  gr.addColorStop(0, 'rgba(243,198,101,.5)'); gr.addColorStop(1, 'rgba(243,198,101,0)'); gg.fillStyle = gr; gg.fillRect(0, 0, 128, 128);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(12, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(gc), transparent: true, depthWrite: false }));
  const foot = new THREE.Mesh(new THREE.CircleGeometry(0.4, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.45, depthWrite: false })); foot.renderOrder = 1;
  const mark = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.85, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f3c665', transparent: true, depthWrite: false, fog: false })); mark.visible = false; mark.renderOrder = 2;
  for (const m of [glow, foot, mark]) m.position.y = 0.05;
  scene.add(me, glow, foot, mark);

  let at: P = walls.start(), goal: P | undefined, stuck = 0, walked = 0, dirX = 0, dirZ = 1;
  let yaw = 0, tilt = 0.38, dist = 21.5, size = 1.5; const focus = new THREE.Vector3(at[0], 1.2, at[1]); // person is 1.75 m times size; at 1.5 this view makes them a sixth of the screen's height
  const keys = new Set<string>();

  // ---- on-screen controls ----
  const stats = el('div', { id: 'stats' }), toast = el('div', { id: 'toast' }), dl = el('dl');
  const show = (t: string, ms = 2500) => { toast.textContent = t; toast.hidden = false; clearTimeout(tt); tt = window.setTimeout(() => toast.hidden = true, ms); }; let tt = 0;
  const tagBtn = el('button', { textContent: S.tags, className: 'on', onclick: () => { tags.visible = !tags.visible; tagBtn.className = tags.visible ? 'on' : ''; } });
  const statBtn = el('button', { textContent: S.stats, className: 'on', onclick: () => { stats.hidden = !stats.hidden; statBtn.className = stats.hidden ? '' : 'on'; } });
  const qBtns = (['high', 'medium', 'low'] as Q[]).map(k => el('button', { textContent: S.quality[k], onclick: () => setQ(k) }));
  const SIZES = [1, 1.25, 1.5, 2], sBtns = SIZES.map(k => el('button', { textContent: k + '×', onclick: () => setSize(k) }));
  function setSize(k: number) { size = k; foot.scale.setScalar(k); sBtns.forEach((b, i) => b.className = SIZES[i] === k ? 'on' : ''); }
  setSize(size);
  stats.append(dl, el('div', { className: 'cap', textContent: S.size }), el('div', { className: 'row' }, ...sBtns), el('div', { className: 'cap', textContent: S.qualityCap }), el('div', { className: 'row' }, ...qBtns));
  const hud = el('div', { id: 'hud' }, stats, el('div', { id: 'bar' }, tagBtn, statBtn, el('button', { textContent: S.back, onclick: () => { stop(); start.hidden = false; } })), toast, credit());
  app.append(canvas, hud); show(matchMedia('(pointer:coarse)').matches ? S.hint : S.hintPc, 7000);
  const vals: Record<string, HTMLElement> = {};
  const row = (k: string) => { const d = el('dd'); vals[k] = d; dl.append(el('dt', { textContent: k }), d); return d; };
  for (const k of [S.fps, S.worst, S.cpu, S.calls, S.tris, S.buildings, S.hReal, S.hLevels, S.hGuess, S.fetch, S.reqs, S.first]) row(k);
  if (raw.from === 'net') vals[S.reqs].textContent = `${raw.reqs} · ${raw.release}`; else vals[S.reqs].textContent = '—';
  const count = (s: string) => { const n = place.buildings.filter(b => b.src === s).length; return `${n}（${Math.round(n / place.buildings.length * 100)}%）`; };
  vals[S.buildings].textContent = String(place.buildings.length);
  vals[S.hReal].textContent = count('real'); vals[S.hLevels].textContent = count('levels'); vals[S.hGuess].textContent = count('guess');
  vals[S.fetch].textContent = `${(raw.bytes / 1e6).toFixed(2)} MB · ${raw.from === 'fixture' ? S.fake : (raw.ms / 1000).toFixed(1) + ' 秒' + (raw.from === 'cache' ? '（' + S.cached + '）' : '')}`;

  // ---- quality ----
  let ql = QUALITY.high, quality: Q = 'high';
  function resize() {
    const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, ql.pr)); renderer.setSize(w, h);
    cam.aspect = w / h; cam.updateProjectionMatrix(); (tags.material as THREE.ShaderMaterial).uniforms.view.value.set(w, h);
  }
  function setQ(k: Q) {
    quality = k; ql = QUALITY[k]; qBtns.forEach((b, i) => b.className = ['high', 'medium', 'low'][i] === k ? 'on' : '');
    sun.castShadow = ql.shadow > 0; sun.shadow.map?.dispose(); sun.shadow.map = null;
    if (ql.shadow) { sun.shadow.mapSize.set(ql.shadow, ql.shadow); const c = sun.shadow.camera; c.left = c.bottom = -ql.box; c.right = c.top = ql.box; c.near = 1; c.far = 1800; c.updateProjectionMatrix(); }
    lit.set(1e9, 0, 0); resize();
  }
  const lit = new THREE.Vector3(1e9, 0, 0);
  addEventListener('resize', resize, on); setQ('high');

  // ---- touch, mouse, keys ----
  const TURN = 0.006, limit = () => { tilt = Math.min(1.45, Math.max(-0.3, tilt)); dist = Math.min(260, Math.max(10, dist)); };
  const pts = new Map<number, { x: number; y: number }>(); let tap: { x: number; y: number; t: number } | undefined, two: { d: number; y: number; mode?: 'zoom' | 'tilt' } | undefined;
  const pair = () => { const [a, b] = [...pts.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), y: (a.y + b.y) / 2 }; };
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    tap = pts.size === 1 ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : undefined; two = pts.size === 2 ? pair() : undefined;
  }, on);
  canvas.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (pts.size === 1) {
      if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 10) return; // a finger is never perfectly still
      tap = undefined; yaw -= dx * TURN; if (e.pointerType === 'mouse') tilt += dy * 0.004;
    }
    p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 2 && two) {
      const n = pair();
      // Settle on pinch or tilt once, so a pinch does not also rock the view.
      if (!two.mode) { const a = Math.abs(n.d - two.d), b = Math.abs(n.y - two.y); if (Math.max(a, b) < 12) return; two = { ...n, mode: a > b ? 'zoom' : 'tilt' }; return; }
      if (two.mode === 'zoom') dist *= two.d / Math.max(20, n.d); else tilt += (n.y - two.y) * 0.005;
      two.d = n.d; two.y = n.y;
    }
    limit();
  }, on);
  const up = (e: PointerEvent) => {
    if (!pts.delete(e.pointerId)) return; two = undefined;
    if (e.type === 'pointerup' && tap && e.timeStamp - tap.t < 500) walkTo(tap.x, tap.y); tap = undefined;
  };
  canvas.addEventListener('pointerup', up, on); canvas.addEventListener('pointercancel', up, on);
  canvas.addEventListener('wheel', e => { e.preventDefault(); dist *= Math.exp(e.deltaY * 0.0012); limit(); }, { ...on, passive: false });
  for (const t of ['gesturestart', 'contextmenu']) document.addEventListener(t, e => { if (start.hidden) e.preventDefault(); }, on);
  addEventListener('keydown', e => { keys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); }, on);
  addEventListener('keyup', e => keys.delete(e.code), on); addEventListener('blur', () => keys.clear(), on);

  const ray = new THREE.Raycaster();
  function walkTo(x: number, y: number) {
    ray.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), cam);
    const o = ray.ray.origin, d = ray.ray.direction; if (d.y > -0.02) return;
    const gx = o.x - d.x * o.y / d.y, gz = o.z - d.z * o.y / d.y, t = blds.firstHit(o, gx, gz); // a tap on a wall means "go to that wall"
    goal = [o.x + (gx - o.x) * t, o.z + (gz - o.z) * t]; stuck = 0; mark.visible = true; mark.position.set(goal[0], 0.05, goal[1]);
  }

  // ---- loop ----
  const SPEED = 5; let last = performance.now(), n = 0, t0 = last, worst = 0, cpu = 0, calls = 0, tris = 0, tick = 0, running = true, edge = false;
  function walk(dt: number) {
    let mx = 0, mz = 0; const k = (a: string, b: string) => +(keys.has(a) || keys.has(b));
    const r = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), f = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown');
    if (r || f) { goal = undefined; mx = Math.cos(yaw) * r - Math.sin(yaw) * f; mz = -Math.sin(yaw) * r - Math.cos(yaw) * f; }
    else if (goal) { mx = goal[0] - at[0]; mz = goal[1] - at[1]; if (Math.hypot(mx, mz) < 0.15) goal = undefined; }
    if (!goal && !(r || f)) { mark.visible = false; walked = 0; return; }
    const l = Math.hypot(mx, mz) || 1; mx /= l; mz /= l; dirX = mx; dirZ = mz;
    let left = Math.min(SPEED * dt, goal ? l : Infinity); const from = at;
    while (left > 1e-4) { const s = Math.min(0.25, left); left -= s; const q = walls.move(at, mx * s, mz * s, 0.3 * size); if (Math.hypot(...q) > place.radius) { if (!edge) show(S.edge); edge = true; goal = undefined; break; } edge = false; at = q; }
    walked += Math.hypot(at[0] - from[0], at[1] - from[1]);
    if (goal) { const gain = l - Math.hypot(goal[0] - at[0], goal[1] - at[1]); stuck = gain < SPEED * dt * 0.15 ? stuck + dt : 0; if (stuck > 0.35) goal = undefined; }
  }
  function frame(now: number) {
    if (!running) return; requestAnimationFrame(frame);
    const c0 = performance.now(), gap = now - last, dt = Math.min(0.1, Math.max(0, gap / 1000)); last = now;
    walk(dt);
    focus.lerp(new THREE.Vector3(at[0], 1.2, at[1]), 1 - Math.exp(-dt * 9));
    // Tilting on past a low angle stops lowering the camera and looks up instead, with a wider view, so tower tops come in.
    const up = Math.max(0, (0.3 - tilt) / 0.6), rise = tilt > 0.3 ? tilt : 0.3 - up * 0.18, look = up * 0.45 - rise;
    cam.position.set(focus.x + Math.sin(yaw) * Math.cos(rise) * dist, focus.y + Math.sin(rise) * dist, focus.z + Math.cos(yaw) * Math.cos(rise) * dist);
    cam.fov = 40 + up * 22; cam.rotation.set(look, yaw, 0, 'YXZ'); cam.near = Math.max(0.5, dist * 0.04); cam.far = ql.far + dist; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    fog.near = dist + ql.far * 0.25; fog.far = ql.far + dist;
    for (const m of blds.meshes) { const s = m.geometry.boundingSphere!; m.visible = s.center.distanceTo(cam.position) - s.radius < cam.far; }

    // person: upright, turned to the camera, never smaller than a readable size
    const px = innerHeight / (2 * Math.tan(cam.fov * Math.PI / 360) * dist), tall = Math.max(1.75 * size, 34 / px);
    me.position.set(at[0], 0, at[1]); me.rotation.y = yaw; const side = dirX * Math.cos(yaw) - dirZ * Math.sin(yaw), away = -dirX * Math.sin(yaw) - dirZ * Math.cos(yaw);
    const pose = Math.abs(side) > 0.7 ? 2 : away > 0 ? 1 : 0, col = walked ? IDLE + Math.floor(walked / (0.42 * size)) % WALK : Math.floor(now / 700) % IDLE;
    me.scale.set(tall * CW / CH * (pose === 2 && side < 0 ? -1 : 1), tall / Math.max(0.45, Math.cos(rise)), 1); tex.offset.set(col / COLS, 1 - (pose + 1) / 3);
    foot.position.x = glow.position.x = at[0]; foot.position.z = glow.position.z = at[1];

    if (tick++ % 3 === 0) blds.look(cam.position, me.position, 1.75 * size, 0.28 * size); blds.step(dt);
    // The town does not move, so its shadows are only redrawn when the person has gone a little way.
    if (ql.shadow && Math.hypot(lit.x - at[0], lit.z - at[1]) > 12) { lit.set(at[0], 0, at[1]); sun.target.position.copy(lit); sun.position.copy(lit).addScaledVector(SUN, 900); renderer.shadowMap.needsUpdate = true; }
    (tags.material as THREE.ShaderMaterial).uniforms.me.value.copy(me.position);
    renderer.info.reset(); renderer.render(scene, cam);
    if (!dbg.first) { dbg.first = performance.now() - asked; vals[S.first].textContent = asked ? (dbg.first / 1000).toFixed(1) + ' 秒' : '—'; }

    n++; worst = Math.max(worst, gap); cpu += performance.now() - c0; calls = Math.max(calls, renderer.info.render.calls); tris = Math.max(tris, renderer.info.render.triangles);
    if (now - t0 > 500) {
      const v: any = { fps: n * 1000 / (now - t0), worst, cpu: cpu / n, calls, tris }; dbg.stats = v;
      vals[S.fps].textContent = v.fps.toFixed(0); vals[S.worst].textContent = worst.toFixed(0) + ' 毫秒'; vals[S.cpu].textContent = v.cpu.toFixed(1) + ' 毫秒'; vals[S.calls].textContent = String(calls); vals[S.tris].textContent = tris.toLocaleString();
      n = 0; t0 = now; worst = cpu = calls = tris = 0;
    }
  }
  const dbg: any = { stats: {}, place, walls, get at() { return at; }, get goal() { return goal; }, get yaw() { return yaw; }, get tilt() { return tilt; }, get dist() { return dist; }, get size() { return size; }, setSize, tallPx: () => me.scale.y, get quality() { return quality; }, cam, inside: () => walls.inside(at), faded: () => place.buildings.filter((_, i) => blds.isFaded(i)).length, raw, first: 0,
    view: (y: number, t: number, d: number) => { yaw = y; tilt = t; dist = d; }, put: (x: number, z: number) => { at = [x, z]; goal = undefined; } };
  (window as any).__spike = dbg;
  requestAnimationFrame(frame);
  function stop() {
    if (!running) return; running = false; ac.abort(); clearTimeout(tt); hud.remove(); canvas.remove();
    scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); const k = m.material as THREE.MeshBasicMaterial; k.map?.dispose(); k.dispose(); } });
    renderer.dispose(); renderer.forceContextLoss();
  }
  return stop;
}

const fx = new URLSearchParams(location.search).get('fixture');
if (fx) guard(async () => { await enter(fixture(fx === 'dense' ? 'dense' : 'small')); });
