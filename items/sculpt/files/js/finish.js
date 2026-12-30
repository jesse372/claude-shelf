// Finish tab: tone curve, colour mixer, effects, crop + straighten, areas (gradient / spot) and the histogram.
// The settings live in photo.edit.pro (js/pro.js); the editor owns the viewport and calls in here.
import { $, $$, S } from './state.js';
import { pro, BANDS, FX, AREA_ADJ, MAX_AREAS, curveFn, curveTable, curveOn, mixOn, newPro, cropPx, fitCrop, cropIsWhole, toCrop, fromCrop } from './pro.js';

export const FINISH_TOOLS = ['crop', 'gradient', 'spot'];
let E = null;                       // editor hooks: current, renderer, beginEdit, applyEdit, scheduleApply, applyView, fitView, draw, setTool, toolNow, viewScale
let channel = 'all', band = 'orange', areaSel = -1, lastHist = null;
let drag = null;                    // what the pointer is doing on the photo
let curveKey = '';

const photo = () => E.current()?.photo || null;
const P = () => { const p = photo(); return p ? pro(p.edit) : null; };

// ------------------------------------------------------------------ view helpers (used by the editor)
export const showsCrop = (p, tool) => tool !== 'crop' && !!p.edit.pro && !cropIsWhole(p.edit.pro.crop);
export const viewBox = (p, tool) => cropPx(showsCrop(p, tool) ? p.edit.pro.crop : null, p.w, p.h);

// ------------------------------------------------------------------ settings -> renderer
export function finishParams(r, p) {
  const f = pro(p.edit), W = p.w, H = p.h;
  const key = JSON.stringify(f.curve);
  if (key !== curveKey) { r.setCurve(curveOn(f) ? curveTable(f.curve) : null); curveKey = key; }
  // mixer: hue up to 30 degrees either way, colour 0..2x, brightness up to 0.8 of a stop
  r.mix = mixOn(f) ? Float32Array.from(BANDS.flatMap((b) => { const m = f.mix[b.id]; return [m.h / 100 * (30 / 360), m.s / 100, m.l / 100 * 0.8]; })) : null;
  r.areas = f.areas.slice(0, MAX_AREAS).map((a) => {
    const ax = a.a[0] * W, ay = a.a[1] * H, bx = a.b[0] * W, by = a.b[1] * H;
    const adj = [(a.exposure || 0) / 100 * 2, (a.warmth || 0) / 100, (a.saturation || 0) / 100];
    return a.type === 'spot' ? { kind: 1, a: [ax, ay, Math.max(8, Math.hypot(bx - ax, by - ay)), (a.feather ?? 60) / 100], adj } : { kind: 0, a: [ax, ay, bx, by], adj };
  });
  r.grain = (r.grain || 0) + f.fx.grain / 100 * 1.6;
  r.vignette = (r.vignette || 0) + f.fx.vignette / 100 * 0.6;
  r.sharpen = (r.sharpen || 0) + f.fx.sharpen / 100 * 1.5;
}

// ------------------------------------------------------------------ small slider builder
function slider(box, label, min, max, get, set, { step = 1, unit = '' } = {}) {
  const lab = document.createElement('label');
  lab.className = 'sl';
  lab.innerHTML = `<span>${label} <em>0</em></span><input type="range" min="${min}" max="${max}" step="${step}" value="0">`;
  const input = lab.querySelector('input'), em = lab.querySelector('em');
  const show = (v) => { em.textContent = (v > 0 && min < 0 ? '+' : '') + (step < 1 ? (+v).toFixed(1) : v) + unit; };
  input.addEventListener('pointerdown', () => E.beginEdit());
  input.addEventListener('keydown', () => E.beginEdit());
  input.addEventListener('input', () => { if (!photo()) return; set(+input.value); show(+input.value); E.scheduleApply(false); });
  input.addEventListener('dblclick', () => { if (!photo()) return; E.beginEdit(); set(0); E.applyEdit(); });
  box.appendChild(lab);
  return { sync() { const v = photo() ? get() ?? 0 : 0; input.value = v; show(v); }, lab };
}
const synced = [];

