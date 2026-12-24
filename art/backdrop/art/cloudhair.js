// Locks of cloud: scalloped like cumulus on the outside, rolled up at the end, with pen lines where lobes meet
import {curve,poly,tube,spiral,clamp,lerp,TAU,rnd,rand,smooth} from './paint.js';
export function curlEnd(pts, rho, dir, turns, thin) {
  const [a, b] = pts.slice(-2), t = Math.atan2(b[1] - a[1], b[0] - a[0]), cx = b[0] + Math.cos(t + dir * Math.PI / 2) * rho, cy = b[1] + Math.sin(t + dir * Math.PI / 2) * rho, a0 = t - dir * Math.PI / 2, out = [], inner = [];
  for (let i = 0; i <= 18; i++) { const u = i / 18, q = rho * (1 - u * .84), A = a0 + dir * u * turns * TAU, r = b[2] * (1 - u * thin); if (i) out.push([cx + Math.cos(A) * q, cy + Math.sin(A) * q, r]); inner.push([cx + Math.cos(A) * Math.max(1, q - r * .92), cy + Math.sin(A) * Math.max(1, q - r * .92)]); }
  return { pts: [...pts, ...out], inner: curve(inner, 5) };
}
// pts: [x, y, radius]. bumps: lobes along the lock, up and down: how far they swell on each side
export function lock(s, pts, o = {}) {
  const { roll = 0, dir = 1, turns = 1.05, thin = .72, bumps = 0, up = .34, down = .16, phase = 0, line = 2, ink = '#9a6240', hair = 0, ...paint } = o;
  const c = roll ? curlEnd(pts, roll, dir, turns, thin) : { pts, inner: null }, p = curve(c.pts, 12), n = p.length, body = (pts.length - 1) * 12, L = [], R = [], cusps = [];
  p.forEach(([x, y, r], i) => {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, u = i / body, w = bumps && u < 1 ? Math.sin(Math.PI * clamp(u * 1.08)) ** .5 : 0;
    const A = Math.abs(Math.sin(Math.PI * (u * bumps + phase))), B = Math.abs(Math.sin(Math.PI * (u * bumps * .8 + phase + .4))), ru = r * (1 + w * (up * A * 2 - up)), rd = r * (1 + w * (down * B * 2 - down));
    R.push([x - nx * ru, y - ny * ru]); L.push([x + nx * rd, y + ny * rd]);
    if (w > .3 && i > 2 && Math.floor((i - 1) / body * bumps + phase) !== Math.floor(u * bumps + phase)) cusps.push([i, x - nx * ru, y - ny * ru, Math.atan2(b[1] - a[1], b[0] - a[0]), r]);
  });
  const cap = (i, j) => { const [x, y, r] = p[i], [u, v] = p[j], a = Math.atan2(y - v, x - u); return Array.from({ length: 9 }, (_, k) => { const t = a + Math.PI / 2 - (k + .5) / 9 * Math.PI; return [x + Math.cos(t) * r, y + Math.sin(t) * r]; }); };
  const d = poly([...L, ...cap(n - 1, n - 2), ...R.reverse(), ...cap(0, 1)]);
  if (line) s.ink(d, line * 2, ink, 1); // under the paint, so only the outside shows
  const q = s.shape(d, { ...paint, line: 0 });
  if (hair) s.engrave(q, { gap: hair, color: '#b98f86', alpha: .5, width: .8, turn: .05, min: 10, max: 60 });
  for (const [i, x, y, a, r] of cusps) s.ink(Array.from({ length: 14 }, (_, k) => { const u = k / 13, t = a + dir * lerp(1.25, .1, u) + .15, z = r * .95 * u; return [x + Math.cos(t) * z, y + Math.sin(t) * z]; }), line, ink, .85, true);
  if (c.inner) s.ink(c.inner, line * 1.1, ink, .95, true);
  return q;
}
