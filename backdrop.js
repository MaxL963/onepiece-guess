// The living backdrop. Two worlds, painted in layers: far layers shift a little with the pointer (on a phone: as you turn it), near ones more, so the picture has depth.
// One Piece: Sun God Nika, a black silhouette, runs before the sun through drifting clouds, which glow near him and near you. MCU: Doctor Doom on his throne; the windows light up a little as you come near, and every few seconds the lamps fail and only his eyes stay.
// Each world is a <canvas class="scene"> that app.js moves between the pages; its pictures arrive with the script named in data-art.
// Until then, and where WebGL is missing, style.css shows a still picture. The game works without this file.
const ART = {};
// How a phone lies in the room: its right, top and front as directions, from the angles the browser reports.
function pose(alpha, beta, gamma) {
  const [a, b, g] = [alpha, beta, gamma].map(v => v * Math.PI / 180), A = Math.cos(a), B = Math.cos(b), G = Math.cos(g), a_ = Math.sin(a), b_ = Math.sin(b), g_ = Math.sin(g);
  return [[A * G - a_ * b_ * g_, a_ * G + A * b_ * g_, -B * g_], [-a_ * B, A * B, b_], [A * g_ + a_ * b_ * G, a_ * g_ - A * b_ * G, B * G]];
}
// How far the view went right and down between two poses, in radians. Poses, not angles: held upright, the angles jump while the phone hardly moves.
function turned(from, to, screen = 0) {
  const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], x = dot(from[0], to[2]), y = dot(from[1], to[2]), c = Math.cos(screen * Math.PI / 180), s = Math.sin(screen * Math.PI / 180);
  return [y * s - x * c - dot(from[1], to[0]), x * s + y * c]; // the last part of the first: turned like a steering wheel
}
(() => {
  const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)'), still = () => calm.matches || root.classList.contains('still');
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), rand = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2;
  const at = { x: innerWidth * .62, y: innerHeight * .45, seen: -1e9 }; // the pointer: tx, ty is where it is, x, y follows smoothly
  at.tx = at.x; at.ty = at.y;
  const phone = matchMedia('(pointer: coarse)').matches, REACH = phone ? [1.8, 1.5] : [1, 1]; // how far the layers travel, across and down: more on a phone's small picture. Past 1.5 down, the clouds' lower edge shows

  // ---------- drawing with WebGL ----------
  const HEAD = `#version 300 es
precision highp float;
uniform vec2 M, at; uniform vec3 tap; uniform float t;
float hash(vec2 v) { v = fract(v * vec2(.1031, .1137)); v += dot(v, v.yx + 33.33); return fract((v.x + v.y) * v.x); }
float noise(vec2 v) { vec2 i = floor(v), f = fract(v); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float fbm(vec2 v) { return noise(v) * .52 + noise(v * 2.03 + 17.) * .27 + noise(v * 4.1 + 9.) * .14 + noise(v * 8.3 + 31.) * .07; }
float ring(vec2 p) { float d = (length(p - tap.xy) - tap.z) / 46.; return tap.z < 0. ? 0. : exp(-d * d) * smoothstep(900., 150., tap.z); } // the wave a click sends out
`;
  // a rectangle R of the world, turned by T.z round T.xy, seen through the window V
  const PLACE = `#version 300 es
in vec2 q; uniform vec4 R, V; uniform vec3 T; out vec2 p, u;
void main() { u = q; vec2 d = R.xy + q * R.zw - T.xy; float c = cos(T.z), s = sin(T.z); p = T.xy + vec2(d.x * c - d.y * s, d.x * s + d.y * c); gl_Position = vec4((p - V.xy) / V.zw * vec2(2, -2) + vec2(-1, 1), 0, 1); }`;
  const SPOT = `#version 300 es
in vec4 a; in vec4 b; uniform vec4 V; uniform float px; out vec4 c;
void main() { c = b; gl_Position = vec4((a.xy - V.xy) / V.zw * vec2(2, -2) + vec2(-1, 1), 0, 1); gl_PointSize = abs(a.z) * px; if (a.z < 0.) c.a = -c.a; }`;
  // points of light: a soft round one, or the painted star where the size is negative
  const LIGHT = HEAD + `in vec4 c; uniform sampler2D A; out vec4 o;
void main() { vec2 q = gl_PointCoord; float d = length(q - .5) * 2.; o = c.a < 0. ? texture(A, q) * vec4(c.rgb, 1) * -c.a : vec4(c.rgb * (exp(-d * d * 5.) + .8 * smoothstep(.22, .1, d)) * smoothstep(1., .6, d) * c.a, 0); }`;

  function painter(canvas, alpha = false) {
    const gl = canvas.getContext('webgl2', { alpha, antialias: alpha, depth: false, failIfMajorPerformanceCaveat: true });
    if (!gl) return null;
    const program = (vs, fs) => {
      const p = gl.createProgram(), where = {};
      for (const [type, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
      ['q', 'a', 'b'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
      gl.linkProgram(p);
      const find = n => n in where ? where[n] : where[n] = gl.getUniformLocation(p, n);
      return values => { gl.useProgram(p); for (const n in values) { const v = values[n], l = find(n); if (l) v.length ? gl[`uniform${v.length}fv`](l, v) : gl.uniform1f(l, v); } return find; };
    };
    const texture = (img, round) => {
      const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, round ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return x;
    };
    const use = (unit, x) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, x); };
    const corner = gl.createBuffer(), dots = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, corner); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const quad = () => { gl.bindBuffer(gl.ARRAY_BUFFER, corner); gl.enableVertexAttribArray(0); gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    const points = (list, mode = gl.POINTS) => { // [x, y, size, 0, red, green, blue, strength]
      if (!list.length) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, dots); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list.flat()), gl.DYNAMIC_DRAW);
      gl.disableVertexAttribArray(0); for (const i of [1, 2]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, (i - 1) * 16); }
      gl.drawArrays(mode, 0, list.length);
    };
    return { gl, program, texture, use, quad, points };
  }

  // ---------- One Piece ----------
  const SUN = [1060, 395], NIKA = [774, 140, 573, 510]; // where his silhouette lies in the 1440 by 760 world
  const STARS = [[596, 96, 74, .4], [812, 78, 52, .5], [1372, 116, 96, .7], [1206, 58, 44, .4], [690, 330, 58, .8], [1398, 470, 62, 1], [742, 566, 88, 1.3], [1310, 610, 54, 1.2], [470, 236, 46, .5], [262, 74, 60, .4], [94, 214, 40, .5], [388, 548, 50, 1]];
  function nika(P, art) {
    const { gl, program, texture, use, quad, points } = P, T = Object.fromEntries(Object.entries(art).map(([k, i]) => [k, texture(i, ['far', 'mid', 'near'].includes(k))]));
    const sky = program(PLACE, HEAD + `in vec2 p, u; uniform sampler2D A; uniform float beat; out vec4 o; const vec2 S = vec2(${SUN.map(v => v + '.')});
void main() {
  vec3 c = texture(A, (p + M * vec2(5, 4) + vec2(120, 80)) / vec2(1680, 920)).rgb * 1.12;
  for (int i = 0; i < 2; i++) { // small stars, two depths
    float k = i == 0 ? 34. : 66.; vec2 q = (p + M * vec2(8, 6) * float(i + 1)) / k, n = floor(q) + float(i) * 91.; float r = hash(n);
    if (r > .5) { float d = length(fract(q) - .5 - (vec2(hash(n + 3.1), hash(n + 7.7)) - .5) * .8) * k, s = mix(.7, 1.9, pow(hash(n + 9.), 4.)); c += vec3(1, .87, .64) * smoothstep(s, s * .3, d) * (.45 + .4 * sin(t * (.6 + 2. * r) + r * 80.)); }
  }
  vec2 d = p + M * vec2(16, 11) - S; float r = length(d), a = atan(d.y, d.x) / 6.283185 * 190. + 95., i = floor(a), x = (fract(a) - .5 - (hash(vec2(i, 1)) - .5) * .5) * r * 6.283185 / 190.; // strokes of light running outward
  float l = mix(18., 62., hash(vec2(i, 2))), z = (r - t * mix(10., 26., hash(vec2(i, 3)))) / l + i, end = mix(360., 640., hash(vec2(i, 4)));
  float dash = smoothstep(1.15, .35, abs(x + (noise(vec2(r * .12, i)) - .5) * 1.4)) * smoothstep(0., .12, fract(z)) * smoothstep(.72, .6, fract(z)) * step(.34, hash(vec2(i, floor(z)))) * smoothstep(262., 300., r) * smoothstep(end, end * .6, r);
  c *= mix(.62, 1.08, exp(-r * r / 210000.));
  float brush = noise(d / max(r, 1.) * 3. + r * .16) * .6 + noise(d * .05) * .4, disc = smoothstep(3., -3., r - 248. - 5. * beat + (noise(d * .05) - .5) * 4.); // the sun behind him
  c = mix(c + vec3(1., .66, .26) * exp(-max(r - 248., 0.) / 85.) * (.72 + .28 * beat), mix(vec3(1., .985, .84), vec3(1., .80, .30), smoothstep(90., 270., r + (brush - .5) * 110.)) * (1. + .08 * beat), disc);
  c += vec3(.98, .74, .40) * dash * (.42 + .35 * beat + .5 * noise(p * .3)) + vec3(.9, .66, .36) * ring(p) * .22;
  o = vec4(c, 1);
}`);
    const strip = program(PLACE, HEAD + `in vec2 p, u; uniform sampler2D A; uniform float run, beat, haze; out vec4 o;
void main() {
  vec4 k = texture(A, vec2((p.x - run) / 2048., u.y)); if (k.a < .01) discard;
  vec3 b = k.rgb / k.a; float l = dot(b, vec3(.3, .59, .11));
  float near = max(exp(-pow(length((p - vec2(${SUN.map(v => v + '.')})) * vec2(1, 1.15)) / (400. + 24. * beat), 4.)), .9 * exp(-pow(length(p - at) / 170., 2.))); near = clamp(near + ring(p), 0., 1.);
  vec3 dusk = mix(vec3(.030, .040, .105), vec3(.20, .185, .27), l) + vec3(.80, .56, .30) * smoothstep(.60, .95, l) * .55, gold = b * vec3(1.10, 1.02, .90) + vec3(.10, .05, .0) * l;
  o = vec4(mix(mix(dusk, gold, near), vec3(.050, .098, .20), haze * (1. - near * .8)), 1) * k.a;
}`);
    const sprite = program(PLACE, HEAD + `in vec2 p, u; uniform sampler2D A; out vec4 o; void main() { o = texture(A, u); }`);
    // sunlight that pours out of the picture toward you, and his shadow in it: the same silhouette, larger and softer the nearer it comes
    const rays = program(PLACE, HEAD + `in vec2 p, u; uniform sampler2D A; uniform vec4 N; uniform float lean, beat, rush; out vec4 o; const vec2 S = vec2(${SUN.map(v => v + '.')}); // N: where he is; rush: how far the shadow that leaves him every second heartbeat has come
float him(vec2 q, float blur) { q -= S; float c = cos(lean), s = sin(lean); return textureLod(A, (S + vec2(q.x * c + q.y * s, q.y * c - q.x * s) - N.xy) / N.zw, blur).a; }
void main() {
  vec2 sun = S + vec2(12, -23) - M * vec2(16, 11), d = p - sun; float r = length(d), dark = 0., all = 0., j = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))), reach = 1.9 + .2 * beat; // the light comes through the gap under his arm
  for (int i = 0; i < 28; i++) { float f = (float(i) + j) / 28., w = 1. - f * .8; dark += him(sun + d / (1. + f * reach), 1.5 + f * 3.) * w; all += w; }
  dark = smoothstep(.04, .62, dark / all); float self = him(p, 0.);
  float beam = noise(d / max(r, 1.) * 7. + t * .12) * .6 + noise(d / max(r, 1.) * 17. - t * .17) * .4, glow = exp(-r / 250.) * (.55 + 1.1 * beam * smoothstep(60., 330., r)) * (.85 + .3 * beat);
  float come = rush > 0. ? him(sun + d / (1. + rush * 1.5), 2. + rush * 4.) * smoothstep(0., .3, rush) * (1. - rush) * (1. - rush) : 0.;
  float out_ = smoothstep(225., 300., r), shade = max(dark * mix(.34, .82, out_) * exp(-max(r - 260., 0.) / 420.), come * mix(.45, .7, out_)); // on the sun itself shadows are thin and glow orange
  o = vec4((vec3(1., .74, .34) * glow * (1. - dark) * (1. - come) + vec3(1., .56, .12) * shade * (1. - out_) * .85) * (1. - self), shade);
}`);
    const light = program(SPOT, LIGHT), dust = Array.from({ length: 46 }, () => ({ x: rand(0, 1440), y: rand(60, 760), z: rand(.5, 2.2), v: rand(8, 34), s: rand(0, TAU) })), burst = [];
    return {
      tap(x, y) { for (let i = 0; i < 16; i++) { const a = rand(0, TAU), v = rand(40, 260); burst.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rand(14, 60), age: 0, life: rand(.5, 1.3) }); } },
      draw(s) {
        const { t, dt, V, M, px } = s, U = { V, M, at: s.at, tap: s.tap, t, T: [0, 0, 0] }, h = t % 2.7, beat = t ? Math.exp(-h * 5) + .7 * Math.exp(-((t + 2.36) % 2.7) * 5) : .3; // his heart: two beats, a rest
        const layer = (name, x, y, tall, depth, speed, haze) => { use(0, T[name]); strip({ ...U, R: [V[0], y - M[1] * depth * .55, V[2], tall], run: (x + t * speed) % 2048 - M[0] * depth, beat, haze }); quad(); };
        const shine = list => { use(0, T.star); light({ V, px }); gl.blendFunc(gl.ONE, gl.ONE); points(list); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); };
        const star = far => STARS.flatMap(([x, y, r, z], i) => z < 1 === far ? [[x - M[0] * 22 * z, y - M[1] * 14 * z, -r * (.82 + .3 * Math.sin(t * (.7 + i % 4 * .3) + i * 2)), 0, 1, .92, .74, .62 + .38 * Math.sin(t * (1.1 + i % 3 * .4) + i)]] : []);
        gl.disable(gl.BLEND); use(0, T.sky); sky({ ...U, R: V, beat }); quad();
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        layer('far', 90, 58, 250, 12, 5, .42); shine(star(true)); layer('mid', -260, 262, 331, 24, 12, .08);
        const x = NIKA[0] - M[0] * 42, y = NIKA[1] - M[1] * 23 - Math.abs(Math.sin(t * 2.33)) * 12; // he leaps in time with his heart
        const N = [x, y, NIKA[2], NIKA[3]], lean = Math.sin(t * 2.33) * .03;
        use(0, T.nika); sprite({ ...U, R: N, T: [...SUN, lean] }); quad();
        layer('near', 0, 520, 330, 74, 24, 0);
        use(0, T.nika); rays({ ...U, R: V, N, lean, beat, rush: t % 5.4 / 5.4 }); quad();
        for (const d of dust) { d.x += d.v * d.z * dt; d.y -= d.v * .25 * dt; if (d.x > V[0] + V[2] + 40) { d.x = V[0] - 40; d.y = rand(80, 800); } if (d.y < -20) d.y = 780; }
        for (const b of burst) { b.age += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 1 - 2 * dt; b.vy = b.vy * (1 - 2 * dt) - 14 * dt; }
        while (burst.length && burst[0].age > 2) burst.shift();
        shine([...star(false), ...dust.map(d => [d.x - M[0] * 34 * d.z, d.y - M[1] * 20 * d.z, 5 * d.z, 0, 1, .80, .45, (.35 + .3 * Math.sin(t * 1.6 + d.s)) * .8]), ...burst.filter(b => b.age < b.life).map(b => [b.x, b.y, -b.r * (1 - b.age / b.life), 0, 1, .9, .7, 1 - b.age / b.life])]);
      },
    };
  }

  // ---------- MCU ----------
  // The hall and the throne are two pictures, each lit four ways (left window, right window, green circle, lamps), so light can change and the throne stands free of the wall.
  const EYES = [[1045.6, 226.9], [1057, 226.4]], HEAD_AT = [1051, 235]; // where hall.py says his eyes are (AT eyeR, eyeL), and the middle of his head
  const THRONE = 1060, FLOOR = (x, y) => [THRONE + x * 1810 / (12 + y), 345 + 1.2 * 1810 / (12 + y)]; // from the hall's floor, in metres, to the picture
  function doom(P, art) {
    const { gl, program, texture, use, quad, points } = P, T = Object.fromEntries(Object.entries(art).map(([k, i]) => [k, texture(i)]));
    const MAPS = `uniform sampler2D L, R_, C, D, N, X, F; uniform vec2 lit; const vec2 W = vec2(1440, 760); const vec4 B = vec4(804, 4, 512, 480); // N: the throne's own sheet, which fills the box B
float map(vec2 p, float n) { vec2 v = clamp(p / W, .002, .998); return textureLod(X, vec2(v.x, (v.y + n) / 3.), 0.).r; } // how near the hall is, his outline, his outline blurred
float near(vec2 p) { return textureLod(N, (clamp((p - B.xy) / B.zw, .04, .96) + vec2(2, 1)) / vec2(3, 2), 0.).r; } // how near the throne is
float cut(vec2 p, float blur) { vec2 v = (p - B.xy) / B.zw; return v == clamp(v, .01, .99) ? textureLod(N, (v + vec2(1, 1)) / vec2(3, 2), blur).r : 0.; }
`;
    // small and soft: light shafts, his aura, mist over the floor
    const air = program(PLACE, HEAD + MAPS + `in vec2 p, u; out vec4 o;
void main() {
  vec2 sun = vec2(1060. - M.x * 230., 130. + M.y * 60.), v = p, w = (sun - p) * .82 / 30., s = vec2(0); float k = 1.; const vec3 Y = vec3(.3, .59, .11); v += w * hash(p + fract(t) * 61.);
  for (int i = 0; i < 30; i++) { s += max(vec2(0), vec2(dot(textureLod(L, v / W, 3.).rgb, Y), dot(textureLod(R_, v / W, 3.).rgb, Y)) * lit - .32) * k * (1. - cut(v, 3.)); k *= .955; v += w; }
  // his aura: smoke that climbs off him in tongues, thinner the higher it gets
  float n = fbm(vec2(p.x * .011, p.y * .008 + t * .55)), n2 = fbm(vec2(p.x * .030 + n * 3., p.y * .0095 + t * 1.05)), a = 0.;
  for (int i = 0; i < 10; i++) { float h = float(i) / 9.; a = max(a, map(p + vec2((n - .5) * 120. * h + sin(p.y * .02 + t * 1.7 + n * 4.) * 12. * h, h * 170.), 2.) * (1. - h * .85)); }
  a = smoothstep(.10, .62, a * (.12 + 1.7 * n2 * n2 + .25 * n)) * smoothstep(640., 470., p.y);
  float mist = smoothstep(500., 650., p.y + (n - .5) * 90.) * smoothstep(.34, .75, fbm(p * vec2(.0045, .013) + vec2(t * .035, -t * .02)));
  o = vec4(s.x * .125, a, mist, s.y * .125);
}`);
    const hall = program(PLACE, HEAD + MAPS + `in vec2 p, u; uniform vec4 V; uniform float power, lamp, gaze; out vec4 o;
vec3 open(sampler2D s, vec2 v, float soft, float most) { return pow(textureLod(s, v, soft).rgb, vec3(2.4)) * most; }
float eye(vec2 e, float side) { vec2 d = p - e; d = vec2(d.x + d.y * side * .28, d.y - d.x * side * .28); float l = length(d); return exp(-dot(d * vec2(.55, 1.5), d * vec2(.55, 1.5)) * .55) * 3.2 + exp(-l * .30) * .85 + exp(-abs(d.y) * 1.1 - abs(d.x) * .085) * .30 * gaze; }
void main() {
  vec2 go = M * vec2(58, 30), v = p, q = p; for (int i = 0; i < 5; i++) { v = p + go * (map(v, 0.) - .427); q = p + go * (near(q) - .427); } // he stays; what is behind and before him shifts
  vec2 e = clamp(v / W, .002, .998), f = vec2((v.x - 1060.) / 1810., 1.) * 2172. / max(v.y - 345., 1.) - vec2(0, 7.95); // this point of the floor, from the middle of the circle
  float turn = atan(f.y, f.x), wave = ring(p), chase = mix(1., .62 + .75 * pow(.5 + .5 * cos(turn - t * .7), 5.) + .55 * pow(.5 + .5 * cos(turn * 2. + t * .45), 9.), smoothstep(548., 562., v.y));
  float grain = length(dFdx(p)), far = log2(grain * 1.333) - .2, close = log2(grain * 1.75) - .2; // how many points of each picture fall on one point of the screen
  float creep = length((p - vec2(1060, 390)) / vec2(420, 340)) + (fbm(p * .0065 + vec2(t * .05, -t * .035)) - .5) * 1.1, dark = mix(.03, 1., smoothstep(1.25, .30, creep)); // darkness creeps in from all sides
  dark = max(dark, .75 * exp(-dot(p - at, p - at) / 26000.)); // but draws back from you, as from a weak torch
  float fall = clamp((p.y - 468.) / 292., 0., 1.); // his shadow, thrown over the steps and the floor toward you
  float thrown = 1. - .94 * map(vec2(1060. + (p.x - 1060. + (fbm(vec2(p.y * .02, t * .4)) - .5) * 26. * fall) / (1. + fall * 1.9), 456. - 226. * pow(fall, .8)), fall > .35 ? 2. : 1.) * smoothstep(466., 482., p.y) * (1. - .25 * fall); dark *= thrown;
  vec3 c = (open(L, e, far, 4.) * lit.x + open(R_, e, far, 4.) * lit.y + open(D, e, far, 2.) * lamp) * dark + open(C, e, far, 2.) * power * (chase + wave * 3.) * mix(.35, 1., dark) * mix(.25, 1., thrown);
  c += vec3(.003, .034, .014) * power * exp(-dot(f, f) * .32) * smoothstep(545., 575., v.y) * thrown * thrown; // the circle lights the floor, so that his shadow shows
  vec2 s = (q - B.xy) / B.zw, k = 1. / vec2(3, 2); vec4 a = texture(F, (p - V.xy) / V.zw * vec2(1, -1) + vec2(0, 1)); float him = map(q, 1.);
  if (s == clamp(s, .004, .996)) c = c * (1. - textureLod(N, (s + vec2(1, 1)) * k, close).r) + open(N, s * k, close, 3.) * lit.x + open(N, (s + vec2(1, 0)) * k, close, 3.) * lit.y + open(N, (s + vec2(2, 0)) * k, close, 2.) * power * (1. + wave * 2.) + open(N, (s + vec2(0, 1)) * k, close, 3.) * lamp;
  c = mix(c, c * vec3(.16, .55, .26), a.g * .75 * (1. - him)) + vec3(.05, .95, .28) * a.g * (.12 + .40 * power) * mix(1., .10, him); // smoke dims what is behind it, and glows
  c += (vec3(.72, 1, .50) * a.r * a.r + vec3(1, .82, .42) * a.a * a.a) * .80 * (.7 + .3 * him) + vec3(.05, .42, .20) * a.b * (.03 + .06 * power) * (.25 + .75 * dark) + vec3(.05, .7, .25) * wave * .10;
  c += vec3(.36, 1, .50) * (eye(vec2(${EYES[0]}), 1.) + eye(vec2(${EYES[1]}), -1.)) * (.42 + .75 * gaze);
  c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); o = vec4(pow(clamp(c, 0., 1.), vec3(1. / 2.2)) + (hash(p * 3.7 + fract(t) * 91.) - .5) / 96., 1);
}`);
    const light = program(SPOT, LIGHT), small = gl.createTexture(), frame = gl.createFramebuffer(); let w0 = 0, h0 = 0, left = .1, right = .1, gaze = .4;
    const motes = Array.from({ length: 70 }, () => ({ age: 9, life: 0 })), glow = Array.from({ length: 34 }, (_, i) => ({ a: rand(0, TAU), r: [2.05, 1.86, 1.28, .82][i % 4], s: rand(0, TAU), v: rand(.7, 1.9) }));
    return {
      tap() { motes.forEach(m => { m.rush = 1; }); },
      draw(s) {
        const { t, dt, V, M, px, w, h } = s, near = (x, y, r) => Math.exp(-(((s.at[0] - x) ** 2 + (s.at[1] - y) ** 2) / r ** 2)), follow = (a, b, k) => dt ? a + (b - a) * Math.min(1, dt * k) : b;
        const z = t % 11, fail = clamp((z - 8.2) / .5) * clamp((10.4 - z) / .8), cloud = (1 - .8 * fail) * .92 + .08 * Math.sin(t * .9) * Math.sin(t * .37 + 1), wave = s.tap[2] >= 0 ? Math.exp(-s.tap[2] / 420) : 0;
        left = follow(left, .05 + .17 * near(880, 200, 260), 3); right = follow(right, .05 + .17 * near(1240, 200, 260), 3); gaze = follow(gaze, .35 + .65 * near(...HEAD_AT, 190), 3);
        const breath = .5 + .5 * Math.sin(t * 1.15), power = .62 + .42 * breath * breath + wave * .8, U = { V, M, at: s.at, tap: s.tap, t, T: [0, 0, 0], R: V, lit: [left * cloud, right * cloud] };
        const sw = Math.max(160, w >> 2), sh = Math.max(90, h >> 2), maps = f => ['L', 'R_', 'C', 'D', 'N', 'X', 'F'].forEach((n, i) => gl.uniform1i(f(n), i));
        [T.left, T.right, T.rune, T.lamp, T.him, T.aux].forEach((x, i) => use(i, x)); gl.disable(gl.BLEND);
        use(6, small); if (sw !== w0 || sh !== h0) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w0 = sw, h0 = sh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); }
        use(6, null); gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, small, 0); gl.viewport(0, 0, sw, sh); maps(air(U)); quad();
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); use(6, small); maps(hall({ ...U, power, lamp: .5 * (1 - fail * (.88 + .1 * Math.sin(t * 9))) * (1 + .05 * Math.sin(t * 7.3) + .05 * Math.sin(t * 11.9 + 2)), gaze: gaze * (.9 + .1 * Math.sin(t * 3)) + .5 * fail })); quad();
        // what he gathers: sparks leave the circle, rise, and drift to him
        const list = motes.flatMap(m => {
          m.age += dt * (m.rush ? 1.7 : 1);
          if (m.age > m.life) { const a = rand(0, TAU), r = rand(.9, 2.2); [m.x, m.y] = FLOOR(Math.cos(a) * r, Math.min(-1.75, -4.05 + Math.sin(a) * r)); m.x0 = m.x; m.y0 = m.y; m.age = dt ? 0 : rand(0, 4); m.life = rand(3.2, 7); m.s = rand(0, TAU); m.r = rand(4, 11); m.rush = 0; }
          const u = m.age / m.life, e = u * u * (3 - 2 * u), sway = Math.sin(m.s + t * 1.3) * 26 * (1 - u), x = m.x0 + (THRONE + Math.sin(m.s) * 46 - m.x0) * e * .92 + sway, y = m.y0 + (352 + Math.cos(m.s * 3) * 70 - m.y0) * (u * .35 + e * .65);
          return [[x - M[0] * 14 * (1 - u), y - M[1] * 8 * (1 - u), m.r * (1.15 - u * .5), 0, .30, 1, .45, Math.sin(Math.PI * Math.min(1, u * 1.02)) * (.55 + .45 * Math.sin(t * 5 + m.s * 7)) * .9]];
        });
        for (const g of glow) { const [x, y] = FLOOR(Math.cos(g.a + t * .02) * g.r, -4.05 + Math.sin(g.a + t * .02) * g.r), k = Math.max(0, Math.sin(t * g.v + g.s)) ** 10, z = 1 / (12 - 4.05 + Math.sin(g.a) * g.r), d = (z - 1 / 30) / .1229 - .427; if (k > .02 || !dt) list.push([x - M[0] * 58 * d, y - M[1] * 30 * d, 26 + 20 * k, 0, .25, 1, .42, dt ? k * .8 : .3]); } // and the circle itself glints
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); light({ V, px }); points(list);
      },
    };
  }

  // ---------- which part of the 1440 by 760 world a canvas shows ----------
  function look(w, h, op) {
    const a = w / h; let vh = Math.min(760, (op ? 1440 : 1412) / a);
    if (w < 760 && a > 1) vh = op ? 640 : 540; // phones: come closer
    if (op && a > 2.45) vh *= Math.min(1.56, a / 2.45); // a low banner: step back, so that he still fits
    const vw = vh * a, menu = Math.max(0, w / 2 - 660) + 520, mid = w < 760 ? .5 : Math.min(.8, (menu + w) / 2 / w), x = 1060 - vw * mid, y = (op ? 400 : w < 760 && a > 1 ? 352 : 385) - vh * .5; // he stands in the middle of what the menu leaves free; on phones Doom sits lower, so that the buttons do not cover his hood
    return op ? [x, y, vw, vh] : [clamp(x, 14, 1426 - vw), clamp(y, 6, 754 - vh), vw, vh];
  }

  // ---------- one world gives way to the other ----------
  // To MCU, Doctor Doom breaks it: its last picture freezes and darkens, his eyes light up in it, cracks run out from him, and it flies apart like glass. His hall is behind it.
  // To One Piece, Nika's sun burns through: the hall glows from behind, a hole with a burning edge eats it from the middle, and embers fly off.
  const HIT = .75, LAST = 2.1; // seconds: when it breaks, when the last piece is gone
  const LIT = .3, BURNT = 1.9, front = (t, far) => far * 1.5 * clamp((t - LIT) / (BURNT - LIT)) ** 1.7; // seconds: when the hole opens, when all is burnt; how far it has come
  let breaking = false, glass = null;
  function pieces(w, h, x, y) { // triangles in rings round (x, y), small near it, three corners each: [corner x, y, middle x, y, which corner, chance, when it flies]
    const far = Math.max(...[[0, 0], [w, 0], [0, h], [w, h]].map(c => Math.hypot(c[0] - x, c[1] - y))), N = 16, list = [];
    const rings = [.05, .11, .19, .30, .44, .62, .86, 1.3].map((r, i, all) => Array.from({ length: N }, (_, j) => { const a = (j + i * .5 + rand(-.32, .32)) / N * TAU, d = far * (i === all.length - 1 ? r : r * rand(.86, 1.14)); return [x + Math.cos(a) * d, y + Math.sin(a) * d]; }));
    const add = (...t) => { const mx = (t[0][0] + t[1][0] + t[2][0]) / 3, my = (t[0][1] + t[1][1] + t[2][1]) / 3, seed = Math.random(), when = HIT + Math.hypot(mx - x, my - y) / far * .42 + seed * .1; t.forEach((c, i) => list.push([...c, mx, my, i, seed, when, 0])); };
    rings.forEach((ring, i) => ring.forEach((c, j) => { const next = ring[(j + 1) % N]; if (!i) return add([x, y], c, next); const a = rings[i - 1][j], b = rings[i - 1][(j + 1) % N]; add(a, c, b); add(b, c, next); }));
    return list;
  }
  const embers = (far, x, y) => Array.from({ length: 110 }, () => { const a = rand(0, TAU), d = far * rand(.04, 1); return { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: Math.cos(a) * rand(10, 90), vy: Math.sin(a) * rand(10, 60) - rand(50, 170), born: LIT + (BURNT - LIT) * (d / far / 1.5) ** (1 / 1.7) - .05, life: rand(.35, .9), r: rand(3, 9), s: rand(0, TAU) }; });
  function power(from, to, toMcu, done) {
    const s = worlds.find(s => s.canvas === from), w = from.clientWidth, h = from.clientHeight; if (s?.state !== 'on' || !w || !h || s.P.gl.isContextLost()) return null;
    if (!glass || glass.P.gl.isContextLost()) {
      const canvas = Object.assign(document.createElement('canvas'), { className: 'glass' }), P = painter(canvas, true); if (!P) return null;
      glass = { canvas, P, light: P.program(SPOT, LIGHT), burn: P.program(PLACE, HEAD + `in vec2 p, u; uniform vec2 S, C; uniform float front; uniform sampler2D A; out vec4 o;
void main() {
  float far = length(max(C, S - C)), k = far / 600., r = length(p - C), heat = smoothstep(0., ${LIT + .15}, t), end = 1. - smoothstep(${BURNT - .35}, ${BURNT}, t);
  vec2 q = p / far; float rough = (fbm(q * 7. + 3.) - .5) * far * .42 + (noise(q * 46.) - .5) * far * .035; // paper never burns evenly
  float e = front - r + rough * smoothstep(0., far * .22, front) - far * .03 * (1. - smoothstep(0., far * .05, front)), hole = smoothstep(-1.2, 1.2, e), near = exp(min(e, 0.) / (60. * k)); // e: above 0 it is burnt
  vec2 haze = (vec2(noise(q * 24. + vec2(0, t * 5.)), noise(q * 24. + vec2(40, t * 5.))) - .5) * 16. * k * near;
  vec3 c = texture(A, (p + haze) / S).rgb; c = c * mix(vec3(1), vec3(1.5, .95, .5), heat * exp(-r / (far * .5))) * smoothstep(4., -75. * k, e); // warm, then charred
  float glow = fbm(q * 19. + vec2(0, -t * 1.2)), rim = exp(-abs(e) / (3.2 * k)), coal = near * (1. - hole) * smoothstep(.40, .72, glow);
  vec3 fire = vec3(1, .80, .42) * rim * 1.25 + vec3(1, .34, .05) * (coal * .9 + exp(-abs(e) / (15. * k)) * .55);
  fire += vec3(1, .72, .28) * hole * exp(-max(e, 0.) / (70. * k)) * .55; // light that pours through the edge
  fire += vec3(1, .70, .26) * exp(-r * r / (far * far * .030)) * heat * (1. - smoothstep(.65, 1.15, t)) * 1.15; // the sun behind, before the hole is wide
  o = vec4(c * (1. - hole) + fire * end * smoothstep(0., .25, t), 1. - hole);
}`), shard: P.program(`#version 300 es
in vec4 a, b; uniform vec2 S, C; uniform float T; out vec2 at0; out vec3 k; flat out vec3 fly; // fly: how long it has flown, how it catches the light, chance
void main() {
  float go = max(0., T - b.z), size = length(S) / 900., r = b.y * 6.2832, turn = go * (2.2 + 5. * fract(b.y * 7.)); vec3 x = normalize(vec3(cos(r), sin(r), .35 * sin(r * 3.))), o = vec3(a.xy - a.zw, 0), n = vec3(0, 0, 1);
  float c = cos(turn), s = sin(turn); o = o * c + cross(x, o) * s + x * dot(x, o) * (1. - c); n = n * c + cross(x, n) * s + x * x.z * (1. - c);
  vec3 p = vec3(a.zw - C, 0) + o + vec3(normalize(a.zw - C + .01) * (120. + 420. * fract(b.y * 13.)) * go + vec2(0, 520. * go * go), (260. + 760. * fract(b.y * 29.)) * go) * size; // outward, down, and toward you
  float near = 900. * size; p.xy *= near / (near - min(p.z, near * .72));
  at0 = a.xy; k = vec3(b.x == 0., b.x == 1., b.x == 2.); fly = vec3(go, abs(n.z), b.y); gl_Position = vec4((C + p.xy) / S * vec2(2, -2) + vec2(-1, 1), 0, 1);
}`, HEAD + `in vec2 at0; in vec3 k; flat in vec3 fly; uniform vec2 S, C; uniform float T; uniform sampler2D A; out vec4 o;
void main() {
  vec3 e = k / fwidth(k); float far = length(max(C, S - C)), r = length(at0 - C), d = min(e.x, min(e.y, e.z)), front = (T - .28) / ${HIT - .28} * far * 1.05;
  float open = smoothstep(front, front - far * .12, r), tip = open * smoothstep(front - far * .3, front, r), left = 1. - smoothstep(.45, .95, fly.x); // the crack has come this far; its tip burns brightest
  vec3 c = texture(A, at0 / S).rgb * (1. - .5 * smoothstep(0., .45, T)) * mix(.45, 1., fly.y);
  c = mix(c, vec3(dot(c, vec3(.3, .59, .11))) * vec3(.35, 1.1, .55), .75 * smoothstep(0., .5, fly.x)) + vec3(.1, .55, .25) * pow(1. - abs(fly.y - .8), 24.) * step(.001, fly.x);
  c += (vec3(.75, 1, .82) * exp(-d * d * .7) + vec3(.06, .85, .32) * exp(-d / 5.) * .7) * open * (mix(.06, 1.15, smoothstep(.25, .75, noise(at0 / far * 11.))) + 1.1 * tip) * mix(1., .6, smoothstep(0., .3, fly.x));
  o = vec4(c, 1) * left;
}`), power: P.program(PLACE, HEAD + `in vec2 p, u; uniform vec2 S, C, eye0, eye1; uniform float zoom; out vec4 o;
float eye(vec2 e, float side) { vec2 d = (p - e) / zoom; d = vec2(d.x + d.y * side * .28, d.y - d.x * side * .28); float l = length(d); return exp(-dot(d * vec2(.55, 1.5), d * vec2(.55, 1.5)) * .55) * 3.2 + exp(-l * .2) * .9 + exp(-abs(d.y) * .9 - abs(d.x) * .05) * .6; }
void main() {
  vec2 d = p - C; float far = length(max(C, S - C)), r = length(d), a = atan(d.y, d.x), on = smoothstep(.02, .3, t) * (1. - smoothstep(1.3, 2.1, t)), hit = max(0., t - ${HIT}), burst = step(.0001, hit) * exp(-hit * 3.2), charge = smoothstep(.2, ${HIT}, t) * (1. - step(.0001, hit));
  float rays = .35 + 1.3 * pow(noise(vec2(cos(a), sin(a)) * 5. + 9.) * .6 + noise(vec2(cos(a), sin(a)) * 17. + t * 2.) * .4, 2.), z = (r - hit * far * 1.9) / (far * .05);
  float glow = exp(-r / (far * .16)) * charge * .55 + exp(-r / (far * .42)) * burst * rays * 1.1 + exp(-z * z) * burst * .55;
  o = vec4(vec3(.10, .95, .36) * glow + vec3(.36, 1, .5) * (eye(eye0, 1.) + eye(eye1, -1.)) * on * (.7 + .5 * charge), 0);
}`) };
    }
    const { canvas, P } = glass, { gl } = P, V = look(w, h, !toMcu), zoom = w / V[2], px = (x, y) => [(x - V[0]) * zoom, (y - V[1]) * zoom], mid = toMcu ? HEAD_AT : SUN, C = px(...mid), far = Math.hypot(Math.max(C[0], w - C[0]), Math.max(C[1], h - C[1])), list = toMcu ? pieces(w, h, ...C) : embers(far, ...C), start = performance.now();
    draw(start); const shot = P.texture(from); // drawn just now, so that it can still be read
    from.style.display = 'none'; breaking = true; to.after(canvas);
    const d = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(2.3e6 / (w * h))); canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); gl.viewport(0, 0, canvas.width, canvas.height);
    let next = 0, struck = false;
    const step = now => {
      const T = Math.max(0, now - start) / 1000, U = { S: [w, h], C, T, t: T };
      if (T > (toMcu ? LAST : BURNT)) return done();
      if (T > (toMcu ? HIT : LIT + .3) && !struck) { struck = true; const b = to.getBoundingClientRect(); tapped = { x: b.left + C[0], y: b.top + C[1], r: 0 }; for (const s of worlds) if (s.canvas === to && s.state === 'on') s.world.tap(...mid); } // his circle answers, or the clouds light up
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const all = [0, 0, w, h], flat = { R: all, V: all, T: [0, 0, 0] }; P.use(0, shot);
      if (toMcu) {
        glass.shard(U); P.points(list, gl.TRIANGLES);
        gl.blendFunc(gl.ONE, gl.ONE); glass.power({ ...U, ...flat, zoom, eye0: px(...EYES[0]), eye1: px(...EYES[1]) }); P.quad();
      } else {
        glass.burn({ ...U, ...flat, front: front(T, far) }); P.quad();
        const k = Math.max(.6, far / 600); gl.blendFunc(gl.ONE, gl.ONE); glass.light({ V: all, px: canvas.width / w });
        P.points(list.flatMap(b => { const g = T - b.born, u = g / b.life; return u < 0 || u > 1 ? [] : [[b.x + (b.vx * g + Math.sin(b.s + g * 7) * 9) * k, b.y + b.vy * g * k, b.r * k * (1 - u * .6) * 2, 0, 1, .55, .16, (1 - u) * (.75 + .25 * Math.sin(b.s + g * 30))]]; }));
      }
      next = requestAnimationFrame(step);
    };
    step(start);
    return () => { cancelAnimationFrame(next); canvas.remove(); gl.deleteTexture(shot); breaking = false; };
  }
  morph.power = power;

  // ---------- each frame ----------
  let tapped = null, going = 0, last = 0, quality = 1, slow = 0, odd = false;
  const worlds = [...document.querySelectorAll('canvas.scene')].map(canvas => ({ canvas, op: canvas.dataset.game === 'op' }));
  async function load(s) { // the pictures, once this world is first seen
    s.state = 'loading';
    try {
      if (navigator.connection?.saveData) throw Error('this device saves data');
      if (!window.WebGL2RenderingContext) throw Error('no WebGL 2 here');
      const name = s.canvas.dataset.game;
      if (!ART[name]) await new Promise((ok, no) => document.head.append(Object.assign(document.createElement('script'), { src: s.canvas.dataset.art, onload: ok, onerror: () => no(Error('no pictures')) })));
      s.art = Object.fromEntries(await Promise.all(Object.entries(ART[name]).map(async ([k, src]) => { const i = new Image(); i.src = src; await i.decode(); return [k, i]; })));
      while (breaking) await new Promise(ok => setTimeout(ok, 100)); // building takes a moment, which would make the pieces stutter
      if (!(s.P = painter(s.canvas))) throw Error('no WebGL 2 here'); // only now: from here on the canvas hides the still picture
      build(s);
    } catch (e) { s.state = 'off'; console.warn('The still picture stays:', e.message); }
  }
  function build(s) {
    s.world = (s.op ? nika : doom)(s.P, s.art); s.state = 'on'; wake();
  }
  function draw(now) {
    const dt = still() ? 0 : Math.min(.05, (now - last) / 1000), t = still() ? 0 : now / 1000 % 3600; last = now; odd = !odd;
    if (now - at.seen > 6000) { at.tx = innerWidth * (.5 + .34 * Math.sin(now / 5200)); at.ty = innerHeight * (.42 + .2 * Math.sin(now / 3700)); } // nobody there: look around
    if (dt) { at.x += (at.tx - at.x) * Math.min(1, dt * 4.5); at.y += (at.ty - at.y) * Math.min(1, dt * 4.5); if (tapped) { tapped.r += dt * 620; if (tapped.r > 1000) tapped = null; } }
    for (const s of worlds) {
      const c = s.canvas, cw = c.clientWidth, ch = c.clientHeight; if (!cw || !ch || c.classList.contains('off')) continue;
      const V = look(cw, ch, s.op);
      if (!s.state) load(s);
      if (s.state !== 'on') { const p = s.op ? [50, 20, 1440] : [14, 8.8, 1412], k = cw / V[2]; c.style.background = `${(p[0] - V[0]) * k}px ${(p[1] - V[1]) * k}px / ${p[2] * k}px auto no-repeat ${getComputedStyle(c).backgroundImage} var(--navy)`; continue; } // the still picture shows the same part, so nothing jumps
      if (s.P.gl.isContextLost()) continue;
      const dim = c.parentElement.id === 'back'; if (dim && odd && dt) continue; // behind the game: half as often, half as fine
      const d = Math.min((devicePixelRatio || 1), 1.5, Math.sqrt(2.3e6 / (cw * ch))) * quality * (dim ? .6 : 1), w = Math.round(cw * d), h = Math.round(ch * d), b = c.getBoundingClientRect(), into = (x, y) => [V[0] + (x - b.left) / b.width * V[2], V[1] + (y - b.top) / b.height * V[3]];
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      s.P.gl.viewport(0, 0, w, h);
      s.world.draw({ t, dt: dim ? dt * 2 : dt, w, h, V, px: w / V[2], M: dt ? [clamp(at.x / innerWidth * 2 - 1, -1) * REACH[0], clamp(at.y / innerHeight * 2 - 1, -1) * REACH[1]] : [0, 0], at: dt ? into(at.x, at.y) : [1060, 220], tap: tapped && dt ? [...into(tapped.x, tapped.y), tapped.r] : [0, 0, -1] });
    }
  }
  function loop(now) {
    if (now - last > 34 && now - last < 1000) slow++; else slow = Math.max(0, slow - .5); // too much for this device: draw it coarser
    if (slow > 45 && quality > .5) { quality *= .8; slow = 0; }
    if (now - last > 11 || still()) draw(now);
    going = still() || !worlds.some(s => s.state !== 'off' && s.canvas.clientWidth) ? 0 : requestAnimationFrame(loop);
  }
  const wake = () => { if (!going) { last = performance.now(); going = requestAnimationFrame(loop); } }; // with animations off this draws one picture

  addEventListener('pointermove', e => { at.tx = e.clientX; at.ty = e.clientY; at.seen = at.touched = performance.now(); }, { passive: true });

  // ---------- turning the phone looks around ----------
  const FULL = .28, REST = 6; // radians to the edge of the view; seconds in which however you hold it becomes the middle again
  if (phone) {
    let was = null, x = 0, y = 0, then = 0, side = 0;
    const tilt = e => {
      if (e.beta == null || e.gamma == null) return; // no sensor
      const now = performance.now(), dt = (now - then) / 1000, angle = screen.orientation?.angle ?? window.orientation ?? 0, is = pose(e.alpha ?? 0, e.beta, e.gamma);
      if (!was || dt > 3 || angle !== side) { x = y = 0; was = is; } // just begun, back from another app, or the page itself turned
      const [dx, dy] = turned(was, is, angle), rest = Math.exp(-dt / REST);
      was = is; then = now; side = angle;
      x = clamp(x * rest + dx / FULL, -1); y = clamp(y * rest + dy / FULL, -1);
      if (now - (at.touched ?? -1e9) < 1000) return; // a finger on the screen goes first
      if (Math.hypot(dx, dy) > .001) at.seen = now; // lying still it falls back to looking around by itself
      if (now - at.seen < 6000) { at.tx = innerWidth * (.5 + .5 * x); at.ty = innerHeight * (.5 + .5 * y); }
    };
    addEventListener('deviceorientation', tilt);
    if (window.DeviceOrientationEvent?.requestPermission) { // iPhones ask first, and only after a tap: on a page that shows the scene, never in the middle of a game
      const ask = () => {
        if (still() || !worlds.some(s => s.canvas.clientWidth && s.canvas.parentElement.id !== 'back')) return;
        removeEventListener('click', ask, true);
        DeviceOrientationEvent.requestPermission().catch(() => {}); // no: the scene moves by itself, as before
      };
      addEventListener('click', ask, true);
    }
  }
  addEventListener('click', e => { // a wave of light, only on empty scenery, never on something with a job of its own
    if (still() || !e.isTrusted && !e.detail || e.target.closest('a, button, input, label, select, form, dialog, nav, footer, blockquote, table, .poster, .room, .result, .tile, .hints, #board, #list') || getSelection()?.toString()) return;
    tapped = { x: e.clientX, y: e.clientY, r: 0 };
    for (const s of worlds) if (s.state === 'on' && s.canvas.clientWidth) { const b = s.canvas.getBoundingClientRect(), V = look(b.width, b.height, s.op); s.world.tap(V[0] + (e.clientX - b.left) / b.width * V[2], V[1] + (e.clientY - b.top) / b.height * V[3]); }
  });
  for (const s of worlds) {
    s.canvas.addEventListener('webglcontextlost', e => e.preventDefault());
    s.canvas.addEventListener('webglcontextrestored', () => { if (s.art) { s.P = painter(s.canvas); build(s); } });
    new ResizeObserver(wake).observe(s.canvas); // also when it moves to another page or comes into view
  }
  new MutationObserver(wake).observe(root, { attributes: true, attributeFilter: ['class', 'data-game'] });
  calm.addEventListener('change', wake);
  wake();
  addEventListener('load', () => { for (const f of ['doom.webp', 'nika.webp']) new Image().src = f; }); // the still pictures, ready for the first swap
})();
