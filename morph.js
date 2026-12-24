// Turns one home scene into the other: waves become skylines, the ship becomes the tower, the sun becomes the moon.
// Everything is drawn from the shapes already in the page, in a temporary layer above both scenes.
const morph = (() => {
  const TIME = 1500, FADE = 220, STEP = 6, W = 1440, NS = 'http://www.w3.org/2000/svg';
  const LAYERS = [ // wave and skyline, back to front, with their colors
    { wave: '.w1', op: '#145078', mcu: '#3a2d68' }, { wave: '.w2', op: '#0f3d61', mcu: '#2a2150' }, { wave: '.w3', op: '#0a2238', mcu: '#17122b' },
  ];
  // The tower cut into one box per piece of the ship, in the order the ship is drawn: [left, top, right, bottom]
  const BOXES = [[1032, 560, 1124, 700], [1032, 518, 1124, 562], [1070, 204, 1086, 320], [1076, 152, 1080, 206], [1070, 250, 1086, 320],
    [1046, 358, 1110, 406], [1032, 404, 1079, 520], [1058, 318, 1098, 360], [1077, 404, 1124, 520]];
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = t => t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
  const clamp = t => Math.min(1, Math.max(0, t));
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const color = (a, b, t) => `rgb(${rgb(a).map((v, i) => Math.round(mix(v, rgb(b)[i], t)))})`;
  const make = (tag, attrs = {}) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };

  const walk = (d, n) => { const p = make('path', { d }), len = p.getTotalLength(); return Array.from({ length: n }, (_, i) => p.getPointAtLength(len * i / n)); };
  // Height of a shape's upper edge at every STEP across, for one width
  function edge(d, width, n) {
    const top = Array(Math.ceil(width / STEP) + 1).fill(Infinity);
    for (const { x, y } of walk(d, n)) { const i = Math.round(x / STEP); if (i >= 0 && i < top.length) top[i] = Math.min(top[i], y); }
    for (let i = 1; i < top.length; i++) if (top[i] === Infinity) top[i] = top[i - 1];
    return top;
  }
  // Same for a skyline, which is only straight lines, so its corners are enough (and far quicker)
  function roofs(d) {
    const top = Array(W / STEP + 1).fill(760);
    let x = 0, y = 0;
    for (const [, c, args] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
      const n = (args.match(/-?[\d.]+/g) || []).map(Number), x0 = x, y0 = y;
      if (c === 'M' || c === 'L') [x, y] = n; else if (c === 'l') { x += n[0]; y += n[1]; }
      else if (c === 'H') x = n[0]; else if (c === 'h') x += n[0]; else if (c === 'V') y = n[0]; else if (c === 'v') y += n[0];
      if (c === 'z') break; // later pieces lie below the roofs
      if (c !== 'M') for (let i = Math.max(0, Math.ceil(x0 / STEP)); i < top.length && i * STEP <= x; i++) top[i] = Math.min(top[i], mix(y0, y, x > x0 ? (i * STEP - x0) / (x - x0) : 1));
    }
    return top;
  }
  // The same number of points round any closed shape, same direction, starting at its top left, so shapes blend without twisting
  function outline(d) {
    let p = walk(d, 48).map(({ x, y }) => [x, y]);
    if (p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % 48]; return s + x * v - u * y; }, 0) < 0) p.reverse();
    const start = p.reduce((b, [x, y], i) => x + y < p[b][0] + p[b][1] ? i : b, 0);
    return [...p.slice(start), ...p.slice(0, start)];
  }

  let shapes;
  function measure(op, mcu) {
    const city = LAYERS.map(l => [...mcu.children].filter(e => e.matches(`path[fill="${l.mcu}"]`)).at(-1).getAttribute('d'));
    return shapes ??= {
      layers: LAYERS.map((l, i) => {
        const wave = op.querySelector(l.wave), pattern = op.querySelector(wave.getAttribute('fill').slice(4, -1));
        const width = +pattern.getAttribute('width'), base = +pattern.getAttribute('y'), crest = edge(pattern.querySelector('path').getAttribute('d'), width, 160);
        const at = x => { const k = ((x % width) + width) % width / STEP, j = Math.floor(k); return base + mix(crest[j], crest[j + 1] ?? crest[0], k - j); };
        return { ...l, el: wave, at, city: roofs(city[i]) };
      }),
      ship: [...op.querySelectorAll('.ship:not(.crest) path:not(.flag)')].flatMap(p => p.getAttribute('d').split(/(?=M)/)).map(outline),
      tower: BOXES.map(([a, b, c, d]) => outline(`M${a} ${b}H${c}V${d}H${a}z`)),
      clouds: [op, mcu].map(s => [...s.querySelectorAll('.cloud.slow path')].map(p => outline(p.getAttribute('d')))),
    };
  }

  let stop = () => {};
  function run(op, mcu, toMcu) {
    stop();
    const from = toMcu ? op : mcu, to = toMcu ? mcu : op;
    from.style.display = to.style.display = ''; to.style.opacity = 0;
    const s = measure(op, mcu), svg = make('svg', { class: 'scene', viewBox: op.getAttribute('viewBox'), preserveAspectRatio: op.getAttribute('preserveAspectRatio'), 'aria-hidden': 'true' });
    const add = e => svg.appendChild(e), copy = q => q.map(e => { const c = e.cloneNode(true); c.removeAttribute('class'); return c; });
    const sky = add(make('path', { d: `M0 0h${W}v760H0z` }));
    const rays = add(make('g')), rings = add(make('g', { fill: 'none' }));
    rays.append(...copy([op.querySelector('.sun path')])); rings.append(...copy([...mcu.querySelectorAll('.dial')]));
    const disc = add(make('circle', { r: 196 })), clouds = s.clouds[0].map(() => add(make('path')));
    const island = add(copy([op.querySelector('path[fill="#1a5c86"]')])[0]);
    const back = add(make('path')), ship = s.ship.map(() => add(make('path'))), front = [add(make('path')), add(make('path'))], sheets = [back, ...front];
    svg.style.opacity = 0;
    mcu.after(svg);
    const place = el => op.getScreenCTM().inverse().multiply(el.getScreenCTM()); // where the running sea animation has moved it
    const poly = p => 'M' + p.map(([x, y]) => x.toFixed(1) + ' ' + y.toFixed(1)).join('L') + 'z';
    const blend = (a, b, t) => a.map(([x, y], i) => [mix(x, b[i][0], t), mix(y, b[i][1], t)]);
    let last, begin, frame;
    const draw = now => {
      begin ??= now;
      const ms = now - begin, p = clamp((ms - FADE / 2) / TIME), city = v => toMcu ? v : 1 - v; // city(): 0 = sea, 1 = city
      const t = city(ease(p));
      svg.style.opacity = Math.min(clamp(ms / FADE), clamp((TIME + FADE * 2 - ms) / FADE));
      if (ms >= FADE && !last) { last = true; from.style.display = 'none'; to.style.opacity = ''; }
      if (ms >= TIME + FADE * 2) return stop();
      const sea = last && toMcu ? null : true;
      sky.setAttribute('fill', color('#0d3358', '#231b45', t));
      const cy = mix(420, 380, t) - 70 * Math.sin(Math.PI * t);
      disc.setAttribute('cx', 1080); disc.setAttribute('cy', cy); disc.setAttribute('fill', color('#e9d6aa', '#f6cdb8', t));
      const about = (e, y, size, turn) => e.setAttribute('transform', `translate(1080 ${cy}) rotate(${turn}) scale(${size}) translate(-1080 ${-y})`);
      about(rays, 420, mix(1, .6, clamp(t * 2)), t * 120); about(rings, 380, mix(.55, 1, clamp(t * 2 - 1)), (t - 1) * 120);
      clouds.forEach((c, i) => { c.setAttribute('d', poly(blend(s.clouds[0][i], s.clouds[1][i], t))); c.setAttribute('fill', color('#1b4f7c', '#3a2d68', t)); });
      island.setAttribute('transform', `translate(0 ${t * 190})`);
      s.layers.forEach((l, i) => {
        if (sea) { const m = place(l.el); l.pose = [m.e, m.f, m.d]; }
        const [dx, dy, sy] = l.pose;
        let d = `M0 760`;
        for (let k = 0, x = 0; x <= W; k++, x += STEP) { // the change sweeps across, so buildings rise one after another
          const local = city(ease(clamp(p * 1.55 - .4 * x / W - .075 * i)));
          d += `L${x} ${mix(l.at(x - dx) * sy + dy, l.city[k], local).toFixed(1)}`;
        }
        sheets[i].setAttribute('d', d + `L${W} 760z`); sheets[i].setAttribute('fill', color(l.op, l.mcu, t));
      });
      if (sea) { const m = place(op.querySelector('.ship')); s.pose = [m.a, m.b, m.c, m.d, m.e, m.f]; }
      const [a, b, c, d, e, f] = s.pose;
      ship.forEach((el, i) => {
        const now = s.ship[i].map(([x, y]) => [a * x + c * y + e, b * x + d * y + f]);
        el.setAttribute('d', poly(blend(now, s.tower[i], city(ease(clamp(p * 1.4 - .05 * i)))))); el.setAttribute('fill', color('#0a2238', '#17122b', t));
      });
      frame = requestAnimationFrame(draw);
    };
    const root = document.documentElement;
    root.classList.add('swap');
    stop = () => { cancelAnimationFrame(frame); svg.remove(); root.classList.remove('swap'); from.style.display = 'none'; to.style.display = to.style.opacity = ''; stop = () => {}; };
    frame = requestAnimationFrame(draw);
  }
  return { run, warm: measure, stop: () => stop() };
})();
