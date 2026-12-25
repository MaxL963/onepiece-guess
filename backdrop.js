// The living backdrop. Two worlds, painted in layers: far layers shift a little with the pointer (on a phone: as you turn it), near ones more, so the picture has depth.
// One Piece: Sun God Nika, a black silhouette, runs before the sun through drifting clouds, which glow near him and near you. MCU: Doctor Doom on his throne between two tall windows; they light up a little as you come near, green fire runs along the gold in the floor, and every few seconds the gold goes out and his eyes burn. Who types "emperor" on MCU's home page sees white break out under him and swallow the green, and Doom become Emperor Doom (coronation, below).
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
  const ramp = (a, b, t) => { t = clamp((t - a) / (b - a)); return t * t * (3 - 2 * t); };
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
    const aside = gl.getExtension('KHR_parallel_shader_compile'); // programs are made beside the page; using one too early would stop the page until it is done
    const program = (vs, fs) => {
      const p = gl.createProgram(), where = {};
      for (const [type, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
      ['q', 'a', 'b'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
      gl.linkProgram(p);
      const find = n => n in where ? where[n] : where[n] = gl.getUniformLocation(p, n);
      const run = values => { gl.useProgram(p); for (const n in values) { const v = values[n], l = find(n); if (l) v.length ? gl[`uniform${v.length}fv`](l, v) : gl.uniform1f(l, v); } return find; };
      run.made = async () => { while (aside && !gl.isContextLost() && !gl.getProgramParameter(p, aside.COMPLETION_STATUS_KHR)) await new Promise(requestAnimationFrame); };
      return run;
    };
    const texture = (img, round, x = gl.createTexture()) => { // x: one to fill again
      gl.bindTexture(gl.TEXTURE_2D, x);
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
  // Gear 5: who types "joyboy" on One Piece's home page wakes him (see below). A state of the picture: how far the new world has come from his heart, how the drums squeeze it, how light, and how he is bent
  const JOY = [756, 104, 608, 604], ASLEEP = { joy: 0, wake: 0, hush: 1, bump: 0, sx: 1, sy: 1, lean: 0, puff: 0, white: 0, crack: 0, dx: 0, dy: 0, bend: 0, foot: [0, 0] }, AWAKE = { ...ASLEEP, joy: 1, wake: 1e5, rest: true };
  const spring = g => g < 0 ? 0 : Math.exp(-6 * g) * Math.sin(17 * g);
  const RUBBER = `in vec2 p, u; uniform sampler2D A; uniform float puff, bend, white; out vec4 o;
void main() { // everything on him is rubber, his hair and his cloud blow like flames
  vec2 S = vec2(1464, 1456), q = u * S, f = q - vec2(880, 240), a = (q - vec2(1215, 215)) / vec2(215, 135), b = (q - vec2(1265, 510)) / 95., c = (q - vec2(1110, 790)) / vec2(130, 120), d = (q - vec2(1055, 1000)) / vec2(125, 130); float low = max(0., (q.y - 820.) / 620.);
  float loose = min(1., exp(-dot(a, a)) + exp(-dot(b, b)) + .8 * exp(-dot(c, c)) + .8 * exp(-dot(d, d))); // hair and cloud, its wisp, the coat's tail, the sash
  q += loose * vec2(sin(q.x * .020 + q.y * .008 - t * 6.4) * 13., cos(q.x * .017 - t * 5.6) * 17.);
  q.x += bend * low * low * 46.; q.y += bend * sin(q.x * .006) * 12.;
  float big = puff * exp(-dot(f, f) / 34000.); q -= f * big / (1. + big);
  vec4 k = texture(A, q / S, -.7); if (q.x < 2. || q.y < 2. || q.x > S.x - 2. || q.y > S.y - 2.) k = vec4(0); o = vec4(mix(k.rgb, vec3(.95, .98, 1) * k.a, white), k.a);
}`;
  const FX = `in vec2 p, u; uniform vec2 C, bolt; uniform float lines, flash; out vec4 o;
float zig(float y, float s) { float a = y / 74. + s * 9., i = floor(a), k = floor(t * 9.), h = mod(i, 2.) * 2. - 1.; return mix(h * (.25 + hash(vec2(i, k + s))), -h * (.25 + hash(vec2(i + 1., k + s))), smoothstep(0., 1., fract(a))) * 92. + sin(y * .016 - t * 24.) * 34.; } // lightning made of rubber
void main() {
  vec2 d = p - C; float r = length(d), n = noise(d / max(r, 1.) * 34. + floor(t * 22.) * 5.7), l = smoothstep(.60, .74, n) * smoothstep(250., 620., r + 180. * lines) * lines;
  float a = abs(p.x - 690. - zig(p.y, .2)) * .72 / (.6 + .9 * noise(vec2(p.y * .03, t * 8.))), b = abs(p.x - 1392. - zig(p.y, .7)) * .72; vec3 e = (vec3(1) * exp(-a * a * .022) + vec3(.62, .48, 1) * exp(-a * .07) * .55) * bolt.x + (vec3(1) * exp(-b * b * .022) + vec3(.62, .48, 1) * exp(-b * .07) * .55) * bolt.y;
  l = max(l, flash); o = vec4(vec3(.96, .98, 1) * l + e, max(l, min(1., max(e.r, e.b)) * .8));
}`;
  const SKIN = `in vec2 p, u; uniform sampler2D A; uniform float swell, shiver, wide; uniform vec2 C; out vec4 o; // C: his face, which comes to the middle of the balloon
void main() { // the finished picture as a sheet of rubber: blown up like a balloon, then let go
  const vec2 S = vec2(.60, .50); vec2 d = (u - S) * vec2(wide, 1), q; float r = length(d), s = max(swell, 0.);
  q = d * (1. - swell * exp(-r * r * 1.7)) + (C - S) * vec2(wide, 1) * smoothstep(0., .75, s) * exp(-r * r * 1.7) + d / max(r, .001) * sin(r * 24. - t * 34.) * .022 * shiver; vec2 at = S + q / vec2(wide, 1), h = (d - vec2(-.34, -.27)) * vec2(1, 2.1);
  vec3 c = texture(A, vec2(at.x, 1. - at.y)).rgb * (1. - s * .62 * smoothstep(.25, 1.15, r)); o = vec4(c + vec3(.92, .96, 1) * (exp(-dot(h, h) * 34.) * .8 + exp(-dot(h, h) * 6.) * .22) * s, 1);
}`;
  const shout = async (text, ink) => { // a laugh in letters, as in a manga
    const c = Object.assign(document.createElement('canvas'), { width: 900, height: 560 }), g = c.getContext('2d'), font = n => `400 ${n}px "Dela Gothic One", "Kanit Thai", sans-serif`; await document.fonts.load(font(330), text); g.font = font(330); g.font = font(330 * Math.min(1, 640 / g.measureText(text).width));
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.setTransform(1, -.07, -.12, 1, 450, 290);
    for (const [x, y, w, color] of [[16, 20, 78, '#6b3fd0'], [0, 0, 66, '#070b1c'], [0, 0, 22, '#ffffff']]) { g.lineWidth = w; g.strokeStyle = color; g.strokeText(text, x, y); }
    const fill = g.createLinearGradient(0, -150, 0, 150); fill.addColorStop(.3, '#ffffff'); fill.addColorStop(1, ink); g.fillStyle = fill; g.fillText(text, 0, 0); return c;
  };
  function nika(P, art) {
    const { gl, program, texture, use, quad, points } = P, T = Object.fromEntries(Object.entries(art).map(([k, i]) => [k, texture(i, ['far', 'mid', 'near'].includes(k))]));
    const sky = program(PLACE, HEAD + `in vec2 p, u; uniform sampler2D A; uniform float beat, wake, hush; out vec4 o; const vec2 S = vec2(${SUN.map(v => v + '.')});
void main() {
  vec3 c = texture(A, (p + M * vec2(5, 4) + vec2(120, 80)) / vec2(1680, 920)).rgb * 1.12, night = vec3(.010, .020, .062) + dot(c, vec3(.3, .59, .11)) * vec3(.10, .26, .62);
  for (int i = 0; i < 2; i++) { // small stars, two depths
    float k = i == 0 ? 34. : 66.; vec2 q = (p + M * vec2(8, 6) * float(i + 1)) / k, n = floor(q) + float(i) * 91.; float r = hash(n);
    if (r > .5) { float d = length(fract(q) - .5 - (vec2(hash(n + 3.1), hash(n + 7.7)) - .5) * .8) * k, s = mix(.7, 1.9, pow(hash(n + 9.), 4.)); c += vec3(1, .87, .64) * smoothstep(s, s * .3, d) * (.45 + .4 * sin(t * (.6 + 2. * r) + r * 80.)); }
  }
  vec2 d = p + M * vec2(16, 11) - S; float r = length(d), a = atan(d.y, d.x) / 6.283185 * 190. + 95., i = floor(a), x = (fract(a) - .5 - (hash(vec2(i, 1)) - .5) * .5) * r * 6.283185 / 190.; // strokes of light running outward
  float l = mix(18., 62., hash(vec2(i, 2))), z = (r - t * mix(10., 26., hash(vec2(i, 3)))) / l + i, end = mix(360., 640., hash(vec2(i, 4)));
  float dash = smoothstep(1.15, .35, abs(x + (noise(vec2(r * .12, i)) - .5) * 1.4)) * smoothstep(0., .12, fract(z)) * smoothstep(.72, .6, fract(z)) * step(.34, hash(vec2(i, floor(z)))) * smoothstep(262., 300., r) * smoothstep(end, end * .6, r);
  c *= mix(.62, 1.08, exp(-r * r / 210000.));
  float brush = noise(d / max(r, 1.) * 3. + r * .16) * .6 + noise(d * .05) * .4, disc = smoothstep(3., -3., r - 248. - 5. * beat + (noise(d * .05) - .5) * 4.), woken = smoothstep(wake, wake - 110., r); // the sun behind him; woken: how far Nika's joy has come (see Gear 5)
  c = mix(c + vec3(1., .66, .26) * exp(-max(r - 248., 0.) / 85.) * (.72 + .28 * beat), mix(vec3(1., .985, .84), vec3(1., .80, .30), smoothstep(90., 270., r + (brush - .5) * 110.)) * (1. + .08 * beat), disc);
  c += vec3(.98, .74, .40) * dash * (.42 + .35 * beat + .5 * noise(p * .3)) + vec3(.9, .66, .36) * ring(p) * .22;
  if (woken > 0.) { // the sun is a moon now, and the dusk a blue night
    vec2 q = p + M * vec2(6, 4); float sea = smoothstep(.40, .62, fbm(d * .0105 + 4.)) * .8 + smoothstep(.55, .75, fbm(d * .031 + 9.)) * .35, milk = fbm(vec2(q.x * .004 + q.y * .003, q.y * .008 - q.x * .004) + 2.);
    for (int i = 0; i < 2; i++) { float k = i == 0 ? 26. : 52.; vec2 g = (p + M * vec2(8, 6) * float(i + 1)) / k, n = floor(g) + float(i) * 57.; float h = hash(n); if (h > .46) night += vec3(.72, .86, 1) * smoothstep(1.5, .3, length(fract(g) - .5 - (vec2(hash(n + 3.1), hash(n + 7.7)) - .5) * .8) * k) * (.35 + .4 * sin(t * (.6 + 2. * h) + h * 80.)); }
    night += vec3(.05, .10, .26) * smoothstep(.45, .8, milk) + vec3(.10, .42, 1.) * exp(-max(r - 262., 0.) / 74.) * (.95 + .35 * beat) + vec3(.55, .80, 1.) * exp(-max(r - 262., 0.) / 14.) * .5 + vec3(.55, .75, 1) * dash * .5 + vec3(.5, .7, 1) * ring(p) * .25;
    vec3 moon = mix(vec3(.98, .99, 1), vec3(.66, .80, .97), sea * .60) * (1. - vec3(.26, .17, .06) * smoothstep(120., 300., length(d + vec2(60, 70)))) * (1. + .06 * beat);
    c = mix(c, mix(night, moon, smoothstep(3., -3., r - 262. - 7. * beat)), woken);
  }
  c = c * hush + vec3(.75, .88, 1) * exp(-pow((r - wake) / 46., 2.)) * step(1., wake) * .9;
  o = vec4(c, 1);
}`);
    const strip = program(PLACE, HEAD + `in vec2 p, u; uniform sampler2D A; uniform float run, beat, haze, wake, hush; uniform vec2 foot; out vec4 o; // foot: where he lands, how deep the clouds give way
void main() {
  vec4 k = texture(A, vec2((p.x - run) / 2048., u.y - foot.y * exp(-pow((p.x - foot.x) / 170., 2.)) / 330.)); if (k.a < .01) discard;
  vec3 b = k.rgb / k.a; float l = dot(b, vec3(.3, .59, .11));
  float near = max(exp(-pow(length((p - vec2(${SUN.map(v => v + '.')})) * vec2(1, 1.15)) / (400. + 24. * beat), 4.)), .9 * exp(-pow(length(p - at) / 170., 2.))); near = clamp(near + ring(p), 0., 1.);
  vec3 dusk = mix(vec3(.030, .040, .105), vec3(.20, .185, .27), l) + vec3(.80, .56, .30) * smoothstep(.60, .95, l) * .55, gold = b * vec3(1.10, 1.02, .90) + vec3(.10, .05, .0) * l;
  vec3 c = mix(mix(dusk, gold, near), vec3(.050, .098, .20), haze * (1. - near * .8)); float r = length(p - vec2(${SUN.map(v => v + '.')})), woken = smoothstep(wake, wake - 110., r);
  c = mix(c, mix(mix(vec3(.040, .062, .165), vec3(.36, .45, .72), l), mix(vec3(.24, .34, .66), vec3(1.04, 1.06, 1.08), smoothstep(.04, .46, l)), near) * (1. - haze * .22), woken); // white in the moonlight
  o = vec4(c * hush + vec3(.75, .88, 1) * exp(-pow((r - wake) / 46., 2.)) * step(1., wake) * .7, 1) * k.a;
}`);
    const sprite = program(PLACE, HEAD + `in vec2 p, u; uniform sampler2D A; uniform float white, crack; out vec4 o;
void main() { vec4 k = texture(A, u); float n = abs(fbm(u * 9.) - .5) * 2.; // light behind his black shell, first in cracks
  o = vec4(mix(k.rgb, vec3(.93, .97, 1) * k.a, max(white, smoothstep(.10 * crack, .03 * crack, n) * step(.01, crack) * smoothstep(1.15 - crack, 1., noise(u * 3.7) + .35))), k.a); }`);
    // sunlight that pours out of the picture toward you, and his shadow in it: the same silhouette, larger and softer the nearer it comes
    const rays = program(PLACE, HEAD + `in vec2 p, u; uniform sampler2D A; uniform vec4 N; uniform float lean, beat, rush, wake, white; out vec4 o; const vec2 S = vec2(${SUN.map(v => v + '.')}); // N: where he is; rush: how far the shadow that leaves him every second heartbeat has come
float him(vec2 q, float blur) { q -= S; float c = cos(lean), s = sin(lean); q = (S + vec2(q.x * c + q.y * s, q.y * c - q.x * s) - N.xy) / N.zw; float b = .02 + .06 * blur; vec2 e = smoothstep(-.01, b, q) * smoothstep(1.01, 1. - b, q); return textureLod(A, q, blur).a * (wake > 1. || white > 0. ? e.x * e.y : 1.); } // fades where his picture ends: squeezed or as Gear 5 he fills it
void main() {
  bool joy = wake > length(p - S); vec2 sun = S + (joy ? vec2(-86, -112) : vec2(12, -23)) - M * vec2(16, 11), d = p - sun; float r = length(d), dark = 0., all = 0., j = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))), reach = 1.9 + .2 * beat; // the light comes through the gap under his arm; in Gear 5 under his raised arm
  for (int i = 0; i < 28; i++) { float f = (float(i) + j) / 28., w = 1. - f * .8; dark += him(sun + d / (1. + f * reach), 1.5 + f * 3.) * w; all += w; }
  dark = smoothstep(.04, .62, dark / all); float self = him(p, 0.);
  float beam = noise(d / max(r, 1.) * 7. + t * .12) * .6 + noise(d / max(r, 1.) * 17. - t * .17) * .4, glow = exp(-r / 250.) * (.55 + 1.1 * beam * smoothstep(60., 330., r)) * (.85 + .3 * beat);
  float come = rush > 0. ? him(sun + d / (1. + rush * 1.5), 2. + rush * 4.) * smoothstep(0., .3, rush) * (1. - rush) * (1. - rush) : 0.;
  float out_ = smoothstep(225., 300., joy ? length(p - S) : r), shade = max(dark * mix(.34, .82, out_) * exp(-max(r - 260., 0.) / 420.), come * mix(.45, .7, out_)); // on the sun itself shadows are thin and glow orange
  if (joy) { o = vec4(vec3(.42, .66, 1.) * glow * .7 * (1. - dark) * (1. - come) * (1. - self), shade * mix(.04, .5, out_) * (1. - self)); return; }
  o = vec4((vec3(1., .74, .34) * glow * (1. - dark) * (1. - come) + vec3(1., .56, .12) * shade * (1. - out_) * .85) * (1. - self), shade * (1. - self * white));
}`);
    const light = program(SPOT, LIGHT), dust = Array.from({ length: 46 }, () => ({ x: rand(0, 1440), y: rand(60, 760), z: rand(.5, 2.2), v: rand(8, 34), s: rand(0, TAU) })), burst = [];
    return {
      async ready(art) { // Gear 5: his pictures, and what draws him
        if (T.him) return; for (const k in art) { await new Promise(requestAnimationFrame); art[k] = texture(art[k]); }
        P.rubber = program(PLACE, HEAD + RUBBER); P.fx = program(PLACE, HEAD + FX); P.skin = program(PLACE, HEAD + SKIN); for (const k of ['rubber', 'fx', 'skin']) await P[k].made();
        T.ha = texture(await shout(tr('HA'), '#a9c4ff')); T.last = texture(await shout(tr('HA') + '!!', '#ffd95a')); T.copy = gl.createTexture(); Object.assign(T, art);
      },
      tap(x, y, n = 16) { for (let i = 0; i < n; i++) { const a = rand(0, TAU), v = rand(40, 260); burst.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rand(14, 60), age: 0, life: rand(.5, 1.3) }); } },
      draw(s) {
        const { t, dt, V, M, px, joy: J } = s, { wake, hush } = J, day = 1 - J.joy, U = { V, M, wake, hush, foot: J.foot, at: s.at, tap: s.tap, t, T: [0, 0, 0] }, h = t % 2.7, beat = t ? Math.exp(-h * 5) + .7 * Math.exp(-((t + 2.36) % 2.7) * 5) : .3, bump = J.bump + (J.rest && t ? .4 * (spring(h) + .7 * spring((t + 2.36) % 2.7)) : 0); // his heart: two beats, a rest; bump: how the drums squeeze the clouds
        const layer = (name, x, y, tall, depth, speed, haze) => { use(0, T[name]); strip({ ...U, R: [V[0], y - M[1] * depth * .55 + tall * bump * .10, V[2], tall * (1 - bump * .14)], run: (x + t * speed) % 2048 - M[0] * depth, beat, haze }); quad(); };
        const shine = list => { use(0, T.star); light({ V, px }); gl.blendFunc(gl.ONE, gl.ONE); points(list); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); };
        const star = far => STARS.flatMap(([x, y, r, z], i) => z < 1 === far ? [[x - M[0] * 22 * z, y - M[1] * 14 * z, -r * (.82 + .3 * Math.sin(t * (.7 + i % 4 * .3) + i * 2)), 0, 1 - .3 * J.joy, .92 - .04 * J.joy, .74 + .26 * J.joy, .62 + .38 * Math.sin(t * (1.1 + i % 3 * .4) + i)]] : []);
        gl.disable(gl.BLEND); use(0, T.sky); sky({ ...U, R: V, beat }); quad();
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        layer('far', 90, 58, 250, 12, 5, .42); shine(star(true)); layer('mid', -260, 262, 331, 24, 12, .08);
        const x = NIKA[0] - M[0] * 42, y = NIKA[1] - M[1] * 23 - Math.abs(Math.sin(t * 2.33)) * 12; // he leaps in time with his heart
        const N = [x, y, NIKA[2], NIKA[3]], lean = Math.sin(t * 2.33) * .03;
        const box = ([bx, by, w, h], ax, ay) => [bx + w * ax * (1 - J.sx), by + h * ay * (1 - J.sy), w * J.sx, h * J.sy]; // squeezed towards a point of it
        let shape = box(N, .5, 1), turn = lean;
        if (J.joy) { // Gear 5
          const hop = Math.abs(Math.sin(t * 2.33)); shape = box([JOY[0] + J.dx - M[0] * 42, JOY[1] + J.dy - M[1] * 23 - hop * 13, JOY[2], JOY[3] * (.975 + .035 * hop)], .5, .93); turn = lean + J.lean;
          use(0, T.him); P.rubber({ ...U, R: shape, T: [shape[0] + shape[2] * .52, shape[1] + shape[3] * .6, turn], puff: J.puff, bend: Math.sin(t * 2.33) * .5 + J.bend, white: J.white }); quad();
        } else { use(0, T.nika); sprite({ ...U, R: shape, T: [...SUN, lean], white: J.white, crack: J.crack }); quad(); }
        const front = () => layer('near', 0, 520, 330, 74, 24, 0); if (!J.joy) front(); // over Gear 5's feet the clouds come last, or he would leave a patch without light on them
        use(0, J.joy ? T.shape : T.nika); rays({ ...U, R: V, N: shape, lean: turn, white: J.white, beat, rush: t % 5.4 / 5.4 }); quad(); if (J.joy) front();
        for (const d of dust) { d.x += d.v * d.z * dt; d.y -= d.v * .25 * dt; if (d.x > V[0] + V[2] + 40) { d.x = V[0] - 40; d.y = rand(80, 800); } if (d.y < -20) d.y = 780; }
        for (const b of burst) { b.age += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 1 - 2 * dt; b.vy = b.vy * (1 - 2 * dt) - 14 * dt; }
        while (burst.length && burst[0].age > 2) burst.shift();
        shine([...star(false), ...dust.map(d => [d.x - M[0] * 34 * d.z, d.y - M[1] * 20 * d.z, 5 * d.z, 0, 1 - .35 * J.joy, .80, .45 + .55 * J.joy, (.35 + .3 * Math.sin(t * 1.6 + d.s)) * .8]), ...burst.filter(b => b.age < b.life).map(b => [b.x, b.y, -b.r * (1 - b.age / b.life), 0, 1 - .2 * J.joy, .9, .7 + .3 * J.joy, 1 - b.age / b.life])]);
        if (!J.fx) return;
        P.fx({ ...U, R: V, ...J.fx, flash: 0 }); quad(); for (const { x, y, w, turn, last } of J.ha) { use(0, last ? T.last : T.ha); sprite({ ...U, R: [x - w / 2, y - w * .31, w, w * .62], T: [x, y, turn], white: 0, crack: 0 }); quad(); }
        if (Math.abs(J.swell) + J.shiver > .004) { // what is drawn so far becomes a sheet of rubber
          use(0, T.copy); gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGB, 0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, 0); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.MIRRORED_REPEAT);
          P.skin({ ...U, R: V, swell: J.swell, shiver: J.shiver, wide: V[2] / V[3], C: [(J.fx.C[0] - V[0]) / V[2], (J.fx.C[1] - V[1]) / V[3]] }); quad();
        }
        if (J.fx.flash > .01) { P.fx({ ...U, R: V, lines: 0, bolt: [0, 0], flash: J.fx.flash, C: J.fx.C }); quad(); }
      },
    };
  }

  // ---------- MCU ----------
  // The hall and the throne are two pictures, each lit four ways (left window, right window, green fire on the floor, gold), so light can change and the throne stands free of the wall.
  const HALL = [1740, 1308], THRONE = 1214, HIM = .63; // the hall's own size, larger than the other world; where he sits; his size there
  const EYES = [[1204.9, 683.5], [1212.1, 683.3]], HEAD_AT = [1208.5, 688]; // where hall.py says his eyes are (AT eyeR, eyeL), and the middle of his head
  const FLOOR = (x, z) => [THRONE + x * 1140 / z, 745 + 2.27 * 1140 / z]; // from the hall's floor, in metres (z: from the camera), to the picture
  const GOLD = [[4.66, .54], [5.54, .54], [6.2, .72], [7.2, .62]]; // the gold lines in the floor: how far away at the middle, how slanted (art/backdrop/art/floor.json)
  function doom(P, art, emperor = false) { // the emperor's hall is the same room in marble and gold (art/backdrop/blender/palace.py): the same shaders, with gold where Doom has green
    const { spark, ...colors } = emperor ? { smoke: [.86, .82, .74], aura: [.55, .40, .16], fog: [.34, .28, .18], ripple: [.62, .44, .16], shine: [.34, .29, .19], spark: [1, .72, .28] } : { smoke: [.45, .75, .50], aura: [.08, .90, .24], fog: [.10, .42, .14], ripple: [.12, .7, .16], shine: [.36, 1, .50], spark: [.50, 1, .24] }; // the colors of his air
    const { gl, program, texture, use, quad, points } = P, T = Object.fromEntries(Object.entries(art).map(([k, i]) => [k, i instanceof WebGLTexture ? i : texture(i)]));
    const MAPS = `uniform sampler2D L, R_, C, D, N, X, F, Y, Z; uniform vec2 lit; const vec2 W = vec2(${HALL}); const vec4 B = vec4(1034, 590, 360, 270); // N: the throne's own sheet, which fills the box B
float map(vec2 p, float n) { vec2 v = clamp(p / W, .002, .998); return textureLod(X, vec2(v.x, (v.y + n) / 3.), 0.).r; } // how near the hall is, his outline, his outline blurred
float near(vec2 p) { return textureLod(N, (clamp((p - B.xy) / B.zw, .04, .96) + vec2(2, 1)) / vec2(3, 2), 0.).r; } // how near the throne is
float cut(vec2 p, float blur) { vec2 v = (p - B.xy) / B.zw; return v == clamp(v, .01, .99) ? textureLod(N, (v + vec2(1, 1)) / vec2(3, 2), blur).r : 0.; }
`;
    // small and soft: light shafts, his aura, mist over the floor
    P.air ??= program(PLACE, HEAD + MAPS + `in vec2 p, u; out vec4 o;
void main() {
  vec2 sun = vec2(${THRONE}. - M.x * 150., 250. + M.y * 60.), v = p, w = (sun - p) * .55 / 30., s = vec2(0); float k = 1.; const vec3 Y = vec3(.3, .59, .11); v += w * hash(p + fract(t) * 61.);
  for (int i = 0; i < 30; i++) { s += max(vec2(0), vec2(dot(textureLod(L, v / W, 3.).rgb, Y), dot(textureLod(R_, v / W, 3.).rgb, Y)) * lit - .30) * k * (1. - cut(v, 3.)); k *= .955; v += w; }
  // his aura: smoke that climbs off him in tongues, thinner the higher it gets
  float n = fbm(vec2(p.x * .017, p.y * .013 + t * .55)), n2 = fbm(vec2(p.x * .048 + n * 3., p.y * .015 + t * 1.05)), a = 0.;
  for (int i = 0; i < 10; i++) { float h = float(i) / 9.; a = max(a, map(p + vec2((n - .5) * 76. * h + sin(p.y * .03 + t * 1.7 + n * 4.) * 8. * h, h * 107.), 2.) * (1. - h * .85)); }
  a = smoothstep(.10, .62, a * (.12 + 1.7 * n2 * n2 + .25 * n)) * smoothstep(900., 830., p.y);
  float mist = smoothstep(960., 1110., p.y + (n - .5) * 90.) * smoothstep(.34, .75, fbm(p * vec2(.0045, .013) + vec2(t * .035, -t * .02)));
  vec2 r = p - sun; float beam = .45 + 1.1 * noise(vec2(atan(r.y, r.x) * 13. + t * .06, t * .09)) * (.55 + .9 * fbm(p * .009 + vec2(t * .05, -t * .03))); // the shafts are streaked, and dust drifts through them
  o = vec4(s.x * .15 * beam, a, mist, s.y * .15 * beam);
}`);
    P.hall ??= program(PLACE, HEAD + MAPS + `in vec2 p, u; uniform vec4 V; uniform vec3 smoke, aura, fog, ripple, shine; uniform float power, lamp, gaze, film, lift, blend, calm; out vec4 o;
vec3 open(sampler2D s, vec2 v, float soft, float most) { return pow(textureLod(s, v, soft).rgb, vec3(2.4)) * most; }
float eye(vec2 e, float side) { vec2 d = (p - e) / ${HIM}; d = vec2(d.x + d.y * side * .28, d.y - d.x * side * .28); float l = length(d); return exp(-dot(d * vec2(.55, 1.5), d * vec2(.55, 1.5)) * .55) * 3.2 + exp(-l * .30) * .85 + exp(-abs(d.y) * 1.1 - abs(d.x) * .085) * .30 * gaze; }
void main() {
  vec2 go = M * vec2(66, 34), v = p, q = p; for (int i = 0; i < 5; i++) { v = p + go * (map(v, 0.) - .27); q = p + go * (near(q) - .27); } // he stays; what is behind and before him shifts
  vec2 e = clamp(v / W, .002, .998), f = vec2((v.x - ${THRONE}.) / 1140., 1.) * 2588. / max(v.y - 745., 1.); // this point of the floor, in metres
  float wave = ring(p), fire = mix(.7 + .6 * noise(vec2(t * 2.6, v.x * .006)), .35 + 1.5 * smoothstep(.25, .8, noise(f * 1.7 + vec2(t * .22, -t * .3))) * (.7 + .6 * noise(f * 14. + t * 1.3)), smoothstep(1010., 1030., v.y)); // the green fire runs along the lines
  float grain = length(dFdx(p)), far = log2(grain * 1.103) - .2, close = log2(grain * 2.4) - .2; // how many points of each picture fall on one point of the screen
  float creep = length((p - vec2(${THRONE}, 640)) / vec2(760, 980)) + (fbm(p * .005 + vec2(t * .05, -t * .035)) - .5) * .75, dark = mix(.07, 1., smoothstep(1.08, .38, creep)); // darkness creeps in from all sides
  float torch = exp(-dot(p - at, p - at) / 48000.), shade = 0.; for (int i = 1; i < 11; i++) shade = max(shade, cut(mix(p, at, (float(i) - hash(p) * .5) / 11.), 3.5)); // you carry a light: the throne and he throw their shadow away from it
  shade = max(shade * torch, .45 * cut(p - vec2(0, 8), 4.) * smoothstep(850., 800., p.y)); dark = max(dark, .9 * torch); // the dark draws back from it
  vec2 sky = .50 + .85 * vec2(noise(vec2(p.x * .0045 - t * .13, p.y * .0018 + t * .03)), noise(vec2(p.x * .0045 - t * .13 + 9., p.y * .0018 + t * .03))), sun = lit * sky; // clouds pass behind the glass, so the light on the floor passes too
  vec3 c = (open(L, e, far, 3.) * sun.x + open(R_, e, far, 3.) * sun.y + open(D, e, far, 2.) * (lamp + .7 * torch * (1. - shade))) * dark * (1. - .6 * shade) + open(C, e, far, 2.) * power * (fire + wave * 3.) * mix(.5, 1., dark);
  if (v.y > 1110.) { // the polished floor mirrors the windows, and the mirror moves like water
    float w = noise(vec2(f.x * 6. + t * .12, f.y * 11. - t * .55)) - .5, wet = smoothstep(.30, .72, noise(f * 1.4 + 3.)) * smoothstep(1110., 1160., v.y); vec2 m = vec2(v.x + w * 34., 1794. - v.y + w * 46.);
    c += (open(L, m / W, 2.6, 3.) * sun.x + open(R_, m / W, 2.6, 3.) * sun.y + open(D, m / W, 2.6, 2.) * lamp) * (1. - cut(vec2(m.x, m.y + 107.), 3.)) * wet * .15 * mix(.4, 1., dark);
  }
  vec2 s = (q - B.xy) / B.zw, k = 1. / vec2(3, 2); vec4 a = texture(F, (p - V.xy) / V.zw * vec2(1, -1) + vec2(0, 1)); float him = map(q, 1.);
  if (s == clamp(s, .004, .996)) c = c * (1. - textureLod(N, (s + vec2(1, 1)) * k, close).r) + open(N, s * k, close, 3.) * lit.x + open(N, (s + vec2(1, 0)) * k, close, 3.) * lit.y + open(N, (s + vec2(2, 0)) * k, close, 2.) * power * (1. + wave * 2.) + open(N, (s + vec2(0, 1)) * k, close, 3.) * lamp;
  if (film > 0.) { // the coronation: stone, throne and he come from the film, and what burns in it glows around itself
    vec2 g = clamp(p / W, .002, .998); vec3 k = mix(open(Z, g, 0., 4.), open(Y, g, 0., 4.), blend) + (open(Y, g, 3., 4.) * .10 + open(Y, g, 4.5, 4.) * .09 + open(Y, g, 6., 4.) * .07) * lift; // between two of its pictures
    k *= mix(1., mix(.36, .62, smoothstep(90., 330., length(p - vec2(${THRONE}, 690)))), calm); // while he is a statue the hall holds its breath: only the cracks in him shine
    c = mix(c, k * mix(dark, 1., lift * smoothstep(400., 680., p.x)), film);
  }
  c = mix(c, c * smoke, a.g * .22 * (1. - him)) + aura * a.g * (.01 + .04 * power) * mix(1., .10, him); // a thin smoke dims what is behind it, and glows
  c += vec3(1, .80, .34) * (a.r * a.r * sky.x + a.a * a.a * sky.y) * .95 * (.6 + .4 * him) + fog * a.b * (.02 + .04 * power) * (.25 + .75 * dark) + ripple * wave * .10;
  c += shine * (eye(vec2(${EYES[0]}), 1.) + eye(vec2(${EYES[1]}), -1.)) * (.42 + .75 * gaze);
  c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); c = pow(clamp(c, 0., 1.), vec3(1. / 2.2)); c = mix(c, c * c * (3. - 2. * c), .38); // deeper darks, brighter lights
  o = vec4(c + (hash(p * 3.7 + fract(t) * 91.) - .5) / 96., 1);
}`);
    P.light ??= program(SPOT, LIGHT); const small = gl.createTexture(), frame = gl.createFramebuffer(); let w0 = 0, h0 = 0, left = .8, right = .8, gaze = .4;
    const motes = Array.from({ length: 70 }, () => ({ age: 9, life: 0 })), glints = Array.from({ length: 46 }, (_, i) => { const [z, k] = GOLD[i % 4], x = rand(-2.6, 2), at = z + k * x * (i & 8 ? 1 : -1); return { x, z: at, s: rand(0, TAU), v: rand(.7, 1.9) }; }).filter(g => g.z > 4.6 && g.z < 8.4), dust = Array.from({ length: 54 }, (_, i) => ({ x: (i & 1 ? 1 : -1) * rand(70, 400), y: rand(120, 900), s: rand(0, TAU), v: rand(4, 13), r: rand(3, 7.5) }));
    return {
      tap() { motes.forEach(m => { m.rush = 1; }); },
      draw(s) {
        const { t, dt, V, M, px, w, h, film = { film: 0, lift: 0, blend: 1, calm: 0, hush: 1, room: 1, eyes: 0 } } = s, near = (x, y, r) => Math.exp(-(((s.at[0] - x) ** 2 + (s.at[1] - y) ** 2) / r ** 2)), follow = (a, b, k) => dt ? a + (b - a) * Math.min(1, dt * k) : b;
        const z = t % 11, fail = emperor ? 0 : clamp((z - 8.2) / .5) * clamp((10.4 - z) / .8), cloud = (1 - .4 * fail) * .94 + .06 * Math.sin(t * .9) * Math.sin(t * .37 + 1), wave = s.tap[2] >= 0 ? Math.exp(-s.tap[2] / 420) : 0;
        left = follow(left, .85 + .4 * near(THRONE - 155, 380, 260), 3); right = follow(right, .85 + .4 * near(THRONE + 155, 380, 260), 3); gaze = follow(gaze, .35 + .65 * near(...HEAD_AT, 150), 3);
        const breath = .5 + .5 * Math.sin(t * 1.15), power = .62 + .42 * breath * breath + wave * .8, U = { V, M, at: s.at, tap: s.tap, t, T: [0, 0, 0], R: V, lit: [left * cloud * film.room, right * cloud * film.room] };
        const sw = Math.max(160, w >> 2), sh = Math.max(90, h >> 2), maps = f => ['L', 'R_', 'C', 'D', 'N', 'X', 'F', 'Y', 'Z'].forEach((n, i) => gl.uniform1i(f(n), i));
        [T.left, T.right, T.rune, T.lamp, T.him, T.aux].forEach((x, i) => use(i, x)); gl.disable(gl.BLEND);
        use(6, small); if (sw !== w0 || sh !== h0) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w0 = sw, h0 = sh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); }
        use(6, null); gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, small, 0); gl.viewport(0, 0, sw, sh); maps(P.air(U)); quad();
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); use(6, small); maps(P.hall({ ...U, ...colors, film: film.film, lift: film.lift, blend: film.blend, calm: film.calm, power: power * film.hush, lamp: .62 * film.hush * (1 - fail * (.88 + .1 * Math.sin(t * 9))) * (1 + .05 * Math.sin(t * 7.3) + .05 * Math.sin(t * 11.9 + 2)), gaze: gaze * (.9 + .1 * Math.sin(t * 3)) + .5 * fail + film.eyes })); quad();
        // what he gathers: sparks leave the circle, rise, and drift to him
        const list = motes.flatMap(m => {
          m.age += dt * (m.rush ? 1.7 : 1);
          if (m.age > m.life) { const [z, k] = GOLD[Math.random() * 4 | 0], x = rand(-1.9, 1.9); [m.x0, m.y0] = FLOOR(x, clamp(z + k * x * (Math.random() < .5 ? 1 : -1), 4.9, 9)); m.age = dt ? 0 : rand(0, 4); m.life = rand(3.2, 7); m.s = rand(0, TAU); m.r = rand(3, 8); m.rush = 0; }
          const u = m.age / m.life, e = u * u * (3 - 2 * u), sway = Math.sin(m.s + t * 1.3) * 22 * (1 - u), x = m.x0 + (THRONE + Math.sin(m.s) * 30 - m.x0) * e * .92 + sway, y = m.y0 + (760 + Math.cos(m.s * 3) * 44 - m.y0) * (u * .35 + e * .65);
          return [[x - M[0] * 14 * (1 - u), y - M[1] * 8 * (1 - u), m.r * (1.15 - u * .5), 0, ...spark, Math.sin(Math.PI * Math.min(1, u * 1.02)) * (.55 + .45 * Math.sin(t * 5 + m.s * 7)) * .8]];
        });
        for (const g of glints) { const [x, y] = FLOOR(g.x, g.z), k = Math.max(0, Math.sin(t * g.v + g.s)) ** 10, d = (1 / g.z - 1 / 30) / .1939 - .27; if (k > .02 || !dt) list.push([x - M[0] * 66 * d, y - M[1] * 34 * d, 16 + 16 * k, 0, ...spark, dt ? k * .75 : .2]); } // and the lines in the floor glint
        for (const d of dust) { const y = 120 + (d.y + t * d.v) % 780, k = Math.sin((y - 120) / 780 * Math.PI) * (.35 + .65 * Math.max(0, Math.sin(t * .7 + d.s * 5))) * (d.x < 0 ? left : right) * cloud; list.push([THRONE + d.x + Math.sin(t * .22 + d.s) * 34 - M[0] * 20, y - M[1] * 10, d.r, 0, 1, .80, .40, k * .42]); } // gold dust sinks through the light
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); P.light({ V, px }); points(list);
      },
    };
  }

  // ---------- which part of its world a canvas shows ----------
  function look(w, h, op) { // One Piece is 1440 by 760; the hall is larger, and a tall screen sees it from vault to floor
    const a = w / h, small = w < 760 && a > 1, menu = Math.max(0, w / 2 - 660) + 520, mid = w < 760 ? .5 : Math.min(.8, (menu + w) / 2 / w); // he stands in the middle of what the menu leaves free
    if (!op) {
      const [W, H] = HALL, more = 420, vh = Math.min(H - 12, (W - 28 + more) / a, small ? 470 : 900 * Math.max(1, 1 / a)), vw = vh * a; // more: how far past its dark left end a wide screen may see, under the menu
      return [clamp(THRONE - vw * mid, 14 - more, W - 14 - vw), clamp((small ? 700 : 745) - vh / 2, 6, H - 6 - vh), vw, vh];
    }
    let vh = small ? 640 : Math.min(760, 1440 / a); // phones: come closer
    if (a > 2.45) vh *= Math.min(1.56, a / 2.45); // a low banner: step back, so that he still fits
    return [1060 - vh * a * mid, 400 - vh / 2, vh * a, vh];
  }

  // ---------- one world gives way to the other ----------
  // To MCU, Doctor Doom breaks it: its last picture freezes and darkens, his eyes light up in it, cracks run out from him, and it flies apart like glass. His hall is behind it.
  // To One Piece, Nika's sun burns through: the hall glows from behind, a hole with a burning edge eats it from the middle, and embers fly off.
  // From Doctor Doom to Emperor Doom and back (see below), the picture burns like paper: from his chest, then from a few more places.
  const HIT = .75, LAST = 2.1; // seconds: when it breaks, when the last piece is gone
  const LIT = .3, BURNT = 1.9, front = (t, far) => far * 1.5 * clamp((t - LIT) / (BURNT - LIT)) ** 1.7; // seconds: when the hole opens, when all is burnt; how far it has come
  const SPOTS = [[0, 0, 0], [.52, -.40, .16], [-.50, .30, .22], [.34, .50, .30], [-.40, -.52, .34], [-1.15, .10, .30], [-1.0, -.50, .42], [-1.5, .40, .38]], CATCH = .25, ASHES = 3.9; // where paper catches fire: from his chest, in heights of the picture, and how much later; seconds: when it starts, when it is gone
  const reach = (x, y, h) => Math.min(...SPOTS.map(([a, b, late]) => Math.hypot(x - a * h, y - b * h) + late * h)); // how far the fire must come to burn this point; x, y from his chest
  const paperFront = (t, far) => far * clamp((t - CATCH) / (ASHES - .4 - CATCH)) ** 1.35;
  let breaking = false, glass = null;
  function pieces(w, h, x, y) { // triangles in rings round (x, y), small near it, three corners each: [corner x, y, middle x, y, which corner, chance, when it flies]
    const far = Math.max(...[[0, 0], [w, 0], [0, h], [w, h]].map(c => Math.hypot(c[0] - x, c[1] - y))), N = 16, list = [];
    const rings = [.05, .11, .19, .30, .44, .62, .86, 1.3].map((r, i, all) => Array.from({ length: N }, (_, j) => { const a = (j + i * .5 + rand(-.32, .32)) / N * TAU, d = far * (i === all.length - 1 ? r : r * rand(.86, 1.14)); return [x + Math.cos(a) * d, y + Math.sin(a) * d]; }));
    const add = (...t) => { const mx = (t[0][0] + t[1][0] + t[2][0]) / 3, my = (t[0][1] + t[1][1] + t[2][1]) / 3, seed = Math.random(), when = HIT + Math.hypot(mx - x, my - y) / far * .42 + seed * .1; t.forEach((c, i) => list.push([...c, mx, my, i, seed, when, 0])); };
    rings.forEach((ring, i) => ring.forEach((c, j) => { const next = ring[(j + 1) % N]; if (!i) return add([x, y], c, next); const a = rings[i - 1][j], b = rings[i - 1][(j + 1) % N]; add(a, c, b); add(b, c, next); }));
    return list;
  }
  const embers = (far, x, y) => Array.from({ length: 110 }, () => { const a = rand(0, TAU), d = far * rand(.04, 1); return { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: Math.cos(a) * rand(10, 90), vy: Math.sin(a) * rand(10, 60) - rand(50, 170), born: LIT + (BURNT - LIT) * (d / far / 1.5) ** (1 / 1.7) - .05, life: rand(.35, .9), r: rand(3, 9), s: rand(0, TAU) }; });
  const flakes = (w, h, x, y, far) => Array.from({ length: 200 }, () => { const X = rand(Math.max(0, x - h * 1.1), w), Y = rand(h * .05, h), d = reach(X - x, Y - y, h); return { x: X, y: Y, vx: rand(-34, 34), vy: rand(-190, -50), born: CATCH + (ASHES - .4 - CATCH) * (d / far) ** (1 / 1.35), life: rand(.5, 1.5), r: rand(2, 6), s: rand(0, TAU) }; });
  function sheet() { // the canvas that lies over the scene while its last picture goes
    if (!glass || glass.P.gl.isContextLost()) {
      const canvas = Object.assign(document.createElement('canvas'), { className: 'glass' }), P = painter(canvas, true); if (!P) return glass = null;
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
}`, HEAD + `in vec2 at0; in vec3 k; flat in vec3 fly; uniform vec2 S, C; uniform vec3 hue; uniform float T; uniform sampler2D A; out vec4 o;
void main() {
  vec3 e = k / fwidth(k); float far = length(max(C, S - C)), r = length(at0 - C), d = min(e.x, min(e.y, e.z)), front = (T - .28) / ${HIT - .28} * far * 1.05;
  float open = smoothstep(front, front - far * .12, r), tip = open * smoothstep(front - far * .3, front, r), left = 1. - smoothstep(.45, .95, fly.x); // the crack has come this far; its tip burns brightest
  vec3 c = texture(A, at0 / S).rgb * (1. - .5 * smoothstep(0., .45, T)) * mix(.45, 1., fly.y);
  c = mix(c, vec3(dot(c, vec3(.3, .59, .11))) * (hue + .22), .75 * smoothstep(0., .5, fly.x)) + hue * .6 * pow(1. - abs(fly.y - .8), 24.) * step(.001, fly.x);
  c += (mix(hue, vec3(1), .72) * exp(-d * d * .7) + hue * .88 * exp(-d / 5.) * .7) * open * (mix(.06, 1.15, smoothstep(.25, .75, noise(at0 / far * 11.))) + 1.1 * tip) * mix(1., .6, smoothstep(0., .3, fly.x));
  o = vec4(c, 1) * left;
}`), power: P.program(PLACE, HEAD + `in vec2 p, u; uniform vec2 S, C, eye0, eye1; uniform vec3 hue; uniform float zoom; out vec4 o;
float eye(vec2 e, float side) { vec2 d = (p - e) / (zoom * ${HIM}); d = vec2(d.x + d.y * side * .28, d.y - d.x * side * .28); float l = length(d); return exp(-dot(d * vec2(.55, 1.5), d * vec2(.55, 1.5)) * .55) * 3.2 + exp(-l * .2) * .9 + exp(-abs(d.y) * .9 - abs(d.x) * .05) * .6; }
void main() {
  vec2 d = p - C; float far = length(max(C, S - C)), r = length(d), a = atan(d.y, d.x), on = smoothstep(.02, .3, t) * (1. - smoothstep(1.3, 2.1, t)), hit = max(0., t - ${HIT}), burst = step(.0001, hit) * exp(-hit * 3.2), charge = smoothstep(.2, ${HIT}, t) * (1. - step(.0001, hit));
  float rays = .35 + 1.3 * pow(noise(vec2(cos(a), sin(a)) * 5. + 9.) * .6 + noise(vec2(cos(a), sin(a)) * 17. + t * 2.) * .4, 2.), z = (r - hit * far * 1.9) / (far * .05);
  float glow = exp(-r / (far * .16)) * charge * .55 + exp(-r / (far * .42)) * burst * rays * 1.1 + exp(-z * z) * burst * .55;
  o = vec4(hue * glow + mix(hue, vec3(1), .3) * (eye(eye0, 1.) + eye(eye1, -1.)) * on * (.7 + .5 * charge), 0);
}`) };
    }
    return glass;
  }
  function paper({ P, light }) { // made while somebody types the word, and drawn once unseen: the first time takes a moment
    const one = [0, 0, 1, 1], burn = P.program(PLACE, HEAD + `in vec2 p, u; uniform vec2 S, C; uniform float front; uniform sampler2D A; out vec4 o;
float burnt(vec2 p) { // above 0: gone. The fire spreads from each place and eats in uneven tongues
  float d = 1e5; vec2 q = p / S.y; ${SPOTS.map(([x, y, late]) => `d = min(d, length(p - C - vec2(${x}, ${y}) * S.y) + float(${late}) * S.y);`).join(' ')}
  return front - d + ((noise(q * 4.6 + 3.) - .5) * .30 + (noise(q * 13. + 8.) - .5) * .11 + (noise(q * 41.) - .5) * .032 + (noise(q * 120.) - .5) * .010) * S.y * smoothstep(0., S.y * .25, front) - 6.;
}
void main() {
  float k = S.y / 760., e = burnt(p), hole = smoothstep(-.8, .8, e), end = 1. - smoothstep(${ASHES - .45}, ${ASHES}, t), on = smoothstep(${CATCH - .1}, ${CATCH + .2}, t);
  vec2 g = vec2(dFdx(e), -dFdy(e)); g /= max(length(g), .001); float lift = exp(min(e, 0.) / (20. * k)); // the edge curls up toward you
  vec3 c = texture(A, clamp((p - g * lift * 20. * k) / S, .001, .999)).rgb; float gray = dot(c, vec3(.3, .59, .11));
  c = mix(c, (gray * .9 + .05) * vec3(1.12, .86, .56), .38 * smoothstep(0., .5, t)) * (1. + (noise(p * .9) + noise(p * vec2(.12, 1.7)) - 1.) * .16 * on); // it is only a sheet of paper after all
  float scorch = exp(min(e, 0.) / (62. * k)), grain = noise(p / S.y * 60.) * .6 + noise(p / S.y * 190.) * .4, blot = (noise(p / S.y * 17. + 5.) - .5) * .34;
  c = mix(c, (gray * .75 + .30) * vec3(.78, .47, .20), smoothstep(.07, .42, scorch + blot * .6) * .86); // it browns
  c = mix(c, (gray * .4 + .13) * vec3(.62, .27, .09), smoothstep(.34, .60, scorch + blot * .5 + (grain - .5) * .16)); // darker
  c *= 1. - .96 * smoothstep(.58, .74, scorch + blot * .3 + (grain - .5) * .20); // and chars
  c += vec3(.36, .27, .20) * exp(-pow((e + 9. * k) / (3.4 * k), 2.)) * (.25 + .75 * grain) * on; // light on the curl
  float glow = fbm(p / S.y * 26. + vec2(0, -t * .9)), vein = smoothstep(.50, .62, glow) * smoothstep(.55, .95, scorch) * (1. - hole);
  float rim = exp(-abs(e) / (2.1 * k)), crust = smoothstep(.50, .56, noise(p / S.y * 58. + 4.) * .6 + noise(p / S.y * 150.) * .4) * (1. - smoothstep(4. * k, 30. * k, e)) * hole; // ash that has not fallen yet
  float fire = 0.; for (int i = 1; i < 11; i++) { float up = (float(i) - hash(p + fract(t) * 7.) * .8) * 7. * k; vec2 v = p + vec2((noise(vec2(p.x * .03 / k, p.y * .022 / k + t * 5.)) - .5) * up * 1.1, up); float b = burnt(v); fire += exp(-b * b / (80. * k * k)) * (1. - float(i) / 11.) * .74; } // flames: what burns below reaches up here
  fire *= smoothstep(.30, .78, noise(vec2(p.x * .040, p.y * .020 + t * 46. * .11) / k) * .6 + noise(vec2(p.x * .10, p.y * .05 + t * 9.) / k) * .4) * .62;
  vec3 heat = vec3(1, .86, .50) * rim * 1.25 + vec3(1, .30, .05) * (vein * .95 + exp(-abs(e) / (9. * k)) * .55) + vec3(1, .42, .08) * fire + vec3(1, .80, .40) * fire * fire * .75 + vec3(1, .35, .07) * crust * smoothstep(.55, .75, glow) * .8;
  float shade = .62 * exp(-max(e, 0.) / (24. * k)) * hole * on; // the sheet's shadow on what lies behind it
  o = vec4(c * (1. - hole) + (vec3(.030, .024, .022) * crust + heat * on) * mix(1., end, hole), max(1. - hole, max(shade, crust * .96) * end));
}`);
    burn.made().then(() => { P.gl.enable(P.gl.BLEND); burn({ R: one, V: one, T: [0, 0, 0], S: [1, 1], C: [0, 0], front: 0, t: 0 }); P.quad(); light({ V: one, px: 1 }); P.points([[0, 0, 1, 0, 0, 0, 0, 0]]); });
    return burn;
  }
  function power(from, to, toMcu, done, change) { // change: what happens behind the paper; without it one world gives way to the other
    const s = worlds.find(s => s.canvas === from), w = from.clientWidth, h = from.clientHeight; if (s?.state !== 'on' || !w || !h || s.P.gl.isContextLost() || !sheet()) return null;
    if (change) glass.paper ??= paper(glass);
    const { canvas, P } = glass, { gl } = P, V = look(w, h, !toMcu), zoom = w / V[2], px = (x, y) => [(x - V[0]) * zoom, (y - V[1]) * zoom], mid = change ? [THRONE, 735] : toMcu ? HEAD_AT : SUN, C = px(...mid), far = change ? h * .2 + Math.max(...Array.from({ length: 99 }, (_, i) => reach(w * (i % 11) / 10 - C[0], h * (i / 11 | 0) / 8 - C[1], h))) : Math.hypot(Math.max(C[0], w - C[0]), Math.max(C[1], h - C[1])), list = change ? flakes(w, h, ...C, far) : toMcu ? pieces(w, h, ...C) : embers(far, ...C), start = performance.now();
    draw(start); const shot = P.texture(from); // drawn just now, so that it can still be read
    if (change) change(); else from.style.display = 'none';
    breaking = true; to.after(canvas);
    const d = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(2.3e6 / (w * h))); canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); gl.viewport(0, 0, canvas.width, canvas.height);
    let next = 0, struck = false;
    const step = now => {
      const T = Math.max(0, now - start) / 1000, U = { S: [w, h], C, T, t: T };
      if (T > (change ? ASHES : toMcu ? LAST : BURNT)) return done();
      if (T > (change ? 1.2 : toMcu ? HIT : LIT + .3) && !struck) { struck = true; const b = to.getBoundingClientRect(); tapped = { x: b.left + C[0], y: b.top + C[1], r: 0 }; for (const s of worlds) if (s.canvas === to && s.state === 'on') s.world.tap(...mid); } // his circle answers, or the clouds light up
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const all = [0, 0, w, h], flat = { R: all, V: all, T: [0, 0, 0] }; P.use(0, shot);
      if (toMcu && !change) {
        const hue = root.classList.contains('emperor') ? [1, .68, .22] : [.10, .95, .36];
        glass.shard({ ...U, hue }); P.points(list, gl.TRIANGLES);
        gl.blendFunc(gl.ONE, gl.ONE); glass.power({ ...U, ...flat, zoom, hue, eye0: px(...EYES[0]), eye1: px(...EYES[1]) }); P.quad();
      } else {
        if (change) glass.paper({ ...U, ...flat, front: paperFront(T, far) }); else glass.burn({ ...U, ...flat, front: front(T, far) });
        P.quad();
        const k = Math.max(.6, far / 600); gl.blendFunc(gl.ONE, gl.ONE); glass.light({ V: all, px: canvas.width / w });
        P.points(list.flatMap(b => { const g = T - b.born, u = g / b.life; return u < 0 || u > 1 ? [] : [[b.x + (b.vx * g + Math.sin(b.s + g * 7) * 9) * k, b.y + b.vy * g * k, b.r * k * (1 - u * .6) * 2, 0, 1, .55, .16, (1 - u) * (.75 + .25 * Math.sin(b.s + g * 30))]]; }));
      }
      next = requestAnimationFrame(step);
    };
    step(start);
    return () => { cancelAnimationFrame(next); canvas.remove(); gl.deleteTexture(shot); breaking = false; };
  }
  morph.power = power;

  // ---------- a boss fight ----------
  // app.js asks the questions; this is what is seen of the fight. A blow is light that flies from the answer to him, or from him to the answer: where it lands sparks burst, and what it hits shakes.
  const onStage = s => s.canvas.clientWidth && ['hHero', 'bHero'].includes(s.canvas.parentElement.id), foe = () => worlds.find(s => s.state === 'on' && onStage(s));
  const stays = s => { const here = s.canvas.parentElement; return () => s.canvas.clientWidth && s.canvas.parentElement === here; }; // nobody left the page meanwhile
  const FLIGHT = .24, HEART = s => s.op ? [1060, 330] : [THRONE, 742], GLOW = s => s.op ? s.joy ? [.62, .66, 1] : [1, .60, .20] : s.crown ? [1, .72, .28] : [.34, 1, .42];
  function shoot(s, from, to, color, power, hits) {
    (s.blows ??= []).push({ t: 0, from, to, color, power, hits, bend: rand(-.22, .22), bits: Array.from({ length: 36 }, (_, i) => ({ late: i / 36 * .45, x: rand(-1, 1), y: rand(-1, 1) })), sparks: Array.from({ length: 40 + 60 * power | 0 }, () => { const a = rand(0, TAU), v = rand(60, 460) * (.6 + power * .5); return { x: Math.cos(a) * v, y: Math.sin(a) * v - 90, r: rand(3, 9), life: rand(.35, 1) }; }) });
  }
  function strikes(s, dt, V, px) { // draws the blows that are under way
    const list = [], small = V[3] / 760, { gl } = s.P;
    for (const b of s.blows) {
      b.t += dt; const [x0, y0] = b.from, dx = b.to[0] - x0, dy = b.to[1] - y0, u = b.t / FLIGHT;
      for (const { late, x, y } of b.bits) { const e = u - late; if (e < 0 || e > 1) continue; const k = 1 - late * 1.7, side = Math.sin(Math.PI * e) * b.bend; list.push([x0 + dx * e - dy * side + x * 13 * small, y0 + dy * e + dx * side + y * 13 * small, (30 + 34 * b.power) * k * small, 0, ...b.color, .85 * k]); }
      if (u < 1) continue;
      if (!b.landed) { b.landed = true; if (b.hits) { s.world.tap(...b.to, 14); s.hurt = 1; if (s.op) { s.hop ??= { y: 0, v: 0, q: 0, w: 0 }; s.hop.w = -5 * b.power; } } }
      const g = b.t - FLIGHT; if (g < .2) list.push([...b.to, (260 + 240 * b.power) * small, 0, ...b.color, .8 * (1 - g / .2)]);
      for (const p of b.sparks) if (g < p.life) list.push([b.to[0] + p.x * g * small, b.to[1] + (p.y * g + 330 * g * g) * small, p.r * (1 - g / p.life * .6) * 2 * small, 0, ...b.color, 1 - g / p.life]);
    }
    s.blows = s.blows.filter(b => b.t < FLIGHT + 1.05); s.hurt = Math.max(0, (s.hurt || 0) - dt * 2.6);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); (s.P.light ??= s.P.program(SPOT, LIGHT))({ V, px }); s.P.points(list);
  }
  const anger = (s, dt) => { const rage = s.rage || 0, hurt = s.hurt || 0; if (s.op || rage + hurt < .01) return; s.rage = Math.max(0, rage - dt * 1.7); return { film: 0, lift: 0, blend: 1, calm: 0, hush: 1, room: 1 + .55 * hurt, eyes: 5 * rage + 1.6 * hurt }; }; // Doom's eyes burn when he strikes, and the hall flares when he is hit
  const jolt = s => (s.blows || []).reduce((a, { t, power, hits }) => { const g = t - FLIGHT; return g > 0 && g < .6 ? a + (hits ? 8 : 12) * power * Math.exp(-g * 8) * Math.sin(g * 75) : a; }, 0);
  const place = (s, x, y) => { const b = s.canvas.getBoundingClientRect(), V = s.V; return [V[0] + (x - b.left) / b.width * V[2], V[1] + (y - b.top) / b.height * V[3]]; }; // from the page into his world
  morph.boss = {
    calm() { // before the fight: he is himself, and what he will turn into is made ready
      const s = foe(); if (!s) return; morph.stop(); s.hop = null;
      if (s.op) { if (s.joy) { s.joy = null; root.classList.remove('joyboy'); music.stop(); } } else { s.crown = null; root.classList.remove('emperor'); music.stop(); }
      s.P.light ??= s.P.program(SPOT, LIGHT); wake(); if (still()) return;
      sound.ready(); music.ready(s.op ? 'op' : 'mcu'); if (s.op) awaken(s); else { emperor(s); reel(s); }
    },
    hit([x, y], power) { // a right answer flies at him; returns where on the page he is
      const s = foe(); if (!s?.V) return null; const to = HEART(s), b = s.canvas.getBoundingClientRect(), V = s.V; if (!still()) shoot(s, place(s, x, y), to, [1, .95, .82], power, true);
      return [b.left + (to[0] - V[0]) / V[2] * b.width, b.top + (to[1] - V[1]) / V[3] * b.height];
    },
    strike([x, y]) { const s = foe(); if (s?.V && !still()) { s.rage = 1; shoot(s, HEART(s), place(s, x, y), GLOW(s), 1.1, false); } },
    async change(seen) { // he turns into the other one; seen: called once he has
      const s = foe(), pause = (ms = 60) => new Promise(ok => setTimeout(ok, ms)); if (!still()) { sound.ready(); await pause(180); } if (s) await (s.op ? liberate(s) : crown(s));
      while (breaking && (!s.show || root.classList.contains('crowning'))) await pause(); seen(); while (breaking) await pause();
    },
    fall() { // beaten: blow after blow lands on him
      const s = foe(); if (!s?.V || still()) return; const [x, y] = HEART(s);
      [0, 350, 620].forEach((late, i) => setTimeout(() => { if (onStage(s)) shoot(s, [x + rand(-420, 420), y + (i & 1 ? 260 : -260)], [x + (i - 1) * 34, y - 40 * i], i & 1 ? GLOW(s) : [1, .95, .82], 1.5 + .4 * i, true); }, late));
    },
  };

  // ---------- words typed on a home page ----------
  const atHome = s => s.canvas.clientWidth && s.canvas.parentElement.id === 'hHero', TITLE = 'emperor', JOYBOY = 'joyboy'; let typed = '';
  addEventListener('keydown', e => {
    const s = worlds.find(s => s.state === 'on' && atHome(s)), key = /^[a-z]$/i.test(e.key) ? e.key : /^Key[A-Z]$/.test(e.code) ? e.code[3] : ''; // by its place on the keyboard where that types Thai
    if (!key || e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.target.closest?.('input, textarea, select, dialog')) return;
    if (!s) { typed = ''; return; }
    typed = (typed + key.toLowerCase()).slice(-9);
    if (s.op) { if (typed.endsWith('joy')) { awaken(s); music.ready('op'); if (!still()) sound.ready(); } if (typed.endsWith(JOYBOY)) { typed = ''; liberate(s); } return; }
    if (typed.endsWith('emp') && !still()) { sound.ready(); if (!s.crown) { emperor(s); reel(s); music.ready('mcu'); } else if (sheet()) glass.paper ??= paper(glass); } // made ready while the rest is typed
    if (typed.endsWith(TITLE)) { typed = ''; crown(s); }
  });

  // ---------- Gear 5 ----------
  // On One Piece's home page, typing "joyboy" wakes Nika: drums beat, his black shell cracks, he is squeezed flat and springs up all white, and from his heart a wave turns the sun into a moon. He runs once across the whole picture and in again on the other side, a drum beat for every landing; then he laughs, and every HA blows the picture up like a balloon until it snaps. From then on the page wears his colors (.joyboy in style.css) until the word is typed again or the site is loaded anew. All of it is drawn live and is as long as its score.
  const awaken = s => s.waking ??= pictures('joyboy', s.canvas.dataset.joyboy).then(art => s.own.ready(art)).then(() => true).catch(e => { s.waking = null; console.warn('No Gear 5 today:', e.message); });
  const POP = 2.72, GALLOP = .52, HOPS = [1, 2, 3, 4].map(i => [POP + GALLOP * i, POP + GALLOP * (i + 1)]), LAND = POP + GALLOP * 5, LAUGH = 2.36, HAS = [8.01, 8.27, 8.46, 8.65, 8.87].map(t => t - LAUGH), SNAP = 7.3, OVER = 8.9, SLEEP = 1.5; // seconds: he springs up; his leaps, from and to, on the beat of the song; his laughs, measured in the clip (sound.js), which runs LAUGH ahead; the balloon snaps; all is over. The way back is short
  const BEATS = [[.38, 1], [.555, .4], [.77, .85], [1.93, 1.1], [2.105, .45], [2.32, .95], [POP, 1.7], ...HOPS.flatMap(([a], i) => [[a, i ? 1 : .8], [a + GALLOP / 2, .5], [a + GALLOP * .75, .6]]), [LAND, 1.4], ...HAS.map((t, i) => [t, .9 + .12 * i]), [SNAP, 1.8], [SNAP + .56, 1], [SNAP + 1.08, 1]]; // as in the song: its first seconds are a heart, DOOM (and a thud) doom, a rest; then it gallops, dum da-da dum. After the snap it drums by itself
  const drums = BEATS.filter(([t]) => t <= SNAP).map(([t, v]) => ['drum', t, Math.min(1, .35 + .6 * v), v < .7 ? 1.25 : 1]);
  const SCORE = [...drums, ['stretch', POP - .42, .55, .40], ['boing', POP, 1.5, 98, 1.1], ['shine', POP + .02, .6], ...HOPS.flatMap(([a, b], i) => [['whoosh', a, .5, b - a - .05], ['boing', b, .9, 120 + i * 16, .42]]), ['punch', LAND, .3],
    ...HAS.flatMap((t, i) => [['ha', t, .8 + .2 * i], ['stretch', t + .03, .5 + .1 * i, .27]]), ['stretch', SNAP - .42, 1.1, .4], ['punch', SNAP, .7], ['boing', SNAP + .03, 1.6, 64, 1.4], ['shine', SNAP + .05, .5, 2], ['laugh', 7.9, .8, 5]];
  const REST_SCORE = [['stretch', 0, .5, .3], ['boing', .32, 1.3, 62, .9], ['drum', .34, .9], ['drum', .73, .7]];
  function run(t, V) { // where he is while he runs, how squeezed, and what is under his feet
    const [, y, w] = JOY, home = JOY[0] + w / 2, at = f => V[0] + V[2] * f - home, stops = [0, at(.42), at(.12), at(.9), 0], i = HOPS.findIndex(([, b]) => t < b), low = ramp(HOPS[0][0] - .2, HOPS[0][0], t), hit = HOPS.findLast(([, b]) => b <= t)?.[1], g = t - hit, k = hit ? .36 * Math.exp(-8 * g) * Math.cos(16 * g) : 0;
    if (t < HOPS[0][0]) return { dx: 0, dy: 0, sx: 1 + .18 * low, sy: 1 - .24 * low, lean: 0, bend: 0, foot: [home, 30 * low] };
    let dx = 0, u = 0; if (i >= 0) { const [a, b] = HOPS[i]; u = (t - a) / (b - a); if (i === 2) { const out = stops[2] - at(-.21), d = u * (out + at(1.21) - stops[3]); dx = d < out ? stops[2] - d : at(1.21) - d + out; } else dx = stops[i] + (stops[i + 1] - stops[i]) * u; } // the third leap goes out on the left and comes in on the right
    const up = Math.sin(Math.PI * u), last = hit ? home + stops[HOPS.findIndex(([, b]) => b === hit) + 1] : home;
    return { dx, dy: -85 * up, sx: 1 - .08 * up + .8 * k, sy: 1 + .13 * up - k, lean: i < 0 ? 0 : -.10 * Math.cos(Math.PI * u), bend: 1.7 * Math.sin(TAU * u), foot: [last, hit ? 62 * Math.exp(-5 * g) * Math.cos(9 * g) : 30 * Math.exp(-9 * (t - HOPS[0][0]))] };
  }
  async function liberate(s) {
    const up = !s.joy, here = stays(s); if (!await awaken(s) || !here() || breaking) return;
    const shake = n => { for (const e of document.querySelectorAll('.nav, main')) e.animate([0, 1, -.8, .55, -.3, 0].map(k => ({ transform: `translateY(${k * n}px)` })), 340); }; // the page itself trembles with him
    const done = () => { if (up) music.play(1); else music.stop(); s.joy = up ? AWAKE : null; root.classList.remove('crowning'); root.classList.toggle('joyboy', up); };
    if (still()) { done(); return wake(); }
    const clock = sound.play(up ? SCORE : REST_SCORE), end = up ? OVER : SLEEP, chest = [1060, 330], mouth = [1108, 212]; let seen = false, laughs = 0, leaps = 0;
    breaking = true; const now = () => clock?.() ?? s.show?.t ?? 0; if (up) { root.classList.add('crowning'); music.cue(0, () => now() + LAUGH); }
    s.show = { t: 0, joy: s.joy || ASLEEP,
      step(dt) {
        const heard = clock?.(), t = this.t = Math.max(this.t, heard == null || Math.abs(heard - this.t) > .5 ? this.t + dt : this.t + dt + (heard - this.t - dt) * .2); // in time with the drums
        if (t > end) return morph.stop();
        if (!up) { const g = t - .32, down = ramp(0, .3, t), k = g < 0 ? 0 : Math.exp(-5 * g) * Math.cos(15 * g); if (g > 0 && !seen) { seen = true; root.classList.add('swap'); root.classList.remove('joyboy'); } this.joy = { ...ASLEEP, joy: g < 0 ? 1 : 0, wake: 1700 * (1 - ramp(.12, 1, t)), bump: 1.4 * spring(g), sx: g < 0 ? 1 + .5 * down : 1 + .5 * k, sy: g < 0 ? 1 - .86 * down : 1 - .86 * k, white: g < 0 ? 0 : Math.exp(-9 * g) }; return; }
        const beat = BEATS.reduce((a, [at, v]) => a + v * spring(t - at), 0), g = t - POP, flat = ramp(POP - .42, POP - .04, t), k = Math.exp(-4.4 * g), after = t - SNAP, V = this.V, ha = HAS.reduce((a, at) => a + (t > at ? Math.exp(-6 * (t - at)) : 0), 0), R = g > .3 && V ? run(t, V) : { dx: 0, dy: 0, sx: 1, sy: 1, lean: 0, bend: 0, foot: [0, 0] };
        if (after > 0 && !seen) { seen = true; root.classList.add('swap'); done(); shake(16); s.world.tap(...chest, 60); }
        if (g > 0 && !this.burst) { this.burst = true; s.world.tap(...chest, 70); music.play(0); music.cue(1, () => now() - SNAP + 53); } // the song's 0:53 falls on the snap
        while (HOPS[leaps]?.[1] < t) { leaps++; s.world.tap(R.foot[0], 676, 26); shake(leaps === 4 ? 7 : 3); } while (HAS[laughs] < t) shake(5 + 2.4 * laughs++);
        this.joy = { ...ASLEEP, ...R, joy: g < 0 ? 0 : 1, wake: g < 0 ? 0 : g * (900 + 900 * g), hush: g < 0 ? 1 - .5 * ramp(0, .6, t) : 1, bump: beat,
          crack: g < 0 ? ramp(.3, 2.2, t) : 0, white: g < 0 ? flat : Math.exp(-7 * g),
          sx: g < 0 ? 1 + .20 * beat + .62 * flat : R.sx + .62 * k * Math.cos(15 * g) + .02 * ha * Math.sin(t * 42), sy: g < 0 ? 1 - .20 * beat - .85 * flat : R.sy - .85 * k * Math.cos(15 * g) + .05 * ha * Math.sin(t * 42 + 1),
          lean: R.lean - .05 * Math.min(1, ha), puff: .42 * Math.min(1.2, ha), ha: [],
          swell: after < 0 ? HAS.reduce((a, at) => a + .116 * (ramp(at, at + .16, t) + .5 * spring(t - at)), 0) + .24 * ramp(SNAP - .42, SNAP, t) : -.42 * Math.exp(-4.2 * after) * Math.cos(19 * after), shiver: after < 0 ? 0 : Math.exp(-3.6 * after) };
        const bolt = at => t < at ? 0 : Math.exp(-(t - at) * 5) * (.7 + .3 * Math.sin(t * 90)), flash = Math.max(g > 0 ? .8 * Math.exp(-8 * g) : 0, after > 0 ? .95 * Math.exp(-6 * after) : 0);
        if (g > -.05) this.joy.fx = { C: t > LAND + .1 ? mouth : chest, lines: .6 * Math.exp(-6 * Math.max(0, g)) + (after < 0 ? .75 * Math.min(1, ha) : 0), bolt: [bolt(HOPS[0][1]), bolt(HOPS[2][1])], flash };
        if (V && after < 0) this.joy.ha = HAS.map((at, i) => { const g = t - at, u = ramp(0, .24, g), [x, y, w, turn] = [[.35, .20, .22, -.12], [.12, .33, .23, .13], [.10, .70, .25, -.14], [.42, .69, .26, .09], [.29, .50, .60, -.07]][i], sway = Math.sin(t * 31 + i * 2) * .012; return { on: g > 0, last: i === HAS.length - 1, x: mouth[0] + (V[0] + V[2] * x - mouth[0]) * u, y: mouth[1] + (V[1] + V[3] * y - mouth[1]) * u, w: Math.min(V[2], V[3] * 1.9) * w * u * (1 + .55 * spring(g - .12)), turn: turn + sway }; }).filter(h => h.on); // out of his mouth, each larger
      },
      look(V) { // the camera holds its breath, is thrown back, is drawn in, is hit
        const t = this.t; if (!up) return V; const z = 1 + .13 * ramp(0, POP - .1, t) * (1 - ramp(POP, POP + .12, t)) - .13 * ramp(3.1, 3.5, t) * (1 - ramp(LAND, LAND + .35, t)) - .035 * Math.max(0, spring(t - POP)), w = V[2] / z, h = V[3] / z, jolt = BEATS.reduce((a, [at, v]) => { const g = t - at; return g > 0 && g < .6 ? a + v * v * 4 * Math.exp(-g * 9) * Math.sin(g * 70) : a; }, 0);
        return this.V = [V[0] + (V[2] - w) * clamp((chest[0] - V[0]) / V[2]) + jolt * .4, V[1] + (V[3] - h) * .45 + jolt, w, h];
      },
    };
    const skip = e => { if (e.type === 'pointerdown' || e.key === 'Escape') morph.stop(); }; addEventListener('pointerdown', skip); addEventListener('keydown', skip);
    morph.hold(() => { breaking = false; if (s.show.t < end) sound.stop(); s.show = null; done(); root.classList.remove('swap'); removeEventListener('pointerdown', skip); removeEventListener('keydown', skip); });
  }
  // A click on him: he is squashed, and springs up; clicked in the air he flies higher. y, v: how high and how fast; q, w: how stretched and how fast that changes
  const FALL = 2400, LEAP = 620, touched = (s, x, y) => s.joy && !s.show && Math.hypot((x - 1060) / 260, (y + (s.hop?.y || 0) - 400) / 310) < 1;
  const follow = (s, [x, y, w, h]) => [x, y - (s.hop ? Math.min(Math.max(0, y - 12), .75 * (s.hop.y + 560 * Math.max(0, s.hop.q))) : 0), w, h]; // the camera goes up with him, or his face would leave the picture
  function poke(s) {
    const h = s.hop ??= { y: 0, v: 0, q: 0, w: 0 }, up = h.y > 0, k = music.level / 50; h.w = -7; if (up) h.v = LEAP; else h.ready = true;
    const lands = up ? (LEAP + Math.sqrt(LEAP * LEAP + 2 * FALL * h.y)) / FALL : .19 + 2 * LEAP / FALL;
    sound.play([['boing', 0, 1.1 * k, up ? 150 : 110, .6], ['whoosh', up ? 0 : .17, .3 * k, .25], ['drum', lands, .6 * k], ['boing', lands, .6 * k, 84, .5]]);
  }
  function bounce(s, dt) {
    const h = s.hop; if (!h) return s.joy;
    h.w -= (300 * h.q + 9 * h.w) * dt; h.q += h.w * dt; if (h.ready && h.q > 0) { h.ready = false; h.v = LEAP; }
    h.v -= FALL * dt; h.y += h.v * dt;
    if (h.y <= 0) { h.y = 0; if (h.v < -200) { h.w += h.v * .013; h.v *= -.35; s.world.tap(1060, 676, 20); } else h.v = 0; }
    if (!h.y && !h.ready && Math.abs(h.q) + Math.abs(h.w) / 17 < .003) s.hop = null;
    return { ...(s.joy || ASLEEP), dy: -h.y, sx: 1 - .7 * h.q, sy: 1 + h.q };
  }

  // ---------- the emperor ----------
  // On MCU's home page, typing his title crowns Doctor Doom: God Emperor Doom, in the same hall, all marble and gold (see the coronation); where the film cannot play, Doom's picture burns away instead, as it does when the emperor leaves. The page takes his colors too (.emperor in style.css). He stays, on all of MCU's pages, until his title is typed again on the home page or the site is loaded anew.
  const emperor = s => s.emperor ??= pictures('emperor', s.canvas.dataset.emperor).then(async art => {
    for (const k in art) { await new Promise(requestAnimationFrame); art[k] = s.P.texture(art[k]); } // one a frame, so that nothing stutters
    const world = doom(s.P, art, true);
    s.crown = world; draw(performance.now()); s.crown = null; draw(performance.now()); // he too is drawn once unseen
    return world;
  }).catch(e => { s.emperor = null; console.warn('No emperor today:', e.message); });
  async function crown(s) {
    const here = stays(s), up = !s.crown, [next, film] = up ? await Promise.all([emperor(s), still() ? null : reel(s)]) : [null], change = () => { s.crown = next; root.classList.toggle('emperor', up); if (!up) music.stop(); }, song = late => up && setTimeout(() => { if (s.crown === next && here()) { music.ready('mcu'); music.play(0); } }, late); // his song, once the choir is done if (up && !next || !here() || breaking) return;
    if (film && !still() && await film.video.play().then(() => true, () => false)) return here() && !breaking ? coronation(s, film, next, song) : film.video.pause();
    const stop = still() ? null : power(s.canvas, s.canvas, true, () => morph.stop(), change);
    if (stop) { hear([['fire', 0, .5, ASHES - .4], ...(up ? [['choir', 1.5, .3, 2.6, 73.4, 146.8, 220, 293.7, 370, 440], ['bell', 1.5, .14, 293.7, 4]] : [])]); root.classList.add('swap'); const lit = performance.now(); morph.hold(() => { stop(); const early = performance.now() - lit < ASHES * 900; if (early) sound.stop(); song(early ? 0 : 900); root.classList.remove('swap'); }); } else { change(); wake(); song(0); } // swap: the colors blend meanwhile
  }

  // ---------- the coronation ----------
  // A film of six seconds (art/backdrop/blender/film.py) shows the hall itself changing: white liquid erupts under his throne, floods the floor and climbs the walls until it has washed the green away, the new throne thrusts up out of it, and it sets as marble. The white climbs him too, his eyes last; he is a statue, still for a moment; golden cracks jump across it, faster and faster, it bursts, and the emperor sits inside, his cape thrown open by the blast. It takes the place of the stone in the hall's own shader. Mist, light, sparks and the camera are live.
  const SHOW = 6.25, SWAP = 1.9, CRACKS = [3.55, 3.76, 3.94, 4.09, 4.21, 4.31, 4.39, 4.46], CROWNED = 4.55; // seconds: the film's length; when the air of his hall changes; when the marble around him cracks (TICKS in film.py); when it bursts, and the page turns gold
  const HITS = [[.94, 0, 860, 130, 620, 9], [2.04, -70, 730, 26, 260, 4], [2.18, 70, 730, 26, 260, 4], [2.32, -108, 755, 18, 220, 2], [2.44, 108, 755, 18, 220, 2], [2.17, 0, 690, 22, 200, 2], [2.87, 0, 560, 46, 330, 5], ...CRACKS.map((t, i) => [t, (i % 3 - 1) * 18, 735 - i % 4 * 14, 6 + 3 * i, 170, .8 + .3 * i]), [CROWNED, 0, 715, 230, 820, 11]]; // what lands, and where from him: when, x, y, how many sparks, how fast, how it shakes the hall
  // What is heard: the green dies, the white breaks out, runs and sets, each part of the throne lands; silence; the cracks, the burst, and a choir that lifts D minor to D major as he sits there. The film itself sets off each sound at its moment, so they stay together however slowly it plays.
  const HEARD = [['rumble', 0, .5, .92], ['punch', .92, .62], ['drum', .92, .55, .8], ['flood', .93, .55, 1.95], ...HITS.slice(1, 6).map(([t, , , , , k]) => ['slab', t, .12 * k, 78]), ['harden', 2.35, .45, .5], ['slab', 2.87, .8, 50], ['drum', 2.87, .5, .72],
    ...CRACKS.map((t, i) => ['crack', t, .75 + .04 * i]), ['rumble', 3.94, .5, CROWNED - 3.95], ['punch', CROWNED, .62], ['drum', CROWNED, .55, .75], ['shatter', CROWNED, .42], ['choir', CROWNED + .03, .30, .8, 58.3, 116.5, 174.6, 233.1, 293.7, 349.2, 466.2], ['whoosh', CROWNED + .32, .3, .3], ['drum', CROWNED + .82, .7, .8], ['choir', CROWNED + .82, .36, 2.9, 73.4, 146.8, 220, 293.7, 370, 440, 587.3], ['bell', CROWNED + .82, .16, 293.7, 5], ['bell', CROWNED + 1.42, .11, 440, 4], ['shine', CROWNED + .84, .16]].sort((a, b) => a[1] - b[1]);
  const hear = (score, now) => { // as loud as the page is set; now: where the film is, to join what is playing; without it a new sound begins, .06 s after it is asked for
    const k = 1.2 * Math.min(1, music.level / 50), notes = score.map(([n, at, v, ...how]) => [n, Math.max(.01, at - (now ?? .06)), v * k, ...how]); return now === undefined ? sound.play(notes) : sound.add(notes);
  };
  const reel = s => s.reel ??= (async () => {
    if (!ART.film) await fetched(s.canvas.dataset.film);
    const video = Object.assign(document.createElement('video'), { muted: true, playsInline: true, preload: 'auto' }), when = new Image(); when.src = ART.film.when;
    await Promise.all([when.decode(), new Promise((ok, no) => { video.oncanplaythrough = ok; video.onerror = () => no(Error('this browser cannot play it')); setTimeout(no, 20000, Error('too slow')); fetch('data:video/webm;base64,' + ART.film.video).then(r => r.blob()).then(b => { video.src = URL.createObjectURL(b); }, no); })]);
    const c = Object.assign(document.createElement('canvas'), { width: 174, height: 131 }).getContext('2d', { willReadFrequently: true }); c.drawImage(when, 0, 0, 174, 131); const d = c.getImageData(0, 0, 174, 131).data;
    const film = { video, born: (x, y) => .8 + 5.2 * d[4 * (174 * clamp(y / 10 | 0, 0, 130) + clamp(x / 10 | 0, 0, 173))] / 255, over: s.P.program(PLACE, HEAD + `in vec2 p, u; uniform vec4 V; uniform float now, flash; out vec4 o;
void main() { // the light that breaks out under the throne, white, and out of him, gold
  vec2 d = p - vec2(${THRONE}, 700); float l = length(d), rays = .4 + 1.2 * pow(noise(d / max(l, 1.) * 7. + t * .8) * .6 + noise(d / max(l, 1.) * 23.) * .4, 2.); // by direction, not by angle: an angle has a seam
  o = vec4(mix(vec3(.90, 1, .93), vec3(1, .84, .52), smoothstep(2.95, 3.15, now)) * flash * (exp(-l / 90.) * 1.2 + exp(-l / 420.) * rays), 0);
}`) };
    s.P.use(7, null); film.x = [s.P.texture(video), s.P.texture(video)]; await film.over.made(); return film; // the first frame, so that nothing has to be made when it starts
  })().catch(e => { s.reel = null; console.warn('No coronation today, he burns instead:', e.message); return null; });
  function coronation(s, film, next, song) {
    const sparks = Array.from({ length: 460 }, () => { const x = rand(420, 1740), y = rand(60, 1290); return { x, y, vx: rand(-30, 30), vy: rand(-240, -60), born: film.born(x, y) + rand(0, .3), life: rand(.7, 2.1), r: rand(2, 6), s: rand(0, TAU), g: 0 }; });
    for (const [t, x, y, n, v] of HITS) for (let i = 0; i < n; i++) { const a = rand(0, TAU), q = v * rand(.25, 1); sparks.push({ x: THRONE + x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - v * .35, born: t, life: rand(.4, t === CROWNED ? 1.8 : 1), r: rand(2, 5.5), s: a, g: 420 }); }
    const crowned = () => { root.classList.remove('crowning'); root.classList.add('emperor'); };
    let [y, z] = film.x, at1 = -1, at0 = -1, fresh = 0; // the film's two latest pictures and their moments
    const { video } = film, keep = time => { if (time === at1 || video.readyState < 2) return; [y, z] = [z, y]; at0 = at1; at1 = time; s.P.use(7, null); s.P.texture(video, false, y); };
    const next1 = (_, { mediaTime }) => { keep(mediaTime); if (s.show) fresh = video.requestVideoFrameCallback(next1); }; if (video.requestVideoFrameCallback) fresh = video.requestVideoFrameCallback(next1);
    let left = HEARD; sound.play([]); const begun = performance.now(); s.show = { t: 0,
      step(dt) { // the film's own clock, smoothed
        if (performance.now() - begun > 12e3) return morph.stop(); // this computer cannot keep up with a film of 6 seconds: on to the end
        const v = Math.max(0, video.currentTime - .03); let t = this.t + dt; if (!video.ended && t < SHOW - .1) t = Math.abs(t - v) > .12 ? v : t + (v - t) * .06; this.t = t = Math.max(this.t, t);
        if (!fresh) keep(video.currentTime);
        const due = left.filter(([, at]) => at < t + .12); if (due.length && hear(due.filter(([, at]) => at > t - .3), t)) left = left.slice(due.length); // what is long past is left out
        s.P.use(7, y); s.P.use(8, z);
        if (t > CROWNED && root.classList.contains('crowning')) { root.classList.add('swap'); crowned(); }
        if (t > SHOW + .9) return morph.stop();
        const hush = 1 - .4 * ramp(.05, .8, t), fin = ramp(CROWNED - .07, CROWNED, t) * Math.exp(-Math.max(0, t - CROWNED) * 6), calm = ramp(2.7, 3.4, t) * (1 - .4 * ramp(CROWNED - .04, CROWNED + .03, t) - .6 * ramp(CROWNED + .3, SHOW - .3, t));
        this.film = { calm, blend: at1 > at0 ? clamp((t - at0) / (at1 - at0)) : 1, film: ramp(0, .35, t) * (1 - ramp(SHOW, SHOW + .8, t)), lift: ramp(.9, 1.6, t) * (1 - ramp(SHOW - .9, SHOW, t)), hush: t < SWAP ? hush : ramp(SHOW - .3, SHOW, t), room: (t < SWAP ? hush : .6 + .4 * ramp(SWAP, 2.9, t) + .35 * fin) * (1 - .6 * calm), eyes: 5 * ramp(.3, .75, t) * (1 - ramp(1, 1.9, t)) + 4 * Math.exp(-Math.abs(t - CROWNED - .15) * 3.5) };
        this.flash = .5 * ramp(.86, .92, t) * Math.exp(-Math.max(0, t - .92) * 5) + .42 * fin + .05 * CRACKS.reduce((a, c) => a + ramp(c, c + .05, t), 0) / CRACKS.length * (t < CROWNED ? 1 : 0);
      },
      look(V) { // the camera: nearer, thrown back by the white, close when he changes, back when it is done; what lands shakes it
        const t = this.t, back = 1 - ramp(CROWNED + .75, SHOW + .6, t), near = ramp(1.7, 3.5, t) * back, z = 1 + (.12 * ramp(0, .9, t) - .12 * ramp(.92, 1.7, t) + .30 * ramp(1.75, 3, t) + .22 * ramp(3, 4.5, t) - .10 * ramp(CROWNED, CROWNED + .12, t)) * back, w = V[2] / z, h = V[3] / z, mid = (THRONE - V[0]) / V[2], jolt = HITS.reduce((a, [at, , , , , k]) => { const g = t - at; return g > 0 && g < .7 ? a + k * Math.exp(-g * 8) * Math.sin(g * 75) : a; }, 0);
        const e = ramp(0, 2, t) * back; return [clamp(THRONE - w * (mid + (.60 - mid) * e), V[0], HALL[0] - 14 - w), clamp(V[1] + V[3] / 2 - 92 * near - h / 2 + jolt, 0, HALL[1] - h), w, h];
      },
      over({ t: clock, V, px }) {
        const { gl } = s.P, t = this.t; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); film.over({ R: V, V, T: [0, 0, 0], t: clock, now: t, flash: this.flash }); s.P.quad(); s.P.light({ V, px });
        s.P.points(sparks.flatMap(b => { const g = t - b.born, u = g / b.life; return u < 0 || u > 1 ? [] : [[b.x + b.vx * g * (1 - u * .35) + (b.g ? 0 : Math.sin(b.s + g * 6) * 9), b.y + b.vy * g + b.g * g * g / 2, b.r * (1 - u * .6) * 2, 0, ...(b.born > 3 ? [1, .58, .18] : b.g ? [.92, 1, .94] : [.16, 1, .34]), (1 - u) * (.75 + .25 * Math.sin(b.s + g * 30))]]; }));
      },
    };
    breaking = true; s.crown = next; root.classList.add('crowning');
    const skip = e => { if (e.type === 'pointerdown' || e.key === 'Escape') morph.stop(); }; addEventListener('pointerdown', skip); addEventListener('keydown', skip); // whoever has seen enough
    morph.hold(() => { breaking = false; const early = s.show.t < SHOW; if (early) sound.stop(); song(early ? 0 : 1500); s.show = null; video.pause(); video.currentTime = 0; if (fresh) video.cancelVideoFrameCallback(fresh); crowned(); root.classList.remove('swap'); removeEventListener('pointerdown', skip); removeEventListener('keydown', skip); });
  }

  // ---------- each frame ----------
  let tapped = null, going = 0, last = 0, quality = 1, slow = 0, good = 0, wait = 240, odd = false;
  const worlds = [...document.querySelectorAll('canvas.scene')].map(canvas => ({ canvas, op: canvas.dataset.game === 'op' }));
  const fetched = src => new Promise((ok, no) => document.head.append(Object.assign(document.createElement('script'), { src, onload: ok, onerror: () => no(Error('no pictures')) })));
  async function pictures(name, src) { // by name to ART, from the script that brings them
    if (!ART[name]) await fetched(src);
    return Object.fromEntries(await Promise.all(Object.entries(ART[name]).map(async ([k, src]) => { const i = new Image(); i.src = src; await i.decode(); return [k, i]; })));
  }
  async function load(s) { // once this world is first seen
    s.state = 'loading';
    try {
      if (navigator.connection?.saveData) throw Error('this device saves data');
      if (!window.WebGL2RenderingContext) throw Error('no WebGL 2 here');
      s.art = await pictures(s.canvas.dataset.game, s.canvas.dataset.art);
      while (breaking) await new Promise(ok => setTimeout(ok, 100)); // building takes a moment, which would make the pieces stutter
      if (!(s.P = painter(s.canvas))) throw Error('no WebGL 2 here'); // only now: from here on the canvas hides the still picture
      build(s);
    } catch (e) { s.state = 'off'; console.warn('The still picture stays:', e.message); }
  }
  function build(s) {
    s.world = (s.op ? nika : doom)(s.P, s.art); s.own = s.world; if (s.op) { s.joy = s.waking = s.show = s.hop = null; root.classList.remove('joyboy'); } else { s.emperor = s.crown = s.reel = s.show = null; root.classList.remove('emperor'); } s.state = 'on'; wake();
  }
  function draw(now) {
    const dt = still() ? 0 : Math.min(.05, (now - last) / 1000), t = still() ? 0 : now / 1000 % 3600; last = now; odd = !odd;
    if (now - at.seen > 6000) { at.tx = innerWidth * (.5 + .34 * Math.sin(now / 5200)); at.ty = innerHeight * (.42 + .2 * Math.sin(now / 3700)); } // nobody there: look around
    if (dt) { at.x += (at.tx - at.x) * Math.min(1, dt * 4.5); at.y += (at.ty - at.y) * Math.min(1, dt * 4.5); if (tapped) { tapped.r += dt * 620; if (tapped.r > 1000) tapped = null; } }
    for (const s of worlds) {
      s.show?.step(dt);
      if (s.own) s.world = s.crown && !(s.show?.t < SWAP) ? s.crown : s.own;
      const c = s.canvas, cw = c.clientWidth, ch = c.clientHeight; if (!cw || !ch || c.classList.contains('off')) continue;
      const show = s.show, V = s.V = show ? show.look(look(cw, ch, s.op)) : follow(s, look(cw, ch, s.op)); if (s.blows?.length) V[1] += jolt(s);
      if (!s.state) load(s);
      if (s.state !== 'on') { const p = s.op ? [50, 20, 1440] : [14, 6, HALL[0] - 28], k = cw / V[2]; c.style.background = `${(p[0] - V[0]) * k}px ${(p[1] - V[1]) * k}px / ${p[2] * k}px auto no-repeat ${getComputedStyle(c).backgroundImage} var(--navy)`; continue; } // the still picture shows the same part, so nothing jumps
      if (s.P.gl.isContextLost()) continue;
      const dim = c.parentElement.id === 'back'; if (dim && odd && dt) continue; // behind the game: half as often, half as fine
      const d = Math.min((devicePixelRatio || 1), 1.5, Math.sqrt(2.3e6 / (cw * ch))) * quality * (dim ? .6 : 1), w = Math.round(cw * d), h = Math.round(ch * d), b = c.getBoundingClientRect(), into = (x, y) => [V[0] + (x - b.left) / b.width * V[2], V[1] + (y - b.top) / b.height * V[3]];
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      s.P.gl.viewport(0, 0, w, h);
      const M = show?.film ? 1 - show.film.film : 1; // in the film nothing shifts
      s.world.draw({ t, dt: dim ? dt * 2 : dt, w, h, V, px: w / V[2], film: show?.film || anger(s, dt), joy: show?.joy || bounce(s, dim ? dt * 2 : dt) || ASLEEP, M: dt ? [clamp(at.x / innerWidth * 2 - 1, -1) * REACH[0] * M, clamp(at.y / innerHeight * 2 - 1, -1) * REACH[1] * M] : [0, 0], at: dt ? into(at.x, at.y) : s.op ? [1060, 220] : [THRONE, 560], tap: tapped && dt ? [...into(tapped.x, tapped.y), tapped.r] : [0, 0, -1] });
      show?.over?.({ t, V, px: w / V[2] }); if (s.blows?.length) strikes(s, dt, V, w / V[2]);
    }
  }
  function loop(now) {
    if (now - last > 34 && now - last < 1000) slow++; else slow = Math.max(0, slow - .5); // too much for this device: draw it coarser
    if (slow > 45 && quality > .5) { quality *= .8; slow = good = 0; wait *= 2; }
    else if (quality < 1 && !slow && ++good > wait) { quality = Math.min(1, quality / .8); good = 0; } // the device has its hands free again: back to fine, each time after a longer wait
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
    for (const s of worlds) if (s.state === 'on' && s.canvas.clientWidth) { const b = s.canvas.getBoundingClientRect(), V = follow(s, look(b.width, b.height, s.op)), p = [V[0] + (e.clientX - b.left) / b.width * V[2], V[1] + (e.clientY - b.top) / b.height * V[3]]; s.world.tap(...p); if (touched(s, ...p)) poke(s); }
  });
  for (const s of worlds) {
    s.canvas.addEventListener('webglcontextlost', e => e.preventDefault());
    s.canvas.addEventListener('webglcontextrestored', () => { if (s.art) { s.P = painter(s.canvas); build(s); } });
    new ResizeObserver(wake).observe(s.canvas); // also when it moves to another page or comes into view
  }
  new MutationObserver(wake).observe(root, { attributes: true, attributeFilter: ['class', 'data-game'] });
  calm.addEventListener('change', wake);
  wake();
  addEventListener('load', () => { for (const f of ['doom.webp?v=fa449944', 'nika.webp?v=fc6e9a01']) new Image().src = f; }); // the still pictures, ready for the first swap
})();