// ------------------------------------------------------------------ init
export function initFinish(hooks) {
  E = hooks;
  // effects
  for (const [id, label, min, max] of FX) synced.push(slider($('#fxSliders'), label, min, max, () => P().fx[id], (v) => { P().fx[id] = v; }));
  // colour mixer
  const bands = $('#mixBands');
  for (const b of BANDS) {
    const el = document.createElement('button');
    el.type = 'button'; el.className = 'mix-dot'; el.dataset.band = b.id; el.title = b.label; el.setAttribute('aria-label', b.label);
    el.style.setProperty('--dot', b.css);
    el.onclick = () => { band = b.id; syncFinishUI(); };
    bands.appendChild(el);
  }
  for (const [k, label] of [['h', 'Hue'], ['s', 'Colour'], ['l', 'Brightness']]) synced.push(slider($('#mixSliders'), label, -100, 100, () => P().mix[band][k], (v) => { P().mix[band][k] = v; }));
  $('#btnMixReset').onclick = () => { if (!photo()) return; E.beginEdit(); P().mix = newPro().mix; E.applyEdit(); };
  // curve
  for (const b of $$('[data-curve-ch]')) b.onclick = () => { channel = b.dataset.curveCh; syncFinishUI(); };
  $('#btnCurveReset').onclick = () => { if (!photo()) return; E.beginEdit(); P().curve[channel] = [[0, 0], [1, 1]]; E.applyEdit(); };
  initCurve();
  $('#btnFinishReset').onclick = () => {
    if (!photo()) return; E.beginEdit();
    const d = newPro(), f = P(); f.curve = d.curve; f.mix = d.mix; f.fx = d.fx;
    E.applyEdit();
  };
  // crop
  $('#cropAngle').addEventListener('pointerdown', () => E.beginEdit());
  $('#cropAngle').addEventListener('keydown', () => E.beginEdit());
  $('#cropAngle').addEventListener('input', () => {
    const p = photo(); if (!p) return;
    if (E.toolNow() !== 'crop') E.setTool('crop');
    setCrop({ ...workingCrop(), angle: +$('#cropAngle').value });
  });
  $('#cropAngle').addEventListener('dblclick', () => { if (!photo()) return; E.beginEdit(); setCrop({ ...workingCrop(), angle: 0 }); });
  $('#cropAspect').onchange = () => {
    const p = photo(); if (!p) return;
    const r = aspect(); if (!r) return;
    E.beginEdit();
    if (E.toolNow() !== 'crop') E.setTool('crop');
    const c = cropPx(workingCrop(), p.w, p.h);
    let w = c.w, h = c.h;
    if (w / h > r) w = h * r; else h = w / r;                 // the largest box of that shape inside the current crop
    setCrop({ ...workingCrop(), w: w / p.w, h: h / p.h });
  };
  $('#btnCropReset').onclick = () => { const p = photo(); if (!p) return; E.beginEdit(); P().crop = null; $('#cropAspect').value = 'free'; afterCrop(); };
  $('#btnCropDone').onclick = () => E.setTool('hand');
  // areas
  for (const [id, label] of AREA_ADJ) synced.push(slider($('#areaSliders'), label, -100, 100, () => area()?.[id], (v) => { const a = area(); if (a) a[id] = v; }));
  const soft = slider($('#areaSliders'), 'Softness', 5, 100, () => area()?.feather ?? 60, (v) => { const a = area(); if (a) a.feather = v; });
  soft.lab.id = 'areaSoftRow';
  synced.push(soft);
}

