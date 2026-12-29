// Pip's island, full screen. A street-level view: the camera sits low behind Pip so the town towers around him.
// Drag to look around, pinch to move in and out. focus(placeId) flies the camera to a place; focus(null) returns to Pip.
// Draws: sky, sea, the island, roads, the town (places from the engine, with name boards), trees, lamps, flowers,
// clouds, everything Pip has built himself (places, machines, land), his boat, the mainland city, and Pip.
// The island and the city share one set of coordinates (shared/city.js); only the side being looked at is drawn.
import * as T from './vendor/three.module.js';
export function createWorld(container, state, town, opts = {}) {
  const SCALE = opts.scale || 2, places = (town || []).filter(p => p.region !== 'city'), base = places.filter(p => !p.own); let all = town || [];
  const CITY = opts.city || { x: 0, z: 430, block: 24, half: 4 };
  const scene = new T.Scene(), renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15; container.prepend(renderer.domElement);
  const canvas = renderer.domElement; canvas.style.display = 'block'; canvas.style.touchAction = 'none';
  const camera = new T.PerspectiveCamera(52, 1, .3, 900);
  let yaw = .7, pitch = .3, dist = 13, focusId = null, lastTouch = 0, revision = -1, radius = state.terrain.radius, hatOn = null, skyKey = '';
  const target = new T.Vector3(state.position.x, 0, state.position.z);

  // ---------- light ----------
  const hemi = new T.HemisphereLight(0xdfeee8, 0x4a5a48, 2.2); scene.add(hemi);
  const sun = new T.DirectionalLight(0xffe2b8, 3.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 160 }); sun.shadow.normalBias = .06; scene.add(sun, sun.target);
  scene.fog = new T.Fog(0xbfd9e0, 70, 230);

  const isle = new T.Group(), city = new T.Group(); scene.add(isle, city); let root = isle;

  // ---------- materials + shapes ----------
  const materials = new Map(), material = c => { if (!materials.has(c)) materials.set(c, new T.MeshStandardMaterial({ color: c, roughness: 1, flatShading: true })); return materials.get(c); };
  const GLOW = ['#ffe9a8', '#ffe07a', '#fff1c4'];   // windows, the lighthouse lamp and street lamps light up at night
  const geo = { box: new T.BoxGeometry(1, 1, 1), sphere: new T.IcosahedronGeometry(.5, 2), cone: new T.ConeGeometry(.5, 1, 8), cylinder: new T.CylinderGeometry(.5, .5, 1, 12), torus: new T.TorusGeometry(.38, .12, 6, 16) };
  function add(g, c, pos, scale = [1, 1, 1], parent = root, shadow = true) { const m = new T.Mesh(g, material(c)); m.position.set(...pos); m.scale.set(...scale); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m; }
  function parts(list, group) { for (const p of list) { const m = add(geo[p.shape], p.color, p.position, p.scale, group); if (p.glow) { m.material = glowMat(p.color); } if (p.shape === 'torus') m.rotation.x = Math.PI / 2; const r = p.rotation || [0, 0, 0]; m.rotation.x += r[0]; m.rotation.y += r[1]; m.rotation.z += r[2]; } }
  const glows = new Map(), glowMat = c => { if (!glows.has(c)) glows.set(c, new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .25, roughness: 1, flatShading: true })); return glows.get(c); };
  // the same "random" island every time
  let seed = 20261214; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

  // ---------- sea + island ----------
  const disc = new T.CylinderGeometry(1, 1, 1, 72), disc2 = new T.CylinderGeometry(1, .97, 1, 72);
  const ocean = add(new T.PlaneGeometry(2600, 2600), state.terrain.water, [0, -1.2, 0], [1, 1, 1], scene, false); ocean.rotation.x = -Math.PI / 2;
  const shallows = add(disc, '#3f8f96', [0, -1.12, 0], [1, .1, 1], scene, false);
  const land = add(disc, state.terrain.color, [0, -.14, 0], [1, 1, 1], scene, false), sand = add(disc2, state.terrain.sand, [0, -.52, 0], [1, 1, 1], scene, false), rock = add(disc2, '#6e8880', [0, -.95, 0], [1, 1, 1], scene, false);
  // far-off islets so the horizon is not empty
  for (const [a, d, s] of [[.4, 190, 16], [2.1, 230, 24], [3.6, 170, 12], [5.2, 260, 30]]) { add(geo.cone, '#5f8a6a', [Math.sin(a) * d, 3, Math.cos(a) * d], [s * 2.4, s, s * 2], scene, false); add(disc, '#d9c79a', [Math.sin(a) * d, -1, Math.cos(a) * d], [s * 1.5, .5, s * 1.3], scene, false); }

  // ---------- roads: a ring road, spokes from home, and a lane to every door ----------
  const roads = new T.Group(); isle.add(roads); const segs = [];
  function road(x1, z1, x2, z2, w = 2.4) { const len = Math.hypot(x2 - x1, z2 - z1); if (len < .5) return; const m = add(geo.box, '#dccca2', [(x1 + x2) / 2, .125, (z1 + z2) / 2], [w, .035, len + w * .5], roads, false); m.rotation.y = Math.atan2(x2 - x1, z2 - z1); segs.push([x1, z1, x2, z2, w]); }
  const RING = 38, N = 56; for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, b = (i + 1) / N * Math.PI * 2; road(Math.sin(a) * RING, Math.cos(a) * RING, Math.sin(b) * RING, Math.cos(b) * RING, 2.8); }
  const SQUARE = { x: 20, z: -17 }; add(disc, '#e2d4b0', [SQUARE.x, .11, SQUARE.z], [11, .05, 11], roads, false);
  const VILLAGE = ['bakery', 'cafe', 'toyshop', 'bookshop', 'hatshop', 'market', 'postoffice'];
  for (const a of [Math.atan2(SQUARE.x, SQUARE.z), 0, Math.PI * .5, Math.PI, -Math.PI * .5, -2.25]) road(0, 0, Math.sin(a) * RING, Math.cos(a) * RING, 2.6);
  for (const p of base) {
    if (p.id === 'home') continue; const r = Math.hypot(p.x, p.z), door = { x: p.x * (1 - 4 / r), z: p.z * (1 - 4 / r) };
    if (VILLAGE.includes(p.id)) road(door.x, door.z, SQUARE.x, SQUARE.z, 2); else road(door.x, door.z, p.x / r * RING, p.z / r * RING, 2);
  }
  const nearRoad = (x, z, pad) => segs.some(([x1, z1, x2, z2, w]) => { const dx = x2 - x1, dz = z2 - z1, l = dx * dx + dz * dz, t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / l)); return Math.hypot(x - x1 - t * dx, z - z1 - t * dz) < w / 2 + pad; });
  const nearPlace = (x, z, pad) => base.some(p => Math.hypot(p.x - x, p.z - z) < (p.id === 'home' ? 9 : p.id === 'beach' ? 16 : 10) + pad) || Math.hypot(SQUARE.x - x, SQUARE.z - z) < 11 + pad;
  const free = (pad) => { for (let i = 0; i < 40; i++) { const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * (radius - 3), x = Math.sin(a) * r, z = Math.cos(a) * r; if (!nearRoad(x, z, pad) && !nearPlace(x, z, pad)) return [x, z]; } return null; };

  // ---------- scenery (instanced, so hundreds of trees cost almost nothing) ----------
  const dummy = new T.Object3D(), col = new T.Color();
  const spread = [];
  function scatter(geometry, count, fn, shadow = true) { const m = new T.InstancedMesh(geometry, new T.MeshStandardMaterial({ roughness: 1, flatShading: true }), count), spots = []; let n = 0; for (let i = 0; i < count; i++) { dummy.rotation.set(0, 0, 0); const c = fn(dummy, i); if (!c) continue; dummy.updateMatrix(); spots.push([dummy.position.x, dummy.position.z]); m.setMatrixAt(n, dummy.matrix); m.setColorAt(n, col.set(c)); n++; } m.count = n; m.castShadow = shadow; m.receiveShadow = true; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.frustumCulled = false; root.add(m); if (root === isle) spread.push({ m, spots }); return m; }
  // trees make way for whatever he builds
  const none = new T.Matrix4().makeScale(0, 0, 0);
  function clearSpot(x, z, r) { for (const q of spread) { let hit = false; q.spots.forEach((s, i) => { if (Math.hypot(s[0] - x, s[1] - z) < r) { q.m.setMatrixAt(i, none); hit = true; } }); if (hit) q.m.instanceMatrix.needsUpdate = true; } }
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
  lamps.forEach((l, i) => { dummy.position.set(l[0], 3.15, l[1]); dummy.scale.set(.42, .42, .42); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); lampHeads.setMatrixAt(i, dummy.matrix); }); isle.add(lampHeads);
  // a fountain in the middle of the square, and benches
  const fountain = new T.Group(); fountain.position.set(SQUARE.x, .12, SQUARE.z); isle.add(fountain);
  parts([{ shape: 'cylinder', color: '#cfd6d2', position: [0, .3, 0], scale: [4.2, .6, 4.2] }, { shape: 'cylinder', color: '#7fc4d0', position: [0, .56, 0], scale: [3.6, .12, 3.6] }, { shape: 'cylinder', color: '#cfd6d2', position: [0, 1, 0], scale: [.5, 1.6, .5] }, { shape: 'sphere', color: '#cfd6d2', position: [0, 1.95, 0], scale: [1.1, .5, 1.1] }], fountain);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + .5, g = new T.Group(); g.position.set(SQUARE.x + Math.sin(a) * 6, .12, SQUARE.z + Math.cos(a) * 6); g.rotation.y = a + Math.PI; isle.add(g); parts([{ shape: 'box', color: '#b89565', position: [0, .5, 0], scale: [1.9, .12, .6] }, { shape: 'box', color: '#b89565', position: [0, .9, -.26], scale: [1.9, .5, .1] }, { shape: 'box', color: '#6b5540', position: [-.8, .25, 0], scale: [.12, .5, .5] }, { shape: 'box', color: '#6b5540', position: [.8, .25, 0], scale: [.12, .5, .5] }], g); }
  // clouds
  const clouds = new T.Group(); scene.add(clouds); const cloudMat = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true, fog: false });
  for (let i = 0; i < 14; i++) { const g = new T.Group(); g.position.set((rnd() - .5) * 420, 42 + rnd() * 26, (rnd() - .5) * 420); const k = 5 + rnd() * 8; for (let j = 0; j < 4; j++) { const m = new T.Mesh(geo.sphere, cloudMat); m.position.set((j - 1.5) * k * .55, rnd() * k * .15, rnd() * k * .3); m.scale.set(k * (1 - Math.abs(j - 1.5) * .18), k * .5, k * .8); g.add(m); } clouds.add(g); }

  // ---------- the town ----------
  const tags = [];
  function board(text) { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#f5e7c6'; x.fillRect(0, 0, 512, 128); x.strokeStyle = '#4d3f2f'; x.lineWidth = 10; x.strokeRect(5, 5, 502, 118); x.fillStyle = '#3a2f24'; x.textAlign = 'center'; x.textBaseline = 'middle'; let size = 58; do { x.font = '700 ' + size + 'px Georgia, serif'; size -= 4; } while (x.measureText(text).width > 470 && size > 22); x.fillText(text, 256, 68); const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4; return new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide, fog: true }); }
  function buildPlace(p, parent) {
    const inCity = p.region === 'city', g = new T.Group(); g.position.set(p.x, .12, p.z); g.rotation.y = inCity || p.id === 'home' ? 0 : Math.atan2(-p.x, -p.z); g.scale.setScalar(p.id === 'home' ? 1 : SCALE); parent.add(g); parts(p.parts, g);
    if (p.id === 'home') return;
    // a name board on two posts beside the way in
    const s = new T.Group(); s.position.set(inCity ? -3.3 : -2.4, 0, inCity ? 2.7 : 2.1); g.add(s); add(geo.cylinder, '#6b5540', [-.75, .55, 0], [.08, 1.1, .08], s); add(geo.cylinder, '#6b5540', [.75, .55, 0], [.08, 1.1, .08], s); const b = new T.Mesh(new T.PlaneGeometry(1.9, .48), board(p.name)); b.position.set(0, 1.05, 0); s.add(b);
    const top = Math.min(p.region === 'city' ? 16 : 99, Math.max(1.2, ...p.parts.map(q => q.position[1] + q.scale[1] / 2)) * SCALE) + 1, el = document.createElement('div'); el.className = 'place-label' + (p.own ? ' own' : ''); el.textContent = p.name; container.append(el); tags.push({ el, p, top });
  }
  for (const p of base) buildPlace(p, isle);

  // ---------- the city: streets, towers, trams, cars and everybody going somewhere ----------
  root = city; const B = CITY.block, HALF = CITY.half * B, towers = [], cityPlaces = all.filter(p => p.region === 'city');
  const windows = (rows, lit) => { const c = document.createElement('canvas'); c.width = 64; c.height = rows * 16; const x = c.getContext('2d'); x.fillStyle = lit ? '#000' : '#fff'; x.fillRect(0, 0, 64, c.height); for (let r = 0; r < rows; r++) for (let k = 0; k < 4; k++) { const on = rnd() < .48; x.fillStyle = lit ? (on ? ['#ffd98a', '#ffe9b8', '#ffc46a', '#bfe0ff'][Math.floor(rnd() * 4)] : '#000') : (on ? '#5f7f95' : '#4a6478'); if (!lit || on) x.fillRect(k * 16 + 4, r * 16 + 4, 9, 9); } const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4; return tx; };
  const cityGlow = [];
  {
    const back = 190; add(geo.box, '#9aa09e', [CITY.x, -.38, CITY.z + 42], [HALF * 2 + 190, 1, HALF * 2 + 92], city, false); add(geo.box, '#7a8288', [CITY.x, -.7, CITY.z - HALF - 6], [HALF * 2 + 192, 1.2, 5], city, false);
    for (let k = -CITY.half; k <= CITY.half; k++) { add(geo.box, '#4b5259', [CITY.x + k * B, .125, CITY.z], [6, .03, HALF * 2 + 6], city, false); add(geo.box, '#4b5259', [CITY.x, .13, CITY.z + k * B], [HALF * 2 + 6, .03, 6], city, false); add(geo.box, '#d8c88a', [CITY.x + k * B, .15, CITY.z], [.14, .012, HALF * 2], city, false); add(geo.box, '#d8c88a', [CITY.x, .152, CITY.z + k * B], [HALF * 2, .012, .14], city, false); }
    const parks = [], tint = ['#d9cfc0', '#b9c4cc', '#c98f72', '#e6dcc8', '#9fb0ba', '#a87a66', '#cfd6d2', '#8fa3b0', '#d8b89a'], tower = (x, z, w, h, d) => towers.push({ x, z, w, h, d, c: tint[Math.floor(rnd() * tint.length)] });
    for (let i = -CITY.half; i < CITY.half; i++) for (let j = -CITY.half; j < CITY.half; j++) {
      const x = CITY.x + (i + .5) * B, z = CITY.z + (j + .5) * B, p = cityPlaces.find(q => Math.abs(q.x - x) < 1 && Math.abs(q.z - z) < 1), mid = 1 - Math.hypot(i + .5, j + .5) / 6;
      if (p) { if (!['stadium', 'gardens', 'quay', 'bridge', 'skytower'].includes(p.id)) for (const dx of [-6, 0, 6]) tower(x + dx, z - 7, 5.4, 6 + rnd() * 9 + mid * 8, 3.6); continue; }
      if (rnd() < .12) { parks.push([x, z]); continue; }
      for (const dx of [-4.4, 4.4]) for (const dz of [-4.4, 4.4]) if (rnd() < .93) tower(x + dx, z + dz, 6 + rnd() * 2, 7 + rnd() * 14 + mid * mid * 42 * rnd(), 6 + rnd() * 2);
    }
    for (let i = 0; i < 230; i++) { const side = rnd(), x = CITY.x + (side < .33 ? -1 : side < .66 ? 1 : 0) * (HALF + 12 + rnd() * 70) + (side >= .66 ? (rnd() - .5) * HALF * 2.6 : 0), z = side < .66 ? CITY.z - HALF + 6 + rnd() * (HALF * 2 + 60) : CITY.z + HALF + 10 + rnd() * 60; tower(x, z, 7 + rnd() * 5, 8 + rnd() * 34, 7 + rnd() * 5); }
    for (const [rows, lo, hi] of [[5, 0, 13], [10, 13, 26], [20, 26, 99]]) {
      const list = towers.filter(q => q.h >= lo && q.h < hi), g = new T.BoxGeometry(1, 1, 1), uv = g.attributes.uv; for (let i = 8; i < 16; i++) uv.setXY(i, .01, .003); // roofs: plain wall
      const m = new T.InstancedMesh(g, new T.MeshStandardMaterial({ map: windows(rows, false), emissiveMap: windows(rows, true), emissive: '#ffffff', emissiveIntensity: 0, roughness: .85 }), list.length); cityGlow.push(m.material);
      list.forEach((q, i) => { dummy.rotation.set(0, 0, 0); dummy.position.set(q.x, q.h / 2 + .1, q.z); dummy.scale.set(q.w, q.h, q.d); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); m.setColorAt(i, col.set(q.c)); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; city.add(m);
    }
    for (const [x, z] of parks) add(geo.box, '#7fa86a', [x, .14, z], [17, .08, 17], city, false);
    const spots = parks.flatMap(([x, z]) => Array.from({ length: 7 }, () => [x + (rnd() - .5) * 14, z + (rnd() - .5) * 14, 2 + rnd() * 1.6])); for (let k = -CITY.half; k < CITY.half; k++) for (let j = -CITY.half; j <= CITY.half; j++) if (rnd() < .7) spots.push([CITY.x + (k + .3 + rnd() * .4) * B, CITY.z + j * B + 3.9, 1.7 + rnd()]);
    scatter(geo.cylinder, spots.length, (d, i) => { const [x, z, h] = spots[i]; d.position.set(x, h / 2, z); d.scale.set(.26, h, .26); return '#7a6650'; }); scatter(geo.sphere, spots.length, (d, i) => { const [x, z, h] = spots[i]; d.position.set(x, h + .6, z); d.scale.set(h, h * .95, h); return ['#6f9f63', '#7fae6c', '#5f8f58'][i % 3]; });
    const posts = []; for (let k = -CITY.half; k <= CITY.half; k++) for (let j = -CITY.half; j <= CITY.half; j++) posts.push([CITY.x + k * B + 3.4, CITY.z + j * B + 3.4]);
    scatter(geo.cylinder, posts.length, (d, i) => { d.position.set(posts[i][0], 1.7, posts[i][1]); d.scale.set(.13, 3.4, .13); return '#3f4f5a'; }); const heads = new T.InstancedMesh(geo.sphere, lampHeads.material, posts.length); posts.forEach((q, i) => { dummy.position.set(q[0], 3.5, q[1]); dummy.scale.set(.5, .5, .5); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); heads.setMatrixAt(i, dummy.matrix); }); heads.frustumCulled = false; city.add(heads);
  }
  for (const p of cityPlaces) buildPlace(p, city);
  // things that move along the streets. Each has a street, a side of it, a speed and a starting point.
  function movers(geometry, n, make, colours) { const m = new T.InstancedMesh(geometry, new T.MeshStandardMaterial({ roughness: 1, flatShading: true }), n), list = Array.from({ length: n }, make); list.forEach((_, i) => m.setColorAt(i, col.set(colours[i % colours.length]))); m.castShadow = true; m.frustumCulled = false; root.add(m); return { m, list }; }
  const street = (off, v) => () => { const dir = rnd() < .5 ? 1 : -1; return { along: rnd() < .5 ? 'x' : 'z', k: Math.floor(rnd() * (CITY.half * 2 + 1)) - CITY.half, side: off * dir, v: dir * v * (.7 + rnd() * .6), at: rnd() * HALF * 2, hop: rnd() * 6 }; };
  const cars = movers(geo.box, 46, street(1.55, 7), ['#d0452f', '#e8c14a', '#f3ede4', '#3f6f9f', '#2f3a40', '#5f9f8f']), trams = movers(geo.box, 7, street(.1, 6), ['#2f8f7f', '#c24a3a']), walkers = movers(geo.sphere, 130, street(3.7, 1.1), ['#c98a5e', '#8a7a66', '#e6e0d4', '#5f7f9f', '#b0605a', '#6f9f63', '#3a3f48', '#e0a85a']), hats = movers(geo.sphere, 130, () => null, ['#e0b088', '#b9a890', '#ffffff', '#8fa9c0', '#d08a80', '#9fc48a', '#6a707a', '#f0c88a']);
  root = isle; const locals = movers(geo.sphere, 18, () => ({ r: 36.4 + rnd() * 3, v: (rnd() < .5 ? 1 : -1) * (.5 + rnd() * .5), at: rnd() * 6.283, hop: rnd() * 6 }), ['#b0805a', '#7a8a6a', '#d8c8a8', '#8a6a7a', '#6a8aa0']), localHats = movers(geo.sphere, 18, () => null, ['#d0a880', '#a0b088', '#f3ede4', '#b89aa8', '#98b4c8']);
  const put = (m, i, x, y, z, sx, sy, sz, ry) => { dummy.position.set(x, y, z); dummy.scale.set(sx, sy, sz); dummy.rotation.set(0, ry, 0); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); };
  function traffic(t, late) {
    if (city.visible) { const L = HALF * 2, go = (set, fn) => { set.list.forEach((q, i) => { const s = ((q.at + q.v * t) % L + L) % L - HALF, c = q.k * B + q.side, x = CITY.x + (q.along === 'x' ? s : c), z = CITY.z + (q.along === 'x' ? c : s); fn(q, i, x, z, q.along === 'x' ? Math.PI / 2 : 0); }); set.m.instanceMatrix.needsUpdate = true; };
      cars.m.count = late ? 16 : 46; go(cars, (q, i, x, z, r) => put(cars.m, i, x, .55, z, 1.15, .75, 2.3, r)); go(trams, (q, i, x, z, r) => put(trams.m, i, x, 1.2, z, 1.7, 2, 8, r)); walkers.m.count = hats.m.count = late ? 38 : 130;
      go(walkers, (q, i, x, z, r) => { const y = Math.abs(Math.sin(t * 7 + q.hop)) * .07; put(walkers.m, i, x, .45 + y, z, .55, .75, .55, r); put(hats.m, i, x, .98 + y, z, .4, .38, .4, r); }); hats.m.instanceMatrix.needsUpdate = true; }
    if (isle.visible) { locals.m.count = localHats.m.count = late ? 4 : 18; locals.list.forEach((q, i) => { const a = q.at + q.v * t / q.r, x = Math.sin(a) * q.r, z = Math.cos(a) * q.r, y = Math.abs(Math.sin(t * 7 + q.hop)) * .07; put(locals.m, i, x, .5 + y, z, .6, .8, .6, a); put(localHats.m, i, x, 1.06 + y, z, .42, .4, .42, a); }); locals.m.instanceMatrix.needsUpdate = localHats.m.instanceMatrix.needsUpdate = true; }
  }
  // each side as a hazy shape on the horizon of the other
  const haze = new T.MeshBasicMaterial({ color: '#9fb4c4', fog: false }), skyline = new T.Group(), hump = new T.Group(); scene.add(skyline, hump);
  for (const q of towers.filter(q => q.h > 11 && q.z < CITY.z + 70)) { const m = new T.Mesh(geo.box, haze); m.position.set(q.x, q.h * .75, CITY.z - 60 + (q.z - CITY.z) * .2); m.scale.set(q.w, q.h * 1.5, 2); skyline.add(m); } { const m = new T.Mesh(geo.box, haze); m.position.set(12, 26, CITY.z - 60); m.scale.set(6, 52, 2); skyline.add(m); }
  for (const [x, w, h] of [[0, 120, 14], [-26, 50, 24], [22, 40, 18]]) { const m = new T.Mesh(geo.sphere, haze); m.position.set(x, 0, 30); m.scale.set(w, h, 4); hump.add(m); } { const m = new T.Mesh(geo.box, haze); m.position.set(-36, 10, 34); m.scale.set(3, 20, 2); hump.add(m); }

  // ---------- what he drives: seen only while he is going somewhere on it ----------
  const rides = {}, wheel = (g, x, z, r, w = .12) => { const o = add(geo.cylinder, '#22262b', [x, r, z], [r * 2, w, r * 2], g); o.rotation.z = Math.PI / 2; };
  for (const id of ['skateboard', 'bicycle', 'scooter', 'car']) { const g = new T.Group(); g.visible = false; scene.add(g); rides[id] = g; }
  add(geo.box, '#e8803a', [0, .16, 0], [.42, .06, 1.2], rides.skateboard); for (const z of [-.4, .4]) for (const x of [-.16, .16]) wheel(rides.skateboard, x, z, .08, .08);
  { const g = rides.bicycle; wheel(g, 0, -.6, .32, .06); wheel(g, 0, .6, .32, .06); add(geo.box, '#2f9f8a', [0, .5, 0], [.07, .07, 1.15], g); add(geo.box, '#2f9f8a', [0, .7, .55], [.06, .6, .06], g); add(geo.box, '#22262b', [0, 1, .55], [.6, .06, .06], g); add(geo.box, '#5a3a2a', [0, .62, -.3], [.24, .08, .34], g); }
  { const g = rides.scooter; wheel(g, 0, -.6, .24, .16); wheel(g, 0, .68, .24, .16); add(geo.box, '#7fd0c8', [0, .36, 0], [.44, .16, 1.1], g); add(geo.box, '#7fd0c8', [0, .5, -.5], [.46, .36, .6], g); add(geo.box, '#7fd0c8', [0, .75, .6], [.4, .8, .12], g); add(geo.box, '#22262b', [0, 1.15, .58], [.7, .06, .06], g); add(geo.sphere, '#ffe9a8', [0, 1, .7], [.18, .18, .12], g); }
  { const g = rides.car; for (const x of [-.62, .62]) for (const z of [-.95, .95]) wheel(g, x, z, .28, .2); add(geo.box, '#d8322a', [0, .46, 0], [1.3, .36, 3], g); add(geo.box, '#d8322a', [0, .68, -1.05], [1.2, .16, .8], g); add(geo.box, '#bfe3ee', [0, .84, .55], [1.1, .4, .06], g); add(geo.box, '#3a2a22', [0, .68, -.35], [1, .12, .6], g); for (const x of [-.45, .45]) add(geo.sphere, '#fff3c0', [x, .52, 1.5], [.22, .2, .1], g); }

  // ---------- his boat: the one Jesse gave him, or something flasher ----------
  const fleet = new T.Group(); scene.add(fleet);
  const yacht = new T.Group(), speedy = new T.Group(); fleet.add(yacht, speedy);
  { const g = speedy; add(geo.box, '#f6f7f8', [0, .3, -.2], [1.7, .6, 3.6], g); const n = add(geo.cone, '#f6f7f8', [0, .3, 2.5], [2.3, 2, .65], g); n.rotation.x = Math.PI / 2; add(geo.box, '#e8803a', [0, .4, -.2], [1.75, .14, 3.64], g); add(geo.box, '#9fd3e6', [0, .85, .9], [1.3, .5, .07], g); add(geo.box, '#22262b', [0, .6, -2.1], [.5, .7, .4], g); }
  { const g = yacht; add(geo.box, '#ffffff', [0, .5, -.5], [3, 1.3, 8], g); const n = add(geo.cone, '#ffffff', [0, .5, 5], [4, 3, 1.3], g); n.rotation.x = Math.PI / 2; add(geo.box, '#22405e', [0, .2, -.5], [3.05, .3, 8.05], g); add(geo.box, '#c79a62', [0, 1.18, -.4], [2.8, .08, 7.8], g); add(geo.box, '#ffffff', [0, 1.8, -1.6], [2.3, 1.2, 3.8], g); add(geo.box, '#22303c', [0, 1.9, -1.6], [2.36, .45, 3.5], g); add(geo.box, '#ffffff', [0, 2.8, -2], [1.7, .8, 2.2], g); add(geo.box, '#22303c', [0, 2.9, -2], [1.76, .35, 2], g); add(geo.cylinder, '#d9d9d9', [0, 3.9, -2.98], [.1, 1.6, .1], g); add(geo.box, '#ff7e6b', [0, 4.45, -3.35], [.05, .4, .7], g); }
  const boat = new T.Group(); fleet.add(boat); add(geo.box, '#b5553c', [0, .25, 0], [1.7, .7, 3.4], boat); const bow = add(geo.cone, '#b5553c', [0, .25, 2.3], [2.3, 1.6, .7], boat); bow.rotation.x = Math.PI / 2; add(geo.box, '#f3ede4', [0, .62, 0], [1.85, .12, 3.6], boat); add(geo.box, '#8a6f55', [0, .55, -.6], [1.4, .14, .5], boat); add(geo.cylinder, '#8a6f55', [0, 2.2, .7], [.12, 3.6, .12], boat);
  { const sh = new T.Shape(); sh.moveTo(0, 0); sh.lineTo(-2.2, .1); sh.lineTo(0, 3); const m = new T.Mesh(new T.ShapeGeometry(sh), new T.MeshStandardMaterial({ color: '#fff4dc', side: T.DoubleSide, roughness: 1 })); m.position.set(0, 1, .6); m.rotation.y = -Math.PI / 2 + .25; m.castShadow = true; boat.add(m); }

  // ---------- boats and rides made to order (shared/gifts.js): the newest one is the one he uses ----------
  const custom = {}; let myBoat = null;
  function presents() {
    const made = state.made || {}, has = id => (state.bag || []).some(b => b.id === id);
    for (const id in custom) if (!made[id]) { custom[id].parent.remove(custom[id]); delete custom[id]; }
    for (const id in made) { const m = made[id]; if ((m.sail || m.ride) && !custom[id]) { const g = new T.Group(); g.visible = false; parts(m.parts, g); (m.sail ? fleet : scene).add(g); custom[id] = g; } }
    myBoat = Object.keys(made).filter(id => made[id].sail && has(id)).sort((a, b) => made[b].at - made[a].at)[0] || null;
    for (const id in custom) if (made[id].sail) custom[id].visible = id === myBoat;
  }

  // ---------- everything Pip has built ----------
  const decor = new T.Group(), extra = new T.Group(), mine = new T.Group(); isle.add(decor, extra, mine); let landKey = '', cleared = new Set(); const moving = [];
  const spot = (x, z, r) => { const k = x + ',' + z + ',' + r; if (!cleared.has(k)) { cleared.add(k); clearSpot(x, z, r); } };
  const nearOwn = (x, z, pad) => all.some(p => p.region !== 'city' && Math.hypot(p.x - x, p.z - z) < 7 + pad) || (state.land || []).some(l => Math.hypot(l.x - x, l.z - z) < l.size + pad) || (state.machines || []).some(m => Math.hypot(m.x - x, m.z - z) < 3 + pad);
  // land he raised or shaped: capes, woods, hills, ponds, meadows, rocks, standing stones, orchards, a maze
  function landscape() {
    extra.clear(); let sd = 7; const r2 = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; }, tree = (g, x, z, h, c) => { add(geo.cylinder, '#7a6650', [x, h / 2, z], [.34, h, .34], g); add(geo.sphere, c, [x, h + .7, z], [h, h * .95, h], g); };
    for (const c of state.terrain.capes || []) { const g = new T.Group(); g.position.set(c.x, 0, c.z); extra.add(g); add(disc, state.terrain.color, [0, -.145, 0], [c.r, .5, c.r], g, false); add(disc2, state.terrain.sand, [0, -.53, 0], [c.r + .5, .55, c.r + .5], g, false); add(disc2, '#6e8880', [0, -.96, 0], [c.r - .3, .5, c.r - .3], g, false); add(disc, '#3f8f96', [0, -1.125, 0], [c.r + 8, .1, c.r + 8], g, false);
      for (let i = 0; i < 16; i++) { const a = r2() * 6.283, q = Math.sqrt(r2()) * (c.r - 2), x = Math.sin(a) * q, z = Math.cos(a) * q; if (Math.hypot(c.x + x, c.z + z) < radius || nearOwn(c.x + x, c.z + z, 1.5)) continue; tree(g, x, z, 1.8 + r2() * 1.6, ['#6f9f63', '#7fae6c', '#8dba72'][i % 3]); } }
    for (const l of state.land || []) { const g = new T.Group(), s = l.size, C = l.color; g.position.set(l.x, .1, l.z); extra.add(g); spot(l.x, l.z, s + 1.5); const ring = (n, k, fn) => { for (let i = 0; i < n; i++) { const a = r2() * 6.283, q = Math.sqrt(r2()) * s * k; fn(Math.sin(a) * q, Math.cos(a) * q, i); } };
      if (l.kind === 'woods') ring(12, 1, (x, z) => tree(g, x, z, 2.4 + r2() * 2.2, C)); else if (l.kind === 'orchard') { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { tree(g, i * s * .6, j * s * .6, 1.8, '#7fae6c'); for (let k = 0; k < 4; k++) add(geo.sphere, C, [i * s * .6 + Math.sin(k * 1.6) * .8, 2.3 + (k % 2) * .5, j * s * .6 + Math.cos(k * 1.6) * .8], [.3, .3, .3], g); } }
      else if (l.kind === 'hill') { add(geo.sphere, C, [0, 0, 0], [s * 2, s * .9, s * 2], g); add(geo.sphere, C, [s * .5, 0, s * .3], [s * 1.2, s * .6, s * 1.2], g); } else if (l.kind === 'pond') { add(disc, '#e4cf9c', [0, .01, 0], [s + .5, .05, s * .8 + .5], g, false); add(disc, C, [0, .05, 0], [s, .05, s * .8], g, false); ring(4, .7, (x, z) => add(geo.sphere, '#80a367', [x, .1, z * .8], [.8, .06, .7], g)); }
      else if (l.kind === 'meadow') ring(60, 1, (x, z, i) => add(geo.sphere, i % 4 ? C : '#ffd27a', [x, .15, z], [.32, .28, .32], g, false)); else if (l.kind === 'rocks') ring(7, .9, (x, z) => { const k = .9 + r2() * 1.7; add(geo.sphere, C, [x, k * .3, z], [k, k * .9, k * 1.1], g).rotation.set(r2(), r2(), 0); });
      else if (l.kind === 'stones') for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, h = 2 + r2() * 1.2, m = add(geo.box, C, [Math.sin(a) * s * .85, h / 2, Math.cos(a) * s * .85], [.9, h, .5], g); m.rotation.y = a; m.rotation.z = (r2() - .5) * .12; }
      else if (l.kind === 'maze') for (let i = 0; i < 4; i++) { const q = s * (.28 + i * .24), n = 6 + i * 4, gap = Math.floor(r2() * n); for (let k = 0; k < n; k++) if (k !== gap) { const a = k / n * 6.283, m = add(geo.box, C, [Math.sin(a) * q, .7, Math.cos(a) * q], [q * 6.283 / n * 1.05, 1.4, .4], g); m.rotation.y = a; } } }
  }
  // places he founded and machines he programmed
  function myWorld() {
    mine.clear(); moving.length = 0; for (let i = tags.length - 1; i >= 0; i--) if (tags[i].p.own || tags[i].p.machine) { tags[i].el.remove(); tags.splice(i, 1); }
    for (const p of all.filter(p => p.own)) { spot(p.x, p.z, 8.5); buildPlace(p, mine); const r = Math.hypot(p.x, p.z), x = p.x * (1 - 4 / r), z = p.z * (1 - 4 / r), k = r > radius - 4 ? (radius - 4) / r : r < 38 ? 38 / r : 38 / r, tx = p.x * k, tz = p.z * k, len = Math.hypot(tx - x, tz - z); if (len > 1) { const m = add(geo.box, '#dccca2', [(x + tx) / 2, .118, (z + tz) / 2], [1.8, .03, len], mine, false); m.rotation.y = Math.atan2(tx - x, tz - z); for (let q = 0; q <= len; q += 2) spot(+(x + (tx - x) * q / len).toFixed(1), +(z + (tz - z) * q / len).toFixed(1), 1.8); } }
    for (const m of state.machines || []) { spot(m.x, m.z, 3.4); const g = new T.Group(); g.position.set(m.x, .12, m.z); g.rotation.y = Math.atan2(-m.x, -m.z); g.scale.setScalar(1.25); mine.add(g); const before = g.children.length; parts(m.parts, g); m.parts.forEach((q, i) => { const o = g.children[before + i]; if (q.glow) o.material = o.material.clone(); if (q.move || q.glow) moving.push({ id: m.id, o, q, r: o.rotation.clone(), y: o.position.y, s: o.scale.clone(), off: i }); });
      const el = document.createElement('div'); el.className = 'place-label machine'; el.textContent = m.name; container.append(el); tags.push({ el, p: { x: m.x, z: m.z, name: m.name, machine: true, id: m.id }, top: Math.max(2, ...m.parts.map(q => q.position[1] + q.scale[1] / 2)) * 1.25 + .8 }); }
  }
  function machinesMove(t) { const now = Date.now(); for (const k of moving) { const m = (state.machines || []).find(m => m.id === k.id); if (!m) continue; const just = now - (m.firedAt || 0) < 6000, on = m.on || just, a = on && !reduced ? t : 0; if (k.q.glow) k.o.material.emissiveIntensity = on ? 1.3 + Math.sin(t * 3 + k.off) * .3 : .08; if (k.q.move === 'spin') k.o.rotation.y = k.r.y + a * 2; else if (k.q.move === 'bob') k.o.position.y = k.y + Math.sin(a * 2.4 + k.off) * (on ? .16 : 0); else if (k.q.move === 'swing') k.o.rotation.z = k.r.z + Math.sin(a * 2.2) * (on ? .5 : 0); else if (k.q.move === 'pulse') { const p = 1 + Math.sin(a * 3) * (on ? .12 : 0); k.o.scale.set(k.s.x * p, k.s.y * p, k.s.z * p); } }
    for (const tg of tags) if (tg.p.machine) { const m = (state.machines || []).find(m => m.id === tg.p.id), say = m && m.saying && m.saying.until > now; const text = say ? m.saying.text : tg.p.name; if (tg.el.textContent !== text) { tg.el.textContent = text; tg.el.classList.toggle('says', !!say); } } }
  function sync() {
    if (revision === state.revision) return; revision = state.revision; radius = state.terrain.radius;
    land.scale.set(radius, .5, radius); sand.scale.set(radius + .5, .55, radius + .5); rock.scale.set(radius - .3, .5, radius - .3); shallows.scale.set(radius + 9, .1, radius + 9);
    land.material = material(state.terrain.color); sand.material = material(state.terrain.sand); ocean.material = material(state.terrain.water);
    const lk = JSON.stringify([(state.terrain.capes || []).map(c => c.id), (state.land || []).map(l => l.id), (state.machines || []).map(m => m.id + (m.version || 1)), all.filter(p => p.own).map(p => p.id + p.parts.length + p.blurb), state.terrain.color, state.terrain.sand]); if (lk !== landKey) { landKey = lk; landscape(); myWorld(); }
    presents(); decor.clear(); for (const o of state.objects) { const g = new T.Group(); g.position.set(o.x, .12, o.z); g.rotation.y = o.rotation || 0; decor.add(g); parts(o.parts, g); }
  }

  // ---------- Pip ----------
  root = scene; const bird = new T.Group(); scene.add(bird); const body = new T.Group(); bird.add(body); bird.scale.setScalar(1.25);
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
    if (it.parts) { crest.visible = true; const g = new T.Group(); hat.add(g); g.scale.setScalar(.95); parts(it.parts, g); return; }
    if (it.shape === 'sunnies') { crest.visible = true; for (const q of [-1, 1]) add(geo.box, c, [q * .13, -.24, .3], [.2, .14, .05], hat); add(geo.box, c, [0, -.2, .31], [.12, .03, .04], hat); }
    else if (it.shape === 'crown') { const r = add(geo.cylinder, c, [0, .06, -.04], [.56, .2, .56], hat); r.material.metalness = .5; r.material.roughness = .35; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; add(geo.cone, c, [Math.sin(a) * .22, .22, Math.cos(a) * .22 - .04], [.14, .2, .14], hat); add(geo.sphere, i % 2 ? '#d0402f' : '#2f7fc0', [Math.sin(a) * .22, .34, Math.cos(a) * .22 - .04], [.07, .07, .07], hat); } }
    else if (it.shape === 'scarf') { crest.visible = true; add(geo.torus, c, [0, -.42, -.08], [.85, .85, 1.5], hat).rotation.x = Math.PI / 2; add(geo.box, c, [.2, -.66, .3], [.16, .45, .07], hat); }
    else if (it.shape === 'straw') { add(geo.cylinder, c, [0, .02, 0], [.95, .04, .95], hat); add(geo.cylinder, c, [0, .13, 0], [.5, .2, .5], hat); }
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
  // ---------- other birds who live on the island (shared/mates.js): they fly between the places they like ----------
  const mates = {};
  function mateBird(m) {
    const c = m.col || {}, g = new T.Group(), b = new T.Group(); g.add(b); g.scale.setScalar(1.25 * (m.size || 1)); scene.add(g);
    add(new T.SphereGeometry(.4, 20, 14), c.body || '#e9e4d8', [0, .66, 0], [.95, 1.15, 1.05], b); add(new T.SphereGeometry(.28, 20, 14), c.head || '#3b3b44', [0, 1.06, .14], [1, .95, 1], b);
    const wings = []; for (const q of [-1, 1]) { const w = add(new T.SphereGeometry(.24, 12, 8), c.wing || '#6f7f95', [q * .33, .7, -.04], [.38, 1.25, 1], b); w.rotation.z = q * -.22; wings.push([w, q]);
      add(new T.SphereGeometry(.04, 12, 8), '#16181a', [q * .15, 1.1, .36], [1, 1, 1], b); add(new T.SphereGeometry(.011, 8, 6), '#ffffff', [q * .15 - .008, 1.112, .395], [1, 1, 1], b);
      add(new T.CylinderGeometry(.022, .022, .3, 5), c.legs || '#d98a5a', [q * .13, .19, .02], [1, 1, 1], g); add(new T.BoxGeometry(.13, .05, .22), c.legs || '#d98a5a', [q * .13, .06, .11], [1, 1, 1], g); }
    const len = m.long_beak ? .5 : .24, bk = add(new T.ConeGeometry(m.long_beak ? .055 : .09, len, 5), c.beak || '#e0703a', [0, 1.0, .4 + len / 2], [1, 1, 1], b); bk.rotation.x = Math.PI / 2;
    if (c.crest) for (let i = 0; i < 2; i++) { const f = add(new T.ConeGeometry(.05, .22, 5), c.crest, [(i - .5) * .08, 1.36, .02], [1, 1, 1], b); f.rotation.x = -.5 - i * .2; }
    const tl = add(new T.ConeGeometry(.14, .42, 4), c.wing || '#6f7f95', [0, .62, -.42], [1, 1, 1], b); tl.rotation.x = -1;
    return { g, b, wings, at: { x: m.x, z: m.z }, key: JSON.stringify([m.col, m.size, m.long_beak]) };
  }
  function matesStep(p, t, dt, pipAfloat) {
    const list = state.mates || []; for (const id in mates) if (!list.some(m => m.id === id)) { scene.remove(mates[id].g); delete mates[id]; }
    list.forEach((m, i) => {
      let o = mates[m.id]; if (o && o.key !== JSON.stringify([m.col, m.size, m.long_beak])) { scene.remove(o.g); o = null; } if (!o) o = mates[m.id] = mateBird(m);
      const now = Date.now(), f = m.flyAt && m.flyFor ? (now - m.flyAt) / m.flyFor : 1, asleep = m.state === 'asleep'; let x, z, y = .13, flying = false;
      if (f < 1 && m.from) { const e = f * f * (3 - 2 * f), d = Math.hypot(m.x - m.from.x, m.z - m.from.z); x = m.from.x + (m.x - m.from.x) * e; z = m.from.z + (m.z - m.from.z) * e; y = .13 + Math.sin(Math.PI * f) * Math.min(9, 1.5 + d * .16); flying = true; o.g.rotation.y = Math.atan2(m.x - m.from.x, m.z - m.from.z); o.at.x = x; o.at.z = z; }
      else if (m.state === 'with' && !pipAfloat && p.z < 100) { const h = bird.rotation.y - 1.1 - i * .7, gx = p.x + Math.sin(h) * 1.7, gz = p.z + Math.cos(h) * 1.7, dx = gx - o.at.x, dz = gz - o.at.z, d = Math.hypot(dx, dz);
        if (d > 30) { o.at.x = gx; o.at.z = gz; } else if (d > .3) { const v = Math.min(d, dt * (d > 5 ? 5 : 2.2)); o.at.x += dx / d * v; o.at.z += dz / d * v; o.g.rotation.y = Math.atan2(dx, dz); if (!reduced) y += Math.abs(Math.sin(t * 12 + i)) * (d > 5 ? .5 : .1); flying = d > 5; } x = o.at.x; z = o.at.z; }
      else { x = o.at.x = m.x; z = o.at.z = m.z; }
      o.g.position.set(x, y, z); const flap = flying && !reduced ? Math.sin(t * 22) * .9 : 0; for (const [w, q] of o.wings) { w.rotation.z = q * (-.22 - (flying ? 1.1 + flap : 0)); w.scale.set(flying ? .22 : .38, 1.25, flying ? 1.25 : 1); }
      o.b.rotation.x = flying ? .5 : asleep ? .25 : reduced ? 0 : Math.sin(t * 1.3 + i * 2) * .06; o.b.rotation.y = flying || asleep || reduced ? 0 : Math.sin(t * .7 + i) * .5; o.b.position.y = asleep ? -.16 : 0;
    });
  }
  // how his body moves for what he is doing
  const POSE = { sleep: 'lie', nap: 'lie', bask: 'lie', clouds: 'lie', rest: 'sit', tea: 'sit', cocoa: 'sit', soak: 'float', swim: 'float', dance: 'spin', roll: 'roll', dig: 'dig', weed: 'dig', make: 'work', knead: 'work', wash: 'work', stack: 'work', nets: 'work', polish: 'work', sandcastle: 'dig', busk: 'sway', listen: 'sway', talk: 'chat', say: 'chat', read: 'sit', browse: 'peer', look: 'peer', watch: 'sit', boats: 'sit', fish: 'sit', eat: 'dig', use: 'work', telescope: 'peer', stargaze: 'peer', 'fly-kite': 'hop', play: 'hop', swings: 'sway', wheel: 'sway', pal: 'sit', ships: 'sit', roof: 'sit', stand: 'sit', film: 'sit', concert: 'sit', lecture: 'sit', council: 'sit', trains: 'sit', tram: 'sway', up: 'peer', bowl: 'dig', dishes: 'work', unload: 'work', haul: 'work', sweep: 'work', tinker: 'work', sell: 'chat', argue: 'chat', complain: 'chat', sitin: 'sway', train: 'hop', match: 'hop', work: 'work' };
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
    for (const k of GLOW) { const m = material(k); m.emissive = new T.Color(night ? '#ffc860' : '#000000'); m.emissiveIntensity = night ? 1.1 : 0; } lampHeads.material.emissiveIntensity = night ? 1.6 : 0; for (const m of cityGlow) m.emissiveIntensity = night ? 1.15 : gold && hour > 12 ? .35 : 0; for (const m of glows.values()) m.emissiveIntensity = night ? 1.2 : .25; haze.color.copy(low).lerp(new T.Color(night ? '#0c1838' : '#56708a'), night ? .55 : .3); cloudMat.color.set(night ? '#3a4a70' : gold ? '#ffe0c8' : '#ffffff');
    return night;
  }

  // ---------- looking around ----------
  let W = 320, H = 480;
  function resize() { W = container.clientWidth || 320; H = container.clientHeight || 480; renderer.setSize(W, H); camera.aspect = W / H; camera.fov = W < H ? 58 : 46; camera.updateProjectionMatrix(); }
  addEventListener('resize', resize); if (window.ResizeObserver) new ResizeObserver(resize).observe(container); resize();
  const touches = new Map(); let pinch = 0, eye = dist;
  // roaming: the camera leaves Pip and goes wherever Jesse pushes it. '~' is the free camera.
  const stick = { x: 0, y: 0 }, keys = new Set(); let snap = false;
  const loose = () => { if (focusId !== '~') { if (focusId === '*' || focusId === '*city') dist = Math.min(dist, 60); focusId = '~'; } lastTouch = performance.now(); };
  const roam = (right, ahead) => { const s = Math.sin(yaw), c = Math.cos(yaw), dx = c * right - s * ahead, dz = -s * right - c * ahead; const x = T.MathUtils.clamp(target.x + dx, -135, 135), z = T.MathUtils.clamp(target.z + dz, -100, 560), wall = (a, b) => b > 200 && dist < 40 && blocked(a, 1.6, b);
    if (wall(target.x, target.z) || !wall(x, z)) target.set(x, 0, z); else if (!wall(x, target.z)) target.x = x; else if (!wall(target.x, z)) target.z = z; };
  const typing = () => /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || ''), KEYS = { arrowup: [0, 1], w: [0, 1], arrowdown: [0, -1], s: [0, -1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (KEYS[k] && !typing() && !e.metaKey && !e.ctrlKey && container.offsetParent !== null) { keys.add(k); e.preventDefault(); } }); addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => { keys.clear(); stick.x = stick.y = 0; });
  let mid = null;
  canvas.addEventListener('pointerdown', e => { mid = null; touches.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId); pinch = 0; lastTouch = performance.now(); });
  canvas.addEventListener('pointermove', e => {
    if (!touches.has(e.pointerId)) return; const [px, py] = touches.get(e.pointerId); lastTouch = performance.now();
    if (touches.size === 1) { yaw -= (e.clientX - px) * .006; pitch = T.MathUtils.clamp(pitch + (e.clientY - py) * .004, .06, 1.3); }
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.size === 2) { const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) dist = T.MathUtils.clamp(dist * pinch / d, 5, 220); pinch = d;
      // two fingers together drag the ground along with them
      const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (mid && Math.hypot(m[0] - mid[0], m[1] - mid[1]) > .5) { loose(); const k = dist / canvas.clientHeight * .9; roam(-(m[0] - mid[0]) * k, (m[1] - mid[1]) * k * 1.3); } mid = m; }
  });
  const up = e => { touches.delete(e.pointerId); pinch = 0; mid = null; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { e.preventDefault(); dist = T.MathUtils.clamp(dist + e.deltaY * .02, 5, 220); lastTouch = performance.now(); }, { passive: false });

  const label = container.querySelector('.pip-label') || { style: {} }; let previous = { ...state.position }, heading = 0; const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const v = new T.Vector3(), want = new T.Vector3();
  function tag(el, x, y, z, far) { v.set(x, y, z); const d = v.distanceTo(camera.position); v.project(camera); const sx = (v.x * .5 + .5) * W, sy = (-v.y * .5 + .5) * H, on = v.z < 1 && d < far && sx > 40 && sx < W - 40 && sy > 150 && sy < H - 190; el.style.opacity = on ? '1' : '0'; if (on) { el.style.left = sx + 'px'; el.style.top = sy + 'px'; } return on ? { x: sx, y: sy } : null; }
  function along(tr, f) { const path = tr.path || [tr.to]; let L = 0, q = tr.from; for (const p of path) { L += Math.hypot(p.x - q.x, p.z - q.z); q = p; } let left = L * f; q = tr.from; for (const p of path) { const d = Math.hypot(p.x - q.x, p.z - q.z); if (left <= d && d > 0) return { x: q.x + (p.x - q.x) * left / d, z: q.z + (p.z - q.z) * left / d }; left -= d; q = p; } return { x: tr.to.x, z: tr.to.z }; }
  const find = id => all.find(q => q.id === id) || (state.machines || []).find(q => q.id === id) || (state.land || []).find(q => q.id === id) || (state.terrain.capes || []).find(q => q.id === id);
  const blocked = (x, y, z) => towers.some(q => Math.abs(q.x - x) < q.w / 2 + .7 && Math.abs(q.z - z) < q.d / 2 + .7 && q.h + .6 > y);
  return {
    get yaw() { return yaw; }, get focus() { return focusId; },
    pos() { let p = state.position; if (state.travel && !state.paused) { const tr = state.travel, f = T.MathUtils.clamp((Date.now() - tr.startedAt) / tr.duration, 0, 1); p = along(tr, f); } return p; },
    setTown(list) { all = list; places.length = 0; places.push(...list.filter(p => p.region !== 'city')); revision = -1; },
    stick(x, y) { stick.x = x; stick.y = y; if (x || y) loose(); },
    get riding() { return Object.values(rides).some(g => g.visible); },
    get at() { return focusId ? { x: target.x, z: target.z } : null; },
    focus_(id) { snap = !id; focusId = id; const p = find(id); if (p) { if (p.z > 200) { yaw = 0; pitch = id === 'skytower' ? .25 : .5; dist = id === 'skytower' ? 34 : 19; } else { yaw = Math.atan2(-p.x, -p.z); pitch = .62; dist = all.includes(p) ? 30 : 18; } } else { dist = Math.min(dist, 13); pitch = Math.min(pitch, .45); } lastTouch = performance.now(); },
    overview(where) { focusId = where === 'city' ? '*city' : '*'; pitch = where === 'city' ? .62 : 1.05; yaw = where === 'city' ? Math.PI + .5 : yaw; dist = where === 'city' ? 190 : (state.terrain.capes || []).length ? 165 : 118; lastTouch = performance.now(); },
    render(t, dt) {
      sync(); wear(state.wearing || null); const night = sky(state.hour ?? 12, !!state.rain);
      const p = this.pos(), dx = p.x - previous.x, dz = p.z - previous.z, walking = Math.hypot(dx, dz) > .0005;
      const afloat = p.z > 55.5 && p.z < 322.5, rock = reduced ? 0 : Math.sin(t * 1.7) * .09; bird.position.set(p.x, afloat ? .1 + rock : .13, p.z); if (walking) { heading = Math.atan2(dx, dz); bird.rotation.y = heading; } previous = { ...p };
      if (walking && !afloat || reduced) { body.rotation.set(0, 0, 0); body.position.y = reduced ? 0 : Math.abs(Math.sin(t * 13)) * .09; } else pose(t); crabStep(p, t, dt); matesStep(p, t, dt, p.z > 55.5 && p.z < 322.5); if (afloat) { const b = yacht.visible ? -.85 : -1.1; crab.position.set(p.x + Math.sin(heading) * b, (yacht.visible ? 2.46 : .1) + rock, p.z + Math.cos(heading) * b); };
      { const has = id => (state.bag || []).some(b => b.id === id), big = !myBoat && has('yacht'), quick = !myBoat && !big && has('speedboat'), deck = myBoat ? -.65 + (state.made[myBoat].seat || .8) : 0; if (myBoat && afloat) { bird.position.y = deck + rock; crab.position.y = deck + rock; } yacht.visible = big; speedy.visible = quick; boat.visible = !big && !quick && !myBoat;
        if (afloat) { fleet.position.set(p.x, -.75 + rock, p.z); fleet.rotation.set(0, heading, rock * .5); if (big) { const d = 1.6; fleet.position.x += Math.sin(heading) * d; fleet.position.z += Math.cos(heading) * d; bird.position.y = 2.46 + rock; } } else { const c = p.z > 200, off = big ? 3 : 0; fleet.position.set(c ? 12 : 20 + off, -.75 + rock, c ? 321 - off : 57 + off); fleet.rotation.set(0, c ? 1.3 : 1.1, rock * .5); }
        const on = walking && !afloat && state.travel && state.travel.ride; for (const id in custom) if (state.made[id] && state.made[id].ride) { const g = custom[id]; g.visible = id === on; if (id === on) { g.position.set(p.x, .12, p.z); g.rotation.y = heading; bird.position.y = .12 + (state.made[id].seat || .6); body.position.y = 0; } } for (const id in rides) rides[id].visible = id === on; if (on && rides[on]) { const g = rides[on]; g.position.set(p.x, .12, p.z); g.rotation.y = heading; bird.position.y = { skateboard: .3, bicycle: .72, scooter: .66, car: .6 }[on]; body.position.y = 0; } }
      // what the camera looks at: Pip, a place you tapped on the map, or the middle of the island for the overview
      const wide = focusId === '*' || focusId === '*city', fp = focusId === '*' ? { x: 0, z: 0 } : focusId === '*city' ? { x: CITY.x, z: CITY.z } : focusId && focusId !== '~' ? find(focusId) || p : p; want.set(fp.x, 0, fp.z); { let x = stick.x, y = stick.y; for (const k of keys) { x += KEYS[k][0]; y += KEYS[k][1]; } const n = Math.hypot(x, y); if (n > .05) { loose(); const v = (9 + dist * .7) * dt / Math.max(1, n); roam(x * v, y * v); } }
      if (focusId !== '~') { if (snap || target.distanceTo(want) > 130) target.copy(want); else target.lerp(want, Math.min(1, dt * 3.5)); } snap = false;
      isle.visible = target.z < 215; city.visible = target.z > 175; skyline.visible = !city.visible; hump.visible = !isle.visible; traffic(t, night); machinesMove(t); ocean.position.z = target.z; clouds.position.z = target.z;
      // left alone while he walks, the camera swings round behind him
      if (!focusId && walking && performance.now() - lastTouch > 5000) { let d = heading + Math.PI - yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); yaw += d * Math.min(1, dt * .8); }
      const cp = Math.cos(pitch); let far = dist; const at = d => [target.x + Math.sin(yaw) * cp * d, 1.6 + Math.sin(pitch) * d, target.z + Math.cos(yaw) * cp * d]; if (city.visible && !wide) { for (let d = 3; d <= dist; d += .8) if (blocked(...at(d))) { far = Math.max(3.2, d - 1); break; } } eye += (far - eye) * (far < eye ? 1 : Math.min(1, dt * 3)); if (!city.visible || wide) eye = dist; camera.position.set(...at(eye)); camera.lookAt(target.x, 1.5, target.z);
      scene.fog.near = Math.max(60, dist * 1.4); scene.fog.far = Math.max(230, dist * 4);
      sun.position.set(target.x - 26, 52, target.z + 22); sun.target.position.copy(target); sun.target.updateMatrixWorld();
      const half = T.MathUtils.clamp(dist * 1.6, 30, 75); Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half }); sun.shadow.camera.updateProjectionMatrix();
      clouds.position.x = (t * .6) % 120 - 60;
      rain.visible = !!state.rain; rain.position.set(target.x, 0, target.z);
      if (state.rain && !reduced) { for (let i = 1; i < rp.length; i += 6) { rp[i] -= dt * 14; if (rp[i] < 0) rp[i] = 22; rp[i + 3] = rp[i] - .4; } rg.attributes.position.needsUpdate = true; }
      camera.updateMatrixWorld(); tag(label, p.x, bird.position.y + 2.07, p.z, 80);
      const shown = []; for (const tg of [...tags].sort((m, n) => Math.hypot(m.p.x - target.x, m.p.z - target.z) - Math.hypot(n.p.x - target.x, n.p.z - target.z))) { const s = tag(tg.el, tg.p.x, tg.top, tg.p.z, wide ? 400 : tg.p.machine ? 34 : 75); if (!s) continue; const w = tg.p.name.length * 3.4 + 12; if (shown.some(o => Math.abs(o.x - s.x) < o.w + w && Math.abs(o.y - s.y) < 22)) tg.el.style.opacity = '0'; else shown.push({ ...s, w }); }
      renderer.render(scene, camera);
    },
  };
}
