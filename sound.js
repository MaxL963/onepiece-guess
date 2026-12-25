// The sounds of Gear 5 and of the coronation (backdrop.js), made on the spot: no recordings. sound.play([[name, when, ...how]]) plays a score and returns its clock.
const sound = (() => {
  let ear = null, noise = null, boom = null, nave = null, warm = null, tools = null;
  // One stroke of a huge drum in a hall, as measured in "Drums of Liberation": for each band (Hz) how loud it is (dB) at these seconds after the stroke. The skin rings at 84 and 105 Hz, the rest is rumble and hand
  const WHEN = [0, .035, .05, .12, .21, .34, .55, 1, 1.4], STROKE = [
    [50, 20, 20, 21, 27, 28, 30, 34, 40], [70, 17, 17, 18, 22, 21, 26, 28, 41], [84, 13, 13, 14, 11, 14, 19, 24, 34], [105, 13, 13, 16, 13, 16, 22, 31, 46], [135, 13, 13, 15, 18, 20, 27, 34, 46], [165, 14, 14, 18, 28, 30, 34, 40, 50],
    [200, 22, 22, 29, 32, 36, 40, 45, 52], [260, 24, 24, 30, 32, 37, 40, 43, 53], [340, 25, 25, 28, 30, 35, 40, 49, 57], [450, 25, 26, 31, 34, 37, 44, 51, 61], [600, 29, 29, 33, 37, 41, 46, 51, 61], [800, 30, 31, 32, 37, 41, 46, 52, 62],
    [1100, 30, 31, 33, 37, 41, 45, 52, 62], [1500, 30, 31, 35, 38, 42, 48, 56, 66], [2200, 30, 31, 35, 40, 44, 48, 57, 70], [3200, 31, 32, 35, 42, 47, 51, 61, 74], [4800, 32, 33, 37, 45, 49, 55, 66, 80]];
  function stroke() { // that table as sound: noise through each band, or for the skin two tones, as loud as it says at every moment
    const R = 24000, N = WHEN.at(-1) * R, buffer = new AudioBuffer({ length: N, sampleRate: R, numberOfChannels: 1 }), y = buffer.getChannelData(0), z = new Float32Array(N);
    STROKE.forEach(([f, ...dB], b) => {
      if (f === 84 || f === 105) for (let i = 0; i < N; i++) z[i] = Math.sin(6.2832 * f * i / R) + .25 * Math.sin(6.2832 * (f + 1.3) * i / R + 1);
      else {
        const w = 6.2832 * f / R, Q = 1 / ((STROKE[b + 1]?.[0] ?? f * 1.4) / f - .85), al = Math.sin(w) / 2 / Q, a0 = 1 + al, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0, g = al / a0;
        for (let i = 0; i < N; i++) z[i] = Math.random() * 2 - 1;
        for (let k = 0; k < 2; k++) { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < N; i++) { const x = z[i], o = g * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = o; z[i] = o; } }
      }
      let q = 0; for (const v of z) q += v * v; q = Math.sqrt(q / N); dB.push(96);
      for (let i = 0, k = 0; i < N; i++) { const t = i / R; while (t >= WHEN[k + 1]) k++; const u = (t - WHEN[k]) / (WHEN[k + 1] - WHEN[k]), v = dB[k] + (dB[k + 1] - dB[k]) * u; y[i] += z[i] / q * 10 ** (-v / 20) * Math.min(1, t / .003); }
    });
    return buffer;
  }
  const kit = (ctx, out) => { // every instrument: when it starts, how loud, then its own numbers
    if (noise?.sampleRate !== ctx.sampleRate) { noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const throat = ctx.createGain(); throat.connect(out); out.throat = throat;
    const volume = (t, v, len, rise = .004, to = out) => { const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, v), t + rise); g.gain.exponentialRampToValueAtTime(.0001, t + len); g.connect(to); return g; };
    const filter = (type, f, q, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
    const tone = (t, len, type, from, to, bend, into) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + bend); o.connect(into); o.start(t); o.stop(t + len); return o; };
    const hiss = (t, len, into) => { const n = ctx.createBufferSource(); n.buffer = noise; n.loop = true; n.connect(into); n.start(t, Math.random()); n.stop(t + len); };
    const curve = (p, t, len, f) => p.setValueCurveAtTime(Float32Array.from({ length: 128 }, (_, i) => f(i / 127)), t, len);
    const voice = (t, v, f, len) => { hiss(t - .03, .05, filter('bandpass', 1500, 1, volume(t - .03, v * .10, .05, .004, throat))); for (const [form, q, k] of [[790, 6, 1], [1260, 8, .7], [2650, 9, .28]]) tone(t, len, 'sawtooth', f * 1.12, f * .84, len * .8, filter('bandpass', form, q, volume(t, v * k * 1.3, len * .87, .016, throat))); }; // a HA: a breath, then a throat through the shape of an open mouth
    // for the coronation: a hall of stone that answers for three seconds, made when it is first needed
    let stone = null; const hall = () => stone ??= (() => {
      if (nave?.sampleRate !== ctx.sampleRate) { nave = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate); const d = nave.getChannelData(0); let low = 0; for (let i = 0; i < d.length; i++) { const u = i / d.length; low += (Math.random() * 2 - 1 - low) * (.75 - .6 * u); d[i] = low * (1 - u) ** 2 * Math.exp(-4.2 * u) * Math.min(1, i / 500); } }
      const g = ctx.createGain(), far = ctx.createConvolver(), wet = ctx.createGain(); far.buffer = nave; wet.gain.value = .55; g.connect(out); g.connect(far); far.connect(wet); wet.connect(out); return g;
    })();
    const swell = (t, v, up, hold, down, to = hall()) => { const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + up); g.gain.setValueAtTime(v, t + up + hold); g.gain.linearRampToValueAtTime(0, t + up + hold + down); g.connect(to); return g; };
    const any = (a, b) => a + (b - a) * Math.random();
    return {
      rumble(t, v, len) { const g = swell(t, v, len, .02, .12), b = filter('lowpass', 90, .9, g); b.frequency.setValueAtTime(90, t); b.frequency.exponentialRampToValueAtTime(520, t + len); hiss(t, len + .2, b); for (const f of [36.7, 73.4, 87.3, 110]) tone(t, len + .2, 'sawtooth', f * .97, f, len, filter('lowpass', 330, 1, swell(t, v * .34, len, .02, .12))); }, // D minor, and something is coming
      flood(t, v, len) { // thick liquid: it roars, it slaps about, and big bubbles rise in it
        const b = filter('bandpass', 700, .8, swell(t, v, .06, len * .45, len * .5)), low = filter('lowpass', 210, .9, swell(t, v * 1.5, .06, len * .5, len * .45)); curve(b.frequency, t, len, u => 1250 - 850 * u + 210 * Math.sin(u * 23) + 130 * Math.sin(u * 61)); hiss(t, len + .1, b); hiss(t, len + .1, low);
        for (let i = 0; i < 34; i++) { const at = t + len * any(0, .92), f = any(110, 520); tone(at, .14, 'sine', f, f * any(1.5, 2.2), .08, volume(at, v * any(.10, .42), .13, .010, hall())); }
      },
      slab(t, v, f = 62) { tone(t, .7, 'sine', f * 2, f, .07, volume(t, v, .6, .003, hall())); hiss(t, .2, filter('bandpass', 820, .9, volume(t, v * .9, .17, .002, hall()))); hiss(t, .08, filter('bandpass', 2700, 1.2, volume(t, v * .5, .07, .001, hall()))); }, // stone set down on stone
      harden(t, v, len) { const b = filter('bandpass', 900, 5, swell(t, v * .8, len * .9, 0, len * .1)); b.frequency.setValueAtTime(900, t); b.frequency.exponentialRampToValueAtTime(5200, t + len); hiss(t, len, b); for (let i = 0; i < 26; i++) { const at = t + len * Math.sqrt(i / 26), f = 1400 + 130 * i; tone(at, .05, 'triangle', f, f, .01, volume(at, v * .16, .045, .001, hall())); } }, // it sets, from the floor up
      crack(t, v) { for (let i = 0; i < 4; i++) { const at = t + i * any(.006, .022); hiss(at, .04, filter('bandpass', any(2200, 5200), .8, volume(at, v * (1 - i * .18), .036, .001, hall()))); } tone(t, .14, 'triangle', 520, 120, .05, volume(t, v * .7, .12, .001, hall())); },
      shatter(t, v) { tone(t, 2.4, 'sine', 82, 26, .9, volume(t, v * 1.1, 2.3)); hiss(t, 1.5, filter('highpass', 2600, .5, volume(t, v * .6, 1.3, .002, hall()))); for (let i = 0; i < 48; i++) { const u = Math.random() ** 1.8, at = t + .02 + 1.5 * u; hiss(at, .06, filter('bandpass', any(900, 5200), 4, volume(at, v * any(.5, 1.3) * (1 - .8 * u), any(.03, .055), .001, hall()))); } }, // and the pieces fall
      choir(t, v, len, ...notes) { // many throats on "ah", and brass under the three lowest notes
        const g = swell(t, v, .09, len * .55, len * .45 + .5), bus = ctx.createGain(); bus.gain.value = .5; for (const [f, q, k] of [[330, .8, .8], [760, 4, 1.5], [1180, 5, 1], [2750, 7, .5]]) { const e = ctx.createGain(); e.gain.value = k; e.connect(g); bus.connect(filter('bandpass', f, q, e)); }
        notes.forEach((f, i) => { for (const d of [-7, 6]) curve(tone(t, len + .7, 'sawtooth', f, f, .01, bus).detune, t, len + .6, u => d + 9 * Math.min(1, u * 3) * Math.sin(u * len * 33 + i + d)); if (i < 3) { const b = filter('lowpass', 260, .7, swell(t, v * .42, .05, len * .4, len * .6)); b.frequency.setValueAtTime(260, t); b.frequency.exponentialRampToValueAtTime(2300, t + .16); b.frequency.exponentialRampToValueAtTime(420, t + len); tone(t, len + .2, 'sawtooth', f, f, .01, b); } });
      },
      bell(t, v, f, len = 4) { for (const [k, a, d] of [[.5, .55, 1], [1, 1, .8], [1.19, .55, .6], [1.5, .35, .5], [2, .7, .45], [2.52, .3, .3], [3.01, .25, .22], [4.1, .16, .14]]) tone(t, len * d, 'sine', f * k, f * k, .01, volume(t, v * a, len * d, .003, hall())); },
      fire(t, v, len) { const b = filter('lowpass', 380, .7, swell(t, v, .5, len * .3, len * .6)); curve(b.frequency, t, len, u => 480 + 260 * Math.sin(u * 19) + 170 * Math.sin(u * 47)); hiss(t, len + .6, b); for (let i = 0; i < len * 16; i++) { const at = t + .15 + (len - .3) * Math.random(); hiss(at, .02, filter('highpass', any(1500, 4500), .7, volume(at, v * any(.15, .8), any(.008, .02), .001))); } }, // paper burns: it breathes and crackles
      drum(t, v, high = 1) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = boom ??= stroke(); s.playbackRate.value = high; g.gain.value = v * 1.15; s.connect(g); g.connect(out); s.start(t); },
      boing(t, v, f = 98, len = 1) { const b = filter('bandpass', 600, 7, volume(t, v * 2.2, len)); curve(b.frequency, t, len, u => 380 + 1900 * Math.exp(-2.4 * u) * Math.abs(Math.sin(u * len * 21))); const o = tone(t, len, 'sawtooth', f, f, .01, b); curve(o.detune, t, len, u => 900 * Math.exp(-5 * u) * Math.sin(u * len * 42)); },
      stretch(t, v, len = .6) { const b = filter('bandpass', 1100, 3.5, volume(t, v, len + .05, len * .92)), o = tone(t, len + .05, 'sawtooth', 150, 640, len, b); curve(o.detune, t, len, u => 160 * u * Math.sin(u * len * 180)); b.frequency.exponentialRampToValueAtTime(2600, t + len); },
      whoosh(t, v, len = .35) { const b = filter('bandpass', 260, 1.1, volume(t, v, len + .08, len * .85)); b.frequency.setValueAtTime(260, t); b.frequency.exponentialRampToValueAtTime(3400, t + len); hiss(t, len + .08, b); },
      punch(t, v) { tone(t, 1.3, 'sine', 165, 31, .22, volume(t, v, 1.2)); tone(t, .3, 'square', 92, 40, .12, filter('lowpass', 420, 1, volume(t, v * .5, .26))); const b = filter('lowpass', 6500, .7, volume(t, v * .9, .55)); b.frequency.setValueAtTime(6500, t); b.frequency.exponentialRampToValueAtTime(160, t + .45); hiss(t, .6, b); },
      shine(t, v, len = 1.9) { hiss(t, 1.6, filter('highpass', 6200, .6, volume(t, v * .34, 1.5))); for (const [f, k] of [[196, .8], [261.6, 1], [329.6, .9], [392, .9], [523.3, .7], [784, .35]]) for (const d of [-5, 5]) tone(t, len, 'sawtooth', f, f, .01, filter('lowpass', 1900, .5, volume(t, v * k * .13, len, .05))).detune.value = d; },
      laugh(t, v, n = 9) { for (let i = 0; i < n; i++) voice(t + i * .148, v, 285 + 70 * Math.sin(i / (n - 1) * Math.PI) - i * 4, .15); },
      ha(t, v) { for (const f of [118, 176, 262, 330]) voice(t, v * .8, f, .36); }, // one laugh from many throats
    };
  };
  const loud = ctx => { const g = ctx.createGain(), c = ctx.createDynamicsCompressor(); g.gain.value = .5; c.threshold.value = -14; c.ratio.value = 5; g.connect(c); c.connect(ctx.destination); return g; };
  const perform = (k, score, start) => { for (const [name, t, ...how] of score) k[name](start + t, ...how); };
  const api = {
    off: false, // the switch in Settings
    play(score) {
      api.stop(); if (api.off || !window.AudioContext) return null;
      const ctx = ear = warm || new AudioContext(), out = api.out = loud(ctx), start = ctx.currentTime + .06; warm = null; tools = kit(ctx, out); perform(tools, score, start);
      return () => ctx.state === 'running' ? ctx.currentTime - start : null;
    },
    add(score) { if (ear?.state !== 'running') return false; perform(tools, score, ear.currentTime - Math.min(.1, ear.outputLatency || 0)); return true; }, // more, on top of what is playing
    ready() { // the drum takes a moment to make, and a browser's sound takes one to wake
      boom ??= stroke(); if (warm || api.off || !window.AudioContext) return;
      const ctx = warm = new AudioContext(); setTimeout(() => { if (warm === ctx) { warm = null; ctx.close(); } }, 15e3);
    },
    stop() { const ctx = ear, out = api.out; ear = null; if (!ctx) return; out.gain.setTargetAtTime(0, ctx.currentTime, .04); setTimeout(() => ctx.close(), 300); },
    behind() { if (!ear) return; api.out.throat.gain.setTargetAtTime(0, ear.currentTime, .03); api.out.gain.setTargetAtTime(.27, ear.currentTime, .1); }, // he laughs himself: no laughs of this score, and softer drums
    async record(score, len) { const ctx = new OfflineAudioContext(1, len * 44100, 44100); perform(kit(ctx, loud(ctx)), score, 0); return (await ctx.startRendering()).getChannelData(0); }, // for test pages
  };
  return api;
})();