// ------------------------------------------------------------------ UI sync
export function syncFinishUI() {
  const p = photo(), f = P();
  for (const s of synced) s.sync();
  for (const b of $$('[data-curve-ch]')) b.classList.toggle('on', b.dataset.curveCh === channel);
  for (const b of $$('.mix-dot')) {
    b.classList.toggle('on', b.dataset.band === band);
    const m = f ? f.mix[b.dataset.band] : null;
    b.classList.toggle('set', !!m && !!(m.h || m.s || m.l));
  }
  const bl = $('#mixBandLabel'); if (bl) bl.textContent = BANDS.find((b) => b.id === band).label;
  const ang = p && f.crop ? f.crop.angle || 0 : 0;
  $('#cropAngle').value = ang; $('#vAngle').textContent = (ang > 0 ? '+' : '') + ang.toFixed(1) + '°';
  // areas
  if (f && areaSel >= f.areas.length) areaSel = f.areas.length - 1;
  const list = $('#areaList'); list.innerHTML = '';
  (f ? f.areas : []).forEach((a, i) => {
    const el = document.createElement('div');
    el.className = 'area-chip' + (i === areaSel ? ' on' : '');
    el.innerHTML = `<button type="button" class="ghost name">${a.type === 'spot' ? 'Spot' : 'Gradient'} ${i + 1}</button><button type="button" class="ghost del" title="Remove this area" aria-label="Remove">✕</button>`;
    el.querySelector('.name').onclick = () => { areaSel = i; syncFinishUI(); E.draw(); };
    el.querySelector('.del').onclick = () => { E.beginEdit(); P().areas.splice(i, 1); areaSel = Math.min(areaSel, P().areas.length - 1); E.applyEdit(); };
    list.appendChild(el);
  });
  $('#areaSliders').hidden = !area();
  $('#areaSoftRow').hidden = area()?.type !== 'spot';
  $('#areaHint').textContent = !f || !f.areas.length ? 'Choose Gradient or Spot, then drag on the photo.' : f.areas.length >= MAX_AREAS ? `That is the most areas a photo can have (${MAX_AREAS}).` : 'Drag an area\'s dots to move or reshape it.';
  drawCurve();
}
const area = () => { const f = P(); return f && areaSel >= 0 ? f.areas[areaSel] || null : null; };

// ------------------------------------------------------------------ histogram
let histTimer = 0;
export function scheduleHisto() {
  if (histTimer || S.mode !== 'edit' || $('#autoDlg')?.open) return;
  histTimer = setTimeout(() => { histTimer = 0; drawHisto(); }, 140);
}
function drawHisto() {
  const cv = $('#histo'); if (!cv || !photo() || S.mode !== 'edit') return;
  const h = E.renderer.histogram(256); if (!h) return;
  lastHist = h;
  const g = cv.getContext('2d'), W = cv.width, H = cv.height;
  g.clearRect(0, 0, W, H);
  // scale to the 99.5th percentile bin so one spike (a blown sky) does not flatten everything else
  const all = [...h.l].sort((a, b) => a - b), top = Math.max(1, all[Math.floor(all.length * 0.98)] * 1.25);
  const path = (bins, fill) => {
    g.beginPath(); g.moveTo(0, H);
    for (let i = 0; i < 256; i++) g.lineTo(i / 255 * W, H - Math.min(1, bins[i] / top) * (H - 4));
    g.lineTo(W, H); g.closePath(); g.fillStyle = fill; g.fill();
  };
  g.globalCompositeOperation = dark() ? 'screen' : 'multiply';
  path(h.r, 'rgba(226,100,95,.6)'); path(h.g, 'rgba(108,184,102,.6)'); path(h.b, 'rgba(95,143,230,.6)');
  g.globalCompositeOperation = 'source-over';
  path(h.l, dark() ? 'rgba(255,255,255,.3)' : 'rgba(23,19,15,.28)');
  // clipping markers: more than 0.5% of the photo pure black / pure white
  const lo = h.l[0] / h.n, hi = h.l[255] / h.n;
  g.fillStyle = '#B8536D';
  if (lo > 0.005) g.fillRect(0, 0, 5, 5);
  if (hi > 0.005) g.fillRect(W - 5, 0, 5, 5);
  cv.title = `Shadows clipped ${(lo * 100).toFixed(1)}% · highlights clipped ${(hi * 100).toFixed(1)}%`;
  if (!$('#pane-finish').hidden) drawCurve();
}

