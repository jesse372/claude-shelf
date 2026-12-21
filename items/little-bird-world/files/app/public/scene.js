// Pip's island, full screen. A street-level view: the camera sits low behind Pip so the town towers around him.
// Drag to look around, pinch to move in and out. focus(placeId) flies the camera to a place; focus(null) returns to Pip.
// Draws: sky, sea, the island, roads, the town (places from the engine, with name boards), trees, lamps, flowers,
// clouds, everything Pip has built himself, and Pip.
import * as T from './vendor/three.module.js';
export function createWorld(container, state, town, opts = {}) {
  const SCALE = opts.scale || 2, places = town || [];
  const scene = new T.Scene(), renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15; container.prepend(renderer.domElement);
  const canvas = renderer.domElement; canvas.style.display = 'block'; canvas.style.touchAction = 'none';
  const camera = new T.PerspectiveCamera(52, 1, .3, 600);
  let yaw = .7, pitch = .3, dist = 13, focusId = null, lastTouch = 0, revision = -1, radius = state.terrain.radius, hatOn = null, skyKey = '';
  const target = new T.Vector3(state.position.x, 0, state.position.z);

  // ---------- light ----------
  const hemi = new T.HemisphereLight(0xdfeee8, 0x4a5a48, 2.2); scene.add(hemi);
  const sun = new T.DirectionalLight(0xffe2b8, 3.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 160 }); sun.shadow.normalBias = .06; scene.add(sun, sun.target);
  scene.fog = new T.Fog(0xbfd9e0, 70, 230);

  // ---------- materials + shapes ----------
  const materials = new Map(), material = c => { if (!materials.has(c)) materials.set(c, new T.MeshStandardMaterial({ color: c, roughness: 1, flatShading: true })); return materials.get(c); };
  const GLOW = ['#ffe9a8', '#ffe07a', '#fff1c4'];   // windows, the lighthouse lamp and street lamps light up at night
  const geo = { box: new T.BoxGeometry(1, 1, 1), sphere: new T.IcosahedronGeometry(.5, 2), cone: new T.ConeGeometry(.5, 1, 8), cylinder: new T.CylinderGeometry(.5, .5, 1, 12), torus: new T.TorusGeometry(.38, .12, 6, 16) };
  function add(g, c, pos, scale = [1, 1, 1], parent = scene, shadow = true) { const m = new T.Mesh(g, material(c)); m.position.set(...pos); m.scale.set(...scale); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m; }
  function parts(list, group) { for (const p of list) { const m = add(geo[p.shape], p.color, p.position, p.scale, group); if (p.shape === 'torus') m.rotation.x = Math.PI / 2; const r = p.rotation || [0, 0, 0]; m.rotation.x += r[0]; m.rotation.y += r[1]; m.rotation.z += r[2]; } }
  // the same "random" island every time
  let seed = 20261214; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

  // ---------- sea + island ----------
  const disc = new T.CylinderGeometry(1, 1, 1, 72), disc2 = new T.CylinderGeometry(1, .97, 1, 72);
  const ocean = add(new T.PlaneGeometry(1400, 1400), state.terrain.water, [0, -1.2, 0], [1, 1, 1], scene, false); ocean.rotation.x = -Math.PI / 2;
  const shallows = add(disc, '#3f8f96', [0, -1.12, 0], [1, .1, 1], scene, false);
  const land = add(disc, state.terrain.color, [0, -.14, 0], [1, 1, 1], scene, false), sand = add(disc2, state.terrain.sand, [0, -.52, 0], [1, 1, 1], scene, false), rock = add(disc2, '#6e8880', [0, -.95, 0], [1, 1, 1], scene, false);
  // far-off islets so the horizon is not empty
  for (const [a, d, s] of [[.4, 190, 16], [2.1, 230, 24], [3.6, 170, 12], [5.2, 260, 30]]) { add(geo.cone, '#5f8a6a', [Math.sin(a) * d, 3, Math.cos(a) * d], [s * 2.4, s, s * 2], scene, false); add(disc, '#d9c79a', [Math.sin(a) * d, -1, Math.cos(a) * d], [s * 1.5, .5, s * 1.3], scene, false); }

  // ---------- roads: a ring road, spokes from home, and a lane to every door ----------
  const roads = new T.Group(); scene.add(roads); const segs = [];
  function road(x1, z1, x2, z2, w = 2.4) { const len = Math.hypot(x2 - x1, z2 - z1); if (len < .5) return; const m = add(geo.box, '#dccca2', [(x1 + x2) / 2, .125, (z1 + z2) / 2], [w, .035, len + w * .5], roads, false); m.rotation.y = Math.atan2(x2 - x1, z2 - z1); segs.push([x1, z1, x2, z2, w]); }
  const RING = 38, N = 56; for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, b = (i + 1) / N * Math.PI * 2; road(Math.sin(a) * RING, Math.cos(a) * RING, Math.sin(b) * RING, Math.cos(b) * RING, 2.8); }
  const SQUARE = { x: 20, z: -17 }; add(disc, '#e2d4b0', [SQUARE.x, .11, SQUARE.z], [11, .05, 11], roads, false);
  const VILLAGE = ['bakery', 'cafe', 'toyshop', 'bookshop', 'hatshop', 'market', 'postoffice'];
  for (const a of [Math.atan2(SQUARE.x, SQUARE.z), 0, Math.PI * .5, Math.PI, -Math.PI * .5, -2.25]) road(0, 0, Math.sin(a) * RING, Math.cos(a) * RING, 2.6);
  for (const p of places) {
    if (p.id === 'home') continue; const r = Math.hypot(p.x, p.z), door = { x: p.x * (1 - 4 / r), z: p.z * (1 - 4 / r) };
    if (VILLAGE.includes(p.id)) road(door.x, door.z, SQUARE.x, SQUARE.z, 2); else road(door.x, door.z, p.x / r * RING, p.z / r * RING, 2);
  }
  const nearRoad = (x, z, pad) => segs.some(([x1, z1, x2, z2, w]) => { const dx = x2 - x1, dz = z2 - z1, l = dx * dx + dz * dz, t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / l)); return Math.hypot(x - x1 - t * dx, z - z1 - t * dz) < w / 2 + pad; });
  const nearPlace = (x, z, pad) => places.some(p => Math.hypot(p.x - x, p.z - z) < (p.id === 'home' ? 9 : p.id === 'beach' ? 16 : 10) + pad) || Math.hypot(SQUARE.x - x, SQUARE.z - z) < 11 + pad;
  const free = (pad) => { for (let i = 0; i < 40; i++) { const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * (radius - 3), x = Math.sin(a) * r, z = Math.cos(a) * r; if (!nearRoad(x, z, pad) && !nearPlace(x, z, pad)) return [x, z]; } return null; };

  // ---------- scenery (instanced, so hundreds of trees cost almost nothing) ----------
  const dummy = new T.Object3D(), col = new T.Color();
  function scatter(geometry, count, fn, shadow = true) { const m = new T.InstancedMesh(geometry, new T.MeshStandardMaterial({ roughness: 1, flatShading: true }), count); let n = 0; for (let i = 0; i < count; i++) { const c = fn(dummy, i); if (!c) continue; dummy.updateMatrix(); m.setMatrixAt(n, dummy.matrix); m.setColorAt(n, col.set(c)); n++; } m.count = n; m.castShadow = shadow; m.receiveShadow = true; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; scene.add(m); return m; }
  const trees = []; for (let i = 0; i < 190; i++) { const s = free(1.6); if (s) trees.push({ x: s[0], z: s[1], h: 2.2 + rnd() * 2.6, pine: rnd() < .3, hue: rnd() }); }
  scatter(geo.cylinder, trees.length, (d, i) => { const t = trees[i]; d.position.set(t.x, t.h / 2, t.z); d.scale.set(.38, t.h, .38); d.rotation.set(0, 0, 0); return '#7a6650'; });
  scatter(geo.sphere, trees.length, (d, i) => { const t = trees[i]; if (t.pine) return null; d.position.set(t.x, t.h + .9, t.z); d.scale.set(t.h * 1.05, t.h * .95, t.h * 1.0); d.rotation.set(0, t.hue * 6, 0); return ['#6f9f63', '#7fae6c', '#5f8f58', '#8dba72'][Math.floor(t.hue * 4)]; });
  scatter(geo.sphere, trees.length, (d, i) => { const t = trees[i]; if (t.pine) return null; d.position.set(t.x - t.h * .28, t.h + 1.6, t.z + .2); d.scale.set(t.h * .7, t.h * .6, t.h * .7); return ['#86b874', '#93c27c', '#74a866', '#a0cc82'][Math.floor(t.hue * 4)]; });
  scatter(geo.cone, trees.length, (d, i) => { const t = trees[i]; if (!t.pine) return null; d.position.set(t.x, t.h + 1, t.z); d.scale.set(t.h * .9, t.h * 1.5, t.h * .9); d.rotation.set(0, 0, 0); return ['#3f7a5c', '#4a8a66'][i % 2]; });
  scatter(geo.sphere, 110, (d) => { const s = free(.6); if (!s) return null; const k = .7 + rnd() * .9; d.position.set(s[0], k * .32, s[1]); d.scale.set(k * 1.3, k * .8, k * 1.1); return ['#6a9a5c', '#78a866', '#5d8c54'][Math.floor(rnd() * 3)]; });
  scatter(geo.sphere, 60, (d) => { const s = free(.4); if (!s) return null; const k = .4 + rnd() * .9; d.position.set(s[0], k * .2, s[1]); d.scale.set(k * 1.2, k * .6, k); d.rotation.set(rnd(), rnd(), 0); return ['#8f9a96', '#7f8a86', '#a3aaa5'][Math.floor(rnd() * 3)]; });
  scatter(geo.sphere, 420, (d) => { const s = free(.2); if (!s) return null; d.position.set(s[0], .2, s[1]); d.scale.set(.28, .24, .28); return ['#e86a8a', '#ffd27a', '#f3ede4', '#b48ae8', '#ff9a5a'][Math.floor(rnd() * 5)]; }, false);
  // street lamps along the spokes and round the square
  const lamps = []; for (const [x1, z1, x2, z2, w] of segs.filter(s => s[4] === 2.6)) { const len = Math.hypot(x2 - x1, z2 - z1), nx = (z2 - z1) / len, nz = -(x2 - x1) / len; for (let d = 8; d < len - 2; d += 11) lamps.push([x1 + (x2 - x1) * d / len + nx * 1.9, z1 + (z2 - z1) * d / len + nz * 1.9]); }
  for (let i = 0; i < 8; i++) lamps.push([SQUARE.x + Math.sin(i * .785) * 9.5, SQUARE.z + Math.cos(i * .785) * 9.5]);
  scatter(geo.cylinder, lamps.length, (d, i) => { d.position.set(lamps[i][0], 1.5, lamps[i][1]); d.scale.set(.12, 3, .12); d.rotation.set(0, 0, 0); return '#3f4f5a'; });
  const lampHeads = new T.InstancedMesh(geo.sphere, new T.MeshStandardMaterial({ color: '#fff1c4', emissive: '#ffcf70', emissiveIntensity: 0, roughness: 1 }), lamps.length);
  lamps.forEach((l, i) => { dummy.position.set(l[0], 3.15, l[1]); dummy.scale.set(.42, .42, .42); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); lampHeads.setMatrixAt(i, dummy.matrix); }); scene.add(lampHeads);
  // a fountain in the middle of the square, and benches
  const fountain = new T.Group(); fountain.position.set(SQUARE.x, .12, SQUARE.z); scene.add(fountain);
  parts([{ shape: 'cylinder', color: '#cfd6d2', position: [0, .3, 0], scale: [4.2, .6, 4.2] }, { shape: 'cylinder', color: '#7fc4d0', position: [0, .56, 0], scale: [3.6, .12, 3.6] }, { shape: 'cylinder', color: '#cfd6d2', position: [0, 1, 0], scale: [.5, 1.6, .5] }, { shape: 'sphere', color: '#cfd6d2', position: [0, 1.95, 0], scale: [1.1, .5, 1.1] }], fountain);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + .5, g = new T.Group(); g.position.set(SQUARE.x + Math.sin(a) * 6, .12, SQUARE.z + Math.cos(a) * 6); g.rotation.y = a + Math.PI; scene.add(g); parts([{ shape: 'box', color: '#b89565', position: [0, .5, 0], scale: [1.9, .12, .6] }, { shape: 'box', color: '#b89565', position: [0, .9, -.26], scale: [1.9, .5, .1] }, { shape: 'box', color: '#6b5540', position: [-.8, .25, 0], scale: [.12, .5, .5] }, { shape: 'box', color: '#6b5540', position: [.8, .25, 0], scale: [.12, .5, .5] }], g); }
  // clouds
  const clouds = new T.Group(); scene.add(clouds); const cloudMat = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true, fog: false });
  for (let i = 0; i < 14; i++) { const g = new T.Group(); g.position.set((rnd() - .5) * 420, 42 + rnd() * 26, (rnd() - .5) * 420); const k = 5 + rnd() * 8; for (let j = 0; j < 4; j++) { const m = new T.Mesh(geo.sphere, cloudMat); m.position.set((j - 1.5) * k * .55, rnd() * k * .15, rnd() * k * .3); m.scale.set(k * (1 - Math.abs(j - 1.5) * .18), k * .5, k * .8); g.add(m); } clouds.add(g); }

  // ---------- the town ----------
  const tags = [];
  function board(text) { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#f5e7c6'; x.fillRect(0, 0, 512, 128); x.strokeStyle = '#4d3f2f'; x.lineWidth = 10; x.strokeRect(5, 5, 502, 118); x.fillStyle = '#3a2f24'; x.textAlign = 'center'; x.textBaseline = 'middle'; let size = 58; do { x.font = '700 ' + size + 'px Georgia, serif'; size -= 4; } while (x.measureText(text).width > 470 && size > 22); x.fillText(text, 256, 68); const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4; return new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide, fog: true }); }
  for (const p of places) {
    const g = new T.Group(); g.position.set(p.x, .12, p.z); g.rotation.y = p.id === 'home' ? 0 : Math.atan2(-p.x, -p.z); g.scale.setScalar(p.id === 'home' ? 1 : SCALE); scene.add(g); parts(p.parts, g);
    if (p.id === 'home') continue;
    // a name board on two posts beside the way in
    const s = new T.Group(); s.position.set(-2.4, 0, 2.1); g.add(s); add(geo.cylinder, '#6b5540', [-.75, .55, 0], [.08, 1.1, .08], s); add(geo.cylinder, '#6b5540', [.75, .55, 0], [.08, 1.1, .08], s); const b = new T.Mesh(new T.PlaneGeometry(1.9, .48), board(p.name)); b.position.set(0, 1.05, 0); s.add(b);
    const top = Math.max(1.2, ...p.parts.map(q => q.position[1] + q.scale[1] / 2)) * SCALE + 1; const el = document.createElement('div'); el.className = 'place-label'; el.textContent = p.name; container.append(el); tags.push({ el, p, top });
  }

  // ---------- everything Pip has built ----------
  const decor = new T.Group(); scene.add(decor);
  function sync() {
    if (revision === state.revision) return; revision = state.revision; radius = state.terrain.radius;
    land.scale.set(radius, .5, radius); sand.scale.set(radius + .5, .55, radius + .5); rock.scale.set(radius - .3, .5, radius - .3); shallows.scale.set(radius + 9, .1, radius + 9);
    land.material = material(state.terrain.color); sand.material = material(state.terrain.sand); ocean.material = material(state.terrain.water);
    decor.clear(); for (const o of state.objects) { const g = new T.Group(); g.position.set(o.x, .12, o.z); g.rotation.y = o.rotation || 0; decor.add(g); parts(o.parts, g); }
  }

  // ---------- Pip ----------
  const bird = new T.Group(); scene.add(bird); const body = new T.Group(); bird.add(body); bird.scale.setScalar(1.25);
  add(new T.SphereGeometry(.42, 20, 14), '#f3e5bf', [0, .64, 0], [1, 1.2, .9], body); add(new T.SphereGeometry(.31, 20, 14), '#f5e7c6', [0, 1.03, .13], [1, .95, 1], body);
  for (const sign of [-1, 1]) {
    const wing = add(new T.SphereGeometry(.23, 12, 8), '#5f9291', [sign * .34, .68, -.01], [.4, 1.28, .9], body); wing.rotation.z = sign * -.24;
    add(new T.SphereGeometry(.045, 12, 8), '#283b37', [sign * .17, 1.085, .38], [1, 1, 1], body); add(new T.SphereGeometry(.012, 8, 6), '#ffffff', [sign * .17 - .009, 1.098, .42], [1, 1, 1], body);
    add(new T.CylinderGeometry(.025, .025, .25, 5), '#cf9761', [sign * .15, .17, .03], [1, 1, 1], bird); add(new T.BoxGeometry(.14, .055, .23), '#dfaa70', [sign * .15, .07, .12], [1, 1, 1], bird);
  }
  const beak = add(new T.ConeGeometry(.095, .23, 5), '#e3a064', [0, .975, .47], [1, 1, 1], body); beak.rotation.x = Math.PI / 2;
  const crest = new T.Group(); body.add(crest); for (let i = 0; i < 3; i++) { const f = add(new T.ConeGeometry(.06, .25, 5), '#6b9b91', [(i - 1) * .07, 1.34, .04], [1, 1, 1], crest); f.rotation.x = -.3 - i * .15; }
  const tail = add(new T.ConeGeometry(.15, .45, 4), '#5f9291', [0, .6, -.43], [1, 1, 1], body); tail.rotation.x = -1;
  const hat = new T.Group(); hat.position.set(0, 1.3, .1); body.add(hat);
  function wear(id) {
    if (id === hatOn) return; hatOn = id; hat.clear(); const it = id && state.items && state.items[id]; crest.visible = !it; if (!it) return; const c = it.color;
    if (it.shape === 'straw') { add(geo.cylinder, c, [0, .02, 0], [.95, .04, .95], hat); add(geo.cylinder, c, [0, .13, 0], [.5, .2, .5], hat); }
    else if (it.shape === 'top') { add(geo.cylinder, c, [0, .02, 0], [.7, .04, .7], hat); add(geo.cylinder, c, [0, .25, 0], [.44, .45, .44], hat); }
    else if (it.shape === 'cone') { add(geo.cone, c, [0, .25, 0], [.42, .55, .42], hat); add(geo.sphere, '#ffe07a', [0, .55, 0], [.12, .12, .12], hat); }
    else { add(geo.sphere, c, [0, .02, 0], [.62, .5, .62], hat); add(geo.sphere, '#f3ede4', [0, .3, 0], [.16, .16, .16], hat); }
  }

  // ---------- Tuppence the hermit crab: trundles after him, or does whatever she is doing ----------
  const crab = new T.Group(); scene.add(crab); crab.scale.setScalar(1.15); const shell = new T.Group(); crab.add(shell);
  add(new T.SphereGeometry(.24, 14, 10), '#c98a5e', [0, .27, -.06], [1, .95, 1.05], shell); add(new T.SphereGeometry(.17, 12, 8), '#e0ad7f', [.05, .43, -.13], [1, .9, 1], shell); add(new T.SphereGeometry(.1, 10, 8), '#f0cfa5', [.09, .55, -.19], [1, 1, 1], shell);
  const face = new T.Group(); crab.add(face); add(new T.SphereGeometry(.13, 10, 8), '#e8664a', [0, .13, .17], [1.15, .75, 1], face);
  for (const q of [-1, 1]) { add(new T.CylinderGeometry(.014, .014, .15, 5), '#e8664a', [q * .06, .26, .23], [1, 1, 1], face); add(new T.SphereGeometry(.035, 8, 6), '#20302d', [q * .06, .35, .23], [1, 1, 1], face); add(new T.SphereGeometry(.07, 8, 6), '#e8664a', [q * .19, .1, .27], [1, .8, 1.35], face); for (let i = 0; i < 3; i++) { const l = add(new T.CylinderGeometry(.018, .012, .2, 4), '#d9583d', [q * (.17 + i * .02), .07, .1 - i * .1], [1, 1, 1], face, false); l.rotation.z = q * .95; } }
  const crabAt = { x: state.position.x + 1.4, z: state.position.z + 1 };
  function crabStep(p, t, dt) {
    const st = (state.pal || {}).state || 'following', away = st === 'ahead' ? -2.6 : st === 'close' ? .55 : st === 'busy' || st === 'digging' || st === 'staring' ? 2.3 : 1.5, h = bird.rotation.y + (st === 'close' ? .8 : .5);
    const gx = p.x - Math.sin(h) * away, gz = p.z - Math.cos(h) * away, dx = gx - crabAt.x, dz = gz - crabAt.z, d = Math.hypot(dx, dz), stay = st === 'sulking' && d < 9;
    if (d > 26) { crabAt.x = gx; crabAt.z = gz; } else if (d > .25 && !stay) { const v = Math.min(d, dt * (d > 4 ? 3.2 : 1.5)); crabAt.x += dx / d * v; crabAt.z += dz / d * v; crab.rotation.y = Math.atan2(dx, dz); }
    const moving = d > .3 && !stay; crab.position.set(crabAt.x, .13 + (moving && !reduced ? Math.abs(Math.sin(t * 16)) * .03 : 0) - (st === 'digging' && !moving ? .2 : 0), crabAt.z);
    face.visible = !(st === 'sulking' || (state.doing || {}).what === 'sleep'); shell.rotation.z = moving && !reduced ? Math.sin(t * 16) * .06 : 0; if (st === 'busy' && !moving && !reduced) crab.rotation.y += dt * .7;
  }
  // how his body moves for what he is doing
  const POSE = { sleep: 'lie', nap: 'lie', bask: 'lie', clouds: 'lie', rest: 'sit', tea: 'sit', cocoa: 'sit', soak: 'float', swim: 'float', dance: 'spin', roll: 'roll', dig: 'dig', weed: 'dig', make: 'work', knead: 'work', wash: 'work', stack: 'work', nets: 'work', polish: 'work', sandcastle: 'dig', busk: 'sway', listen: 'sway', talk: 'chat', say: 'chat', read: 'sit', browse: 'peer', look: 'peer', watch: 'sit', boats: 'sit', fish: 'sit', eat: 'dig', use: 'work', telescope: 'peer', stargaze: 'peer', 'fly-kite': 'hop', play: 'hop', swings: 'sway', wheel: 'sway', pal: 'sit' };
  function pose(t) {
    const now = Date.now(), k = !state.paused && state.doing && state.doing.until > now ? POSE[state.doing.what] || 'peer' : 'idle', talk = state.saying && state.saying.until > now; let y = Math.sin(t * 2.3) * .018, rx = 0, ry = 0, rz = 0;
    if (k === 'lie') { y = -.28 + Math.sin(t * 1.3) * .012; rx = .5; } else if (k === 'sit') { y = -.16 + Math.sin(t * 1.8) * .012; } else if (k === 'float') { y = -.34 + Math.sin(t * 1.6) * .05; rz = Math.sin(t * 1.1) * .08; } else if (k === 'spin') { ry = t * 4; y = Math.abs(Math.sin(t * 6)) * .2; } else if (k === 'roll') { rz = t * 5; y = .1; }
    else if (k === 'dig') { rx = .35 + Math.max(0, Math.sin(t * 6)) * .5; } else if (k === 'work') { rx = .18 + Math.sin(t * 7) * .1; y = Math.abs(Math.sin(t * 3.5)) * .03; } else if (k === 'sway') { rz = Math.sin(t * 2.6) * .2; } else if (k === 'peer') { rx = .12 + Math.sin(t * .8) * .1; ry = Math.sin(t * .6) * .6; } else if (k === 'hop') { y = Math.abs(Math.sin(t * 5)) * .3; } else if (k === 'idle') { ry = Math.sin(t * .45) * .5; }
    if (talk) { y += Math.abs(Math.sin(t * 9)) * .05; beak.scale.z = 1 + Math.abs(Math.sin(t * 14)) * .4; } else beak.scale.z = 1; body.position.y = y; body.rotation.set(rx, ry, rz);
  }

  // ---------- rain ----------
  const rp = new Float32Array(500 * 6); for (let i = 0; i < rp.length; i += 6) { rp[i] = rp[i + 3] = (Math.random() - .5) * 50; rp[i + 1] = Math.random() * 22; rp[i + 4] = rp[i + 1] - .4; rp[i + 2] = rp[i + 5] = (Math.random() - .5) * 50; }
  const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.BufferAttribute(rp, 3)); const rain = new T.LineSegments(rg, new T.LineBasicMaterial({ color: 0xd6e6ea, transparent: true, opacity: .45 })); scene.add(rain);

  // ---------- sky: a soft gradient that follows the real time in Perth ----------
  function sky(hour, rainy) {
    const night = hour >= 19.5 || hour < 5.2, gold = !night && (hour >= 17 || hour < 6.6), key = (night ? 'n' : gold ? 'g' : 'd') + (rainy ? 'r' : '') + state.terrain.sky; if (key === skyKey) return night; skyKey = key;
    const base = new T.Color(state.terrain.sky), top = night ? new T.Color('#101c44') : gold ? new T.Color('#5b7fb8') : new T.Color('#5fa8dc'), low = night ? new T.Color('#3a4f86') : gold ? new T.Color('#ffc59a') : new T.Color('#cfeaf2');
    top.lerp(base, .18); if (rainy) { top.lerp(new T.Color('#6f7f8a'), .6); low.lerp(new T.Color('#a8b4ba'), .6); }
    const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#' + top.getHexString()); g.addColorStop(.55, '#' + low.getHexString()); g.addColorStop(1, '#' + low.getHexString()); x.fillStyle = g; x.fillRect(0, 0, 4, 256);
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; scene.background = tex; scene.fog.color.copy(low);
    hemi.intensity = night ? 1.25 : gold ? 1.7 : 2.3; hemi.color.set(night ? 0x9fb4e8 : 0xdfeee8); sun.intensity = night ? .7 : rainy ? 1.2 : gold ? 2.6 : 3.3; sun.color.set(night ? 0x9ebfe0 : gold ? 0xffb77a : 0xffe2b8);
    for (const k of GLOW) { const m = material(k); m.emissive = new T.Color(night ? '#ffc860' : '#000000'); m.emissiveIntensity = night ? 1.1 : 0; } lampHeads.material.emissiveIntensity = night ? 1.6 : 0; cloudMat.color.set(night ? '#3a4a70' : gold ? '#ffe0c8' : '#ffffff');
    return night;
  }

  // ---------- looking around ----------
  let W = 320, H = 480;
  function resize() { W = container.clientWidth || 320; H = container.clientHeight || 480; renderer.setSize(W, H); camera.aspect = W / H; camera.fov = W < H ? 58 : 46; camera.updateProjectionMatrix(); }
  addEventListener('resize', resize); if (window.ResizeObserver) new ResizeObserver(resize).observe(container); resize();
  const touches = new Map(); let pinch = 0;
  canvas.addEventListener('pointerdown', e => { touches.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId); pinch = 0; lastTouch = performance.now(); });
  canvas.addEventListener('pointermove', e => {
    if (!touches.has(e.pointerId)) return; const [px, py] = touches.get(e.pointerId); lastTouch = performance.now();
    if (touches.size === 1) { yaw -= (e.clientX - px) * .006; pitch = T.MathUtils.clamp(pitch + (e.clientY - py) * .004, .06, 1.3); }
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.size === 2) { const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) dist = T.MathUtils.clamp(dist * pinch / d, 5, 120); pinch = d; }
  });
  const up = e => { touches.delete(e.pointerId); pinch = 0; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { e.preventDefault(); dist = T.MathUtils.clamp(dist + e.deltaY * .02, 5, 120); lastTouch = performance.now(); }, { passive: false });

  const label = container.querySelector('.pip-label') || { style: {} }; let previous = { ...state.position }, heading = 0; const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const v = new T.Vector3(), want = new T.Vector3();
  function tag(el, x, y, z, far) { v.set(x, y, z); const d = v.distanceTo(camera.position); v.project(camera); const sx = (v.x * .5 + .5) * W, sy = (-v.y * .5 + .5) * H, on = v.z < 1 && d < far && sx > 40 && sx < W - 40 && sy > 150 && sy < H - 190; el.style.opacity = on ? '1' : '0'; if (on) { el.style.left = sx + 'px'; el.style.top = sy + 'px'; } return on ? { x: sx, y: sy } : null; }
  return {
    get yaw() { return yaw; }, get focus() { return focusId; },
    pos() { let p = state.position; if (state.travel && !state.paused) { const tr = state.travel, f = T.MathUtils.clamp((Date.now() - tr.startedAt) / tr.duration, 0, 1); p = { x: tr.from.x + (tr.to.x - tr.from.x) * f, z: tr.from.z + (tr.to.z - tr.from.z) * f }; } return p; },
    focus_(id) { focusId = id; const p = places.find(q => q.id === id); if (p) { yaw = Math.atan2(-p.x, -p.z); pitch = .62; dist = 30; } else { dist = Math.min(dist, 16); } lastTouch = performance.now(); },
    overview() { focusId = '*'; pitch = 1.05; dist = 118; lastTouch = performance.now(); },
    render(t, dt) {
      sync(); wear(state.wearing || null); const night = sky(state.hour ?? 12, !!state.rain);
      const p = this.pos(), dx = p.x - previous.x, dz = p.z - previous.z, walking = Math.hypot(dx, dz) > .0005;
      bird.position.set(p.x, .13, p.z); if (walking) { heading = Math.atan2(dx, dz); bird.rotation.y = heading; } previous = { ...p };
      if (walking || reduced) { body.rotation.set(0, 0, 0); body.position.y = reduced ? 0 : Math.abs(Math.sin(t * 13)) * .09; } else pose(t); crabStep(p, t, dt);
      // what the camera looks at: Pip, a place you tapped on the map, or the middle of the island for the overview
      const fp = focusId === '*' ? { x: 0, z: 0 } : focusId ? places.find(q => q.id === focusId) || p : p; want.set(fp.x, 0, fp.z); target.lerp(want, Math.min(1, dt * 3.5));
      // left alone while he walks, the camera swings round behind him
      if (!focusId && walking && performance.now() - lastTouch > 5000) { let d = heading + Math.PI - yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); yaw += d * Math.min(1, dt * .8); }
      const cp = Math.cos(pitch); camera.position.set(target.x + Math.sin(yaw) * cp * dist, 1.6 + Math.sin(pitch) * dist, target.z + Math.cos(yaw) * cp * dist); camera.lookAt(target.x, 1.5, target.z);
      scene.fog.near = Math.max(60, dist * 1.4); scene.fog.far = Math.max(230, dist * 4);
      sun.position.set(target.x - 26, 52, target.z + 22); sun.target.position.copy(target); sun.target.updateMatrixWorld();
      const half = T.MathUtils.clamp(dist * 1.6, 30, 75); Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half }); sun.shadow.camera.updateProjectionMatrix();
      clouds.position.x = (t * .6) % 120 - 60;
      rain.visible = !!state.rain; rain.position.set(target.x, 0, target.z);
      if (state.rain && !reduced) { for (let i = 1; i < rp.length; i += 6) { rp[i] -= dt * 14; if (rp[i] < 0) rp[i] = 22; rp[i + 3] = rp[i] - .4; } rg.attributes.position.needsUpdate = true; }
      camera.updateMatrixWorld(); tag(label, p.x, 2.2, p.z, 80);
      const shown = []; for (const tg of [...tags].sort((m, n) => Math.hypot(m.p.x - target.x, m.p.z - target.z) - Math.hypot(n.p.x - target.x, n.p.z - target.z))) { const s = tag(tg.el, tg.p.x, tg.top, tg.p.z, focusId === '*' ? 400 : 75); if (!s) continue; const w = tg.p.name.length * 3.4 + 12; if (shown.some(o => Math.abs(o.x - s.x) < o.w + w && Math.abs(o.y - s.y) < 22)) tg.el.style.opacity = '0'; else shown.push({ ...s, w }); }
      renderer.render(scene, camera);
    },
  };
}
