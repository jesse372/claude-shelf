// Finish tools: tone curve, colour mixer, effects, crop + straighten, and local areas (gradient / spot).
// Everything lives in photo.edit.pro so older saved jobs (without it) keep working: always read it through pro(edit).

export const BANDS = [
  { id: 'red', label: 'Red', hue: 0, css: '#d9534f' },
  { id: 'orange', label: 'Orange', hue: 30, css: '#e8943a' },
  { id: 'yellow', label: 'Yellow', hue: 60, css: '#e3c93f' },
  { id: 'green', label: 'Green', hue: 120, css: '#5a9e55' },
  { id: 'aqua', label: 'Aqua', hue: 180, css: '#45a8a4' },
  { id: 'blue', label: 'Blue', hue: 230, css: '#4a78c9' },
  { id: 'purple', label: 'Purple', hue: 275, css: '#8a5cc4' },
  { id: 'magenta', label: 'Magenta', hue: 320, css: '#c75aa6' },
];
export const CHANNELS = ['all', 'r', 'g', 'b'];
export const MAX_AREAS = 4;
export const FX = [['grain', 'Grain', 0, 100], ['vignette', 'Vignette', -100, 100], ['sharpen', 'Sharpening', 0, 100]];
export const AREA_ADJ = [['exposure', 'Brightness'], ['warmth', 'Warmth'], ['saturation', 'Colour']];

const straight = () => [[0, 0], [1, 1]];
export const newMix = () => Object.fromEntries(BANDS.map((b) => [b.id, { h: 0, s: 0, l: 0 }]));
export const newPro = () => ({
  curve: { all: straight(), r: straight(), g: straight(), b: straight() },
  mix: newMix(),
  fx: { grain: 0, vignette: 0, sharpen: 0 },
  crop: null,        // { cx, cy, w, h, angle }: centre + size as fractions of the photo, angle in degrees
  areas: [],         // { type: 'gradient' | 'spot', a: [x, y], b: [x, y], feather, exposure, warmth, saturation } (fractions)
});

/** The finish settings of an edit, created (and repaired) on first use. */
export function pro(edit) {
  const d = newPro(), p = edit.pro || (edit.pro = d);
  if (!p.curve) p.curve = d.curve;
  for (const c of CHANNELS) if (!Array.isArray(p.curve[c]) || p.curve[c].length < 2) p.curve[c] = straight();
  if (!p.mix) p.mix = d.mix;
  for (const b of BANDS) if (!p.mix[b.id]) p.mix[b.id] = { h: 0, s: 0, l: 0 };
  p.fx = { ...d.fx, ...(p.fx || {}) };
  if (!Array.isArray(p.areas)) p.areas = [];
  if (p.crop === undefined) p.crop = null;
  return p;
}

const isStraight = (pts) => pts.length === 2 && pts[0][0] === 0 && pts[0][1] === 0 && pts[1][0] === 1 && pts[1][1] === 1;
export const curveOn = (p) => CHANNELS.some((c) => !isStraight(p.curve[c]));
export const mixOn = (p) => BANDS.some((b) => p.mix[b.id].h || p.mix[b.id].s || p.mix[b.id].l);
export const fxOn = (p) => !!(p.fx.grain || p.fx.vignette || p.fx.sharpen);
export const proEdited = (edit) => {
  if (!edit.pro) return false;
  const p = pro(edit);
  return curveOn(p) || mixOn(p) || fxOn(p) || !!p.crop || p.areas.length > 0;
};

/** Curve, mixer and effects only: what a saved look / "copy edits" carries (crop and areas stay with their photo). */
export const proLook = (edit) => { const p = pro(edit); return structuredClone({ curve: p.curve, mix: p.mix, fx: p.fx }); };
export function applyProLook(edit, look) {
  const p = pro(edit), d = newPro(), l = look || {};
  p.curve = structuredClone(l.curve || d.curve); p.mix = structuredClone(l.mix || d.mix); p.fx = { ...d.fx, ...(l.fx || {}) };
  pro(edit);
}

// ------------------------------------------------------------------ tone curve
/** Smooth curve through the points that never overshoots (monotone cubic). Returns y(x) for x in 0..1. */
export function curveFn(points) {
  const pts = points.map((p) => [p[0], p[1]]).sort((a, b) => a[0] - b[0]);
  const n = pts.length, xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  if (n < 2) return (x) => x;
  const d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / Math.max(1e-6, xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (i < n - 2 && x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

/** N x 1 RGB float table for the GPU: each colour channel's own curve, after the overall one. */
export function curveTable(curve, N = 1024) {
  const all = curveFn(curve.all), ch = [curveFn(curve.r), curveFn(curve.g), curveFn(curve.b)];
  const out = new Float32Array(N * 3), cl = (v) => Math.min(1, Math.max(0, v));
  for (let i = 0; i < N; i++) {
    const y = cl(all(i / (N - 1)));
    for (let c = 0; c < 3; c++) out[i * 3 + c] = cl(ch[c](y));
  }
  return out;
}

// ------------------------------------------------------------------ crop
const rad = (a) => a * Math.PI / 180;
/** Crop in pixels: { cx, cy, w, h, angle (radians) } for a W x H photo; the whole photo when there is no crop. */
export function cropPx(crop, W, H) {
  if (!crop) return { cx: W / 2, cy: H / 2, w: W, h: H, angle: 0 };
  return { cx: crop.cx * W, cy: crop.cy * H, w: crop.w * W, h: crop.h * H, angle: rad(crop.angle || 0) };
}
/** Keep a crop inside the photo: shrink it if its turned corners would leave the frame, then slide it back in. */
export function fitCrop(crop, W, H) {
  const a = rad(crop.angle || 0), c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  let w = Math.max(16, crop.w * W), h = Math.max(16, crop.h * H);
  const k = Math.min(1, W / (c * w + s * h), H / (s * w + c * h));
  w *= k; h *= k;
  const hx = (c * w + s * h) / 2, hy = (s * w + c * h) / 2;
  const cx = Math.min(W - hx, Math.max(hx, crop.cx * W)), cy = Math.min(H - hy, Math.max(hy, crop.cy * H));
  return { cx: cx / W, cy: cy / H, w: w / W, h: h / H, angle: crop.angle || 0 };
}
export const cropIsWhole = (c) => !c || (Math.abs(c.w - 1) < 1e-4 && Math.abs(c.h - 1) < 1e-4 && !c.angle);
/** Photo point -> point inside the crop (pixels, origin at the crop's top-left). */
export function toCrop(c, x, y) {
  const dx = x - c.cx, dy = y - c.cy, co = Math.cos(c.angle), si = Math.sin(c.angle);
  return { x: co * dx + si * dy + c.w / 2, y: -si * dx + co * dy + c.h / 2 };
}
/** Point inside the crop -> photo point. */
export function fromCrop(c, u, v) {
  const qx = u - c.w / 2, qy = v - c.h / 2, co = Math.cos(c.angle), si = Math.sin(c.angle);
  return { x: c.cx + co * qx - si * qy, y: c.cy + si * qx + co * qy };
}
/** Draw the rendered photo through its crop onto a new canvas (export). */
export function cropCanvas(source, crop, scale = 1) {
  const c = cropPx(crop, source.width, source.height);
  const out = new OffscreenCanvas(Math.max(1, Math.round(c.w * scale)), Math.max(1, Math.round(c.h * scale)));
  const g = out.getContext('2d');
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.scale(scale, scale);
  g.translate(c.w / 2, c.h / 2); g.rotate(-c.angle); g.translate(-c.cx, -c.cy);
  g.drawImage(source, 0, 0);
  return out;
}