// ------------------------------------------------------------------ tone curve
const cssVar = (n) => getComputedStyle(document.body).getPropertyValue(n).trim();
const dark = () => document.body.classList.contains('in-job');
const chCol = (c) => ({ all: cssVar('--ink') || '#17130F', r: '#e2645f', g: '#6cb866', b: '#5f8fe6' })[c];
let curveDrag = -1;
function curveSize() {
  const cv = $('#curveCv'), d = devicePixelRatio || 1, r = cv.getBoundingClientRect(), n = Math.round(r.width * d);
  if (n && cv.width !== n) { cv.width = n; cv.height = n; }
  return { cv, n: cv.width, d };
}
function drawCurve() {
  const { cv, n } = curveSize(); if (!n) return;
  const g = cv.getContext('2d'), f = P();
  g.clearRect(0, 0, n, n);
  if (lastHist) {                                      // the photo's brightness spread behind the curve
    const top = Math.max(1, [...lastHist.l].sort((a, b) => a - b)[250] * 1.25);
    g.beginPath(); g.moveTo(0, n);
    for (let i = 0; i < 256; i++) g.lineTo(i / 255 * n, n - Math.min(1, lastHist.l[i] / top) * n * 0.9);
    g.lineTo(n, n); g.closePath(); g.fillStyle = dark() ? 'rgba(255,255,255,.09)' : 'rgba(23,19,15,.07)'; g.fill();
  }
  g.strokeStyle = dark() ? 'rgba(255,255,255,.1)' : 'rgba(23,19,15,.12)'; g.lineWidth = 1;
  for (let i = 1; i < 4; i++) { const q = Math.round(i / 4 * n) + 0.5; g.beginPath(); g.moveTo(q, 0); g.lineTo(q, n); g.moveTo(0, q); g.lineTo(n, q); g.stroke(); }
  g.beginPath(); g.moveTo(0, n); g.lineTo(n, 0); g.stroke();
  if (!f) return;
  const pts = f.curve[channel], fn = curveFn(pts), d = devicePixelRatio || 1;
  g.strokeStyle = chCol(channel); g.lineWidth = 1.6 * d;
  g.beginPath();
  for (let i = 0; i <= n; i += 2) { const y = Math.min(1, Math.max(0, fn(i / n))); (i ? g.lineTo : g.moveTo).call(g, i, n - y * n); }
  g.stroke();
  for (const [x, y] of pts) {
    g.beginPath(); g.arc(x * n, n - y * n, 4.5 * d, 0, 7);
    g.fillStyle = cssVar('--paper') || '#FFFEFC'; g.fill(); g.strokeStyle = chCol(channel); g.lineWidth = 1.4 * d; g.stroke();
  }
}
function initCurve() {
  const cv = $('#curveCv');
  const at = (e) => { const r = cv.getBoundingClientRect(); return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, 1 - (e.clientY - r.top) / r.height))]; };
  const near = (e) => {
    const r = cv.getBoundingClientRect(), [x, y] = at(e), pts = P().curve[channel];
    let best = -1, bd = 14;                              // css pixels
    pts.forEach((p, i) => { const dd = Math.hypot((p[0] - x) * r.width, (p[1] - y) * r.height); if (dd < bd) { bd = dd; best = i; } });
    return best;
  };
  const place = (i, x, y) => {
    const pts = P().curve[channel], last = pts.length - 1;
    // the two ends keep their side; points in between stay in order
    pts[i] = [i === 0 ? 0 : i === last ? 1 : Math.min(pts[i + 1][0] - 0.02, Math.max(pts[i - 1][0] + 0.02, x)), y];
  };
  cv.addEventListener('pointerdown', (e) => {
    if (!photo()) return;
    cv.setPointerCapture(e.pointerId);
    E.beginEdit();
    let i = near(e);
    const [x, y] = at(e), pts = P().curve[channel];
    if (i < 0 && pts.length < 12) {
      i = pts.findIndex((p) => p[0] > x); if (i < 0) i = pts.length - 1;
      pts.splice(i, 0, [x, y]);
      place(i, x, y);
    }
    curveDrag = i;
    if (i >= 0) { place(i, x, y); E.scheduleApply(false); drawCurve(); }
  });
  cv.addEventListener('pointermove', (e) => {
    if (curveDrag < 0 || !photo()) return;
    const [x, y] = at(e);
    place(curveDrag, x, y); E.scheduleApply(false); drawCurve();
  });
  const end = () => { if (curveDrag >= 0) { curveDrag = -1; E.applyEdit(); } };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  cv.addEventListener('dblclick', (e) => {
    if (!photo()) return;
    const i = near(e), pts = P().curve[channel];
    if (i > 0 && i < pts.length - 1) { pts.splice(i, 1); E.applyEdit(); }      // (the pointerdown before it already saved an undo step)
  });
  new ResizeObserver(() => drawCurve()).observe(cv);
}

// ------------------------------------------------------------------ crop
const WHOLE = { cx: 0.5, cy: 0.5, w: 1, h: 1, angle: 0 };
const workingCrop = () => P().crop || { ...WHOLE };
function aspect() {
  const v = $('#cropAspect').value, p = photo();
  if (v === 'free' || !p) return 0;
  if (v === 'original') return p.w / p.h;
  const [a, b] = v.split(':').map(Number);
  return a / b;
}
function setCrop(c) {
  const p = photo(), fitted = fitCrop(c, p.w, p.h);
  P().crop = cropIsWhole(fitted) ? null : fitted;
  afterCrop();
}
function afterCrop() { syncFinishUI(); E.applyView(); E.draw(); }
export function leaveFinishTool() { drag = null; }

