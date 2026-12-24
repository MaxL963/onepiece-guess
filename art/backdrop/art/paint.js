// A small painting engine. Every shape is puffed up like a balloon to find out where light falls, then painted with bristle strokes that follow its form.
export const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, TAU = Math.PI * 2;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
let seed = 7;
export const reseed = n => { seed = n; };
export const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const rand = (a, b) => a + rnd() * (b - a);
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
export const fbm = (x, y, o = 4) => { let s = 0, a = .5; for (; o--; x = x * 2.03 + 17, y = y * 2.03 + 9, a *= .5) s += a * noise(x, y); return s; };
export const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const luts = new Map();
export function ramp(colors) { // dark to light
  const k = colors.join(); if (luts.has(k)) return luts.get(k);
  const c = colors.map(rgb), t = Array.from({ length: 256 }, (_, i) => { const p = i / 255 * (c.length - 1), j = Math.min(c.length - 2, p | 0); return [0, 1, 2].map(q => lerp(c[j][q], c[j + 1][q], p - j)); });
  luts.set(k, t); return t;
}
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c.getContext('2d', { willReadFrequently: true }); };
export const save = (name, c, type = 'image/png', q = .9) => new Promise(r => c.toBlob(b => fetch('/save/' + name, { method: 'POST', body: b }).then(r), type, q));

// ---------- shapes: all are SVG path strings in drawing units ----------
const n1 = v => v.toFixed(2);
export const poly = (p, close = true) => 'M' + p.map(([x, y]) => n1(x) + ' ' + n1(y)).join('L') + (close ? 'z' : '');
export function curve(pts, n = 16) { // a smooth line through points; extra numbers in a point (its width) are blended too
  const out = [], P = i => pts[clamp(i, 0, pts.length - 1)];
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < n; k++) {
    const t = k / n, [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
    out.push(b.map((_, q) => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t)));
  }
  out.push([...pts.at(-1)]); return out;
}
export function tube(pts, n = 16) { // points [x, y, radius]: a limb with round ends
  const p = curve(pts, n), L = [], R = [];
  p.forEach(([x, y, r], i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; L.push([x + nx * r, y + ny * r]); R.push([x - nx * r, y - ny * r]); });
  const cap = (i, j, s) => { const [x, y, r] = p[i], [u, v] = p[j], a = Math.atan2(y - v, x - u); return Array.from({ length: 9 }, (_, k) => { const t = a + s * (Math.PI / 2 - (k + .5) / 9 * Math.PI); return [x + Math.cos(t) * r, y + Math.sin(t) * r]; }); };
  return poly([...L, ...cap(p.length - 1, p.length - 2, 1), ...R.reverse(), ...cap(0, 1, 1)]);
}
export const blob = (x, y, r, wob = .05, k = 1.6, sy = 1, rot = 0) => { const o = rnd() * 99; return poly(Array.from({ length: 56 }, (_, i) => { const a = i / 56 * TAU, q = r * (1 + wob * 2 * (noise(Math.cos(a) * k + o, Math.sin(a) * k + o) - .5)), X = Math.cos(a) * q, Y = Math.sin(a) * q * sy; return [x + X * Math.cos(rot) - Y * Math.sin(rot), y + X * Math.sin(rot) + Y * Math.cos(rot)]; })); };
export const spiral = (x, y, r, a0, turns = 1.35, dir = 1, end = .12) => Array.from({ length: 60 }, (_, i) => { const t = i / 59, a = a0 + dir * t * turns * TAU, q = r * lerp(1, end, Math.pow(t, .8)); return [x + Math.cos(a) * q, y + Math.sin(a) * q]; });

// ---------- distance to the edge of a mask ----------
function edt(on, w, h) {
  const f = new Float32Array(w * h), n = Math.max(w, h), v = new Int32Array(n), z = new Float32Array(n + 1), s = new Float32Array(n);
  for (let i = 0; i < f.length; i++) f[i] = on[i] ? 1e9 : 0;
  const pass = (start, step, len) => {
    for (let i = 0; i < len; i++) s[i] = f[start + i * step];
    let k = 0; v[0] = 0; z[0] = -1e12; z[1] = 1e12;
    for (let q = 1; q < len; q++) { let x; do { const r = v[k]; x = (s[q] + q * q - s[r] - r * r) / (2 * q - 2 * r); } while (x <= z[k] && --k > -1); k++; v[k] = q; z[k] = x; z[k + 1] = 1e12; }
    k = 0; for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; f[start + q * step] = (q - v[k]) ** 2 + s[v[k]]; }
  };
  for (let x = 0; x < w; x++) pass(x, w, h); for (let y = 0; y < h; y++) pass(y * w, 1, w);
  for (let i = 0; i < f.length; i++) f[i] = Math.sqrt(f[i]); return f;
}
function soften(a, w, h, r) { // three box blurs
  if (r < 1) return a; const b = new Float32Array(a.length);
  for (let k = 0; k < 2; k++) {
    for (let y = 0; y < h; y++) { let s = 0; const o = y * w; for (let x = -r; x <= r; x++) s += a[o + clamp(x, 0, w - 1)]; for (let x = 0; x < w; x++) { b[o + x] = s / (2 * r + 1); s += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; } }
    for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += b[clamp(y, 0, h - 1) * w + x]; for (let y = 0; y < h; y++) { a[y * w + x] = s / (2 * r + 1); s += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x]; } }
  } return a;
}

