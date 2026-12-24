// The living backdrop. One Piece: a sea chart whose compass points at you, a ship that follows you, and cannon fire where you click.
// MCU: a night city whose searchlights and windows follow you, a hero in flight, and a sparking portal where you click.
// Two canvases: #bg lies behind every page, #fx above the scenery of Home and Friends. The game works without this file.
(() => {
  const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)');
  const [bg, fx] = ['bg', 'fx'].map(id => { const c = document.createElement('canvas'); c.id = id; c.setAttribute('aria-hidden', 'true'); document.body.prepend(c); return c.getContext('2d'); });
  const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), rand = (a, b) => a + Math.random() * (b - a);
  let W, H, floor, phone, mcu = root.dataset.game === 'mcu' ? 1 : 0, last = 0, fxUsed = false;
  const at = { x: 0, y: 0, tx: 0, ty: 0, seen: -1e9 }; // the pointer: tx, ty is where it is, x, y follows smoothly
  const ship = { x: 0, dir: -1, y: 0 }, hero = { x: 0, y: 0, vx: 0, vy: 0, a: 0 };
  let bits = [], shots = [], portals = [], city = [], stars = [];
  const gulls = Array.from({ length: 6 }, (_, i) => ({ u: i / 6 + rand(0, .1), v: rand(.08, .36), s: rand(.7, 1.2), dx: 0, dy: 0 }));
  const still = () => calm.matches || root.classList.contains('still');
  const shipArt = [...document.querySelectorAll('.scene .ship:not(.crest) path')].map(p => [new Path2D(p.getAttribute('d')), p.classList.contains('flag')]);

  function size() {
    const d = Math.min(devicePixelRatio || 1, 1.5), wide = W;
    W = innerWidth; H = innerHeight; phone = W <= 760; floor = H - (phone ? 64 : 0); // phones have a menu at the bottom
    for (const c of [bg, fx]) { c.canvas.width = W * d; c.canvas.height = H * d; c.setTransform(d, 0, 0, d, 0, 0); }
    if (wide === W) return;
    if (!wide) { ship.x = W * .7; hero.x = W * .75; hero.y = H * .3; at.x = at.tx = W * .6; at.y = at.ty = H * .4; }
    stars = Array.from({ length: phone ? 40 : 90 }, () => [Math.random(), Math.random() * .75, rand(.6, 1.7), rand(0, TAU)]);
    city = [[1, .55, '#231b45'], [.62, .8, '#1e173c']].map(([tall, step, color]) => { // heights are measured up from the bottom
      const shape = new Path2D(), lights = [];
      shape.moveTo(-10, 40);
      for (let x = -10; x < W + 10;) {
        const w = rand(44, 100) * step, h = rand(46, phone ? 120 : 185) * tall;
        shape.lineTo(x, -h); shape.lineTo(x + w, -h);
        for (let a = x + 9; a < x + w - 10; a += 15) for (let b = 14; b < h - 12; b += 19) if (Math.random() < .3) lights.push([a, -b, Math.random()]);
        x += w;
      }
      shape.lineTo(W + 10, 40);
      return { shape, lights, color };
    });
  }

  // ---------- One Piece ----------
  const swell = (x, t, i) => { // height of wave i; it rises under the pointer
    const near = Math.exp(-(((x - at.x) / 170) ** 2)) * 16 * clamp(at.y / H + .2);
    return floor - (phone ? 44 : 78) + i * (phone ? 14 : 24) + Math.sin(x / (62 + i * 22) + t * (.9 + i * .25)) * (6 + i * 1.6) + Math.sin(x / 190 - t * .5 + i) * 6 - near;
  };
  function wave(c, t, i, fill, crest) {
    c.beginPath(); c.moveTo(-5, H + 5);
    for (let x = -5; x <= W + 10; x += 10) c.lineTo(x, swell(x, t, i));
    c.strokeStyle = crest; c.lineWidth = 2.5; c.stroke();
    c.lineTo(W + 10, H + 5); c.fillStyle = fill; c.fill();
  }
  function compass(c, t) {
    const r = Math.min(W * .42, H * .36), x = phone ? W * .72 : W * .8, y = H * .4;
    c.save(); c.translate(x, y); c.strokeStyle = '#133d63'; c.lineWidth = 1.5;
    for (const k of [1, .95, .6, 1.7, 2.5]) { c.beginPath(); c.arc(0, 0, r * k, 0, TAU); c.stroke(); }
    c.beginPath();
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, k = i % 2 ? 1 : 4; c.moveTo(Math.cos(a) * r * .6, Math.sin(a) * r * .6); c.lineTo(Math.cos(a) * r * k, Math.sin(a) * r * k); }
    c.stroke();
    c.rotate(Math.atan2(at.y - y, at.x - x) + Math.sin(t * 2.3) * .035); // a needle never quite rests
    for (const [side, color] of [[1, '#4b4a37'], [-1, '#194666']]) { c.beginPath(); c.moveTo(r * .9 * side, 0); c.lineTo(0, r * .08); c.lineTo(0, -r * .08); c.fillStyle = color; c.fill(); }
    c.beginPath(); c.arc(0, 0, r * .045, 0, TAU); c.fillStyle = '#0a2238'; c.fill();
    c.restore();
  }
  function drawShip(c, t, dt) {
    const k = phone ? .24 : .38, gap = at.x - ship.x;
    if (Math.abs(gap) > 60) { ship.x += clamp(gap * .5, -90, 90) * dt; if (Math.abs(gap) > 90) ship.dir += (Math.sign(gap) - ship.dir) * Math.min(1, dt * 3); }
    ship.y = swell(ship.x, t, 0) + 8;
    c.save(); c.translate(ship.x, ship.y);
    c.rotate(Math.atan2(swell(ship.x + 30, t, 0) - swell(ship.x - 30, t, 0), 60) * .7);
    c.scale(-k * (Math.abs(ship.dir) < .12 ? .12 : ship.dir), k); c.translate(-1080, -540); // the drawing sails to the left
    for (const [p, flag] of shipArt) { c.fillStyle = flag ? '#c4983a' : '#22587f'; c.fill(p); }
    c.restore();
  }
  function strawHat(c, t) {
    const x = W * (phone ? .5 + .4 * Math.sin(t * .05) : .78 + .17 * Math.sin(t * .05)), y = swell(x, t, 1) - 3; // on wide screens clear of the footer's text
    c.save(); c.translate(x, y); c.rotate(Math.sin(t * 1.3) * .14); if (phone) { c.scale(.75, .75); c.globalAlpha *= .55; }
    c.fillStyle = '#b98a35'; c.beginPath(); c.ellipse(0, 0, 30, 7, 0, 0, TAU); c.fill();
    c.fillStyle = '#cfa045'; c.beginPath(); c.ellipse(0, -2, 17, 18, 0, Math.PI, TAU); c.fill();
    c.fillStyle = '#a83a2c'; c.fillRect(-17, -7, 34, 6);
    c.restore();
  }
  function sea(c, t, dt) {
    compass(c, t);
    c.strokeStyle = '#2c6a94'; c.lineWidth = 2.5; c.lineCap = 'round';
    for (const g of gulls) {
      g.u = (g.u + dt * .012 * g.s) % 1.1;
      const x = g.u * W - 40, y = g.v * H + Math.sin(t * .8 + g.v * 30) * 9, ax = x + g.dx - at.x, ay = y + g.dy - at.y, d = Math.hypot(ax, ay) || 1, shy = clamp(1 - d / 170) * 420;
      g.dx += (ax / d * shy - g.dx * .9) * dt; g.dy += (ay / d * shy - g.dy * .9) * dt; // birds keep their distance
      const f = Math.sin(t * (shy ? 15 : 7) + g.v * 40) * 6, w = 13 * g.s, X = x + g.dx, Y = y + g.dy;
      c.beginPath(); c.moveTo(X - w, Y - f); c.quadraticCurveTo(X - w * .4, Y - 7, X, Y); c.quadraticCurveTo(X + w * .4, Y - 7, X + w, Y - f); c.stroke();
    }
    wave(c, t, 0, '#0f3a5c', '#1d5880'); drawShip(c, t, dt);
    wave(c, t, 1, '#0d3252', '#1a4e74'); strawHat(c, t);
    wave(c, t, 2, '#0b2a46', '#164468');
  }
  function fire(x, y) {
    const deck = [...document.querySelectorAll('.hero .ship')].map(s => s.getBoundingClientRect()).find(b => b.width && b.bottom > 0);
    const from = deck ? [deck.left + deck.width * .45, deck.top + deck.height * .86] : [ship.x, ship.y - (phone ? 6 : 10)];
    shots.push({ from, to: [x, y], age: 0, time: clamp(Math.hypot(x - from[0], y - from[1]) / 900, .35, .9) });
    for (let i = 0; i < 12; i++) bits.push({ x: from[0], y: from[1], vx: rand(-60, 60) + Math.sign(x - from[0]) * 50, vy: rand(-60, 10), g: -20, r: rand(4, 10), life: rand(.5, 1), age: 0, color: '#9fb4c4' });
  }
  function splash(x, y) {
    portals.push({ x, y, age: 0, life: .8, ring: true });
    for (let i = 0; i < 26; i++) bits.push({ x, y, vx: rand(-150, 150), vy: rand(-340, -90), g: 700, r: rand(1.5, 4.5), life: rand(.5, .95), age: 0, color: Math.random() < .5 ? '#d9f3fa' : '#62cfe3' });
  }

  // ---------- MCU ----------
  function night(c, t) {
    c.fillStyle = '#cfc6ee';
    for (const [x, y, r, p] of stars) { c.globalAlpha = mcu * (.25 + .3 * Math.sin(t * 1.3 + p)); c.fillRect(x * W, y * H, r, r); }
    c.globalAlpha = mcu;
    const r = Math.min(W * .42, H * .34), x = phone ? W * .72 : W * .8, y = H * .4, look = Math.atan2(at.y - y, at.x - x);
    c.save(); c.translate(x, y); c.lineCap = 'butt';
    const ring = (k, w, color, dash, turn) => { c.save(); c.rotate(turn); c.beginPath(); c.arc(0, 0, r * k, 0, TAU); c.setLineDash(dash); c.lineWidth = w; c.strokeStyle = color; c.stroke(); c.restore(); };
    ring(1, 5, '#2d2354', [r * .5, r * .1], t * .08); ring(.86, 12, '#2a2150', [r * .12, r * .06], -t * .12); ring(.6, 3, '#33285f', [], 0); ring(1.5, 2, '#271e4b', [6, 14], -t * .04);
    c.beginPath(); c.arc(0, 0, r * .72, look - .32, look + .32); c.lineWidth = 9; c.strokeStyle = '#5f3350'; c.stroke(); // this part looks at the pointer
    c.restore();
    for (const [k, lag] of [[.14, 0], [.52, .5]]) { // searchlights
      const bx = W * k, by = floor - 40, a = Math.atan2(Math.min(at.y, by - 60) - by, at.x - bx) + Math.sin(t * .7 + lag * 6) * .05, far = Math.hypot(W, H);
      const g = c.createLinearGradient(bx, by, bx + Math.cos(a) * H, by + Math.sin(a) * H);
      g.addColorStop(0, '#fff0d02e'); g.addColorStop(1, '#fff0d000');
      c.fillStyle = g; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + Math.cos(a - .09) * far, by + Math.sin(a - .09) * far); c.lineTo(bx + Math.cos(a + .09) * far, by + Math.sin(a + .09) * far); c.fill();
    }
    for (const l of city) {
      c.save(); c.translate(0, floor); c.fillStyle = l.color; c.fill(l.shape); c.fillStyle = '#ffd9a0';
      for (const [wx, wy, p] of l.lights) { // windows light up around the pointer
        const near = clamp(1 - Math.hypot(wx - at.x, (floor + wy - at.y) * .55) / 230);
        c.globalAlpha = mcu * clamp(.1 + .12 * Math.sin(t * .4 + p * 40) + near * .75); c.fillRect(wx, wy, 5, 8);
      }
      c.restore(); c.globalAlpha = mcu;
    }
    if (phone) { c.fillStyle = '#17122b'; c.fillRect(0, floor, W, H - floor); }
  }
  function fly(c, t, dt, top) {
    // keeps beside the pointer, not under it; top: how far down the scenery reaches on Home and Friends
    const side = at.x > hero.x ? -1 : 1, tx = clamp(at.x + side * 120, 30, W - 30), ty = clamp(at.y - 40 + Math.sin(t * 1.7) * 14, 90, (top || floor) - 60);
    hero.vx += ((tx - hero.x) * 3.2 - hero.vx * 2.6) * dt; hero.vy += ((ty - hero.y) * 3.2 - hero.vy * 2.6) * dt;
    hero.x += hero.vx * dt; hero.y += hero.vy * dt;
    const speed = Math.hypot(hero.vx, hero.vy), lean = Math.atan2(hero.vx, -hero.vy) * clamp((speed - 40) / 160);
    hero.a += Math.atan2(Math.sin(lean - hero.a), Math.cos(lean - hero.a)) * Math.min(1, dt * 6);
    const cos = Math.cos(hero.a), sin = Math.sin(hero.a), k = phone ? .75 : 1;
    if (dt) for (const foot of [-4, 4]) if (Math.random() < .4 + speed / 300) bits.push({ low: !top, x: hero.x + (foot * cos - 24 * sin) * k, y: hero.y + (foot * sin + 24 * cos) * k, vx: -sin * 90 + rand(-14, 14), vy: cos * 90 + rand(-14, 14), g: 0, r: rand(1.2, 3), life: rand(.25, .6), age: 0, color: Math.random() < .5 ? '#ffcf7a' : '#9ad4ff' });
    c.save(); c.translate(hero.x, hero.y); c.rotate(hero.a); c.scale(k, k); c.lineCap = 'round';
    const limb = (w, color, ...p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.lineWidth = w; c.strokeStyle = color; c.lineJoin = 'round'; c.stroke(); };
    for (const s of [-1, 1]) {
      limb(5.5, '#a63a34', 3 * s, 4, 4 * s, 13); limb(5, '#d9a441', 4 * s, 12, 4 * s, 15); limb(6, '#a63a34', 4 * s, 17, 4 * s, 22); // legs
      limb(4.5, '#a63a34', 7 * s, -8, 11 * s, 0, 12 * s, 7); c.fillStyle = '#d6f1ff'; c.beginPath(); c.arc(12 * s, 10, 2, 0, TAU); c.fill(); // arms
    }
    c.fillStyle = '#c24a40'; c.beginPath(); c.moveTo(-8, -12); c.lineTo(8, -12); c.lineTo(5, 5); c.lineTo(-5, 5); c.fill();
    c.beginPath(); c.ellipse(0, -18, 5, 6, 0, 0, TAU); c.fill(); c.fillStyle = '#e8b650'; c.fillRect(-3, -20, 6, 6.500);
    c.fillStyle = '#e8fbff'; c.fillRect(-2.500, -18.500, 2, 1.200); c.fillRect(.5, -18.500, 2, 1.200);
    c.shadowColor = '#9ad4ff'; c.shadowBlur = 9; c.beginPath(); c.arc(0, -6, 2.600, 0, TAU); c.fill();
    c.restore();
  }
  function portal(c, p, dt) {
    const u = p.age / p.life, r = 62 * (phone ? .8 : 1) * (u < .3 ? 1 - (1 - u / .3) ** 3 : u > .75 ? 1 - ((u - .75) / .25) ** 2 : 1);
    if (r < 2) return;
    const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    g.addColorStop(0, '#f3b27acc'); g.addColorStop(.55, '#6b2b52cc'); g.addColorStop(1, '#17122be6');
    c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, r, 0, TAU); c.fill();
    for (let i = 0; i < 3; i++) { const a = p.age * 9 + i * 2.1; c.beginPath(); c.arc(p.x, p.y, r + rand(-2, 2), a, a + 1.7); c.lineWidth = rand(1.5, 4); c.strokeStyle = i ? '#ff9a3c' : '#ffe0a0'; c.stroke(); }
    for (let i = 0; i < dt * 260; i++) { const a = rand(0, TAU), v = rand(90, 240); bits.push({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, vx: -Math.sin(a) * v + Math.cos(a) * 40, vy: Math.cos(a) * v + Math.sin(a) * 40, g: 260, r: rand(.8, 2.2), life: rand(.25, .7), age: 0, color: Math.random() < .6 ? '#ff9a3c' : '#ffd27a' }); }
  }

  // ---------- each frame ----------
  function specks(c, low, dt) {
    for (const b of bits) if (!!b.low === low) {
      b.age += dt; b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      c.globalAlpha = clamp(1 - b.age / b.life); c.fillStyle = b.color; c.beginPath(); c.arc(b.x, b.y, b.r, 0, TAU); c.fill();
    }
    c.globalAlpha = 1;
  }
  function draw(now) {
    const t = now / 1000, dt = still() ? 0 : Math.min(.05, (now - last) / 1000); last = now;
    if (now - at.seen > 5000) { at.tx = W * (.5 + .38 * Math.sin(t * .23)); at.ty = H * (.42 + .22 * Math.sin(t * .37)); } // nobody there: wander
    at.x += (at.tx - at.x) * Math.min(1, dt * 6); at.y += (at.ty - at.y) * Math.min(1, dt * 6);
    const goal = root.dataset.game === 'mcu' ? 1 : 0;
    mcu = dt ? clamp(mcu + Math.sign(goal - mcu) * dt / 1.4, Math.min(mcu, goal), Math.max(mcu, goal)) : goal;
    bg.clearRect(0, 0, W, H);
    if (mcu < 1) { bg.globalAlpha = 1 - mcu; sea(bg, t, dt); }
    if (mcu > 0) { bg.globalAlpha = mcu; night(bg, t); }
    bg.globalAlpha = 1;
    const scene = [...document.querySelectorAll('.hero .scene')].find(s => s.getClientRects().length), low = scene?.getBoundingClientRect();
    if (scene && dt) { scene.style.setProperty('--mx', (at.x / W * 2 - 1).toFixed(3)); scene.style.setProperty('--my', (at.y / H * 2 - 1).toFixed(3)); }
    if (fxUsed) fx.clearRect(0, 0, W, H);
    const above = low && low.bottom > 220 && low.bottom; // enough scenery on screen to fly over
    if (mcu === 1) { const c = above ? fx : bg; specks(bg, true, dt); fly(c, t, dt, above); }
    for (const s of shots) {
      s.age += dt; const u = clamp(s.age / s.time), [x0, y0] = s.from, [x1, y1] = s.to;
      s.x = x0 + (x1 - x0) * u; s.y = y0 + (y1 - y0) * u - Math.sin(u * Math.PI) * 110;
      fx.fillStyle = '#05131f'; fx.strokeStyle = '#8fb3c9'; fx.lineWidth = 1.5; fx.beginPath(); fx.arc(s.x, s.y, 7 + Math.sin(u * Math.PI) * 4, 0, TAU); fx.fill(); fx.stroke();
      if (u === 1) splash(x1, y1);
    }
    for (const p of portals) {
      p.age += dt; if (!p.ring) { portal(fx, p, dt); continue; }
      const u = clamp(p.age / p.life); fx.strokeStyle = '#d9f3fa'; fx.lineWidth = 3 * (1 - u) + .5; fx.globalAlpha = 1 - u;
      for (const k of [1, .55]) { fx.beginPath(); fx.ellipse(p.x, p.y, 74 * u * k + 4, 24 * u * k + 2, 0, 0, TAU); fx.stroke(); }
      fx.globalAlpha = 1;
    }
    specks(fx, false, dt);
    fxUsed = above && mcu === 1 || shots.length || portals.length || bits.length;
    shots = shots.filter(s => s.age < s.time); portals = portals.filter(p => p.age < p.life); bits = bits.filter(b => b.age < b.life).slice(-500);
  }
  let going = 0;
  const loop = now => { if (now - last > 11 || still()) draw(now); going = still() ? 0 : requestAnimationFrame(loop); };
  const wake = () => { if (!going) { last = performance.now(); going = requestAnimationFrame(loop); } }; // with animations off this draws one picture

  addEventListener('pointermove', e => { at.tx = e.clientX; at.ty = e.clientY; at.seen = performance.now(); }, { passive: true });
  addEventListener('click', e => { // only on empty scenery, never on something with a job of its own
    if (still() || !e.isTrusted && !e.detail || e.target.closest('a, button, input, label, select, form, dialog, nav, footer, blockquote, table, .poster, .room, .result, .tile, .hints, #board, #list')) return;
    if (getSelection()?.toString() || shots.length + portals.length > 5) return;
    if (root.dataset.game === 'mcu') portals.push({ x: e.clientX, y: e.clientY, age: 0, life: 1.6 }); else fire(e.clientX, e.clientY);
  });
  addEventListener('resize', () => { size(); wake(); });
  calm.addEventListener('change', wake);
  new MutationObserver(wake).observe(root, { attributes: true, attributeFilter: ['class', 'data-game'] });
  size(); wake();
})();