// ------------------------------------------------------------------ pointer on the photo (crop / gradient / spot)
const grab = () => 22 / E.viewScale();        // how close (photo pixels) counts as "on" a handle
export function finishPointerDown(pt) {
  const p = photo(), tool = E.toolNow(), f = P();
  if (tool === 'crop') {
    const c = cropPx(workingCrop(), p.w, p.h), q = toCrop(c, pt.x, pt.y), g = grab();
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const hx = sx < 0 ? 0 : c.w, hy = sy < 0 ? 0 : c.h;
      if (Math.hypot(q.x - hx, q.y - hy) < g * 1.4) {
        E.beginEdit();
        drag = { kind: 'corner', sx, sy, anchor: fromCrop(c, sx < 0 ? c.w : 0, sy < 0 ? c.h : 0), angle: c.angle };
        return true;
      }
    }
    if (q.x >= 0 && q.y >= 0 && q.x <= c.w && q.y <= c.h) { E.beginEdit(); drag = { kind: 'move', from: pt, start: { ...workingCrop() } }; return true; }
    return false;
  }
  // areas: grab a dot of an existing area, else draw a new one
  const g = grab(), type = tool;
  for (let i = f.areas.length - 1; i >= 0; i--) {
    const a = f.areas[i], ax = a.a[0] * p.w, ay = a.a[1] * p.h, bx = a.b[0] * p.w, by = a.b[1] * p.h;
    const onB = Math.hypot(pt.x - bx, pt.y - by) < g, onA = Math.hypot(pt.x - ax, pt.y - ay) < g;
    if (onA || onB) {
      E.beginEdit(); areaSel = i;
      drag = { kind: onB ? 'area-b' : 'area-move', i, from: pt, a0: [...a.a], b0: [...a.b] };
      syncFinishUI(); E.draw();
      return true;
    }
  }
  if (f.areas.length >= MAX_AREAS) { syncFinishUI(); return false; }
  E.beginEdit();
  const n = [pt.x / p.w, pt.y / p.h];
  // a new area starts visible: a gradient pulls a sky down, a spot lifts a face
  f.areas.push({ type, a: n, b: [...n], feather: 60, exposure: type === 'spot' ? 25 : -25, warmth: 0, saturation: 0 });
  areaSel = f.areas.length - 1;
  drag = { kind: 'area-b', i: areaSel, fresh: true };
  return true;
}
export function finishPointerMove(pt) {
  if (!drag) return;
  const p = photo(), f = P();
  if (drag.kind === 'move') {
    setCrop({ ...drag.start, cx: drag.start.cx + (pt.x - drag.from.x) / p.w, cy: drag.start.cy + (pt.y - drag.from.y) / p.h });
  } else if (drag.kind === 'corner') {
    // the opposite corner stays put; the box follows the pointer in the crop's own (turned) directions
    const co = Math.cos(drag.angle), si = Math.sin(drag.angle), dx = pt.x - drag.anchor.x, dy = pt.y - drag.anchor.y;
    let w = Math.max(48, (co * dx + si * dy) * drag.sx), h = Math.max(48, (-si * dx + co * dy) * drag.sy);
    const r = aspect();
    if (r) { if (w / h > r) h = w / r; else w = h * r; }
    const qx = drag.sx * w / 2, qy = drag.sy * h / 2;
    setCrop({ cx: (drag.anchor.x + co * qx - si * qy) / p.w, cy: (drag.anchor.y + si * qx + co * qy) / p.h, w: w / p.w, h: h / p.h, angle: workingCrop().angle || 0 });
  } else if (drag.kind === 'area-b') {
    f.areas[drag.i].b = [pt.x / p.w, pt.y / p.h];
    E.scheduleApply(false);
  } else if (drag.kind === 'area-move') {
    const a = f.areas[drag.i], dx = (pt.x - drag.from.x) / p.w, dy = (pt.y - drag.from.y) / p.h;
    a.a = [drag.a0[0] + dx, drag.a0[1] + dy]; a.b = [drag.b0[0] + dx, drag.b0[1] + dy];
    E.scheduleApply(false);
  }
}
export function finishPointerUp() {
  const was = drag; drag = null;
  if (!was || !photo()) return;
  if (was.fresh) {
    // a click without a drag: give the new area a sensible size instead of none
    const p = photo(), a = P().areas[was.i];
    if (a && Math.hypot((a.b[0] - a.a[0]) * p.w, (a.b[1] - a.a[1]) * p.h) < 12) a.b = a.type === 'spot' ? [a.a[0] + 0.15, a.a[1]] : [a.a[0], Math.min(1, a.a[1] + 0.3)];
  }
  E.applyEdit();
}

