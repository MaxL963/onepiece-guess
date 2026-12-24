// Clouds after old woodcuts: one mass with a scalloped edge, a few rolled curls, cut lines that swirl round them, thin bars of mist
import {Sheet,tube,spiral,curve,poly,rnd,rand,reseed,lerp,clamp,smooth,noise,TAU} from './paint.js';
export const GOLD = { colors: ['#26172b', '#5a3130', '#a96838', '#e9a856', '#ffe2a0'], ink: '#0f0a16', gain: .55, lift: 0, grain: .2 };
const light = [-.25, -.85, .45];
const tail = (x, y, w, h, e = .2) => tube([[x, y + h * .1, h * e], [x + w * .1, y, h * .36], [x + w * .35, y + h * .08, h * .5], [x + w * .65, y - h * .06, h * .46], [x + w * .9, y, h * .34], [x + w, y - h * .08, h * e]], 14);
// all parts of a mass must turn the same way, or they cut holes in each other
const wind = d => { const p = d.slice(1, -1).split('L').map(s => s.split(' ').map(Number)); let a = 0; p.forEach(([x, y], i) => { const [u, v] = p[(i + 1) % p.length]; a += x * v - u * y; }); return a < 0 ? poly(p.reverse()) : d; };
// the upper outline over the lobes' middles, so nothing shows through between them
const hull = by => { const h = []; for (const [x, y] of by) { while (h.length > 1) { const [a, b] = h.at(-2), [c, d] = h.at(-1); if ((c - a) * (y - b) - (d - b) * (x - a) <= 0) h.pop(); else break; } h.push([x, y]); } return h; };
// a lobe is an uneven round: [x, y, r, dir, curl, id]
const R = ([x, y, r, , , id = 0], a) => r * (1 + .34 * (noise(Math.cos(a) * 1.15 + id * 7.3, Math.sin(a) * 1.15 + id * 3.1) - .5) + .05 * Math.cos(2 * a));
const inside = (l, X, Y) => { const u = X - l[0], v = Y - l[1], d = Math.hypot(u, v); return d < l[2] * 1.3 && d < R(l, Math.atan2(v, u)); };
export function cloud(s, lobes, bars, o = {}) {
  const p = GOLD, { eng = 6.5, line = 2.6, round = 46, flat, dark = 0 } = o; lobes.forEach((l, i) => { l[5] = i + (o.id || 0) * 13; });
  const ring = l => poly(Array.from({ length: 64 }, (_, i) => { const a = i / 64 * TAU, q = R(l, a); return [l[0] + Math.cos(a) * q, Math.min(flat, l[1] + Math.sin(a) * q)]; }));
  const by = [...lobes].sort((a, b) => a[0] - b[0]), A = by[0], Z = by.at(-1), body = poly([[A[0] - A[2] * .5, flat + 14], [A[0] - A[2] * .5, flat - 4], ...hull(by), [Z[0] + Z[2] * .5, flat - 4], [Z[0] + Z[2] * .5, flat + 14]]);
  const d = [...lobes.map(ring), body, ...bars.map(b => tail(...b))].map(wind).join('');
  const top = (X, Y) => { for (let i = lobes.length - 1; i >= 0; i--) if (Y < flat && inside(lobes[i], X, Y)) return i; return -1; };
  const swirl = (X, Y) => { let a = .25, b = 0; for (const [x, y, r, dir = 1] of lobes) { const u = (X - x) / r, v = (Y - y) / r, w = dir * Math.exp(-(u * u + v * v) * 1.1) * (1 - smooth(flat - 6, flat + 8, Y)); a -= v * w * 1.6 + u * w * .5; b += u * w * 1.6 - v * w * .5; } return Math.atan2(b, a); };
  const mistLit = (X, Y) => { let q = -.3; for (const [x, y, w, h] of bars) if (X > x && X < x + w && Math.abs(Y - y) < h * .7) { const v = (Y - y) / (h * .5); q = Math.max(q, .34 - .5 * smooth(-1, .7, v)); } return q; };
  s.ink(d, line * 2, p.ink, 1);
  const q = s.shape(d, { ...p, light, round, line: 0, size: 6, len: 6, shadow: 0, flow: swirl, shade: (X, Y) => { // gold dust along every edge that faces up, dark within
    const i = top(X, Y); if (i < 0) return mistLit(X, Y) - dark; const l = lobes[i], u = X - l[0], v = Y - l[1], q = R(l, Math.atan2(v, u)), m = q - Math.hypot(u, v);
    return -.30 - dark + (1.0 * Math.exp(-m / (9 + l[2] * .16)) + .22 * Math.exp(-m / 5)) * clamp(.62 - .55 * v / q - .12 * u / q) - .16 * smooth(flat - l[2] * .8, flat, Y); } });
  if (!q) return; if (eng) { for (let j = 0, i = 0; j < q.h; j++) for (let x = 0; x < q.w; x++, i++) if (q.on[i]) q.F[i] = swirl((x + q.x0) / s.k, (j + q.y0) / s.k); s.engrave(q, { gap: eng, color: '#f8d290', alpha: .9, width: .9, turn: 0, min: 12, max: 170, where: (X, Y, V) => 1.05 - V * .8 }); }
  lobes.forEach((l, i) => { // its edge over the lobes behind rolls up into a curl; whatever stands in front hides it
    const [x, y, r, dir = 1, curl = 1] = l, a0 = dir > 0 ? Math.PI * .92 : Math.PI * .08, P = [], put = (a, z) => { const q = z * R(l, a), X = x + Math.cos(a) * q, Y = y + Math.sin(a) * q; P.push([X, Y, Y < flat - 1 && !lobes.some((m, j) => j > i && inside(m, X, Y))]); }, arc = curl ? 1.12 : 1.02;
    for (let k = 0; k <= 40; k++) put(a0 + dir * k / 40 * Math.PI * arc, 1); if (curl) for (let k = 1; k <= 80; k++) { const t = k / 80; put(a0 + dir * (Math.PI * arc + t * TAU * 1.3 * curl), lerp(1, .11, Math.pow(t, .55))); }
    let run = []; for (const [X, Y, on] of [...P, [0, 0, 0]]) { if (on) run.push([X, Y]); else { if (run.length > 5) { s.ink(run.map(([X, Y]) => [X - 1.4, Y - 2]), line * .7, '#ffe3a6', .35, 2); s.ink(run, line * 1.05, p.ink, .97, 2); } run = []; } }
  });
}
// a heap from a seed: lobes along an arch, a lower uneven row in front, tails of mist
export function heap(s, x, y, w, h, n, Q, o = {}) {
  const L = [], { lean = 0, tails = 1, row = 1 } = o;
  for (let i = 0; i < n; i++) { const u = (i + .5) / n, e = Math.pow(Math.sin(Math.PI * clamp(u + lean * u * (1 - u))), .8); L.push([x + (u - .5) * w + rand(-.04, .04) * w, y - h * e * rand(.9, 1.08), Q * lerp(.46, 1, e) * rand(.8, 1.16), u < .5 ? 1 : -1, rnd() < .8 ? 1 : 0]); }
  L.sort((a, b) => a[1] - b[1]);
  if (row) for (let u = rand(.08, .16); u < .95;) { const r = Q * rand(.3, .72), c = u + r / w * .75; if (c > 1) break; L.push([x + (c - .5) * w, y - r * rand(.1, .5), r, rnd() < .5 ? -1 : 1, rnd() < .72 ? rand(.8, 1.1) : 0]); u = c + r / w * rand(.45, 1); }
  cloud(s, L, tails ? [[x - w * rand(.8, 1), y + Q * .2, w * rand(1.6, 1.95), Q * .36], [x - w * rand(.45, .65), y + Q * .42, w * rand(1.1, 1.4), Q * .27]] : [], { flat: y + Q * .16, round: Q * .55, id: o.id ?? Math.round(w + Q), ...o });
}
export function mist(s, x, y, w, h) { const p = GOLD, d = [tail(x, y, w, h, .3), tail(x + w * rand(.12, .3), y + h * .86, w * rand(.4, .7), h * .7, .3)].map(wind).join(''); s.ink(d, 4.6, p.ink, 1); const q = s.shape(d, { ...p, gain: 1.9, lift: -.1, light, round: h * .55, line: 0, size: 6, shadow: 0, flow: () => 0 }); if (q) { q.F.fill(0); s.engrave(q, { gap: 5, color: '#f8d290', alpha: .7, width: .8, turn: 0, min: 14, max: 120, where: (X, Y, V) => 1.1 - V }); } }
// everything is drawn again one width to each side, so the ends of a strip meet
export function strip(W, H, k, list, seed) { const s = new Sheet(W, H, k); list.forEach((f, i) => { for (const d of [0, -W, W]) { reseed(seed * 100 + i); f(s, d); } }); return s; }