// Nika's real laugh, the music of Gear 5 and the song of the emperor, played by YouTube's own player, small in the corner: nothing of it is kept here. From a folder YouTube refuses to play, so there is none.
const music = (() => {
  const HOST = 'https://www.youtube-nocookie.com', CLIPS = { op: [['o1lZJ86KwSk', 'Official Gear 5 laugh, Zygnos', 5.08, 1.3], ['R-HG7__GW_g', 'Drums Of Liberation Theme - Epic Version, Carameii', 53]], mcu: [['_e2zsZGYQ_g', 'The End Of The World, SIENNA SPIRO', 0]] }; // the numbers: from which second it is heard, and how much louder than the rest
  let box = null, frames = [], world = 'op', now = -1, level = 50; // world: whose clips they are; now: which of them is wanted; level: of 100, as set on the page and remembered
  try { level = +(localStorage.getItem('wtp-volume') ?? level); } catch {}
  const post = (f, what) => f.contentWindow?.postMessage(JSON.stringify(what), HOST), tell = (f, func, ...args) => post(f, { event: 'command', func, args });
  const loudness = () => frames.forEach(f => f.on && tell(f, 'setVolume', f.quiet ? 0 : Math.min(100, level * f.loud))); // the laugh stands out over the drums
  const place = f => f.mark ? f.mark[0] + (f.state === 1 ? Date.now() / 1000 - f.mark[1] : 0) : NaN; // where in the clip it is
  const seek = (f, to) => { f.moved = Date.now() / 1000; tell(f, 'seekTo', to, true); tell(f, 'playVideo'); };
  const follow = f => { // YouTube starts when it likes: measure how late it came, and go there again by so much earlier
    if (!f.want || f.state !== 1 || !(f.mark?.[1] > f.moved + .2)) return;
    const off = place(f) - f.want(); if (Math.abs(off) > (f.quiet ? .04 : .15) && f.tries-- > 0) seek(f, f.want() + (f.late -= off));
  };
  const begin = f => { loudness(); seek(f, f.want() + f.late); };
  const go = () => {
    const f = frames[now]; if (!f?.on) return; f.quiet = false; box.classList.add('on'); frames.forEach(o => o.classList.toggle('now', o === f)); loudness();
    if (now) f.want = null; if (![1, 3].includes(f.state) || !(Math.abs(place(f) - f.from) < .4)) seek(f, f.want ? f.want() + f.late : f.from);
  };
  addEventListener('message', e => {
    const i = e.origin === HOST ? frames.findIndex(f => f.contentWindow === e.source) : -1; if (i < 0) return;
    const f = frames[i]; if (!f.on) { f.on = true; if (i === now) go(); else if (f.want) begin(f); } // its first word: it is there
    let info; try { info = JSON.parse(e.data).info; } catch {} if (!info) return;
    f.state = info.playerState ?? f.state; if (info.currentTimeLastUpdated_) f.mark = [info.currentTime, info.currentTimeLastUpdated_];
    follow(f); if (world === 'op' && i === 0 && now === 0 && f.state === 1) sound.behind();
  });
  const api = {
    ready(w = world) {
      if (w !== world) { api.stop(); world = w; }
      if (box || sound.off || !location.protocol.startsWith('http')) return;
      frames = CLIPS[world].map(([id, title, from, loud = 1]) => { const f = Object.assign(document.createElement('iframe'), { title, from, loud, allow: 'autoplay; encrypted-media', referrerPolicy: 'strict-origin-when-cross-origin', src: `${HOST}/embed/${id}?enablejsapi=1&controls=0&disablekb=1&playsinline=1&rel=0&origin=${encodeURIComponent(location.origin)}` });
        f.onload = () => { let n = 0; const hello = setInterval(() => { if (f.on || !f.isConnected || ++n > 100) return clearInterval(hello); post(f, { event: 'listening', id: 1 }); }, 150); }; return f; });
      const slider = Object.assign(document.createElement('input'), { type: 'range', min: 0, max: 100, value: level, ariaLabel: tr('Volume'), oninput: () => { level = +slider.value; loudness(); try { localStorage.setItem('wtp-volume', level); } catch {} }, onpointerup: () => slider.blur() }); // YouTube's own slider does not fit into so small a player
      box = Object.assign(document.createElement('aside'), { className: 'tune', onpointerleave: () => { if (frames.includes(document.activeElement)) document.activeElement.blur(); } }); // or YouTube would keep the keys, and nobody could type "joyboy"
      box.append(...frames, slider, Object.assign(document.createElement('button'), { type: 'button', textContent: '×', ariaLabel: tr('Stop the music'), onclick: () => { api.stop(); now = 1; } })); document.body.append(box); // now = 1: it does not come again by itself
    },
    cue(i, want) { if (now >= i) return; api.ready(); const f = frames[i]; if (!f) return; Object.assign(f, { want, quiet: true, late: .25, tries: 6 }); if (f.on) begin(f); }, // plays unheard, to be in time when it is heard; want() tells where in the clip it should be by now
    play(i) { if (now >= i) return; api.ready(); if (now >= 0 && frames[now]?.on) tell(frames[now], 'pauseVideo'); now = i; go(); }, // for Gear 5: 0 the laugh, 1 the music; one at a time
    get level() { return level; },
    stop() { box?.remove(); box = null; frames = []; now = -1; },
    here(w) { if (!box) return; const yes = w === world; box.hidden = !yes; if (frames[now]?.on) tell(frames[now], yes ? 'playVideo' : 'pauseVideo'); }, // on another world's pages it waits
  };
  return api;
})();
