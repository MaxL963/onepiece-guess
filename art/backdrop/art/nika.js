import {Sheet,tube,blob,spiral,curve,poly,canvas,rnd,rand,reseed,lerp,clamp,smooth,noise,TAU} from './paint.js';
import {lock} from './cloudhair.js';
export const W = 1000, H = 860;
const SKIN = ['#6a331d', '#a85f35', '#de9853', '#f8cb87', '#fff1c9'], WHITE = ['#7f73b6', '#c2abd0', '#f1cdae', '#fdebd1', '#ffffff'], STEEL = ['#1f1d42', '#46447e', '#7b78b8', '#bdb8e6', '#ffffff'],
  WOOD = ['#2c1712', '#5e3420', '#93592f', '#c98a4a', '#f3c983'], GLOW = ['#b5752c', '#e3a53f', '#ffcf63', '#ffe9a0', '#fffbe2'], RIM = ['#fff6d2', 1, .55, -.8];
const skin = { colors: SKIN, round: 38, gain: 1.9, lift: 0, rim: RIM, line: 2.2, ink: '#5e301d', size: 6, grain: .14 }, white = { colors: WHITE, gain: 2, lift: .04, size: 6, grain: .15, rim: ['#ffe2a0', .8, .1, 1], shadow: .26, light: [-.35, -.8, .45], ink: '#94603f' };
const L = (s, pts, o) => lock(s, pts, { ...white, ...o }), line = (s, p, w = 2, c = '#7a3f26', a = .7) => s.ink(curve(p, 14), w, c, a, 2);
const puff = (s, x, y, r, a = 2.4, dir = 1) => { const d = blob(x, y, r, .05); s.ink(d, 4, white.ink, 1); s.shape(d, { ...white, round: r * .85, line: 0 }); s.ink(spiral(x + r * .05, y + r * .08, r * .62, a, 1.2, dir), 2, white.ink, .85, true); };


