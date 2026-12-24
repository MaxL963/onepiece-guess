// The living backdrop. One Piece: a sea chart whose compass points at you, and the Going Merry, which follows you.
// MCU: Doom's hall, whose windows light up as you come near, embers round his throne, and a sparking portal where you click.
// Two canvases: #bg lies behind every page, #fx above the scenery of Home and Friends. The game works without this file.
(() => {
  const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)');
  const [bg, fx] = ['bg', 'fx'].map(id => { const c = document.createElement('canvas'); c.id = id; c.setAttribute('aria-hidden', 'true'); document.body.prepend(c); return c.getContext('2d'); });
  const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), rand = (a, b) => a + Math.random() * (b - a);
  let W, H, floor, phone, mcu = root.dataset.game === 'mcu' ? 1 : 0, last = 0, tide = 0, lit = .5, fxUsed = false;
  const at = { x: 0, y: 0, tx: 0, ty: 0, seen: -1e9 }; // the pointer: tx, ty is where it is, x, y follows smoothly
  const ship = { x: 0, dir: -1, y: 0 };
  let bits = [], portals = [];
  const gulls = Array.from({ length: 6 }, (_, i) => ({ u: i / 6 + rand(0, .1), v: rand(.08, .36), s: rand(.7, 1.2), dx: 0, dy: 0 }));
  const still = () => calm.matches || root.classList.contains('still');
  const merry = new Image(); // the same picture as the big ship on Home
  merry.onload = () => wake();
  merry.src = 'merry.webp';

  function size() {
    const d = Math.min(devicePixelRatio || 1, 1.5), wide = W;
    W = innerWidth; H = innerHeight; phone = W <= 760; floor = H - (phone ? 64 : 0); // phones have a menu at the bottom
    for (const c of [bg, fx]) { c.canvas.width = W * d; c.canvas.height = H * d; c.setTransform(d, 0, 0, d, 0, 0); }
    if (!wide) { ship.x = W * .7; at.x = at.tx = W * .6; at.y = at.ty = H * .4; }
  }

  // ---------- One Piece ----------
  const swell = (x, t, i) => { // height of wave i; it rises under the pointer
    const near = Math.exp(-(((x - at.x) / 170) ** 2)) * 16 * clamp(at.y / H + .2);
    return floor + (1 - tide) * 300 - (phone ? 44 : 78) + i * (phone ? 14 : 24) + Math.sin(x / (62 + i * 22) + t * (.9 + i * .25)) * (6 + i * 1.6) + Math.sin(x / 190 - t * .5 + i) * 6 - near;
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
    const k = phone ? .26 : .42, gap = at.x - ship.x;
    if (Math.abs(gap) > 60) { ship.x += clamp(gap * .5, -90, 90) * dt; if (Math.abs(gap) > 90) ship.dir += (Math.sign(gap) - ship.dir) * Math.min(1, dt * 3); }
    ship.y = swell(ship.x, t, 0) + 8;
    c.save(); c.translate(ship.x, ship.y);
    c.rotate(Math.atan2(swell(ship.x + 30, t, 0) - swell(ship.x - 30, t, 0), 60) * .7);
    c.scale(-k * (Math.abs(ship.dir) < .12 ? .12 : ship.dir), k); // the drawing sails to the left
    if (merry.naturalWidth) c.drawImage(merry, -200, -325, 400, 408);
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
  function sea(c, t, dt, scenic) { // scenic: Home and Friends show the big ship already
    if (!scenic) compass(c, t);
    c.strokeStyle = '#2c6a94'; c.lineWidth = 2.5; c.lineCap = 'round';
    for (const g of gulls) {
      g.u = (g.u + dt * .012 * g.s) % 1.1;
      const x = g.u * W - 40, y = g.v * H + Math.sin(t * .8 + g.v * 30) * 9, ax = x + g.dx - at.x, ay = y + g.dy - at.y, d = Math.hypot(ax, ay) || 1, shy = clamp(1 - d / 170) * 420;
      g.dx += (ax / d * shy - g.dx * .9) * dt; g.dy += (ay / d * shy - g.dy * .9) * dt; // birds keep their distance
      const f = Math.sin(t * (shy ? 15 : 7) + g.v * 40) * 6, w = 13 * g.s, X = x + g.dx, Y = y + g.dy;
      c.beginPath(); c.moveTo(X - w, Y - f); c.quadraticCurveTo(X - w * .4, Y - 7, X, Y); c.quadraticCurveTo(X + w * .4, Y - 7, X + w, Y - f); c.stroke();
    }
    if (tide < .01) return;
    wave(c, t, 0, '#0f3a5c', '#1d5880'); if (!scenic) drawShip(c, t, dt);
    wave(c, t, 1, '#0d3252', '#1a4e74'); if (!scenic) strawHat(c, t);
    wave(c, t, 2, '#0b2a46', '#164468');
  }

  // ---------- MCU ----------
  const tell = (scene, name, v, scenic) => { // behind the game pages in bigger steps: every change redraws the whole hall
    const n = scenic ? 500 : 40, s = String(Math.round(v * n) / n);
    if (scene.style.getPropertyValue(name) !== s) scene.style.setProperty(name, s);
  };
  function hall(t, dt, scene, scenic) {
    const b = scene.getBoundingClientRect(), k = Math.max(b.width / 1440, b.height / 760), X = x => b.right - (1440 - x) * k, Y = y => b.top + b.height / 2 + (y - 380) * k; // from the picture to the screen
    const near = clamp(1.2 - Math.hypot(at.x - X(1080), at.y - Y(240)) / (620 * k)) * (.93 + .07 * Math.sin(t * 2.1) * Math.sin(t * 5.3)); // clouds pass outside
    lit = dt ? lit + (near - lit) * Math.min(1, dt * 3.5) : .7;
    tell(scene, '--lit', lit, scenic);
    for (let n = dt * (scenic ? 55 : 22) + Math.random(); n > 1; n--) { // his aura: embers rise from the steps around him
      const side = rand(-1, 1);
      bits.push({ low: !scenic, x: X(1080 + side * 250), y: Math.min(Y(rand(560, 720)), b.bottom - 4), vx: -side * 16 + rand(-9, 9), vy: -rand(20, 80) * k, g: -26 * k, r: rand(.7, 2.3), life: rand(1.2, 3), age: 0, color: Math.random() < .7 ? '#5dff9b' : '#e2ff9a' });
    }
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
    const left = root.scrollHeight - innerHeight - scrollY, high = clamp((40 - left) / 30); // the sea rises only at the very end of a page
    tide = dt ? tide + (high - tide) * Math.min(1, dt * 5) : high;
    const goal = root.dataset.game === 'mcu' ? 1 : 0;
    mcu = dt ? clamp(mcu + Math.sign(goal - mcu) * dt / 1.4, Math.min(mcu, goal), Math.max(mcu, goal)) : goal;
    const scene = document.querySelector(`.scene[data-game=${goal ? 'mcu' : 'op'}]`), scenic = !!scene?.closest('.hero');
    bg.clearRect(0, 0, W, H);
    if (mcu < 1) { bg.globalAlpha = 1 - mcu; sea(bg, t, dt, scenic); }
    bg.globalAlpha = 1;
    if (scene && goal) hall(t, dt, scene, scenic);
    if (scene && dt && (scenic || goal)) { tell(scene, '--mx', at.x / W * 2 - 1, scenic); tell(scene, '--my', at.y / H * 2 - 1, scenic); }
    if (fxUsed) fx.clearRect(0, 0, W, H);
    specks(bg, true, dt);
    for (const p of portals) { p.age += dt; portal(fx, p, dt); }
    specks(fx, false, dt);
    fxUsed = portals.length || bits.length;
    portals = portals.filter(p => p.age < p.life); bits = bits.filter(b => b.age < b.life).slice(-500);
  }
  let going = 0;
  const loop = now => { if (now - last > 11 || still()) draw(now); going = still() ? 0 : requestAnimationFrame(loop); };
  const wake = () => { if (!going) { last = performance.now(); going = requestAnimationFrame(loop); } }; // with animations off this draws one picture

  addEventListener('pointermove', e => { at.tx = e.clientX; at.ty = e.clientY; at.seen = performance.now(); }, { passive: true });
  addEventListener('click', e => { // a portal, only on empty scenery, never on something with a job of its own
    if (still() || root.dataset.game !== 'mcu' || !e.isTrusted && !e.detail || e.target.closest('a, button, input, label, select, form, dialog, nav, footer, blockquote, table, .poster, .room, .result, .tile, .hints, #board, #list')) return;
    if (getSelection()?.toString() || portals.length > 5) return;
    portals.push({ x: e.clientX, y: e.clientY, age: 0, life: 1.6 });
  });
  addEventListener('resize', () => { size(); wake(); });
  addEventListener('scroll', wake, { passive: true });
  calm.addEventListener('change', wake);
  const watch = new MutationObserver(wake), back = document.getElementById('back');
  watch.observe(root, { attributes: true, attributeFilter: ['class', 'data-game'] });
  if (back) watch.observe(back, { childList: true }); // the scenes move in and out as pages change
  size(); wake();
})();