const probe = document.createElementNS('http://www.w3.org/2000/svg', 'path'); { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.style.cssText = 'position:absolute;width:0;height:0'; s.append(probe); document.documentElement.append(s); }

// ---------- painting ----------
export class Sheet { // one layer of the picture: w by h drawing units, k pixels a unit
  constructor(w, h, k) { this.k = k; this.g = canvas(w * k, h * k); this.c = this.g.canvas; }
  // d: path. o: colors dark to light; round: how far in from the edge it still curves; light [x, y, z]; rim [color, amount, x, y]
  shape(d, o) {
    const { k, g } = this, { colors, round = 30, light = [-.5, -.7, .5], rim, gain = 1, lift = 0, grain = .1, shade, strokes = 1, size = 7, len = 5, flow, alpha = .75, shadow = .35, drop = [4, 7, 9], line = 2.2, ink = '#6b4029', inkAlpha = .9, seedling } = o;
    if (seedling != null) reseed(seedling);
    probe.setAttribute('d', d); const b = probe.getBBox(), m = 6, x0 = Math.floor(b.x * k) - m, y0 = Math.floor(b.y * k) - m, w = Math.ceil(b.width * k) + 2 * m, h = Math.ceil(b.height * k) + 2 * m, path = new Path2D(d);
    if (w < 8 || h < 8) return null;
    const M = canvas(w, h); M.setTransform(k, 0, 0, k, -x0, -y0); M.fillStyle = '#fff'; M.fill(path); const A = M.getImageData(0, 0, w, h).data, on = new Uint8Array(w * h); for (let i = 0; i < on.length; i++) on[i] = A[i * 4 + 3] > 127 ? 1 : 0;
    const D = edt(on, w, h), R = round * k, H = new Float32Array(w * h); for (let i = 0; i < H.length; i++) { const t = 1 - Math.min(1, D[i] / R); H[i] = R * Math.sqrt(Math.max(0, 1 - t * t)); } soften(H, w, h, Math.max(1, Math.round(R * .16)));
    const L = Math.hypot(...light), [lx, ly, lz] = light.map(v => v / L), lut = ramp(colors), V = new Float32Array(w * h), F = new Float32Array(w * h), out = M.createImageData(w, h), px = out.data, rc = rim && rgb(rim[0]);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x; if (!A[i * 4 + 3]) continue;
      const gx = (H[i + 1] - H[i - 1]) / 2, gy = (H[i + w] - H[i - w]) / 2, q = 1 / Math.sqrt(gx * gx + gy * gy + 1), X = (x + x0) / k, Y = (y + y0) / k;
      F[i] = Math.atan2(gx, -gy); // along the form
      let v = .5 + .5 * (-gx * q * lx - gy * q * ly + q * lz); v = (v - .5) * gain + .5 + lift + (fbm(X * .05, Y * .05, 3) - .45) * grain * 2; if (shade) v += shade(X, Y); V[i] = v;
      const c = lut[clamp(v * 255, 0, 255) | 0]; let e = 0; if (rim) e = clamp(Math.pow(1 - q, 1.4) * Math.max(0, (-gx * rim[2] - gy * rim[3]) * q) * rim[1] * 2);
      for (let j = 0; j < 3; j++) px[i * 4 + j] = rim ? lerp(c[j], rc[j], e) : c[j]; px[i * 4 + 3] = 255;
    }
    const C = canvas(w, h); C.putImageData(out, 0, 0); C.lineCap = 'round'; C.lineJoin = 'round';
    const area = on.reduce((s, v) => s + v, 0), n = strokes * area / (size * k * len * size * k * .16) | 0;
    for (let i = 0; i < n; i++) {
      let x, y, tries = 0; do { x = rnd() * w; y = rnd() * h; } while (!on[(y | 0) * w + (x | 0)] && ++tries < 60); if (tries >= 60) continue;
      const fine = i / n, W = size * k * lerp(1.5, .5, fine) * rand(.6, 1.2), step = W * len / 5, j0 = (y | 0) * w + (x | 0), c = lut[clamp((V[j0] + (rnd() - .5) * grain * 1.7) * 255, 0, 255) | 0], pts = [];
      for (let s = 0; s < 5; s++) { const j = clamp(y | 0, 0, h - 1) * w + clamp(x | 0, 0, w - 1); if (!on[j]) break; const a = flow ? flow((x + x0) / k, (y + y0) / k, F[j]) : F[j]; pts.push([x, y, a]); x += Math.cos(a) * step; y += Math.sin(a) * step; }
      if (pts.length < 2) continue; C.strokeStyle = `rgb(${c.map(v => v | 0)})`; const hairs = Math.max(2, Math.round(W / 2.2));
      for (let q = 0; q < hairs; q++) { const off = (q / (hairs - 1) - .5) * W; C.globalAlpha = alpha * rand(.15, .85); C.lineWidth = W / hairs * rand(.7, 1.7); C.beginPath(); pts.forEach(([a, b, t], s) => { const X = a - Math.sin(t) * off, Y = b + Math.cos(t) * off; s ? C.lineTo(X, Y) : C.moveTo(X, Y); }); C.stroke(); }
    }
    C.globalAlpha = 1; C.globalCompositeOperation = 'destination-in'; C.drawImage(M.canvas, 0, 0);
    if (shadow) { g.save(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = shadow; g.filter = `brightness(0) blur(${drop[2] * k}px)`; g.drawImage(M.canvas, x0 + drop[0] * k, y0 + drop[1] * k); g.restore(); }
    g.drawImage(C.canvas, x0, y0); if (line) this.ink(d, line, ink, inkAlpha);
    return { on, F, V, w, h, x0, y0, H };
  }
  // a pen line of uneven weight. d: path, or a list of points
  ink(d, w = 2, color = '#6b4029', alpha = .9, taper = false, wobble = .6) {
    const { k, g } = this; let P; if (typeof d === 'string') { probe.setAttribute('d', d); const l = probe.getTotalLength(), n = Math.max(8, l * k / 3 | 0); P = Array.from({ length: n + 1 }, (_, i) => { const q = probe.getPointAtLength(l * i / n); return [q.x, q.y]; }); } else P = d;
    g.save(); g.setTransform(k, 0, 0, k, 0, 0); g.strokeStyle = color; g.lineCap = 'round'; const o = rnd() * 999;
    for (let i = 1; i < P.length; i++) { const t = i / (P.length - 1), [a, b] = [P[i - 1], P[i]], q = noise(i * .06 + o, 3.3), jx = (noise(i * .11 + o, 8) - .5) * wobble, jy = (noise(i * .11 + o, 21) - .5) * wobble; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 14) continue;
      g.globalAlpha = alpha * lerp(.65, 1, noise(i * .2 + o, 50)); g.lineWidth = w * lerp(.45, 1.35, q) * (taper ? taper === 2 ? Math.sin(Math.PI * clamp(t, .02, .98)) : lerp(1, .15, t) : 1); g.beginPath(); g.moveTo(a[0] + jx, a[1] + jy); g.lineTo(b[0] + jx, b[1] + jy); g.stroke(); }
    g.restore();
  }
  // engraved lines that run along the form, evenly spaced
  engrave(s, o = {}) {
    if (!s) return; const { k, g } = this, { gap = 9, color = '#d9a45a', alpha = .6, width = 1, turn = .22, min = 14, max = 170, where } = o, cell = gap * k, taken = new Map(), key = (x, y) => (Math.floor(y / cell)) * 4096 + Math.floor(x / cell);
    const near = (x, y, own) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of taken.get(key(x + a * cell, y + b * cell)) || []) if (q[2] !== own && (q[0] - x) ** 2 + (q[1] - y) ** 2 < cell * cell * .8) return true; return false; };
    g.save(); g.strokeStyle = color; g.lineCap = 'round';
    for (let i = 0, n = s.w * s.h / (cell * cell) * 1.4; i < n; i++) {
      let x = rnd() * s.w, y = rnd() * s.h; const P = []; for (let q = 0; q < max; q++) { const X = x | 0, Y = y | 0, j = Y * s.w + X; if (X < 0 || Y < 0 || X >= s.w || Y >= s.h || !s.on[j] || near(x, y, i) || where && rnd() > where((x + s.x0) / k, (y + s.y0) / k, s.V[j]) + .55) break; P.push([x, y]); const a = s.F[j] + turn + (noise(x * .012 / k, y * .012 / k) - .5) * 1.1; x += Math.cos(a) * 2.6 * k; y += Math.sin(a) * 2.6 * k; }
      if (P.length < min) continue; for (const p of P) { const q = key(p[0], p[1]); (taken.get(q) || taken.set(q, []).get(q)).push([p[0], p[1], i]); }
      const [mx, my] = P[P.length >> 1], a = alpha * (where ? clamp(where((mx + s.x0) / k, (my + s.y0) / k, s.V[(my | 0) * s.w + (mx | 0)])) : 1); if (a < .03) continue;
      for (let q = 1; q < P.length; q++) { if (noise(q * .13 + i, i) < .22) continue; g.globalAlpha = a * rand(.5, 1); g.lineWidth = width * k * rand(.6, 1.3); g.beginPath(); g.moveTo(P[q - 1][0] + s.x0, P[q - 1][1] + s.y0); g.lineTo(P[q][0] + s.x0, P[q][1] + s.y0); g.stroke(); }
    }
    g.restore();
  }
}