// 1. behind him: cloud scarf and hair streaming away
export function back(s) {
  reseed(21); const big = { round: 38, line: 2.1 };
  L(s, [[520, 400, 18], [470, 372, 22], [408, 392, 23], [374, 440, 22], [384, 488, 17]], { ...big, roll: 17, dir: -1, bumps: 5, up: .22, down: .1 }); // scarf, round his back
  L(s, [[500, 392, 22], [586, 372, 34], [670, 386, 36], [756, 356, 33], [838, 330, 27]], { ...big, roll: 34, bumps: 6, phase: .3 });
  L(s, [[640, 408, 12], [716, 414, 22], [786, 406, 23], [846, 428, 16]], { ...big, roll: 18, dir: -1, bumps: 4, up: .12, down: .34, round: 24 });
  puff(s, 700, 128, 38, 2.2); puff(s, 760, 92, 40, 2.6); puff(s, 620, 122, 34, 2.2); puff(s, 866, 176, 36, 2.8); // hair
  L(s, [[470, 210, 36], [560, 172, 48], [650, 178, 52], [744, 138, 46], [830, 110, 34]], { ...big, roll: 38, bumps: 5 });
  puff(s, 770, 216, 32, 2.4); puff(s, 700, 236, 30, 2.2);
  L(s, [[480, 262, 34], [580, 264, 46], [676, 290, 47], [770, 272, 43], [858, 226, 36], [918, 230, 27]], { ...big, roll: 36, bumps: 6, phase: .5 });
  L(s, [[466, 196, 28], [524, 146, 36], [594, 110, 36], [668, 78, 27]], { ...big, roll: 28, bumps: 4, phase: .2, round: 32 });
  L(s, [[540, 232, 24], [630, 222, 34], [716, 208, 34], [798, 172, 26]], { ...big, roll: 27, bumps: 5, phase: .4, round: 32 });
  L(s, [[500, 290, 24], [586, 320, 32], [668, 332, 31], [742, 314, 25]], { ...big, roll: 25, dir: -1, bumps: 4, up: .12, down: .3, round: 30 });
}
const toes = (s, list) => { for (const [x, y, r] of list) { s.ink(blob(x, y, r, .03), 3, skin.ink, 1); s.shape(blob(x, y, r, .03), { ...skin, round: 9, line: 0, shadow: .15 }); } };
const ARM = [[446, 404, 31], [388, 438, 27], [320, 432, 22], [275, 376, 19], [254, 308, 17]], ARM2 = [[506, 404, 31], [566, 448, 26], [632, 458, 21], [700, 438, 18]];
// 2. body and legs
export function body(s) {
  reseed(5);
  toes(s, [[838, 560, 9], [830, 549, 9], [819, 545, 8.5], [808, 547, 8]]);
  s.shape(tube([[528, 590, 46], [585, 668, 38], [655, 712, 30], [728, 694, 23], [776, 646, 17], [800, 616, 18], [818, 582, 17], [824, 566, 14]]), skin); line(s, [[764, 640], [776, 652], [790, 650]], 1.8);
  const trunk = [tube([[450, 350, 27], [458, 372, 28], [466, 392, 30]]), tube(ARM), tube(ARM2), tube([[468, 414, 50], [474, 440, 58], [490, 494, 48], [502, 545, 46], [508, 590, 50]])].join('');
  s.ink(trunk, 4.6, skin.ink, 1); s.shape(trunk, { ...skin, round: 46, line: 0 }); // one shape, so no seams at the shoulders
  line(s, [[474, 462], [482, 494], [490, 518]], 2.4); line(s, [[430, 470], [440, 498], [454, 518]], 2); line(s, [[520, 470], [518, 494], [523, 514]], 2); line(s, [[496, 528], [502, 535], [499, 542]], 2.8, '#7a3f26', .9); line(s, [[470, 408], [452, 402], [434, 404]], 2); line(s, [[484, 408], [502, 402], [518, 406]], 2);
  line(s, [[444, 432], [474, 456], [504, 480]], 4.4, '#b4553a', .85); line(s, [[508, 430], [476, 456], [446, 484]], 4.4, '#b4553a', .85); // his scar
  toes(s, [[272, 742, 11], [267, 755, 9.5], [271, 766, 8.5], [281, 773, 8]]);
  s.shape(tube([[492, 596, 48], [418, 566, 42], [352, 560, 35], [314, 602, 29], [322, 664, 23], [344, 712, 18], [326, 742, 19], [290, 752, 16]]), skin); line(s, [[340, 583], [354, 592], [368, 587]], 2.2); line(s, [[344, 700], [352, 716], [346, 730]], 1.8);
}
// 3. cloth: a wrap that swings from the knot on his hip, over loose ends that flutter
export function cloth(s) {
  reseed(44); const o = { size: 5, round: 24, shadow: .18 };
  L(s, [[552, 548, 14], [640, 556, 22], [722, 528, 20], [796, 548, 14], [850, 526, 3]], { ...o, bumps: 3 });
  L(s, [[560, 556, 18], [640, 592, 31], [720, 584, 29], [800, 622, 21], [868, 606, 13], [926, 628, 3]], { ...o, bumps: 4, up: .16, down: .26 });
  L(s, [[552, 566, 18], [622, 634, 28], [698, 650, 25], [760, 700, 17], [822, 700, 3]], { ...o, bumps: 3, up: .16, down: .26 });
  for (const p of [[[540, 556, 22], [584, 632, 29], [640, 674, 21], [690, 724, 10], [716, 732, 2]], [[510, 566, 24], [540, 646, 29], [584, 692, 20], [618, 740, 10], [642, 750, 2]], [[478, 566, 25], [494, 648, 28], [524, 700, 19], [544, 744, 9], [564, 758, 2]], [[446, 560, 25], [452, 636, 27], [470, 688, 18], [478, 730, 9], [494, 746, 2]], [[414, 552, 24], [414, 616, 25], [424, 664, 17], [424, 702, 8], [436, 718, 2]], [[392, 546, 20], [384, 594, 21], [386, 634, 14], [378, 664, 7], [386, 680, 2]]]) L(s, p, { ...o, bumps: 2, up: .1, down: .1 });
  for (const [a, b, c] of [[606, 596, 566], [584, 576, 552], [560, 554, 538]]) L(s, [[566, 548, 10], [532, a - 14, 16], [482, a, 19], [430, c, 18], [396, c - 16 + (606 - a) * .1, 11]], { ...o, shadow: .14 });
  L(s, [[566, 546, 15], [586, 528, 17], [606, 540, 14]], { ...o, roll: 11, turns: .9 }); L(s, [[562, 552, 13], [584, 566, 15], [604, 586, 12], [612, 606, 3]], o);
}
// 4. sword arm
export function sword(s) {
  reseed(55); const [hx, hy] = [252, 280], a = Math.atan2(-230, -196), ux = Math.cos(a), uy = Math.sin(a), at = (l, w) => [hx + ux * l - uy * w, hy + uy * l + ux * w], wood = { colors: WOOD, round: 10, gain: 1.6, line: 2, ink: '#2a140e', size: 3 };
  s.shape(poly([[40, -16], [100, -19], [175, -25], [232, -21], [268, -11], [300, 0], [268, 11], [232, 21], [175, 25], [100, 19], [40, 16]].map(p => at(...p))), { colors: STEEL, round: 25, gain: 2.1, lift: .1, line: 2.2, ink: '#3c3560', size: 5, flow: () => a, rim: ['#ffe7ad', 1, .6, -.6] });
  const run = (l0, l1, w0, w1) => Array.from({ length: 60 }, (_, k) => at(lerp(l0, l1, k / 59), lerp(w0, w1, k / 59)));
  s.ink(run(44, 292, 0, 0), 2.4, '#fffdf0', 1, 1); s.ink(run(48, 262, 5, 3), 1.6, '#4a447a', .75, 1); s.ink(run(60, 240, -10, -8), 1.2, '#fff6d8', .7, 2);
  s.shape(tube([[...at(-46, 0), 8], [...at(0, 0), 8.5], [...at(34, 0), 8]]), wood); s.shape(blob(...at(-54, 0), 13, .03), { ...wood, round: 13 });
  for (const d of [1, -1]) lock(s, [[...at(36, 0), 9.5], [...at(38, d * 26), 9], [...at(33, d * 48), 8]], { ...wood, roll: 9, dir: d < 0 ? 1 : -1, turns: .95 });
  line(s, [[318, 410], [306, 422], [304, 438]], 1.8);
  s.shape(blob(hx + 3, hy + 6, 25, .04), { ...skin, round: 22 });
  for (let i = 0; i < 4; i++) { const f = tube([[...at(-19 + i * 13, 20), 8], [...at(-18 + i * 13, 4), 9], [...at(-17 + i * 13, -15), 7.5]]); s.ink(f, 3.4, skin.ink, 1); s.shape(f, { ...skin, round: 9, line: 0, size: 3 }); }
}
// 5. shield arm and the sun shield
const disc = (x, y, r, q, sx) => { const c = (r, d) => poly(Array.from({ length: 72 }, (_, i) => { const a = d * i / 72 * TAU; return [x + Math.cos(a) * r * sx, y + Math.sin(a) * r]; })); return c(r, 1) + (q ? c(q, -1) : ''); };
export function shield(s) {
  reseed(66); const [x, y, r] = [738, 452, 118], sx = .95, P = (a, q) => [x + Math.cos(a) * q * sx, y + Math.sin(a) * q];
  line(s, [[600, 472], [620, 476], [640, 472]], 1.8);
  s.shape(disc(x, y, r - 14, 0, sx), { colors: GLOW, round: 90, gain: 1.1, light: [0, 0, 1], line: 0, size: 6, flow: (X, Y) => Math.atan2(Y - y, X - x), shade: (X, Y) => .2 - .55 * Math.hypot(X - x, Y - y) / r });
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; s.shape(poly([P(a - .085, 34), P(a, 92), P(a + .085, 34)]), { colors: i % 2 ? ['#a8581f', '#d98a35', '#ffbf57'] : ['#c98a2e', '#ffd46d', '#fff3bf'], round: 8, line: 1.3, ink: '#7a4320', shadow: .15, drop: [1, 2, 3], size: 3, flow: () => a }); }
  for (let i = 0; i < 40; i++) { const a = rnd() * TAU; s.ink([P(a, 60), P(a + .02, 76), P(a - .01, 98)], .9, '#a5642a', .5); }
  s.shape(disc(x, y, r, r - 24, sx), { colors: STEEL, round: 13, gain: 1.9, lift: -.1, line: 2.6, ink: '#1c1736', size: 5, rim: ['#ffe7ad', 1, .4, -.8] }); s.ink(disc(x, y, r - 12, 0, sx), 1.8, '#f3c56a', .95);
  for (let i = 0; i < 48; i++) { const a = i / 48 * TAU; s.ink([P(a, r - 7), P(a, r - 17)], 1.5, '#f3c56a', .8); }
  const boss = (X, Y, q) => { s.shape(blob(X, Y, q, .015), { colors: STEEL, round: q, gain: 2, lift: -.08, line: 2, ink: '#1c1736', size: 3, rim: ['#ffe7ad', 1, .4, -.8], drop: [2, 4, 5] }); s.ink(Array.from({ length: 12 }, (_, i) => { const a = 3.5 + i / 11 * 1.3; return [X + Math.cos(a) * q * .62, Y + Math.sin(a) * q * .62]; }), q * .14, '#ffffff', .9, 2); };
  for (let i = 0; i < 8; i++) boss(...P(i / 8 * TAU + .39, 67), 14.5); boss(x, y, 31); s.ink(spiral(x, y, 18, 2.2, 1.5), 2.2, '#f3c56a', .8, 1);
}
// 6. head. Drawn round (430, 300), a little larger than life
const big = p => p.map(([x, y, ...r]) => [440 + (x - 430) * 1.17, 306 + (y - 306) * 1.17, ...r.map(v => v * 1.17)]), bp = d => d.replace(/(-?[\d.]+)[ ,](-?[\d.]+)/g, (_, x, y) => big([[+x, +y]])[0].map(v => v.toFixed(1)).join(' '));
export function head(s) {
  reseed(33); const o = { size: 5, line: 2, round: 26 }, B = (p, q) => L(s, big(p), { ...o, ...q }), ln = (p, ...a) => line(s, big(p), ...a), paint = (d, q) => s.shape(bp(d), q);
  B([[496, 268, 20], [530, 286, 23], [572, 292, 16], [612, 314, 2]]); // hair behind the ear
  s.shape(poly(big(curve([[392, 226], [376, 250], [370, 276], [366, 300], [370, 326], [386, 350], [412, 364], [440, 357], [468, 334], [484, 304], [488, 262], [470, 226], [430, 212], [392, 226]], 12))), { ...skin, round: 56, gain: 1.6, lift: .06 });
  s.shape(poly(big(curve([[478, 282], [490, 272], [500, 282], [496, 302], [482, 312], [478, 282]], 8))), { ...skin, round: 12 }); ln([[484, 286], [492, 284], [488, 300]], 1.6);
  paint('M372 304C392 320 432 318 466 290C472 330 450 354 418 356C390 354 375 332 372 304z', { colors: ['#2a0c10', '#4a1518', '#6d2320', '#8f3a2c'], round: 20, line: 2.6, ink: '#3c1712', shadow: 0, size: 4 });
  paint('M391 346C400 330 430 326 450 334C441 350 427 356 415 355C406 354 397 351 391 346z', { colors: ['#9c3d34', '#d0604a', '#ec8a68'], round: 12, line: 0, shadow: 0, size: 3 });
  paint('M373 305C393 321 432 319 465 291C466 301 465 307 463 313C434 336 395 337 377 321z', { colors: ['#dccabc', '#fff8e8', '#ffffff'], round: 9, line: 1.6, ink: '#7a4a34', shadow: 0, size: 3 });
  for (const [x, a, b] of [[388, 315, 331], [405, 318, 334], [422, 317, 332], [439, 310, 326], [453, 302, 318]]) s.ink(big([[x, a], [x + 1, (a + b) / 2], [x, b]]), 1.3, '#a87a60', .8);
  ln([[466, 291], [475, 287], [480, 294]], 2.8, '#6a3420', .95); ln([[374, 304], [370, 299], [372, 294]], 2.4, '#6a3420', .9); ln([[400, 361], [413, 366], [427, 363]], 2);
  ln([[385, 287], [378, 296], [386, 300], [391, 297]], 2.6, '#7a3f26', .95); // nose
  ln([[380, 280], [391, 265], [405, 277]], 4.6, '#35120b', 1); ln([[422, 277], [438, 260], [456, 273]], 4.8, '#35120b', 1); // laughing eyes
  ln([[432, 285], [444, 288], [456, 284]], 2.2, '#a04a30', .95); ln([[440, 283], [441, 292]], 1.8, '#a04a30', .9); ln([[448, 283], [450, 291]], 1.8, '#a04a30', .9); // the scar under his eye
  for (const [x, y] of [[384, 300], [460, 288]]) { const [X, Y] = big([[x, y]])[0], g = s.g, k = s.k, q = g.createRadialGradient(X * k, Y * k, 0, X * k, Y * k, 17 * k); q.addColorStop(0, '#e8705055'); q.addColorStop(1, '#e8705000'); g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = q; g.fillRect(0, 0, 9e3, 9e3); g.restore(); }
  // flame locks, blown back; some fall on his forehead
  B([[492, 258, 20], [548, 254, 26], [606, 252, 18], [662, 270, 2.5]]); B([[486, 232, 26], [544, 208, 28], [606, 190, 20]], { roll: 17, bumps: 2 });
  B([[482, 214, 28], [520, 168, 28], [572, 138, 18], [628, 134, 2.5]]); B([[464, 206, 28], [474, 158, 27], [508, 118, 18]], { roll: 15, bumps: 2 });
  B([[442, 208, 26], [428, 166, 25], [440, 124, 15], [472, 94, 2]]); B([[418, 214, 23], [394, 186, 22], [386, 152, 13], [402, 122, 2]]); B([[404, 222, 18], [376, 206, 17], [358, 180, 10], [360, 154, 1.5]]);
  B([[500, 244, 18], [500, 278, 15], [490, 306, 8], [478, 324, 1.5]]);
  B([[488, 222, 21], [480, 244, 17], [468, 260, 9], [464, 274, 1.5]]); B([[466, 212, 23], [446, 232, 18], [426, 246, 9], [416, 260, 1.5]]); B([[436, 208, 23], [410, 220, 19], [388, 236, 11], [374, 258, 1.5]]);
}
export const LAYERS = { back, body, cloth, shield, sword, head };