// ------------------------------------------------------------------ overlay (drawn in photo space)
export function drawFinishOverlay(g, scale) {
  const p = photo(); if (!p) return;
  const tool = E.toolNow(), px = 1 / scale;
  if (tool === 'crop') {
    const c = cropPx(workingCrop(), p.w, p.h), corner = (u, v) => fromCrop(c, u, v);
    const q = [corner(0, 0), corner(c.w, 0), corner(c.w, c.h), corner(0, c.h)];
    g.save();
    g.beginPath(); g.rect(0, 0, p.w, p.h);
    g.moveTo(q[0].x, q[0].y); for (const i of [3, 2, 1]) g.lineTo(q[i].x, q[i].y); g.closePath();
    g.fillStyle = 'rgba(23,19,15,.55)'; g.fill('evenodd');
    g.strokeStyle = '#FFFEFC'; g.lineWidth = 1.5 * px;
    g.beginPath(); q.forEach((t, i) => (i ? g.lineTo : g.moveTo).call(g, t.x, t.y)); g.closePath(); g.stroke();
    g.strokeStyle = 'rgba(255,254,252,.45)'; g.lineWidth = px;
    for (const t of [1 / 3, 2 / 3]) {
      const a = corner(c.w * t, 0), b = corner(c.w * t, c.h), d = corner(0, c.h * t), e = corner(c.w, c.h * t);
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.moveTo(d.x, d.y); g.lineTo(e.x, e.y); g.stroke();
    }
    g.fillStyle = '#FFFEFC';
    for (const t of q) { g.beginPath(); g.arc(t.x, t.y, 7 * px, 0, 7); g.fill(); }
    g.restore();
    return;
  }
  if (tool !== 'gradient' && tool !== 'spot') return;
  const f = P();
  f.areas.forEach((a, i) => {
    const ax = a.a[0] * p.w, ay = a.a[1] * p.h, bx = a.b[0] * p.w, by = a.b[1] * p.h, on = i === areaSel;
    g.save();
    g.strokeStyle = on ? '#FFFEFC' : 'rgba(255,254,252,.6)'; g.lineWidth = (on ? 1.8 : 1.2) * px;
    g.shadowColor = 'rgba(23,19,15,.6)'; g.shadowBlur = 3;
    if (a.type === 'spot') {
      const r = Math.hypot(bx - ax, by - ay);
      g.beginPath(); g.arc(ax, ay, r, 0, 7); g.stroke();
      g.setLineDash([6 * px, 6 * px]);
      g.beginPath(); g.arc(ax, ay, r * (1 - (a.feather ?? 60) / 100), 0, 7); g.stroke();
    } else {
      // the two edges of the fade, across the whole photo (and no further)
      g.beginPath(); g.rect(0, 0, p.w, p.h); g.clip();
      const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, L = Math.hypot(p.w, p.h);
      g.beginPath(); g.moveTo(ax - nx * L, ay - ny * L); g.lineTo(ax + nx * L, ay + ny * L); g.stroke();
      g.setLineDash([6 * px, 6 * px]);
      g.beginPath(); g.moveTo(bx - nx * L, by - ny * L); g.lineTo(bx + nx * L, by + ny * L); g.stroke();
      g.setLineDash([]);
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
    }
    g.restore(); g.save();
    g.strokeStyle = on ? '#FFFEFC' : 'rgba(255,254,252,.6)'; g.lineWidth = (on ? 1.8 : 1.2) * px;
    g.shadowColor = 'rgba(23,19,15,.6)'; g.shadowBlur = 3;
    g.fillStyle = on ? '#E8879F' : '#FFFEFC';
    g.beginPath(); g.arc(ax, ay, 7 * px, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#FFFEFC';
    g.beginPath(); g.arc(bx, by, 5 * px, 0, 7); g.fill(); g.stroke();
    g.restore();
  });
}
