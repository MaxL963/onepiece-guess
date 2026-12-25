// MaxDle interface. Rules live in game.js, characters in data.js (One Piece) and mcu.js.
(() => { // closed off, so typing "answer" in the browser's console shows nothing
const $ = id => document.getElementById(id);
if (typeof CHARS === 'undefined' || typeof MCU === 'undefined' || typeof QUOTES === 'undefined' || typeof compare === 'undefined' || typeof morph === 'undefined' || typeof room === 'undefined' || typeof account === 'undefined') {
  $('broken').hidden = false;
  throw Error('data.js, mcu.js, quotes.js, game.js, morph.js, room.js or account.js did not load');
}

// Everything that differs between games. To add one: build its data file, give it clues in game.js, and list it here.
const GAMES = {
  op: {
    name: 'One Piece', cover: ['Monkey D. Luffy', 'Roronoa Zoro', 'Nami'], tagline: tr("Who's that pirate?"), crowned: tr('The Drums of Liberation!'), boss: ['Nika', 'Gear 5', 'Monkey D. Luffy'], chars: CHARS, steps: ARCS, pins: PINS, clues: CLUES.op,
    store: 'wtp-', first: 0, // storage prefix, and the day number of daily #1
    poster: [tr('Wanted'), tr('Name unknown')], stats: tr('Your voyage'), step: 'arc', debut: tr('First appears: '),
    legend: [tr('Female'), tr('Mythical Zoan'), tr('East Blue'), 174 + tr(' cm'), '3B'],
    spoilers: tr('Spoilers: clues use the latest manga chapters.'),
    owner: 'Eiichiro Oda, Shueisha or Toei', wiki: ['One Piece Wiki', 'https://onepiece.fandom.com'],
  },
  mcu: {
    name: 'MCU', cover: ['Doctor Doom', 'Iron Man', 'Spider-Man'], tagline: tr("Who's behind the mask?"), crowned: tr('Kneel before the Emperor.'), boss: ['Doctor Doom', 'Emperor Doom', 'Doctor Doom'], chars: MCU.CHARS, steps: MCU.TITLES, pins: MCU.PINS, clues: CLUES.mcu,
    store: 'wtp-mcu-', first: 357, // December 24, 2026
    poster: [tr('Case file'), tr('Identity unknown')], stats: tr('Your record'), step: 'title', debut: tr('First seen: '),
    legend: [tr('Female'), tr('Asgardian') + ', ' + tr('Human'), 'Earth-616', 'Endgame', 'Thor'],
    spoilers: tr('Spoilers: covers films and shows up to VisionQuest, but not Avengers: Doomsday, so Status is from before that film.'),
    owner: 'Marvel or Disney', wiki: ['MCU Wiki', 'https://marvelcinematicuniverse.fandom.com'],
  },
};
let gameId, G, byName, AZ;
const link = p => gameId === 'op' ? '#' + p : p === 'home' ? '#' + gameId : `#${gameId}/${p}`; // One Piece keeps its original links
const LEVELS = {
  known: { name: tr('Well-known'), note: tr('The famous faces') },
  mid: { name: tr('Deep cuts'), note: tr('For regular readers') },
  all: { name: tr('Everyone'), note: tr('Brutal') },
};
const inLevel = k => k === 'all' ? G.chars : G.chars.filter(c => c[k]);
const MARK = { hit: '✓', near: '~', miss: '✕', up: '▲', down: '▼' };
const SAY = { hit: tr('match'), near: tr('partly right'), miss: tr('wrong'), up: tr('answer is higher or later'), down: tr('answer is lower or earlier') };
const EMOJI = { hit: '🟩', near: '🟨', miss: '⬛', up: '🔼', down: '🔽' };
const plural = (n, word) => lang === 'th' ? tr('# ' + word, n) : `${n} ${word}${n === 1 ? '' : word.endsWith('s') ? 'es' : 's'}`;

// ---------- storage (keys kept from the first version, so saved games carry over) ----------
const KEYS = ['daily', 'practice', 'room', 'stats', 'pool', 'log', 'bosses', 'ladder', 'weekly'];
const keyOf = k => (['prefs', 'me', 'wanted', 'duels'].includes(k) ? 'wtp-' : G.store) + k; // settings are shared by all games
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(keyOf(k))) ?? d; } catch { return d; } },
  round(k) { const s = store.get(k); return Array.isArray(s?.guesses) ? s : null; }, // damaged saves count as none
  log() { const l = store.get('log'); return Array.isArray(l) ? l.filter(r => r?.name) : []; },
  stats() { return { streak: 0, best: 0, ...store.get('stats') }; },
  set(k, v) { try { localStorage.setItem(keyOf(k), JSON.stringify(v)); } catch {} if (k === 'wanted' || k === 'duels' || JOIN[k]) later(); },
  forget() { try { localStorage.removeItem('wtp-me'); } catch {} }, // another player may be next here
  clear(out) { try { if (!out) localStorage.removeItem('wtp-prefs'); // whoever only logs out keeps the settings
    localStorage.removeItem('wtp-wanted'); localStorage.removeItem('wtp-duels'); for (const g of Object.values(GAMES)) KEYS.forEach(k => localStorage.removeItem(g.store + k)); } catch {} },
};
const everywhere = k => Object.values(GAMES).map(g => { try { return JSON.parse(localStorage.getItem(g.store + k)); } catch { return null; } }); // the same record of every game
const prefs = () => ({ motion: true, poster: true, sound: true, ...store.get('prefs') });
const moving = () => prefs().motion && !matchMedia('(prefers-reduced-motion: reduce)').matches;
const level = () => LEVELS[store.get('pool')] ? store.get('pool') : 'known';

// ---------- small DOM helpers ----------
function el(tag, props = {}, ...kids) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
}
const NO_FACE = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><text x="5" y="7.5" font-size="7" text-anchor="middle" fill="#b3c2cf">?</text></svg>');
function face(c, size = 160, loading = 'lazy') {
  const i = el('img', { className: 'face', alt: '', loading, referrerPolicy: 'no-referrer', src: c.img.replace('/160', '/' + size) });
  i.onerror = () => { i.onerror = null; i.src = NO_FACE; };
  return i;
}
function tile(label, value, result, i = 0) {
  const mark = el('b', { textContent: MARK[result] });
  mark.setAttribute('role', 'img');
  mark.setAttribute('aria-label', SAY[result]);
  const t = el('div', { className: 'tile ' + result }, ...(label ? [el('span', { textContent: label })] : []), value, mark);
  t.style.setProperty('--i', i);
  return t;
}
// The picture hint: a few points from the sheet that art/hints.html makes, never the real picture, whose address holds the name.
function dots(c, n) {
  const N = 12, cols = Math.ceil(Math.sqrt(G.chars.length)), i = G.chars.indexOf(c), pic = el('canvas', { width: n, height: n }), sheet = new Image();
  sheet.onload = () => { const x = pic.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(sheet, i % cols * N, Math.floor(i / cols) * N, N, N, 0, 0, n, n); };
  sheet.src = `hint-${gameId}-${faceOrder(G.chars)}.webp`;
  pic.setAttribute('role', 'img');
  return pic;
}
const pairs = (cls, rows) => el('dl', { className: cls }, ...rows.map(([k, v, c]) =>
  el('div', { className: c || '' }, el('dt', { textContent: k }), el('dd', { textContent: v }))));

async function copyText(button, text) {
  try { await navigator.clipboard.writeText(text); button.textContent = tr('Copied'); }
  catch { prompt(tr('Copy your result:'), text); }
}
const wait = ms => new Promise(ok => setTimeout(ok, ms));

function ask(title, text, ok) {
  $('askTitle').textContent = title; $('askText').textContent = text; $('askOk').textContent = ok;
  const d = $('ask');
  d.returnValue = '';
  d.showModal();
  return new Promise(done => d.addEventListener('close', () => done(d.returnValue === 'yes'), { once: true }));
}

// ---------- round ----------
// What rooms send in place of names. Each round has its own salt, so a seal says nothing about the next round.
const unseal = (text, salt) => { const m = new Map(G.chars.map(c => [seal(c.name, salt), c])); return text.split('\n').map(s => m.get(s)).filter(Boolean); };
let mode, today, answer, roundNo = 0, told = false, quiz = null, // told: this round is on the leaderboard. quiz: the timed game
  guesses = [], opened = [], over = '', turn = 0; // over: '', 'won' or 'lost'. turn: picks one of the character's quotes

function save() {
  const s = { guesses: guesses.map(c => c.name), hints: opened, turn, over };
  if (mode === 'daily') store.set('daily', { ...s, day: today });
  else if (mode === 'duel') { bout.hints = opened; push(guesses.map(c => c.name + '\n').join('') + (over ? `=${over}\n` : '')); }
  else if (mode === 'room') {
    store.set('room', { ...s, code: room.code, n: roundNo, told, ...(quiz && { i: quiz.i, right: quiz.right, wrong: quiz.wrong }) });
    room.report({ n: roundNo, state: over || 'play', count: quiz ? quiz.right.length : s.guesses.length, guesses: quiz ? '' : guesses.map(c => seal(c.name, room.tree.round.turn)).slice(-250).join('\n') });
  }
  else store.set('practice', { ...s, answer: answer.name });
}
const draw = pool => { const next = unplayed(pool, store.log().map(r => r.name)); return next[Math.floor(Math.random() * next.length)]; }; // the logbook knows who was played
function start(m, fresh) {
  mode = m; today = dayNumber(); quiz = null;
  $('play').classList.remove('timed'); $('minute').hidden = $('mSeen').hidden = true;
  let s;
  if (mode === 'daily') {
    answer = dailyCharacter(G.chars, today, G.pins);
    s = store.round('daily');
    if (s?.day !== today) s = null;
  } else if (mode === 'room') {
    const r = room.tree.round;
    roundNo = r.n; answer = unseal(r.answer, r.turn)[0];
    s = store.round('room');
    if (s?.code !== room.code || s.n !== r.n) s = null;
    told = !!s?.told;
  } else if (mode === 'duel') {
    const r = readRun(bout, bout.plan);
    answer = bout.plan.answer; s = { guesses: r.guesses, over: r.over, hints: bout.hints };
  } else {
    s = fresh ? null : store.round('practice');
    answer = s && byName.get(s.answer);
    if (!answer) {
      s = null;
      answer = draw(inLevel(level()));
    }
  }
  guesses = (s?.guesses || []).map(n => byName.get(n)).filter(Boolean);
  opened = HINTS.filter(h => Array.isArray(s?.hints) && s.hints.includes(h.kind) && guesses.length >= h.at).map(h => h.kind); // a saved hint still has to be earned
  over = s?.over || '';
  turn = mode === 'daily' ? today : mode === 'duel' ? bout.run.seed % 1000 : mode === 'room' ? room.tree.round.turn : s ? s.turn || 0 : Math.floor(Math.random() * 1000);
  $('board').replaceChildren(...guesses.map(c => row(c)).reverse());
  $('q').value = '';
  closeList();
  render();
}
function finish(result) {
  over = result;
  if (mode === 'daily') {
    const s = store.stats();
    s.streak = result === 'won' ? (s.last === today - 1 ? s.streak + 1 : 1) : 0;
    s.best = Math.max(s.best, s.streak); s.last = today;
    store.set('stats', s);
  }
  record({ mode, day: today, name: answer.name, won: result === 'won', n: guesses.length });
}
// ponytail: keeps the last 1000 rounds; localStorage would hold far more if anyone gets there
const record = r => store.set('log', [...store.log(), r].slice(-1000));

function guess(c) {
  if (mode === 'daily' && today !== dayNumber()) { start('daily'); return say(tr('A new day started, so here is a new character.')); }
  $('q').value = '';
  closeList();
  if (over || guesses.includes(c)) return;
  guesses.push(c);
  const li = row(c, true);
  $('board').prepend(li);
  if (c === answer) finish('won');
  save(); render(true);
  if (!over && compare(c, answer, G).every(t => t.result === 'hit')) say(tr("Every clue matches, but it isn't {0}. Someone very similar!", c.name));
  if (matchMedia('(max-width: 760px)').matches) (over ? $('end') : li).scrollIntoView({ block: 'start', behavior: prefs().motion ? 'smooth' : 'auto' });
}
async function newPractice(k = level()) {
  const s = store.round('practice');
  const busy = s && !s.over && s.guesses.length;
  if (busy && !await ask(tr('Leave this round?'), tr('You have {0} in your current practice round. Starting another level drops it.', plural(s.guesses.length, 'guess')), tr('Start new round'))) return false;
  store.set('pool', k);
  start('practice', true);
  save();
  return true;
}

// ---------- drawing the round ----------
function row(c, isNew) {
  return el('li', { className: isNew ? 'new' : '' },
    el('div', { className: 'who' }, face(c, 160, 'eager'), c.name),
    ...compare(c, answer, G).map((t, i) => tile(t.label, t.value, t.result, i)));
}
function say(text, warn = false) {
  $('status').textContent = text;
  $('status').className = warn ? 'warn' : '';
}
const BLANK = '<svg viewBox="0 0 100 74" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path fill="var(--ink)" d="M14 74c2-14 12-20 26-23v-5c-7-4-11-12-11-22 0-14 8-22 21-22s21 8 21 22c0 10-4 18-11 22v5c14 3 24 9 26 23z"/><text x="50" y="35" font-size="26" text-anchor="middle" fill="var(--sand)" font-family="Dela Gothic One, sans-serif">?</text></svg>';
function drawPoster(fresh) {
  const show = prefs().poster || !!over;
  $('poster').hidden = !show;
  $('poster').parentElement.classList.toggle('no-poster', !show);
  if (!show) return;
  const facts = deduce(over ? [...guesses, answer] : guesses, answer, G);
  const before = fresh ? deduce(guesses.slice(0, -1), answer, G) : facts;
  const photo = el('div', { className: 'photo' });
  if (over) photo.append(face(answer, 420, 'eager')); else photo.innerHTML = BLANK;
  const list = pairs('', facts.map(f => [f.label, f.text || '?']));
  list.querySelectorAll('dd').forEach((dd, i) => {
    dd.classList.toggle('sure', !!facts[i].sure);
    dd.classList.toggle('fresh', facts[i].text !== before[i].text);
    dd.style.setProperty('--i', i);
  });
  $('poster').classList.toggle('found', !!over);
  $('poster').replaceChildren(el('h2', { textContent: G.poster[0] }), photo,
    el('p', { className: 'name', textContent: over ? answer.name : G.poster[1] }), list);
}
function drawHints() {
  $('hints').hidden = !!over;
  if (over) return $('hints').replaceChildren();
  const lines = QUOTES[gameId][answer.name], quote = lines?.[turn % lines.length];
  $('hints').replaceChildren(...hints(guesses.length, opened, quote).map(h => {
    if (!h.open) return el('button', { className: 'btn', disabled: h.left > 0, onclick: () => openHint(h.kind) }, tr(h.name),
      el('small', { textContent: h.left ? plural(h.left, 'more guess') : tr('Open hint') }));
    if (h.kind === 'quote') {
      const thai = lang === 'th' && QUOTES_TH[quote];
      return el('blockquote', {}, `“${thai || quote}”`, ...(thai ? [el('small', { lang: 'en', textContent: quote })] : []));
    }
    const pic = dots(answer, h.kind === 'clearer' ? 12 : 6);
    pic.setAttribute('aria-label', tr('{0} of the answer', tr(h.name)));
    return el('div', { className: 'blur ' + h.kind }, pic);
  }));
}
function openHint(kind) {
  if (mode === 'daily' && today !== dayNumber()) { start('daily'); return say(tr('A new day started, so here is a new character.')); }
  if (hints(guesses.length, opened, true).some(h => h.kind === kind && (h.left || h.open))) return;
  opened.push(kind);
  save(); drawHints();
  $('hints').focus({ preventScroll: true }); // the button that had focus is gone
}
function drawRoute() {
  const [lo, hi] = over ? [answer.arc, answer.arc] : arcRange(guesses, answer, G.steps);
  const tried = new Set(guesses.map(c => c.arc));
  const text = lo === hi ? G.steps[lo] : hi - lo + 1 === G.steps.length ? tr('could be any ' + G.step) : tr('{0} to {1}', G.steps[lo], G.steps[hi]);
  const stops = el('div', { className: G.steps.length > 40 ? 'stops many' : 'stops' }, ...G.steps.map((a, i) => el('i', {
    title: a,
    className: [i >= lo && i <= hi && 'in', tried.has(i) && 'tried', lo === hi && i === lo && 'here'].filter(Boolean).join(' '),
  })));
  stops.setAttribute('aria-hidden', 'true');
  $('route').replaceChildren(
    el('p', {}, G.debut + text, el('span', { textContent: lo === hi ? tr(G.step[0].toUpperCase() + G.step.slice(1) + ' found') : plural(hi - lo + 1, 'possible ' + G.step) })),
    stops,
    el('p', { className: 'ends' }, el('span', { textContent: G.steps[0] }), el('span', { textContent: G.steps.at(-1) })));
}
function untilMidnight() {
  const now = new Date(), next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const m = Math.max(1, Math.ceil((next - now) / 6e4));
  return m >= 60 ? tr('{0} h {1} min', Math.floor(m / 60), m % 60) : tr('{0} min', m);
}
const clock = () => el('time', { textContent: untilMidnight() }); // kept current by the timer at the bottom
const dailyNo = day => day - G.first + 1;
function streak() { // a missed day ends the streak even before the next game
  const s = store.stats();
  return { now: s.last >= dayNumber() - 1 ? s.streak : 0, best: s.best };
}
function render(fresh) {
  const n = guesses.length, daily = mode === 'daily';
  $('pTitle').textContent = daily ? tr('{0} daily #{1}', G.name, dailyNo(today)) : mode === 'room' ? tr('Room {0}', room.code) : mode === 'duel' ? tr('Duel with {0}', bout.d.name) : tr('{0} practice', G.name);
  say(over ? tr('Round finished.') : mode === 'duel' && !n ? tr('Game 1 of 2. Fewer guesses win, and the clock is running.') : n ? tr('{0} so far. No limit.', plural(n, 'guess')) : tr('Guess as many times as you like.'));
  $('poolBox').hidden = mode !== 'practice';
  $('room').hidden = mode !== 'room';
  $('play').classList.remove('lobby');
  document.querySelectorAll('[name=pool]').forEach(r => r.checked = r.value === level());
  $('finder').hidden = !!over;
  $('giveUp').hidden = !!over || !n;
  $('cols').hidden = !n;
  $('blank').hidden = !!n || !!over;
  $('end').hidden = !over;
  drawPoster(fresh);
  drawHints();
  drawRoute();
  if (mode === 'room') return drawRoom(true);
  if (!over) return $('end').replaceChildren();
  if (mode === 'duel') return drawHalf(n, fresh);

  const st = streak();
  $('end').className = 'result ' + over;
  $('end').replaceChildren(
    el('div', {},
      el('h2', { textContent: over === 'won' ? tr('Found in {0}', plural(n, 'guess')) : tr('It was {0}', answer.name) }),
      el('p', {}, ...(daily ? [tr('Streak {0}, best {1}. Next character in ', st.now, st.best), clock(), lang === 'th' ? '' : '.'] : [over === 'won' ? tr('{0} is in your logbook.', answer.name) : tr('The trail went cold. Try another one.')])),
      ...(over === 'won' ? [el('p', {}, raised(reward({ won: true, n, mode }), fresh))] : [])),
    el('nav', { ariaLabel: tr('Next steps') },
      daily ? el('button', { className: 'btn gold', textContent: tr('Play practice'), onclick: () => location.hash = link('practice') })
        : el('button', { className: 'btn gold', textContent: tr('Next character'), onclick: () => { newPractice(); $('q').focus(); } }),
      el('button', { className: 'btn', textContent: tr('Copy result'), onclick: copy })));
}
function copy(e) {
  const lines = guesses.map(g => compare(g, answer, G).map(t => EMOJI[t.result]).join(''));
  const shown = lines.length > 10 ? [...lines.slice(0, 4), '...', ...lines.slice(-5)] : lines;
  const text = [`MaxDle ${G.name}, ${mode === 'daily' ? tr('daily #{0}', dailyNo(today)) : mode === 'room' ? tr('Room {0}', room.code) : mode === 'duel' ? tr('duel') : tr('practice')}: ${over === 'won' ? plural(guesses.length, 'guess') : tr('gave up')}${opened.length ? ', ' + plural(opened.length, 'hint') : ''}`, ...shown].join('\n');
  copyText(e.target, text);
}

// ---------- racing friends in a room (the connection is in room.js) ----------
const secret = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
const me = () => { const m = store.get('me'); return { id: m?.id || secret(), key: m?.key || secret(), name: m?.name || '' }; };
let roomShown = '';
function syncRoom() { // something changed: a player, a guess, a new round or the connection
  const r = room.tree.round;
  if (!r) return drawLobby();
  if (room.tree.mode === 'raid') return syncRaid();
  if (mode === 'room' && roundNo === r.n) { if (over) tell(); return drawRoom(); }
  if (mode === 'room' && roundNo && !over && guesses.length) tell(true); // the round ended before this player did
  if (room.tree.mode === 'minute') return startMinute();
  if (!unseal(r.answer || '', r.turn).length) return drawLobby(tr('Your game is out of date. Reload the page.'));
  if ($('ask').open) $('ask').close(''); // a question about the last round
  start('room');
  if (over) tell();
  if (guesses.length || over) save(); // tell the others again, in case the last guess never arrived
}
// Adds the finished round to the leaderboard, once, and only if there was someone to play against.
function tell(cut) {
  const { players, winner } = standings(room.tree, room.now()), mine = players.find(p => p.id === me().id), n = quiz ? quiz.right.length + quiz.wrong : guesses.length;
  if (told || !n || !cut && !quiz && !mine?.done) return; // the server decides who was first, so wait for its answer
  told = true;
  if (!cut) store.set('room', { ...store.round('room'), told });
  if (players.filter(p => p.online || p.count).length > 1) room.score(me(), !cut && winner?.id === me().id, n);
}
function drawLobby(problem) {
  quiz = null; $('play').classList.remove('timed');
  mode = 'room'; roundNo = 0; answer = null; guesses = []; over = '';
  $('play').classList.add('lobby');
  $('room').hidden = false; $('poolBox').hidden = $('giveUp').hidden = true;
  $('pTitle').textContent = tr('Room {0}', room.code);
  const raids = room.tree.mode === 'raid', t = problem || [raids ? tr('Boss raid') : tr(room.tree.mode === 'minute' ? 'Name them fast' : 'First to find'), GAMES[room.tree.game].name, LEVELS[room.tree.level].name, raids ? tr('everyone against {0}', G.boss[0]) : tr('first to {0} points wins', goal(room.tree))].join(', ');
  if ($('status').textContent !== t) say(t, !!problem);
  drawRoom();
}
function drawRoom(all) {
  const { players, host, winner, champion } = standings(room.tree, room.now()), id = me().id, lead = host?.id === id, going = !!room.tree.round;
  const shown = JSON.stringify([players, host?.id, winner?.id, room.offline, over, going]);
  if (!all && shown === roomShown) return; // only "still here" signs came in
  roomShown = shown;
  $('room').classList.toggle('racing', going && !over);
  $('roomNext').hidden = !lead || going && !over;
  $('roomTime').hidden = $('roomNext').hidden || room.tree.mode !== 'minute';
  $('roomNext').textContent = champion ? tr('Play again') : going ? tr('Next round') : room.tree.mode === 'raid' ? tr('Start the raid') : tr('Start the race');
  $('roomNote').textContent = room.offline ? tr('Connection lost. Trying again...') : lead ? (!going ? tr('Send the link to your friends, then start.') : champion && over ? tr('Everyone starts again at 0 points.') : '') : going && !over || !host ? '' : tr('Waiting for {0} to start.', host.name);
  $('champion').hidden = !champion;
  $('champion').textContent = !champion ? '' : champion.id === id ? tr('🏆 You are the champion with {0} points!', champion.points) : tr('🏆 {0} is the champion with {1} points!', champion.name, champion.points);
  if (champion) players.sort((a, b) => (b.slot === champion.slot) - (a.slot === champion.slot) || b.points - a.points); // the final ranking
  $('racers').replaceChildren(...players.map(p => {
    const first = p.slot === (champion || winner)?.slot; // the trophy: this round's, or the whole game's
    const state = quiz ? (!p.online && !p.count ? tr('Away') : plural(p.count, 'name')) : !p.online && p.state === 'play' ? tr('Away') : p.state === 'won' ? '✓ ' + plural(p.count, 'guess') : p.state === 'lost' ? tr('Gave up') : going ? plural(p.count, 'guess') : p.slot === host?.slot ? tr('Host') : tr('Ready');
    return el('li', { className: [first && 'first', !p.online && 'away'].filter(Boolean).join(' ') },
      el('b', { textContent: (first ? '🏆 ' : '') + p.name + (p.id === id ? tr(' (you)') : '') }), el('span', { textContent: state + (p.gain ? ` +${p.gain}` : '') }), el('span', { textContent: room.tree.mode === 'raid' ? '' : `${p.points}/${goal(room.tree)}`, title: tr('Points') }),
      ...(over && p.guesses && p.id !== id ? [el('small', { textContent: unseal(p.guesses, room.tree.round.turn).map(c => c.name).join(', ') })] : [])); // others' guesses would give clues away before that
  }));
  if (!going) return;
  if (quiz) return drawMinuteEnd(winner, id);
  if (!over) {
    if (winner && winner.id !== id) say(tr('{0} found it first. Keep going: finding it now is worth {1}.', winner.name, plural(prize(players.filter(p => p.gain).length), 'point')));
    return $('end').replaceChildren();
  }
  const mine = players.find(p => p.id === id)?.gain;
  $('end').className = 'result ' + over;
  $('end').replaceChildren(el('div', {}, el('h2', { textContent: over === 'won' ? tr('Found in {0}', plural(guesses.length, 'guess')) : tr('It was {0}', answer.name) }),
    el('p', { textContent: !winner ? tr('Nobody has found it yet.') : winner.id === id ? tr('You were first: {0} for you!', plural(mine, 'point')) : tr('{0} was first.', winner.name) + (mine ? ' ' + tr('You get {0}.', plural(mine, 'point')) : '') })),
    el('nav', { ariaLabel: tr('Next steps') }, el('button', { className: 'btn', textContent: tr('Copy result'), onclick: copy })));
}
const timeName = s => s < 60 ? plural(s, 'second') : plural(s / 60, 'minute');
$('roomTime').append(...TIMES.map(s => el('label', {}, el('input', { type: 'radio', name: 'roomT', className: 'sr', value: s, checked: s === 60 }), timeName(s))));
$('roomNext').onclick = async () => {
  const n = room.tree.round?.n, here = standings(room.tree, room.now()).players.filter(p => p.online), busy = raid?.ended ? 0 : here.filter(p => n && p.state === 'play').length;
  if (busy && !await ask(tr('Start the next round?'), tr('Still searching: {0}. Their round ends now.', plural(busy, 'player')), tr('Next round'))) return;
  if (!room.tree || room.tree.round?.n !== n) return; // it already started
  const timed = room.tree.mode === 'minute', seen = Math.max(quiz ? quiz.i + 1 : 0, ...standings(room.tree, room.now()).players.map(p => n ? p.count + 1 : 0)); // pictures shown in the last round
  try { await room.next(room.tree.mode === 'raid' ? { turn: 0, answer: String(BOSS.raid * here.length) } : timed ? { turn: (room.tree.round?.turn || 0) + seen, answer: $('roomTime').querySelector(':checked').value } : (turn => ({ turn, answer: seal(draw(inLevel(room.tree.level)).name, turn) }))(Math.floor(Math.random() * 1e9))); }
  catch { $('roomNote').textContent = tr("That didn't work. Check your connection and try again."); }
};
$('roomLink').onclick = async e => {
  const b = e.target, text = location.href;
  try { await navigator.clipboard.writeText(text); b.textContent = tr('Copied'); setTimeout(() => b.textContent = tr('Copy invite link'), 2000); }
  catch { prompt(tr('Copy invite link'), text); }
};
$('roomLeave').onclick = () => location.hash = link('friends');
room.onchange = syncRoom;
room.onclosed = () => { location.hash = link('friends'); roomProblem('missing'); };
const roomProblem = why => {
  const box = $(why === 'missing' || why === 'full' ? 'fCode' : 'fName'); // the message goes under the field it is about
  box.parentElement.after($('fStatus'));
  if (why === 'taken' || why === 'letters') box.focus();
  $('fStatus').textContent = why === 'letters' ? tr("Names can't contain . $ # [ ] or /") : why === 'missing' ? tr('That room does not exist or has closed.') : why === 'full' ? tr('That room is full.') : why === 'taken' ? tr('Someone already uses that name. Pick another one.') : tr("That didn't work. Check your connection and try again.");
};

async function drawFriends(code = address()[2]) {
  const who = me();
  if (code && who.name) { // the link alone is enough to walk in
    showView('play');
    $('play').classList.add('lobby'); $('room').hidden = $('poolBox').hidden = $('giveUp').hidden = true;
    $('pTitle').textContent = tr('Room {0}', code); say(tr('Connecting...'));
    try {
      await room.claim(who);
      if (address()[2] !== code) return; // went elsewhere meanwhile
      if (!await room.join(code, who)) return;
      if (room.tree.game !== gameId) return location.replace(roomHash(room.tree.game, code));
      roundNo = 0; return syncRoom();
    } catch (e) {
      roomProblem(e.message);
      if (e.message === 'taken') { $('fName').value = who.name; store.set('me', { ...who, name: who.name = '' }); }
    }
  }
  showView('friends');
  $('fName').parentElement.hidden = account.on;
  $('fName').value ||= who.name;
  $('fCode').value = code || '';
  $('fCreate').hidden = !!code && !who.name; // invited: only the name is missing
  $('fName').setAttribute('form', $('fCreate').hidden ? 'fJoin' : 'fCreate');
  const now = $('fLevels').querySelector(':checked')?.value || level();
  const pick = (box, name, now, list, onchange) => $(box).replaceChildren($(box).firstElementChild, ...list.map(([value, ...kids]) => el('label', {}, el('input', { type: 'radio', className: 'sr', name, value, checked: value === now, onchange }), ...kids)));
  if (!$('fGames').querySelector('label')) pick('fGames', 'fGame', gameId, Object.entries(GAMES).map(([k, g]) => [k, el('span', { className: 'cover' }, ...g.cover.map(n => face(g.chars.find(c => c.name === n), 160, 'eager'))), el('b', { textContent: g.name })]), e => {
    const y = scrollY; // the whole page changes to that game, but stays where it is
    history.replaceState(null, '', e.target.value === 'op' ? '#friends' : `#${e.target.value}/friends`);
    route(); scrollTo(0, y);
  });
  $('fGames').querySelector(`[value=${gameId}]`).checked = true;
  pick('fLevels', 'fLevel', now, Object.entries(LEVELS).map(([k, l]) => [k, el('span', {}, el('b', { textContent: l.name }), el('small', { textContent: tr('{0} characters', inLevel(k).length) }))]));
}
const roomHash = (game, code) => (game === 'op' ? '#friends/' : `#${game}/friends/`) + code;
const myName = async () => {
  if (account.on) return me().name; // it belongs to the account
  const name = $('fName').value.normalize('NFC').replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim();
  $('fName').value = name;
  if (!$('fName').reportValidity()) return '';
  if (/[.$#[\]/]/.test(name)) { roomProblem('letters'); return ''; }
  const who = { ...me(), name };
  try { await room.claim(who); } catch (e) { roomProblem(e.message); return ''; }
  store.set('me', who);
  return name;
};
$('fJoin').onsubmit = async e => {
  e.preventDefault(); $('fStatus').textContent = '';
  const code = $('fCode').value.toUpperCase();
  if (!await myName()) return;
  if (address()[2] === code) drawFriends(); else location.hash = roomHash(gameId, code);
};
$('fCreate').onsubmit = async e => {
  e.preventDefault(); $('fStatus').textContent = '';
  const b = e.submitter || $('fCreate').lastElementChild, { fGame: game, fMode: mode, fLevel: level } = Object.fromEntries(new FormData($('fCreate')));
  b.disabled = true;
  if (await myName()) try { location.hash = roomHash(game, await room.create({ game, mode, level })); } catch (e) { roomProblem(e.message); }
  b.disabled = false;
};
$('hFriends').onclick = () => location.hash = link('friends');
$('hBoss').onclick = () => location.hash = link('boss');
$('hDuel').onclick = () => location.hash = link('duel');
$('hWeek').onclick = () => location.hash = link('week');
$('hHigher').onclick = () => location.hash = link('higher');
$('hLeaders').onclick = $('fLeaders').onclick = () => location.hash = link('leaders');

// ---------- timed mode: the same pictures in the same order for everyone, on the server's clock ----------
function startMinute() {
  const r = room.tree.round;
  let s = store.round('room');
  if (s?.code !== room.code || s.n !== r.n) s = null;
  if ($('ask').open) $('ask').close('');
  mode = 'room'; roundNo = r.n; answer = null; guesses = []; opened = []; over = ''; told = !!s?.told;
  quiz = { list: lineup(inLevel(room.tree.level), room.tree.made, r.turn), i: s?.i || 0, right: s?.right || [], wrong: s?.wrong || 0, pics: new Map(), time: lasts(r), end: r.at + READY + lasts(r), live: false };
  $('roomTime').querySelector(`[value="${quiz.time / 1000}"]`).checked = true;
  $('play').classList.remove('lobby'); $('play').classList.add('timed');
  $('room').hidden = $('minute').hidden = false;
  $('poolBox').hidden = $('giveUp').hidden = $('mSeen').hidden = true;
  $('pTitle').textContent = tr('Room {0}', room.code); say(tr('Who is this?'));
  $('mName').value = ''; $('mSay').textContent = ''; $('mPic').replaceChildren();
  $('mName').disabled = $('mSkip').disabled = true;
  loadAhead();
  drawRoom(true); tick();
}
// A picture's address holds the name. So pictures load in mixed-up groups, long before their turn, and the page shows only their points.
// If the picture host refuses to let a script read one, it is shown the plain way: better a picture that can be looked up than none.
function loadAhead() {
  const at = n => quiz.list[n % quiz.list.length], pics = quiz.pics;
  if (pics.has(at(quiz.i + 4))) return;
  const group = Array.from({ length: 12 }, (_, k) => at(quiz.i + k)).filter(c => !pics.has(c));
  shuffled(group, Math.floor(Math.random() * 1e9)).forEach(c => pics.set(c, fetch(c.img.replace('/160', '/420'), { referrerPolicy: 'no-referrer' }).then(r => r.ok ? r.blob() : Promise.reject()).catch(() => { face(c, 420, 'eager'); })));
}
function nextPicture() {
  const c = quiz.list[quiz.i % quiz.list.length];
  const pic = el('canvas', { className: 'face' });
  pic.setAttribute('role', 'img'); pic.setAttribute('aria-label', tr('Who is this?'));
  loadAhead();
  quiz.pics.get(c).then(createImageBitmap).then(p => { pic.width = p.width; pic.height = p.height; pic.getContext('2d').drawImage(p, 0, 0); })
    .catch(() => { const plain = face(c, 420, 'eager'); plain.alt = tr('Who is this?'); pic.replaceWith(plain); });
  $('mPic').replaceChildren(pic);
  $('mCount').textContent = plural(quiz.right.length, 'name');
  $('mName').value = '';
}
function tick() {
  if (!quiz || over || !room.tree) return;
  const left = quiz.end - room.now();
  if (left <= 0) {
    over = 'over'; save();
    const n = roundNo;
    setTimeout(() => { if (quiz && roundNo === n && room.tree) { drawRoom(); tell(); } }, 3000); // the others' last answers are still on their way
    return drawRoom(true);
  }
  $('mClock').textContent = Math.ceil((left > quiz.time ? left - quiz.time : left) / 1000);
  $('mClock').className = left > quiz.time ? 'soon' : left < 10e3 ? 'last' : '';
  if (left > quiz.time) { $('mCount').textContent = tr('Get ready') + ': ' + timeName(quiz.time / 1000); return; }
  if (!quiz.live) {
    quiz.live = true; $('mName').disabled = $('mSkip').disabled = false;
    nextPicture(); $('mName').focus();
    if (matchMedia('(max-width: 760px)').matches) $('minute').scrollIntoView();
  }
}
setInterval(tick, 200);
$('mForm').onsubmit = e => {
  e.preventDefault(); tick();
  const typed = $('mName').value.trim(), c = quiz?.list[quiz.i % quiz.list.length];
  if (!quiz?.live || over || !typed) return;
  if (names(c, typed, quiz.list)) { quiz.right.push(c.name); quiz.i++; $('mSay').textContent = '✓ ' + c.name; $('mSay').className = 'yes'; nextPicture(); }
  else { quiz.wrong++; $('mSay').textContent = tr('Not {0}. Try again or skip.', typed); $('mSay').className = 'no'; $('mName').select(); }
  save(); $('mName').focus();
};
$('mForm').onmousedown = e => { if (e.target !== $('mName')) e.preventDefault(); }; // Guess and Skip keep the phone keyboard open
$('mSkip').onclick = () => {
  if (!quiz?.live || over) return;
  $('mSay').textContent = tr('That was {0}.', quiz.list[quiz.i % quiz.list.length].name); $('mSay').className = '';
  quiz.i++; save(); nextPicture(); $('mName').focus();
};
function drawMinuteEnd(winner, id) {
  if (!over) return $('end').replaceChildren(), $('end').hidden = true;
  $('minute').hidden = true; $('end').hidden = $('mSeen').hidden = false;
  say(tr('Time is up.'));
  const won = winner?.id === id;
  $('end').className = 'result' + (won ? ' won' : '');
  $('end').replaceChildren(el('div', {}, el('h2', { textContent: tr('You named {0}', quiz.right.length) }),
    el('p', { textContent: !winner ? tr('Nobody scored this round.') : won ? tr('You won. One point for you!') : tr('{0} won with {1}.', winner.name, winner.count) })));
  $('mSeen').replaceChildren(...quiz.list.slice(0, Math.min(quiz.i + 1, quiz.list.length)).map(c => { const ok = quiz.right.includes(c.name); return el('li', { className: ok ? 'yes' : '' }, face(c), (ok ? '✓ ' : '') + c.name); }));
}

// ---------- boss fight: quick questions against the one in the scene (what is seen of him: backdrop.js) ----------
let duel = null; // the fight that is going on
const HEART = ['♥', '♡'], life = n => HEART[0].repeat(n) + HEART[1].repeat(BOSS.hearts - n), secs = ms => (ms / 1000).toFixed(1);
const ASK = { face: tr('Who is this?'), quote: tr('Who said this?'), first: tr('Who appeared first?'), bounty: tr('Whose bounty is the highest?'), seen: tr('Who is in the most movies and series?') };
const PROOF = { first: c => G.steps[c.arc], bounty: c => fmtBounty(c.bounty), seen: c => plural(c.seen.length, 'title') }; // shown once the answer is in
const bitmap = c => fetch(c.img.replace('/160', '/420'), { referrerPolicy: 'no-referrer' }).then(r => r.ok ? r.blob() : Promise.reject()).then(createImageBitmap);
const noise = (...score) => { const k = music.level / 50; if (moving()) sound.play(score.map(([n, at, v, ...how]) => [n, at, v * k, ...how])); };
function blocks(pic, img, n) { // the upper square of a picture, n blocks across; without n, all of it
  const w = Math.min(img.width, img.height), x = pic.getContext('2d'), small = el('canvas', { width: n || pic.width, height: n || pic.width }), y = small.getContext('2d');
  y.imageSmoothingQuality = 'high'; y.drawImage(img, (img.width - w) / 2, 0, w, w, 0, 0, small.width, small.width);
  x.imageSmoothingEnabled = false; x.clearRect(0, 0, pic.width, pic.width); x.drawImage(small, 0, 0, pic.width, pic.width);
}
const stage = paper => { $('bHero').classList.toggle('paper', !!paper); $('bHero').classList.remove('on'); $('bFoe').hidden = true; $('bTeam').hidden = $('bRanks').hidden = true; document.querySelectorAll('.torn').forEach(t => t.remove()); $('bCard').className = ''; };
function drawBoss() {
  stage();
  const b = store.get('bosses', {}), [first, second] = G.boss;
  $('bPanel').replaceChildren(el('h1', {}, tr('Boss fight'), el('span', { textContent: first })),
    el('p', { className: 'lead', textContent: tr('Answer fast: the quicker you are, the harder you hit. A wrong answer costs a heart, and you have {0}. At half health he changes.', BOSS.hearts) }),
    el('button', { className: 'play', onclick: () => fight(alone()) }, el('b', { textContent: tr('Start the fight') }), el('span', { textContent: b?.day >= dayNumber() ? tr('Bounty again tomorrow') : tr('Win {0} bounty', fmtBounty(PRIZE.boss)) })),
    ...(b?.won ? [el('p', { className: 'lead', textContent: tr('You have beaten {0} {1}. Best time: {2} s.', second, plural(b.won, 'time'), secs(b.best)) })] : []));
}
const alone = () => ({ names: G.boss, health: BOSS.health, done: async (me, panel) => {
  const [, second] = G.boss, won = !me.health, was = { won: 0, tries: 0, ...store.get('bosses') }, b = won ? fell(was, dayNumber()) : was, pays = b.paid !== was.paid, ms = Math.round(me.time), faster = won && (!b.best || ms < b.best), took = Math.round(100 * (1 - me.health / BOSS.health));
  b.tries++; if (faster) b.best = ms;
  store.set('bosses', b);
  if (won) { await fallen(morph.boss); if (page() !== 'boss') return; }
  const text = won ? tr('MaxDle boss fight: I beat {0} in {1} s {2}', second, secs(ms), life(me.hearts)) : tr('MaxDle boss fight: {0} stopped me. I took {1}% of his health.', me.changed ? second : G.boss[0], took);
  ended(panel, el('h1', {}, won ? tr('You won!') : tr('He won'), el('span', { textContent: won ? tr('{0} is beaten', second) : tr('You took {0}% of his health', took) })),
    el('p', { className: 'lead', textContent: won ? tr('Your time: {0} s.', secs(ms)) + ' ' + (faster && b.won > 1 ? tr('A new record!') : tr('Best time: {0} s.', secs(b.best))) : tr('Nobody hits harder than someone who tries again.') }),
    ...(won ? [el('p', { className: 'lead' }, pays ? raised(PRIZE.boss, true) : tr('He pays bounty once a day. Come back tomorrow.') + news())] : []),
    el('button', { className: 'play', onclick: () => fight(alone()) }, el('b', { textContent: won ? tr('Fight again') : tr('Try again') })),
    el('div', { className: 'levels pair' }, el('button', { onclick: e => copyText(e.currentTarget.firstChild, text) }, el('b', { textContent: tr('Copy result') })), el('button', { onclick: () => location.hash = link('logbook') }, el('b', { textContent: tr('Your poster') }))));
} });
const fallen = foe => { foe?.fall(); noise(['punch', 0, 1], ['punch', .35, .7], ['punch', .62, .8], ['shine', .66, .5]); return wait(moving() ? 1500 : 0); };
const ended = (panel, ...what) => { $('bFoe').hidden = true; $('bHero').classList.remove('on'); panel.replaceChildren(...what); panel.focus({ preventScroll: true }); };
// Every fight. What is special about one comes in o. names: his, and the one from half health on (without it he stays the same). health. start: what is different when it goes on after a reload. done: how it ends.
// poster: he is a picture (#bCard), not the one in the scene. kinds: what he asks. pool: whom he asks about. asks: the questions, when they are fixed; then a wrong answer costs nothing but the hit. shown and told: before and after every answer. left: his health, where others hit him too
async function fight(o) {
  const me = duel = { health: o.health, hearts: BOSS.hearts, time: 0, changed: 0, ...o.start }, on = () => duel === me, used = new Set(), [first, second] = o.names, panel = $('bPanel'), bar = $('bHealth'), foe = o.poster ? onPaper : morph.boss, half = o.health / 2;
  let kinds = [], at = 0;
  const make = () => {
    if (o.asks && at >= o.asks.length) return null;
    if (!kinds.length) kinds = mix(o.kinds || ASKS[gameId]);
    const q = o.asks ? o.asks[at++] : question(kinds.pop(), me.changed && Math.random() < .5 ? inLevel('mid') : o.pool || inLevel('known'), QUOTES[gameId], used), c = q.options[q.right]; // after he changed, half of the questions are about lesser known ones
    used.add(c.name); if (q.kind === 'face') q.picture = bitmap(c).catch(() => null); else q.options.forEach(o => face(o, 160, 'eager')); // on their way before the question shows
    return q;
  };
  const show = me.show = () => { $('bName').textContent = me.changed ? second : first; bar.style.setProperty('--p', me.health / o.health); bar.setAttribute('aria-valuemax', o.health); bar.setAttribute('aria-valuenow', me.health); };
  const middle = e => { const b = e.getBoundingClientRect(); return [b.right - 20, b.top + b.height / 2]; };
  function put(q) { // shows a question; answers with the choice (-1: too late, null: the fight is over) and the share of the time that was left
    const c = q.options[q.right], time = (o.asks ? DUEL.time : BOSS.time[me.changed]) + (q.kind === 'quote' ? BOSS.quote : 0), fuse = el('i'), pic = q.kind === 'face' && el('canvas', { width: 220, height: 220 });
    if (pic) { pic.setAttribute('role', 'img'); pic.setAttribute('aria-label', tr('Blurry picture')); }
    const thai = lang === 'th' && QUOTES_TH[q.quote], picks = q.options.map((o, i) => el('button', { onclick: () => me.answer?.(i) }, el('kbd', { textContent: i + 1 }), ...(pic ? [] : [face(o, 160, 'eager')]), el('span', {}, el('b', { textContent: o.name }), el('small'))));
    const hearts = el('span', { className: 'hearts', textContent: o.asks ? `${at + (o.before || 0)}/${DUEL.asks}` : life(me.hearts) }); if (!o.asks) { hearts.setAttribute('role', 'img'); hearts.setAttribute('aria-label', tr('Hearts left: {0}', me.hearts)); }
    panel.replaceChildren(el('div', { className: 'fuse' }, hearts, el('div', {}, fuse)), el('h2', { textContent: ASK[q.kind] }), ...(pic ? [el('div', { className: 'blocks' }, pic)] : q.quote ? [el('blockquote', { textContent: `“${thai || q.quote}”` })] : []), el('div', { className: 'picks' }, ...picks));
    panel.focus({ preventScroll: true });
    q.reveal = i => { picks.forEach((b, k) => { b.disabled = true; b.classList.toggle('yes', k === q.right); b.classList.toggle('no', k === i && k !== q.right); if (PROOF[q.kind]) b.querySelector('small').textContent = PROOF[q.kind](q.options[k]); }); if (pic && q.img) blocks(pic, q.img); };
    return new Promise(async done => {
      let left = 1, then = 0; me.stop = () => { me.answer = me.stop = null; done([null]); };
      if (pic) { q.img = await Promise.race([q.picture, wait(2500)]); if (!q.img) pic.replaceWith(dots(c, 12)); } // the picture did not come: the one from the hints
      if (!on() || !me.stop) return;
      o.shown?.();
      me.answer = i => { me.answer = me.stop = null; me.time += (1 - left) * time * 1000; done([i, left, picks[i < 0 ? q.right : i]]); };
      const tick = now => {
        if (!on() || !me.answer) return;
        if (then) left = Math.max(0, left - Math.min(100, now - then) / 1000 / time); then = now; // stands still while the page is hidden
        fuse.style.setProperty('--left', left); fuse.classList.toggle('last', left < .3);
        if (q.img) blocks(pic, q.img, Math.round(6 + 26 * (1 - left) ** 1.5)); // sharper and sharper, but waiting costs strength
        if (left) requestAnimationFrame(tick); else me.answer(-1);
      };
      requestAnimationFrame(tick);
    });
  }
  function number(at, text, big) { // how much it hurt, flying off him
    if (!at || !moving()) return;
    const box = $('bHero').getBoundingClientRect(), n = el('b', { className: big ? 'blow big' : 'blow', textContent: text });
    n.style.left = at[0] - box.left + 'px'; n.style.top = at[1] - box.top + 'px'; $('bHero').append(n); setTimeout(() => n.remove(), 1100);
  }
  foe?.calm(); // he starts as himself, whatever he was before
  $('bFoe').hidden = false; $('bHero').classList.add('on'); show();
  let q = make();
  while (on() && me.health && me.hearts && q) {
    const [i, left, button] = await put(q), right = i === q.right, hit = right ? blow(left) : 0; if (!on()) return;
    if (i === null) break; // the others finished him
    q.reveal(i); o.told?.(i, left, hit);
    if (right) {
      const hard = hit === blow(1), at = foe?.hit(middle(button), hard ? 1.6 : .6 + left);
      noise(['whoosh', 0, .25, .2], ['punch', .22, hard ? .75 : .45]); await wait(240); if (!on()) return;
      me.health = o.left ? o.left() : Math.max(second && !me.changed ? half : 0, me.health - hit); show(); number(at, hard ? tr('Critical! {0}', hit) : hit, hard);
    } else {
      foe?.strike(middle(button)); noise(['whoosh', 0, .3, .28], ['drum', .27, .8], ['punch', .27, .4]); await wait(280); if (!on()) return;
      if (!o.asks) { me.hearts--; const h = panel.querySelector('.hearts'); h.textContent = life(me.hearts); h.setAttribute('aria-label', tr('Hearts left: {0}', me.hearts)); }
      if (moving()) { panel.animate([0, -14, 11, -7, 4, 0].map(x => ({ transform: `translateX(${x}px)` })), 380); const b = $('bHero'); b.classList.remove('hurt'); void b.offsetWidth; b.classList.add('hurt'); }
    }
    if (second && !me.changed && me.hearts && me.health && me.health <= half) {
      await wait(650); if (!on()) return;
      panel.replaceChildren(el('h2', { textContent: tr('Something is happening to {0}...', first) })); panel.focus({ preventScroll: true });
      const changed = () => { if (!on()) return; me.changed = 1; show(); q = make(); panel.replaceChildren(el('h2', { textContent: tr('{0}! Less time, harder questions.', second) })); };
      if (foe) await foe.change(changed); else changed();
      await wait(1300); if (o.left) { me.health = o.left(); show(); } continue;
    }
    if (me.health && me.hearts) q = make();
    await wait(right ? 800 : 1700); if (o.left && on()) me.health = o.left();
  }
  if (!on()) return;
  duel = null; o.done(me, panel);
}
addEventListener('keydown', e => { if (duel?.answer && /^[1-4]$/.test(e.key) && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey) duel.answer(e.key - 1); });


// A foe on paper: the boss of the week, or a rival. He answers to the same calls as the one in the scene (morph.boss in backdrop.js).
const onPaper = {
  play(frames, ms) { if (moving()) $('bCard').animate(frames, ms); },
  calm() { $('bCard').className = ''; },
  hit([x, y], power) {
    const b = $('bCard').getBoundingClientRect(), to = [b.left + b.width / 2, b.top + b.height * .4], box = $('bHero').getBoundingClientRect();
    if (moving()) { const s = el('i', { className: 'shot' }); s.style.left = x - box.left + 'px'; s.style.top = y - box.top + 'px'; $('bHero').append(s); s.animate([{ transform: 'scale(.6)' }, { transform: `translate(${to[0] - x}px, ${to[1] - y}px) scale(${1 + power})` }], { duration: 220, easing: 'ease-in' }).onfinish = () => s.remove(); setTimeout(() => onPaper.play([0, 1, -.8, .5, -.3, 0].map(k => ({ transform: `translate(${k * 16 * power}px, ${-k * 5}px) rotate(${k * 4 * power}deg)` })), 380), 210); }
    return to;
  },
  strike() { onPaper.play([{ transform: 'none' }, { transform: 'translateX(-18%) rotate(-7deg) scale(1.1)' }, { transform: 'none' }], 420); },
  async change(seen) { $('bCard').classList.add('rage'); seen(); },
  fall() { tear($('bCard')); },
};
function tear(pic) { // a poster torn in two; the halves stay where they fall
  if (!moving()) { pic.classList.add('beaten'); return; }
  const edge = Array.from({ length: 13 }, (_, i) => `${50 + (i & 1 ? 5 : -4)}% ${i / 12 * 100}%`);
  for (const [corner, k] of [['0 100%, 0 0', -1], ['100% 100%, 100% 0', 1]]) {
    const half = el('canvas', { width: pic.width, height: pic.height, className: 'torn' }); half.getContext('2d').drawImage(pic, 0, 0); half.style.clipPath = `polygon(${edge.join()}, ${corner})`;
    pic.after(half); half.animate([{ transform: 'none' }, { transform: `translate(${k * 5}%, 0) rotate(${k * 3}deg)`, offset: .25 }, { transform: `translate(${k * 15}%, 5%) rotate(${k * 11}deg)` }], { duration: 900, easing: 'cubic-bezier(.3, 0, .3, 1)', fill: 'forwards' });
  }
  pic.classList.add('gone');
}

// ---------- the boss of the week ----------
function drawWeek() {
  stage(true);
  const week = weekOf(Date.now()), v = villain(gameId, week), c = byName.get(v.name), best = store.get('weekly')?.[week], hours = Math.max(1, Math.ceil((weekEnds(week) - Date.now()) / 36e5));
  const card = { name: v.name, worth: c.bounty || PRIZE.week, look: '' }; drawWanted($('bCard'), card); bitmap(c).then(picture => page() === 'week' && drawWanted($('bCard'), { ...card, picture })).catch(() => {});
  $('bPanel').replaceChildren(el('h1', {}, tr('Boss of the week'), el('span', { textContent: v.name })),
    el('p', { className: 'lead', textContent: tr('Everybody fights the same boss, and the best time leads. Asked twice as often this week: "{0}" New boss in {1}.', ASK[v.likes], hours > 48 ? plural(Math.floor(hours / 24), 'day') : plural(hours, 'hour')) }),
    el('button', { className: 'play', onclick: () => fight(weekly(week, v)) }, el('b', { textContent: tr('Start the fight') }), el('span', { textContent: best ? tr('Your best: {0} s', secs(best)) : tr('Win {0} bounty', fmtBounty(PRIZE.week)) })));
  drawRanks(week);
}
const weekly = (week, v) => ({ names: [v.name, tr('{0}, furious', v.name)], poster: true, health: BOSS.health, kinds: [...ASKS[gameId], v.likes], done: async (me, panel) => {
  const won = !me.health, ms = Math.max(4000, Math.round(me.time)), all = store.get('weekly', {}), old = all[week], took = Math.round(100 * (1 - me.health / BOSS.health)), game = gameId;
  if (won && !(old <= ms)) store.set('weekly', { ...all, [week]: ms });
  const sent = won && account.id && account.db('PUT', `weeks/${game}/w${week}/${account.id}`, { name: me1(), ms: Math.min(ms, old || ms), week }).catch(() => {}); // refused: a better time is there already
  if (won) { await fallen(onPaper); if (page() !== 'week') return; }
  ended(panel, el('h1', {}, won ? tr('You won!') : tr('Not this time'), el('span', { textContent: won ? tr('{0} is beaten', v.name) : tr('You took {0}% of his health', took) })),
    el('p', { className: 'lead', textContent: won ? tr('Your time: {0} s.', secs(ms)) + ' ' + (old && ms < old ? tr('A new record!') : tr('Best time: {0} s.', secs(Math.min(ms, old || ms)))) : tr('Nobody hits harder than someone who tries again.') }),
    ...(won && !old ? [el('p', { className: 'lead' }, raised(PRIZE.week, true))] : []),
    el('button', { className: 'play', onclick: () => { stage(true); fight(weekly(week, v)); } }, el('b', { textContent: won ? tr('Fight again') : tr('Try again') })),
    el('div', { className: 'levels pair' }, el('button', { onclick: e => copyText(e.currentTarget.firstChild, won ? tr('MaxDle boss of the week: I beat {0} in {1} s', v.name, secs(ms)) : tr('MaxDle boss of the week: {0} stopped me. I took {1}% of his health.', v.name, took)) }, el('b', { textContent: tr('Copy result') })), el('button', { onclick: () => location.hash = link('logbook') }, el('b', { textContent: tr('Your poster') }))));
  await sent; drawRanks(week);
} });
const me1 = () => me().name;
async function drawRanks(week) {
  if (!account.id) return; const game = gameId, show = (...what) => { $('bRanks').hidden = false; $('bRanks').replaceChildren(el('h2', { textContent: tr('Best times this week') }), ...what); };
  let rows; try { rows = Object.entries(await account.db('GET', `weeks/${game}/w${week}?orderBy="ms"&limitToFirst=20`) || {}).sort((a, b) => a[1].ms - b[1].ms); } catch { return; }
  if (page() !== 'week' || game !== gameId || duel) return;
  show(rows.length ? el('ol', {}, ...rows.map(([id, r]) => el('li', { className: id === account.id ? 'me' : '' }, el('b', { textContent: r.name }), el('span', { textContent: secs(r.ms) + ' s' })))) : el('p', { textContent: tr('Nobody has beaten this boss yet. Be the first.') }));
}

// ---------- boss raid: everybody in a room against the same boss, all at once ----------
// round.answer is his health. A player's count is the damage done, guesses the hearts left, and the state is over once the player is down or he is beaten. Every browser adds up what is left of him.
let raid = null; // the one in this room: { n, dealt, hearts, left, ended }
function syncRaid() {
  const r = room.tree.round, { players, host } = standings(room.tree, room.now()), id = me().id, mine = players.find(p => p.id === id), total = +r.answer || BOSS.raid, others = players.reduce((n, p) => n + (p.id === id ? 0 : p.count), 0);
  const begins = raid?.n !== r.n;
  if (begins) {
    mode = 'room'; roundNo = r.n; quiz = null; answer = null; guesses = []; over = ''; if ($('ask').open) $('ask').close('');
    showView('boss'); stage(); const old = store.get('room'); raid = { n: r.n, dealt: mine?.count || 0, hearts: mine?.guesses ? +mine.guesses : BOSS.hearts, told: old?.code === room.code && old.raid === r.n, paid: !!old?.paid };
  }
  const it = raid; it.left = Math.max(0, total - others - it.dealt);
  const tell = () => room.report({ n: r.n, state: it.left && it.hearts ? 'play' : 'over', count: it.dealt, guesses: String(it.hearts) });
  $('bTeam').hidden = false; $('bTeam').replaceChildren(...players.map(p => el('li', { className: p.online ? '' : 'away' }, el('b', { textContent: p.name + (p.id === id ? tr(' (you)') : '') }), el('span', { className: 'hearts', textContent: life(p.id === id ? it.hearts : p.guesses ? +p.guesses : BOSS.hearts) }), el('span', { textContent: (p.id === id ? it.dealt : p.count).toLocaleString('en-US') }))));
  const wait1 = () => { $('bFoe').hidden = false; $('bHero').classList.add('on'); $('bName').textContent = G.boss[it.left <= total / 2 ? 1 : 0]; $('bHealth').style.setProperty('--p', it.left / total); $('bHealth').setAttribute('aria-valuenow', it.left); if (!it.turned && it.left <= total / 2) { it.turned = true; morph.boss?.change(() => {}); } };
  if (begins && it.left && it.hearts) {
    tell(); fight({ names: G.boss, health: total, start: { health: it.left, hearts: it.hearts }, pool: inLevel(room.tree.level), left: () => it.left,
      told: (i, left, hit) => { it.dealt += hit; it.left = Math.max(0, it.left - hit); if (!hit) it.hearts--; tell(); },
      done: me => { if (raid !== it) return; it.turned = me.changed; if (room.tree) syncRaid(); } });
  } else if (duel) { duel.health = it.left; duel.show(); if (!it.left) duel.stop?.(); } // he is beaten: whoever is still answering can stop
  if (duel) return;
  const lost = it.left && !it.hearts && players.every(p => !p.online || p.id === id || p.state === 'over');
  if (it.left && !lost) { wait1(); if (!it.quiet) { it.quiet = true; tell(); $('bPanel').replaceChildren(el('h2', { textContent: tr('You are down!') }), el('p', { className: 'lead', textContent: tr('The others are still fighting. Every hit of yours counts: {0} damage.', it.dealt.toLocaleString('en-US')) })); $('bPanel').focus({ preventScroll: true }); } return; }
  if (it.ended && it.host === host?.id) return;
  const first = !it.ended; it.ended = true; it.host = host?.id; tell();
  const best = [...players].map(p => p.id === id ? { ...p, count: it.dealt } : p).sort((a, b) => b.count - a.count)[0], pays = !lost && it.dealt > 0;
  if (pays && !it.told) { const was = { won: 0, tries: 0, ...store.get('bosses') }, now = fell(was, dayNumber(), RAID); it.told = it.news = true; it.paid = now.raidsPaid !== was.raidsPaid; store.set('room', { code: room.code, raid: r.n, paid: it.paid }); store.set('bosses', now); }
  const end = () => raid === it && ended($('bPanel'), el('h1', {}, lost ? tr('He won') : tr('You won together!'), el('span', { textContent: lost ? tr('{0} has {1} health left', G.boss[1], it.left.toLocaleString('en-US')) : tr('{0} is beaten', G.boss[1]) })),
    el('p', { className: 'lead', textContent: tr('Most damage: {0}, {1}.', best.name, best.count.toLocaleString('en-US')) }), ...(pays ? [el('p', { className: 'lead' }, it.paid ? raised(PRIZE.raid, it.news) : tr('Raids pay bounty once a day. Come back tomorrow.') + (it.news ? news() : ''))] : []),
    host?.id === id ? el('button', { className: 'play', onclick: () => $('roomNext').onclick() }, el('b', { textContent: tr('Fight again') })) : el('p', { className: 'lead', textContent: host ? tr('Waiting for {0} to start.', host.name) : '' }),
    el('div', { className: 'levels' }, el('button', { onclick: () => location.hash = link('friends') }, el('b', { textContent: tr('Leave room') }))));
  if (first && !lost && !begins) fallen(morph.boss).then(end); else end();
}

// ---------- duels: two players, the same two games, one after the other ----------
// The server keeps every step of both (runs), so nobody can start again, and shows the first player's result only once the second is done. How it is told and settled: game.js. A duel here: { at, rival, name, game, mine: 'a' or 'b', res: '', won, lost, draw or late, worth, first, me, them }
let bout = null, calls = [], asked = 0, rival = null; // bout: the one being played. calls: who waits for this player. rival: chosen on the leaderboard
const duels = () => { const l = store.get('duels'); return Array.isArray(l) ? l.filter(d => d?.at && d.rival) : []; };
const same = (a, b) => a.at === b.at && a.rival === b.rival && a.mine === b.mine;
const keepDuel = d => store.set('duels', duels().some(x => same(x, d)) ? duels().map(x => same(x, d) ? { ...x, ...d } : x) : joinDuels(duels(), [d]));
const isLate = d => room.now() - d.at > DUEL.days * 864e5, shut = run => !!run?.steps?.endsWith('!'), folder = d => d.mine === 'a' ? `${d.rival}/${account.id}` : `${account.id}/${d.rival}`;
const known = run => !!GAMES[run.game], worldName = d => GAMES[d.game]?.name || tr('A new world'); // a duel from a newer version of the site, in a world this page does not have
const current = run => !known(run) || run.data === faceOrder(GAMES[run.game].chars); // the site's characters changed meanwhile: the questions would be others
const planOf = run => duelPlan(run.seed, GAMES[run.game].chars, QUOTES[run.game], ASKS[run.game]);
function decide(run, d) {
  const plan = planOf(run), a = readRun(run.a, plan), b = readRun(run.b, plan), s = settle(a, b), they = d.mine === 'a' ? 'b' : 'a';
  const side = (r, k) => ({ n: r.guesses.length, won: r.over === 'won', time: r.time, right: r.hits.filter(Boolean).length, total: s.total[k] });
  return { ...d, res: !s.best ? 'draw' : s.best === d.mine ? 'won' : 'lost', first: !s.first ? '' : s.first === d.mine ? 'me' : 'them', name: run[they].name, worth: run[they].worth, me: side(d.mine === 'a' ? a : b, d.mine), them: { ...side(d.mine === 'a' ? b : a, they), look: run[they].look } };
}
const send = d => account.db('PUT', `duels/${folder(d)}`, { at: d.at, seed: d.seed, data: d.data, game: d.game, name: me1() }).then(() => keepDuel({ ...d, sent: true }));
async function lookForDuels(now) { // who has challenged this player, and what became of the duels that were sent. At most once a minute
  if (!account.id || !now && Date.now() - asked < 6e4) return; asked = Date.now();
  const id = account.id, all = Object.entries(await account.db('GET', 'duels/' + id) || {}).map(([from, d]) => ({ ...d, rival: from, mine: 'b' }));
  await Promise.all([...all.map(async d => { const b = await account.db('GET', `runs/${folder(d)}/b`); d.begun = !!b; if (shut(b)) { d.gone = true; if (known(d)) await collect(d); } }),
    ...duels().filter(d => d.mine === 'a' && !d.res && known(d)).map(async d => {
      const run = await account.db('GET', `runs/${folder(d)}`);
      if (run?.at !== d.at || isLate(d) && !shut(run.b) || !current(run)) return keepDuel({ ...d, res: 'late' });
      if (shut(run.b)) keepDuel(decide(run, d)); else if (shut(run.a) && !d.sent) await send(d); else if (!shut(run.a)) keepDuel({ ...d, open: true });
    })]);
  calls = all.filter(d => !d.gone && !isLate(d) && current(d) && !duels().some(x => same(x, d)));
}
async function collect(d) { // the second player is done: both results are open now
  const at = `runs/${folder(d)}`, [a, b] = await Promise.all(['a', 'b'].map(k => account.db('GET', `${at}/${k}`))), { seed, data, game, name, rival, mine } = d;
  const out = decide({ seed, data, game, a, b }, { at: d.at, name, rival, mine, game }); keepDuel(out); calls = calls.filter(c => !same(c, d)); await account.db('DELETE', `duels/${folder(d)}`).catch(() => {}); return out;
}
const DUEL_WRONG = { newer: () => tr('Refresh the page to play this duel.'), noone: () => tr('Nobody plays under that name.'), self: () => tr('You cannot duel yourself.'), closed: () => tr('This player has no account yet.'), quiet: () => tr('This player takes no challenges.'), open: () => tr('You already have a duel with this player. Wait for the answer.'), old: () => tr('The site was updated in the middle of this duel. You can send a new one in {0} days.', DUEL.days) };
async function challenge(name, game, id) {
  const get = path => account.db('GET', path), mine = account.id; id ||= await get('names/' + encodeURIComponent(name.toLowerCase()));
  if (!id) throw Error('noone'); if (id === mine) throw Error('self'); if (!await get(`logins/${id}/uid`)) throw Error('closed');
  const path = `runs/${id}/${mine}`; let run = await get(path); if (run && !known(run)) throw Error('newer'); const old = run && (duels().find(d => d.rival === id && d.mine === 'a' && d.at === run.at) || { at: run.at, rival: id, name, game: run.game, mine: 'a', res: '', seed: run.seed, data: run.data });
  if (run && !isLate(run) && !shut(run.b)) { if (shut(run.a)) { if (!old.sent) await send(old); throw Error('open'); } if (!current(run)) throw Error('old'); return enter(run, old); } // the first half was never finished: it goes on
  if (await get('quiet/' + id)) throw Error('quiet');
  if (!await ask(tr('Duel with {0}', name), tr('You play first: one mystery character, then {0} quick questions. The clock starts now, and there is no second try.', DUEL.asks), tr('Start the duel'))) return;
  if (run) { if (!old.res) keepDuel(shut(run.b) && current(run) ? decide(run, old) : { ...old, res: 'late' }); await account.db('DELETE', path); }
  await account.db('PUT', path, { at: NOW, seed: 1 + Math.floor(Math.random() * 2147483000), data: faceOrder(GAMES[game].chars), game, a: fresh() });
  run = await get(path); const d = { at: run.at, rival: id, name, game, mine: 'a', res: '', seed: run.seed, data: run.data, open: true }; keepDuel(d); enter(run, d);
}
const fresh = () => ({ begun: NOW, steps: '', name: me1(), look: profile().look.slice(0, 40), worth: worth() });
async function accept(d) {
  if (!known(d)) throw Error('newer');
  const at = `runs/${folder(d)}/b`; let b = await account.db('GET', at);
  if (!b) { if (!await ask(tr('Duel with {0}', d.name), tr('First one mystery character, then {0} quick questions, the same ones {1} had. The clock starts now, and there is no second try.', DUEL.asks, d.name), tr('Start the duel'))) return; await account.db('PUT', at, fresh()); b = await account.db('GET', at); }
  enter({ ...d, b }, d);
}
function enter(run, d) {
  const mine = run[d.mine]; bout = { run, d, plan: planOf(run), path: `runs/${folder(d)}/${d.mine}`, steps: mine.steps, sent: mine.steps, mid: mine.mid, hints: [] };
  const at = d.game === 'op' ? '#duel' : `#${d.game}/duel`; if (location.hash === at) route(); else location.hash = at;
}
async function push(steps, b = bout) { // every step reaches the server, in order. Without a connection it is tried until it does
  b.steps = steps; if (b.busy) return b.busy;
  b.busy = (async () => { for (let no = 0; b.sent !== b.steps && no < 200;) {
    const now = b.steps, mid = !b.mid && /^=/m.test(now);
    try { await account.db('PATCH', b.path, { steps: now, ...(mid && { mid: NOW }) }); b.sent = now; b.mid ||= mid; }
    catch (e) { no++; const there = e.message === 'refused' && await account.db('GET', b.path).catch(() => null); if (!there) { await wait(2500); continue; } b.mid = there.mid; if (now.startsWith(there.steps)) b.sent = there.steps; else { b.lost = true; break; } } // refused: it was there already, or the duel went on in another window
  } })();
  await b.busy; b.busy = null; if (b.lost && bout === b) { bout = null; route(); }
}
function drawDuels() {
  if (!account.id) return location.replace(link('home'));
  if (bout) { const r = readRun(bout, bout.plan); if (r.hits.length || r.asking) return quick(); showView('play'); return start('duel'); }
  showView('duel'); $('dSay').textContent = ''; $('dShow').replaceChildren();
  $('dName').value = rival?.name || $('dName').value; const known = rival; rival = null;
  $('dGo').replaceChildren(...Object.entries(GAMES).map(([k, g]) => el('button', { className: k === gameId ? 'btn gold' : 'btn', value: k, textContent: tr('Challenge in {0}', g.name) })));
  $('dForm').onsubmit = async e => {
    e.preventDefault(); const name = $('dName').value.trim(), keys = $('dGo').querySelectorAll('button'), game = e.submitter?.value || gameId; $('dSay').textContent = ''; keys.forEach(b => b.disabled = true);
    try { await challenge(cleanName(name), game, known?.name === name ? known.id : ''); $('dName').value = ''; } catch (e) { $('dSay').textContent = (DUEL_WRONG[e.message] || (() => trouble(e)))(); }
    keys.forEach(b => b.disabled = false);
  };
  account.db('GET', 'quiet/' + account.id).then(q => $('dOpen').checked = !q, () => {});
  const seen = duels().findLast(d => d.res && d.me && !d.seen); drawDuelList(); if (seen) showDuel(seen);
  lookForDuels(true).then(() => { if (page() !== 'duel' || bout) return; drawDuelList(); const d = duels().findLast(d => d.res && d.me && !d.seen); if (d) showDuel(d); }, e => $('dSay').textContent = trouble(e));
}
$('dOpen').onchange = async e => { const on = e.target.checked; try { await account.db(on ? 'DELETE' : 'PUT', 'quiet/' + account.id, on ? undefined : true); } catch (x) { e.target.checked = !on; $('dSay').textContent = trouble(x); } };
const leftOf = d => { const h = Math.max(1, Math.ceil((d.at + DUEL.days * 864e5 - room.now()) / 36e5)); return h > 48 ? plural(Math.floor(h / 24), 'day') : plural(h, 'hour'); };
function drawDuelList() {
  const row = (d, text, ...keys) => el('li', {}, el('b', { textContent: d.name }), el('span', { textContent: text }), ...keys), key = (text, run, gold) => el('button', { className: gold ? 'btn gold' : 'btn quiet', textContent: text, onclick: async e => { e.target.disabled = true; try { await run(); } catch (x) { $('dSay').textContent = (DUEL_WRONG[x.message] || (() => trouble(x)))(); } e.target.disabled = false; } });
  const part = (title, rows) => rows.length ? [el('h2', { textContent: title }), el('ul', { className: 'duels' }, ...rows)] : [], all = duels(), RES = { won: tr('You won'), lost: tr('You lost'), draw: tr('A draw'), late: tr('No answer in time') };
  $('dList').replaceChildren(...part(tr('Waiting for you'), calls.map(d => row(d, `${worldName(d)}, ${tr('{0} left', leftOf(d))}`, key(d.begun ? tr('Go on') : tr('Play the duel'), () => accept(d), true), ...(d.begun ? [] : [key(tr('Decline'), async () => { await account.db('DELETE', `duels/${folder(d)}`); calls = calls.filter(c => c !== d); drawDuelList(); })])))),
    ...part(tr('Sent'), all.filter(d => !d.res).map(d => row(d, d.sent ? `${worldName(d)}, ${tr('{0} left to answer', leftOf(d))}` : tr('You have not finished your part'), ...(d.sent ? [] : [key(tr('Go on'), () => challenge(d.name, d.game, d.rival), true)])))),
    ...part(tr('Results'), all.filter(d => d.res).reverse().slice(0, 20).map(d => row(d, `${RES[d.res]}, ${worldName(d)}`, ...(d.me ? [key(tr('Show'), () => showDuel(d))] : []), key(tr('Challenge again'), () => challenge(d.name, d.game, d.rival))))));
  $('dNone').hidden = !!(calls.length || all.length);
}
function showDuel(d) { // the result: both posters, both bars, and the poster of the loser is torn
  keepDuel({ ...d, seen: true });
  const mine = el('canvas', { width: 600, height: 900 }), theirs = el('canvas', { width: 600, height: 900 }); mine.setAttribute('role', 'img'); theirs.setAttribute('role', 'img');
  const side = (pic, name, s, o, first) => { const bar = el('div', { className: 'health' }, el('i')); bar.style.setProperty('--p', 1); setTimeout(() => bar.style.setProperty('--p', Math.max(0, 1 - o.total / DUEL.health)), 700);
    return el('div', { className: 'side1' }, el('div', { className: 'paper1' }, pic), bar, el('h3', { textContent: name }), pairs('duelist', [[tr('Mystery character'), s.won ? plural(s.n, 'guess') : tr('gave up')], [tr('Time'), secs(s.time) + ' s'], [tr('Right answers'), `${s.right}/${DUEL.asks}`], ...(first ? [[tr('Head start'), '+' + DUEL.bonus]] : []), [tr('Damage'), s.total.toLocaleString('en-US'), 'sum1']])); };
  const pays = paid(duels()).some(x => same(x, d)), text = tr('MaxDle duel, {0}: {1} {2}, {3} {4}', worldName(d), me1(), d.me.total, d.name, d.them.total);
  $('dShow').replaceChildren(el('section', { className: 'versus' }, el('h2', { textContent: d.res === 'won' ? tr('You beat {0}!', d.name) : d.res === 'lost' ? tr('{0} beat you', d.name) : tr('A draw with {0}', d.name) }), el('div', { className: 'sides' }, side(mine, me1(), d.me, d.them, d.first === 'me'), side(theirs, d.name, d.them, d.me, d.first === 'them')),
    ...(d.res === 'won' ? [el('p', { className: 'lead', textContent: pays ? raised(PRIZE.duel, !d.seen) : tr('No bounty for this one. It counts once a week for each rival, {0} times a day, and only against players worth {1} or more.', DUEL.daily, fmtBounty(DUEL.least)) })] : []),
    el('div', { className: 'row' }, el('button', { className: 'btn', textContent: tr('Copy result'), onclick: e => copyText(e.target, text) }), el('button', { className: 'btn quiet', textContent: tr('Close'), onclick: () => $('dShow').replaceChildren() }))));
  Promise.all([drawWanted(mine), drawWanted(theirs, { name: d.name, worth: d.worth, look: d.them.look })]).then(async () => { await wait(moving() ? 1500 : 0); if (d.res !== 'draw' && mine.isConnected) { tear(d.res === 'won' ? theirs : mine); noise(['punch', 0, .7], ['whoosh', .02, .5, .3]); } });
  $('dShow').scrollIntoView({ block: 'start', behavior: moving() ? 'smooth' : 'auto' }); drawDuelList();
}
function drawHalf(n, fresh) { // the first game is over: on to the second
  $('end').className = 'result ' + over;
  $('end').replaceChildren(el('div', {}, el('h2', { textContent: over === 'won' ? tr('Found in {0}', plural(n, 'guess')) : tr('It was {0}', answer.name) }), el('p', { textContent: tr('Game 2: {0} quick questions. The faster you answer, the harder you hit. Leaving in the middle of a question loses it.', DUEL.asks) })),
    el('nav', { ariaLabel: tr('Next steps') }, el('button', { className: 'btn gold', textContent: tr('On to the quick fight'), onclick: quick })));
}
function quick() {
  const b = bout, r = readRun(b, b.plan); if (r.asking) push(b.steps + '-1 0\n'); // the page was left in the middle of this one
  const done = readRun(b, b.plan).hits, dealt = done.reduce((n, h) => n + h, 0);
  if (done.length >= DUEL.asks) return finishDuel(); showView('boss'); stage(true); drawWanted($('bCard'), { name: b.d.name, worth: null, look: '' }); // what the rival is worth comes with the result
  fight({ names: [b.d.name], poster: true, health: DUEL.health, start: { health: DUEL.health - dealt }, asks: b.plan.asks.slice(done.length), before: done.length, shown: () => push(b.steps + '?\n', b), told: (i, left) => push(b.steps + `${i} ${left.toFixed(3)}\n`, b), done: finishDuel });
}
async function finishDuel() {
  const b = bout, d = b.d, panel = $('bPanel'), again = e => ended(panel, el('h1', { textContent: tr('Not sent yet') }), el('p', { className: 'lead', textContent: trouble(e) }), el('button', { className: 'play', onclick: finishDuel }, el('b', { textContent: tr('Try again') })));
  showView('boss'); ended(panel, el('h1', { textContent: tr('Done!') }), el('p', { className: 'lead', textContent: tr('Saving...') }));
  try {
    await push(shut(b) ? b.steps : b.steps + '!', b); if (bout !== b) return; if (b.sent !== b.steps) throw Error('offline');
    if (d.mine === 'b') { const out = await collect(d); if (bout !== b) return; bout = null; drawDuels(); return out; }
    keepDuel({ ...d, open: false }); await send(d); if (bout !== b) return; bout = null;
    const r = readRun(b, b.plan);
    ended(panel, el('h1', {}, tr('Challenge sent!'), el('span', { textContent: tr('{0} has {1} days to answer', d.name, DUEL.days) })), el('p', { className: 'lead', textContent: tr('You: {0}, {1} of {2} right, {3} damage. Your rival sees that only after playing.', r.over === 'won' ? plural(r.guesses.length, 'guess') : tr('gave up'), r.hits.filter(Boolean).length, DUEL.asks, r.hits.reduce((n, h) => n + h, 0)) }),
      el('button', { className: 'play', onclick: route }, el('b', { textContent: tr('All duels') })));
  } catch (e) { if (bout === b) again(e); }
}
function drawCalls() { // on the home page: who waits, and what is decided
  const news = duels().filter(d => d.res && d.me && !d.seen), one = calls[0] || news.at(-1), box = $('hDuels'); box.hidden = !one; if (!one) return;
  box.href = link('duel'); box.replaceChildren(el('b', { textContent: calls.length > 1 ? tr('{0} players challenged you!', calls.length) : calls.length ? tr('{0} challenged you!', one.name) : one.res === 'won' ? tr('You beat {0}!', one.name) : one.res === 'lost' ? tr('{0} beat you', one.name) : tr('A draw with {0}', one.name) }), el('span', { textContent: calls.length ? tr('Play the duel') : tr('See the duel') }));
}

// ---------- higher or lower ----------
let climb = null;
const VALUE = { op: c => fmtBounty(c.bounty), mcu: c => plural(c.seen.length, 'title') };
function drawHigher() {
  const value = LADDER[gameId], me = climb = { seen: [], n: 0, now: null, next: null }, on = () => climb === me;
  const pick = () => { const c = rung(G.chars, value, me.next || me.now, me.seen); me.seen.push(c.name); return c; };
  const card = (c, ...more) => el('div', { className: 'card' }, face(c, 420, 'eager'), el('b', { textContent: c.name }), ...more);
  const score = () => { $('uScore').textContent = tr('In a row: {0}. Best: {1}.', me.n, store.get('ladder')?.best || 0); };
  $('uText').textContent = gameId === 'op' ? tr('Is the bounty of the second pirate higher or lower? One mistake ends the run.') : tr('Is the second one in more movies and series, or in fewer? One mistake ends the run.');
  $('uEnd').hidden = true; me.now = pick(); me.next = pick();
  function put() {
    score();
    const out = el('p', { className: 'worth', textContent: '?' }), choose = (text, up) => el('button', { className: 'btn', textContent: text, onclick: () => answer(up) }), keys = el('div', { className: 'keys2' }, choose(gameId === 'op' ? tr('▲ Higher') : tr('▲ More'), true), choose(gameId === 'op' ? tr('▼ Lower') : tr('▼ Fewer'), false));
    const right = card(me.next, out, keys), had = document.activeElement?.closest?.('#uDuo');
    $('uDuo').replaceChildren(card(me.now, el('p', { className: 'worth', textContent: VALUE[gameId](me.now) })), right); face(me.next, 420, 'eager');
    if (had) keys.firstChild.focus({ preventScroll: true });
    async function answer(up) {
      if (!on() || me.busy) return; me.busy = true;
      const ok = up === value(me.next) > value(me.now); keys.querySelectorAll('button').forEach(b => b.disabled = true);
      out.textContent = VALUE[gameId](me.next); right.classList.add(ok ? 'yes' : 'no');
      noise(ok ? ['boing', 0, .35, 150 + 8 * Math.min(me.n, 20), .3] : ['punch', 0, .5]);
      if (ok) { me.n++; const l = { best: 0, total: 0, ...store.get('ladder') }; store.set('ladder', { best: Math.max(l.best, me.n), total: l.total + 1 }); }
      score(); await wait(ok ? 1100 : 900); if (!on()) return; me.busy = false;
      if (ok) { me.now = me.next; me.next = pick(); return put(); }
      keys.remove(); const end = $('uEnd'); end.hidden = false; end.className = 'result' + (me.n ? ' won' : '');
      end.replaceChildren(el('div', {}, el('h2', { textContent: tr('{0} in a row', me.n) }), el('p', {}, me.n ? raised(me.n * PRIZE.rung, true) : tr('That was a hard one. Try again.'))),
        el('nav', { ariaLabel: tr('Next steps') }, el('button', { className: 'btn gold', textContent: tr('Play again'), onclick: drawHigher }), el('button', { className: 'btn', textContent: tr('Copy result'), onclick: e => copyText(e.target, tr('MaxDle higher or lower, {0}: {1} in a row', G.name, me.n)) })));
      end.scrollIntoView({ block: 'nearest', behavior: moving() ? 'smooth' : 'auto' });
    }
  }
  put();
}

// ---------- your own bounty: one for all games, counted from everything won ----------
// ponytail: logbooks keep 1000 rounds, so after that old wins fall out of the bounty; keep a running total if anyone gets there
const worth = () => everywhere('log').flat().reduce((n, r) => n + reward(r), 0) + everywhere('bosses').reduce((n, b) => n + (b?.paid || 0) * PRIZE.boss, 0) + everywhere('ladder').reduce((n, l) => n + (l?.total || 0) * PRIZE.rung, 0)
  + everywhere('bosses').reduce((n, b) => n + (b?.raidsPaid || 0) * PRIZE.raid, 0) + everywhere('weekly').reduce((n, w) => n + Object.keys(w || {}).length * PRIZE.week, 0) + paid(duels()).length * PRIZE.duel;
function raised(by, fresh) { // the line after a win
  const now = worth(), [top] = rivals(CHARS, now), [old] = rivals(CHARS, now - by);
  return tr('+{0} bounty.', fmtBounty(by)) + (fresh ? ' ' + tr('You are worth {0} now.', fmtBounty(now)) + (top && top !== old ? ' ' + tr('More than {0}!', top.name) : '') + news() : '');
}
const profile = () => { const w = store.get('wanted') || {}, have = earned(facts()); return { name: account.on ? me().name : w.name || me().name || '', photo: /^data:image\/jpeg;base64,/.test(w.photo) ? w.photo : '', look: [w.frame, w.title].map(k => k && have.includes(k) ? k : '').join() }; };
async function drawWanted(pic, who1 = { ...profile(), worth: worth() }) { // the poster as one picture, so that what is seen is what is shared. who1.picture: an image that is there already
  const turn1 = pic.turn = (pic.turn || 0) + 1, { name, photo, picture, worth: now } = who1, [frame, title1] = (who1.look || '').split(','), skin = Object.hasOwn(SKINS, frame) && SKINS[frame], x = pic.getContext('2d'), W = pic.width, H = pic.height, css = getComputedStyle(document.documentElement), [paper, dark, ink] = skin || ['--sand', '--sand-lo', '--ink'].map(v => css.getPropertyValue(v).trim());
  const title = '"Dela Gothic One", "Kanit Thai", sans-serif', text = 'Barlow, "Kanit Thai", sans-serif', img = picture || new Image(); if (!picture) img.src = photo || 'data:image/svg+xml,' + encodeURIComponent(BLANK.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="740"').replaceAll('var(--ink)', ink).replaceAll('var(--sand)', paper));
  const heading = G.poster[0].toUpperCase(), who = name || tr('Your name'); await Promise.all([img.decode?.(), document.fonts.load('80px "Dela Gothic One"', heading + who), document.fonts.load('80px "Kanit Thai"', heading + who + 'ก'), document.fonts.load('600 30px Barlow')].map(p => Promise.resolve(p).catch(() => {}))); // a picture that is there already has nothing to decode
  if (pic.turn !== turn1) return; // drawn anew meanwhile
  x.clearRect(0, 0, W, H); x.save(); x.beginPath();
  if (frame === 'cloud') { const r = 34; for (const [a, b] of [...Array.from({ length: 10 }, (_, i) => [30 + i * 60, 34]), ...Array.from({ length: 15 }, (_, i) => [W - 34, 30 + i * 60]), ...Array.from({ length: 10 }, (_, i) => [W - 30 - i * 60, H - 34]), ...Array.from({ length: 15 }, (_, i) => [34, H - 30 - i * 60])]) { x.moveTo(a + r, b); x.arc(a, b, r, 0, 7); } x.rect(34, 34, W - 68, H - 68); }
  else if (gameId === 'mcu') { const c = 34; x.moveTo(c, 0); for (const [a, b] of [[W - c, 0], [W, c], [W, H - c], [W - c, H], [c, H], [0, H - c], [0, c]]) x.lineTo(a, b); } // an iron plate; for pirates, torn paper
  else { const edge = (a, b, n, f) => { for (let i = 0; i <= n; i++) { const [p, q] = f(a + (b - a) * i / n, 3 + 5 * Math.abs(Math.sin(i * 2.7) * Math.cos(i * 1.3))); x.lineTo(p, q); } }; edge(0, W, 40, (u, d) => [u, d]); edge(0, H, 56, (u, d) => [W - d, u]); edge(W, 0, 40, (u, d) => [u, H - d]); edge(H, 0, 56, (u, d) => [d, u]); }
  x.closePath(); x.clip(); x.fillStyle = paper; x.fillRect(0, 0, W, H);
  const age = x.createRadialGradient(W / 2, H * .42, W * .3, W / 2, H / 2, W * .86); age.addColorStop(0, 'transparent'); age.addColorStop(1, dark); x.fillStyle = age; x.fillRect(0, 0, W, H);
  if (skin) finish1(x, frame, W, H);
  x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  const line = (t, y, size, font, most = W - 90) => { x.font = `${size}px ${font}`; const w = x.measureText(t).width; if (w > most) x.font = `${size * most / w}px ${font}`; x.fillText(t, W / 2, y); };
  line(heading, 134, 118, title); const px = 60, py = 166, pw = W - 120, ph = 430; x.fillStyle = dark; x.fillRect(px, py, pw, ph);
  if (img.width) { const k = Math.max(pw / img.width, ph / img.height), w = pw / k, h = ph / k; x.drawImage(img, (img.width - w) / 2, picture ? 0 : photo ? (img.height - h) * .3 : img.height - h, w, h, px, py, pw, ph); }
  x.strokeStyle = ink; x.lineWidth = 8; x.strokeRect(px, py, pw, ph); x.fillStyle = ink;
  line((LOOK[title1]?.[0] || tr('Dead or alive')).toUpperCase(), 652, 38, title); line(who, 736, 78, title); line(now === null ? 'B ??? -' : 'B ' + now.toLocaleString('en-US') + ' -', 806, 60, title);
  const [top] = now === null ? [] : rivals(CHARS, now); if (now !== null) line(top ? tr('Worth more than {0}', top.name) : tr('Not worth a berry yet'), 846, 25, text); x.globalAlpha = .7; line('MaxDle  ' + (location.protocol === 'file:' ? '' : location.host + location.pathname.replace(/\/$/, '')), 878, 19, text); x.restore();
  pic.setAttribute('aria-label', tr('Wanted poster: {0}, bounty {1}', who, now === null ? '?' : now.toLocaleString('en-US')));
}
// ---------- what can be earned for the poster ----------
const LOOK = { // the name, and how to earn it (EARN in game.js)
  marble: [tr('Marble'), tr('Beat Emperor Doom')], cloud: [tr('Cloud'), tr('Beat Gear 5')], gold: [tr('Gold'), tr('Beat 3 bosses of the week')], red: [tr('Blood red'), tr('Beat 5 different rivals in duels')],
  rookie: [tr('Rookie'), tr('Daily streak of 3')], supernova: [tr('Supernova'), tr('Daily streak of 7')], warlord: [tr('Warlord'), tr('Daily streak of 30')], king: [tr('Pirate King'), tr('Daily streak of 100')], hunter: [tr('Bounty hunter'), tr('Find 100 characters')], raider: [tr('Raid leader'), tr('Win 5 boss raids')], duelist: [tr('Duelist'), tr('Beat 10 different rivals in duels')],
};
const SKINS = { marble: ['#f1f1ee', '#c3c7cc', '#1b1d21'], cloud: ['#ffffff', '#cfc4f5', '#3a1c63'], gold: ['#ffe28a', '#b27a16', '#2b1600'], red: ['#d23b40', '#4d0a12', '#fff1dc'] }; // paper, its edges, ink
function facts() {
  const [op, mcu] = everywhere('bosses'), n = x => x || 0;
  return { gear5: n(op?.won), emperor: n(mcu?.won), raids: n(op?.raids) + n(mcu?.raids), weeks: everywhere('weekly').reduce((n, w) => n + Object.keys(w || {}).length, 0), streak: Math.max(...everywhere('stats').map(s => n(s?.best))), found: new Set(everywhere('log').flat().filter(r => r?.won).map(r => r.name)).size,
    rivals: new Set(duels().filter(d => d.res === 'won' && d.worth >= DUEL.least).map(d => d.rival)).size }; // different ones: beating a second account ten times is one
}
function news() { // said once, after the win that earned it
  const have = earned(facts()), w = store.get('wanted') || {}, fresh = have.filter(k => !w.got?.includes(k)); if (!fresh.length) return '';
  store.set('wanted', { ...w, got: have }); return ' ' + tr('New for your poster: {0}!', fresh.map(k => LOOK[k][0]).join(', '));
}
function finish1(x, frame, W, H) { // what makes the special papers special
  const rand = dice(77), lines = (n, color, wide, turn) => { x.strokeStyle = color; for (let i = 0; i < n; i++) { let a = rand() * W, b = rand() * H, d = turn + rand() * .9; x.lineWidth = wide * (.4 + rand()); x.beginPath(); x.moveTo(a, b); for (let k = 0; k < 9; k++) { d += (rand() - .5) * .9; a += Math.cos(d) * 46; b += Math.sin(d) * 46; x.lineTo(a, b); } x.stroke(); } };
  if (frame === 'marble') { lines(13, '#8d939b66', 4, .7); lines(6, '#c99a2ecc', 3, .7); }
  if (frame === 'red') { x.strokeStyle = '#2b0308cc'; x.lineCap = 'round'; for (const i of [0, 1, 2]) { x.lineWidth = 13 - i * 2; x.beginPath(); x.moveTo(W - 150 + i * 52, 26 + i * 12); x.lineTo(W - 250 + i * 52, 150 + i * 12); x.stroke(); } }
  if (frame === 'gold') { const g = x.createLinearGradient(0, 0, W, H); [0, .28, .36, .44, .7, .78, .86].forEach((p, i) => g.addColorStop(p, i % 3 === 2 ? '#fffbe0aa' : '#fff0')); x.fillStyle = g; x.fillRect(0, 0, W, H); }
  if (frame !== 'red') { x.strokeStyle = frame === 'cloud' ? '#8f73e0' : '#b98a1d'; x.lineWidth = 6; x.strokeRect(24, 24, W - 48, H - 48); }
}
function looks(redraw) { // frames and titles to choose from; what is not earned yet says how
  const have = earned(facts()), pick = (kind, legend, none, keys) => el('fieldset', { className: 'looks' }, el('legend', { textContent: legend }), ...['', ...keys].map(k => el('label', { className: k && !have.includes(k) ? 'locked' : '' }, el('input', { type: 'radio', className: 'sr', name: kind, value: k, disabled: !!k && !have.includes(k), checked: ((store.get('wanted') || {})[kind] || '') === k, onchange: () => { store.set('wanted', { ...store.get('wanted'), [kind]: k, at: Date.now() }); redraw(); } }), el('b', { textContent: k ? LOOK[k][0] : none }), ...(k && !have.includes(k) ? [el('small', { textContent: LOOK[k][1] })] : []))));
  return [pick('frame', tr('Poster'), tr('Classic'), Object.keys(SKINS)), pick('title', tr('Title'), tr('Dead or alive'), Object.keys(LOOK).filter(k => !SKINS[k]))];
}

function wanted() {
  const pic = el('canvas', { width: 600, height: 900 }), now = worth(), [, next] = rivals(CHARS, now), { name, photo } = profile(), redraw = () => drawWanted(pic), keep = more => { store.set('wanted', { ...store.get('wanted'), ...more, at: Date.now() }); redraw(); drawBadge(); }; pic.setAttribute('role', 'img');
  const note = el('p', { className: 'lead' }); note.setAttribute('role', 'status');
  const file = el('input', { type: 'file', accept: 'image/*', className: 'sr', onchange: async () => {
    try { // kept small; it goes no further than this browser and the player's own account
      const i = await createImageBitmap(file.files[0]), k = Math.max(480 / i.width, 430 / i.height), c = el('canvas', { width: 480, height: 430 }); c.getContext('2d').drawImage(i, (480 - i.width * k) / 2, (430 - i.height * k) * .3, i.width * k, i.height * k);
      keep({ photo: c.toDataURL('image/jpeg', .86) }); note.textContent = ''; off.hidden = false;
    } catch { note.textContent = tr('This picture cannot be used. Try a JPG or PNG.'); }
    file.value = '';
  } });
  const off = el('button', { className: 'btn quiet', hidden: !photo, textContent: tr('Remove picture'), onclick: () => { keep({ photo: '' }); off.hidden = true; } });
  const save = el('button', { className: 'btn gold', textContent: tr('Save poster'), onclick: async () => {
    const blob = await new Promise(ok => pic.toBlob(ok, 'image/png')), f = new File([blob], 'wanted.png', { type: 'image/png' });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) return navigator.share({ files: [f] }).catch(() => {}); // phones: straight to a friend
    const a = el('a', { href: URL.createObjectURL(blob), download: 'wanted.png' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000);
  } });
  redraw();
  return el('section', { className: 'wanted', ariaLabel: tr('Your bounty') }, pic, el('div', {}, el('h2', { textContent: tr('Your bounty') }), el('p', { className: 'sum', textContent: now.toLocaleString('en-US') }),
    el('p', { className: 'lead', textContent: next ? tr('Next to beat: {0}, {1}. You need {2} more.', next.name, fmtBounty(next.bounty), fmtBounty(next.bounty - now)) : tr('Nobody is worth more than you.') }),
    el('p', { className: 'lead', textContent: tr('Every win raises it: rounds you solve, bosses, duels, and right answers in higher or lower.') }),
    account.on ? el('p', {}, page() === 'account' ? '' : el('a', { href: link('account'), textContent: tr('Edit your profile') })) : el('label', { className: 'field' }, tr('Name on the poster'), el('input', { type: 'text', maxLength: 16, value: name, autocomplete: 'nickname', oninput: e => keep({ name: e.target.value.trim() }) })),
    el('div', { className: 'row' }, save, el('label', { className: 'btn' }, tr('Choose your picture'), file), off), note), ...looks(redraw));
}
function trophies() { // bosses beaten in this game
  const b = store.get('bosses'); if (!b?.won) return [];
  return [el('h2', { textContent: tr('Bosses beaten') }), el('ul', { className: 'found-list' }, el('li', {}, face(byName.get(G.boss[2])), G.boss[1], el('small', { textContent: plural(b.won, 'time') }), el('small', { textContent: tr('Best time: {0} s.', secs(b.best)) })))];
}

// ---------- accounts (account.js): one player on every device ----------
// Progress lives in this browser as before, and is joined with what the account holds: when the page opens, after logging in, and a moment after every change.
const pack = () => ({ ...Object.fromEntries(Object.entries(GAMES).map(([id, g]) => [id, Object.fromEntries(Object.keys(JOIN).map(k => { try { return [k, JSON.parse(localStorage.getItem(g.store + k))]; } catch { return [k, null]; } }).filter(([, v]) => v))])), wanted: store.get('wanted') || {}, duels: duels() });
function unpack(all) { try { for (const [id, g] of Object.entries(GAMES)) for (const [k, v] of Object.entries(all[id])) localStorage.setItem(g.store + k, JSON.stringify(v)); localStorage.setItem('wtp-wanted', JSON.stringify(all.wanted)); localStorage.setItem('wtp-duels', JSON.stringify(all.duels)); } catch {} }
let soon = 0, busy = null;
const later = () => { if (!account.id) return; clearTimeout(soon); soon = setTimeout(() => sync().catch(() => {}), 4000); }; // offline: with the next change, or when the page opens again
document.addEventListener('visibilitychange', () => { if (document.hidden && soon && account.id) sync().catch(() => {}); }); // on the way out: do not wait
async function sync() {
  if (busy) { await busy.catch(() => {}); return sync(); }
  clearTimeout(soon); soon = 0;
  busy = (async () => {
    const a = await account.load(); let theirs = null; try { theirs = JSON.parse(a.data); } catch {}
    const here = pack(), all = join(here, theirs), text = JSON.stringify(all);
    if (a.name !== me().name) store.set('me', { ...me(), name: a.name }); // renamed on another device
    if (text !== JSON.stringify(here)) { unpack(all); applyPrefs(); if (['home', 'logbook'].includes(page()) && !gated()) PAGES[page()][1](); }
    if (text !== a.data) await account.save({ data: text });
    drawBadge();
  })();
  try { await busy; } finally { busy = null; }
}
const veteran = () => !!me().name || everywhere('log').some(l => l?.length); // played here before there were accounts
const gated = () => account.on && !account.id && (address()[1] !== 'home' || veteran()); // everyone needs an account to play; who is new may look at the front page first
const WRONG = {
  taken: () => tr('Someone already uses that name. Pick another one.'), wrong: () => tr('Wrong name or password.'), nobody: () => tr('Wrong name or password.'), open: () => tr('This name has no password yet. Open MaxDle in the browser you played in and make one there.'),
  wait: () => tr('Too many tries. Wait a few minutes.'), weak: () => tr('That password is too easy to guess. Pick a longer one.'), letters: () => tr("Names can't contain . $ # [ ] or /"), short: () => tr('Use at least {0} characters.', SAFE), code: () => tr("That code doesn't work. Check that you copied all of it."), empty: () => tr('Type your name first.'),
};
const SAFE = 8, trouble = e => (WRONG[e.message] || (() => tr("That didn't work. Check your connection and try again.")))();
const cleanName = text => { const n = text.normalize('NFC').replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim(); if (!n) throw Error('empty'); if (/[.$#[\]/]/.test(n)) throw Error('letters'); return n; };
const readCode = text => { const [, id, key, name] = text.trim().match(/^([0-9a-f]{24})\.([0-9a-f]{24})\.([^.$#[\]/]{1,16})$/) || []; if (!id) throw Error('code'); return { id, key, name }; };
const myCode = () => { const { id, key, name } = me(); return [id, key, name].join('.'); };
function drawBadge() { // who is logged in, beside the language
  $('lSaved').textContent = account.id ? tr('Your own results, saved in your account.') : tr('Your own results, saved in this browser.');
  const b = $('whoAmI'), { name, photo } = profile(); b.hidden = !account.on;
  b.querySelector('span').textContent = account.id ? name : tr('Log in'); const i = b.querySelector('img'); i.hidden = !account.id || !photo; if (photo) i.src = photo;
}
// A form of the account page. fields: [name, label, type, autocomplete, value]; run gets what was typed, by name.
function form(fields, button, run, ...more) {
  const say = el('p', { className: 'told' }); say.setAttribute('role', 'alert');
  const f = el('form', { className: 'sheet', onsubmit: async e => {
    e.preventDefault(); say.textContent = ''; b.disabled = true;
    try { const t = Object.fromEntries(new FormData(f)); if (t.fresh !== undefined && t.fresh.length < SAFE) throw Error('short'); say.textContent = await run(t) || ''; say.className = 'told good'; if (f.isConnected) f.querySelectorAll('[type=password]').forEach(i => i.value = ''); }
    catch (e) { say.className = 'told'; say.textContent = trouble(e); }
    b.disabled = false;
  } }, ...fields.map(([name, label, type, autocomplete, value = '']) => el('label', { className: 'field' }, label, el('input', { name, type, autocomplete, value, required: true, ...(name === 'name' ? { maxLength: 16 } : {}), spellcheck: false, autocapitalize: 'off' }))),
  ...(fields.some(x => x[2] === 'password') ? [el('label', { className: 'peek' }, el('input', { type: 'checkbox', onchange: e => f.querySelectorAll('[name=fresh], [name=old]').forEach(i => i.type = e.target.checked ? 'text' : 'password') }), tr('Show password'))] : []));
  const b = el('button', { className: 'btn gold', textContent: button }); f.append(b, say, ...more); return f;
}
const swapTo = (text, how) => el('button', { type: 'button', className: 'btn quiet', textContent: text, onclick: () => drawAccount(how) });
async function welcome(fresh) { // in: back to the page that was asked for
  await sync().catch(() => {}); drawBadge();
  if (fresh && await ask(tr('Keep your recovery code'), tr('There is no email here. If you forget your password, only this code gets you back in. Save it somewhere private. You find it again in your profile.'), tr('Copy code'))) try { await navigator.clipboard.writeText(myCode()); } catch { prompt(tr('Copy code'), myCode()); }
  route();
}
function drawAccount(how) {
  const { id, key, name } = me(), show = (title, text, ...body) => { $('aTitle').textContent = title; $('aText').textContent = text; $('aBody').replaceChildren(...body); };
  if (!account.on) return location.replace(link('home'));
  if (account.id) return drawProfile(show);
  how = typeof how === 'string' ? how : veteran() ? 'claim' : 'new';
  const enter = async t => { // to an account that exists; what was played here without one goes along
    if (name && name.toLowerCase() !== t.name.trim().toLowerCase() && !await ask(tr('Play as {0}?', t.name.trim()), tr('The name {0} has no password yet. If you go on, this browser gives it up.', name), tr('Log in'))) return;
    store.set('me', await account.enter(cleanName(t.name), t.old)); await welcome();
  };
  const create = async t => { const who = { id, key, name: cleanName(t.name) }; await account.create(who, t.fresh); store.set('me', who); await welcome(true); };
  if (how === 'in') return show(tr('Log in'), tr('Your bounty, logbook and scores come with you.'), form([['name', tr('Your name'), 'text', 'username', name], ['old', tr('Password'), 'password', 'current-password']], tr('Log in'), enter, el('div', { className: 'row' }, swapTo(tr('Make an account'), 'new'), swapTo(tr('Forgot your password?'), 'lost'))));
  if (how === 'lost') return show(tr('Forgot your password?'), tr('Paste your recovery code and choose a new password. No code? A browser where you are still logged in shows it in your profile.'), form([['code', tr('Recovery code'), 'text', 'off'], ['fresh', tr('New password'), 'password', 'new-password']], tr('Set new password'), async t => { const who = readCode(t.code); await account.create(who, t.fresh); store.set('me', who); await welcome(); }, el('div', { className: 'row' }, swapTo(tr('Log in'), 'in'))));
  show(how === 'claim' ? name ? tr('Make a password, {0}', name) : tr('Make your account') : tr('Make an account'),
    how === 'claim' ? tr('MaxDle has accounts now. Choose a password to go on: you keep your name, your scores and everything you have found, and can log in on any device.') : tr('A name and a password, nothing else. Your bounty and your logbook are then on every device you log in on.'),
    form([['name', tr('Your name'), 'text', 'username', name], ['fresh', tr('Password'), 'password', 'new-password']], how === 'claim' ? tr('Save and play') : tr('Make an account'), create, el('div', { className: 'row' }, swapTo(tr('I have an account'), 'in'))));
}
function drawProfile(show) {
  const { id, name } = me(), part = (title, text, ...body) => el('section', { className: 'part' }, el('h2', { textContent: title }), ...(text ? [el('p', { className: 'lead', textContent: text })] : []), ...body);
  const copy = el('button', { className: 'btn', textContent: tr('Copy code'), onclick: e => copyText(e.target, myCode()) });
  const out = el('button', { className: 'btn', textContent: tr('Log out'), onclick: async () => {
    out.disabled = true; try { await sync(); } catch { out.disabled = false; return note.textContent = tr('Your progress could not be saved. Check your connection and try again.'); }
    if (room.code) room.leave(); account.leave(); store.clear(true); store.forget(); route(); drawBadge();
  } }), note = el('p', { className: 'told' }); note.setAttribute('role', 'alert');
  show(tr('Your profile'), '', wanted(), el('div', { className: 'parts' },
    part(tr('Name'), tr('Friends and the leaderboard see it, and you log in with it.'), form([['name', tr('Your name'), 'text', 'username', name]], tr('Change name'), async t => {
      const who = { ...me(), name: cleanName(t.name) }; await room.claim(who); await account.save({ name: who.name }); store.set('me', who); drawBadge(); $('aBody').firstChild.replaceWith(wanted()); return tr('Done. You now play as {0}.', who.name);
    })),
    part(tr('Password'), '', form([['old', tr('Current password'), 'password', 'current-password'], ['fresh', tr('New password'), 'password', 'new-password']], tr('Change password'), async t => { await account.password(t.old, t.fresh); return tr('Your password is changed. Other devices have to log in again.'); })),
    part(tr('Recovery code'), tr('The only way back in if you forget your password. Keep it private: whoever has it can take over your account.'), copy),
    part(tr('Log out'), tr('Your progress stays in your account and leaves this browser.'), out, note),
    part(tr('Delete account'), tr("Your progress, picture and leaderboard scores are gone for good. This can't be undone."), form([['old', tr('Password'), 'password', 'current-password']], tr('Delete account'), async t => {
      if (!await ask(tr('Delete account'), tr("Your progress, picture and leaderboard scores are gone for good. This can't be undone."), tr('Delete account'))) return;
      const weeks = Object.entries(GAMES).flatMap(([g, { store: at }]) => { try { return Object.keys(JSON.parse(localStorage.getItem(at + 'weekly')) || {}).map(w => `weeks/${g}/w${w}/${id}`); } catch { return []; } });
      await sync(); await account.remove(t.old, [...weeks, `quiet/${id}`, ...new Set(duels().filter(d => d.mine === 'a').flatMap(d => [`runs/${d.rival}/${id}`, `duels/${d.rival}/${id}`]))]); store.clear(); store.forget(); drawBadge(); location.hash = link('home');
    }))));
}
account.onout = () => { drawBadge(); route(); }; // logged out from elsewhere: a new password, or the account is gone

// ---------- global leaderboard ----------
const SORTS = { wins: tr('Wins'), rounds: tr('Rounds'), guesses: tr('Guesses') };
async function drawLeaders(by = 'wins') {
  $('lSort').replaceChildren($('lSort').firstElementChild, ...Object.entries(SORTS).map(([k, t]) => el('label', {}, el('input', { type: 'radio', name: 'lBy', className: 'sr', value: k, checked: k === by, onchange: () => drawLeaders(k) }), t)));
  $('lTable').replaceChildren(el('p', { className: 'lead', textContent: tr('Loading...') }));
  const id = me().id;
  let list;
  try { list = await room.leaders(by, id); }
  catch { return $('lTable').replaceChildren(el('p', { className: 'lead', textContent: tr("That didn't work. Check your connection and try again.") })); }
  if (page() !== 'leaders' || $('lSort').querySelector(':checked')?.value !== by) return; // moved on meanwhile
  const { top, own } = list, cells = s => ['rounds', 'wins', 'guesses'].map(k => el('td', { textContent: s[k].toLocaleString('en-US'), className: k === by ? 'by' : '' }));
  const line = (s, rank) => el('tr', { className: s.id === id ? 'me' : '' }, el('td', { textContent: rank }), el('th', { scope: 'row', textContent: s.name + (s.id === id ? tr(' (you)') : '') }), ...cells(s), ...(account.id ? [el('td', {}, ...(s.id === id ? [] : [el('button', { className: 'btn quiet', textContent: tr('Duel'), onclick: () => { rival = s; location.hash = link('duel'); } })]))] : []));
  if (!top.length) return $('lTable').replaceChildren(el('p', { className: 'lead', textContent: tr('Nobody is here yet. Play a round with a friend to be the first.') }));
  $('lTable').replaceChildren(el('table', {}, el('thead', {}, el('tr', {}, ...['#', tr('Name'), SORTS.rounds, SORTS.wins, SORTS.guesses, ...(account.id ? [''] : [])].map(t => el('th', { scope: 'col', textContent: t })))),
    el('tbody', {}, ...top.map((s, i) => line(s, i + 1)), ...(own && !top.some(s => s.id === id) ? [line({ ...own, id }, '-')] : []))));
}

// ---------- phone keyboard ----------
// It covers half the page, and the page is not told. Measure what is left, so style.css can fit the game into it.
const tallest = {}; // by width, because turning the phone changes it
function fitKeyboard() {
  const v = visualViewport, w = innerWidth, seen = v.height * v.scale, root = document.documentElement; // scale: zooming in is not a keyboard
  tallest[w] = Math.max(tallest[w] || 0, root.clientHeight, seen);
  root.classList.toggle('keys', matchMedia('(pointer: coarse)').matches && !!document.activeElement?.matches('#q, #mName') && tallest[w] - seen > 120);
  root.style.setProperty('--seen', v.height + 'px'); root.style.setProperty('--seen-top', v.offsetTop + 'px');
}
if (window.visualViewport) {
  for (const t of ['resize', 'scroll']) visualViewport.addEventListener(t, fitKeyboard);
  for (const t of ['focusin', 'focusout']) addEventListener(t, () => setTimeout(fitKeyboard)); // after the focus has moved
  fitKeyboard();
}

// ---------- name search ----------
let hits = [], active = -1;
const find = typed => typed ? search(G.chars.filter(c => !guesses.includes(c)), typed) : AZ.filter(c => !guesses.includes(c)).map(c => ({ c, via: '' }));
function closeList() {
  hits = []; active = -1;
  $('list').hidden = true; $('list').replaceChildren();
  $('q').setAttribute('aria-expanded', false);
  $('q').removeAttribute('aria-activedescendant');
}
// Empty box: everyone, A to Z, nothing preselected so Enter cannot guess by accident.
function suggest() {
  const typed = $('q').value.trim();
  hits = find(typed);
  active = typed && hits.length ? 0 : -1;
  $('list').replaceChildren(...hits.map(({ c, via }, i) => {
    const li = el('li', { id: 'o' + i }, face(c), el('div', {}, c.name, ...(via ? [el('br'), el('small', { textContent: via })] : [])));
    li.setAttribute('role', 'option');
    return li;
  }));
  if (!hits.length) $('list').append(el('li', { textContent: noMatch(typed) }));
  $('list').hidden = false;
  $('list').scrollTop = 0;
  $('q').setAttribute('aria-expanded', true);
  mark();
}
function noMatch(typed) {
  const done = search(guesses, typed)[0];
  return done ? tr('You already guessed {0}.', done.c.name) : tr('No character matches "{0}". Try a first name, last name or nickname.', typed);
}
function mark() {
  hits.forEach((_, i) => $('o' + i).setAttribute('aria-selected', i === active));
  if (active >= 0) { $('q').setAttribute('aria-activedescendant', 'o' + active); $('o' + active).scrollIntoView({ block: 'nearest' }); }
  else $('q').removeAttribute('aria-activedescendant');
}
function refuse(text) {
  say(text, true);
  $('finder').classList.remove('nope'); void $('finder').offsetWidth; $('finder').classList.add('nope');
  $('q').focus();
}
$('list').onmousedown = $('go').onmousedown = e => e.preventDefault(); // keep the list open while scrolling it or pressing Guess
$('list').onclick = e => { const o = e.target.closest('[role=option]'); if (o) guess(hits[+o.id.slice(1)].c); };
$('q').oninput = suggest;
$('q').onfocus = () => {
  suggest();
  if (matchMedia('(max-width: 760px), (max-height: 480px)').matches) $('finder').scrollIntoView(); // phones: make room for the list
};
$('q').onclick = () => { if ($('list').hidden) suggest(); };
$('q').onblur = closeList;
$('q').onkeydown = e => {
  if (e.isComposing) return;
  if (e.key === 'Escape') { $('q').value = ''; closeList(); }
  if (e.key === 'ArrowDown' && $('list').hidden) { e.preventDefault(); return suggest(); }
  if (hits.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
    e.preventDefault();
    active = e.key === 'ArrowDown' ? (active + 1) % hits.length : active > 0 ? active - 1 : hits.length - 1;
    mark();
  }
};
$('finder').onsubmit = e => {
  e.preventDefault();
  const typed = $('q').value.trim();
  const pick = active >= 0 ? hits[active] : typed && find(typed)[0];
  if (pick) guess(pick.c);
  else refuse(typed ? noMatch(typed) : tr('Type a name or pick someone from the list first.'));
};
$('giveUp').onclick = async () => {
  if (await ask(tr('Give up?'), mode === 'daily' ? tr('This shows the answer and ends your daily streak.') : tr('This shows the answer and ends the round.'), tr('Show the answer')) && !over) { finish('lost'); save(); render(); }
};

// ---------- home, logbook, settings ----------
function totals() {
  const log = store.log(), won = log.filter(r => r.won);
  return { log, won, avg: won.length ? (won.reduce((s, r) => s + r.n, 0) / won.length).toFixed(1) : '-' };
}
function figures() {
  const t = totals(), s = streak();
  return pairs('figures', [[tr('Daily streak'), s.now, 'streak'], [tr('Best streak'), s.best], [tr('Found'), t.won.length], [tr('Average guesses'), t.avg]]);
}
function drawHome() {
  const d = store.round('daily'), live = d?.day === dayNumber() ? d : null;
  $('hDaily').textContent = live?.over ? tr("Today's result") : live?.guesses.length ? tr("Continue today's daily") : tr("Play today's daily");
  $('hDailyNote').replaceChildren(...(live?.over ? [tr('Next in '), clock()] : [live?.guesses.length ? tr('{0} so far', plural(live.guesses.length, 'guess')) : tr('Character #{0}', dailyNo(dayNumber()))]));
  $('hDuel').hidden = !account.on; $('hWeekNote').textContent = villain(gameId, weekOf(Date.now())).name; drawCalls(); lookForDuels().then(drawCalls, () => {});
  $('hStats').replaceChildren(figures(), worth()
    ? el('a', { href: link('logbook'), textContent: tr('Your bounty is {0}. See your poster', fmtBounty(worth())) })
    : el('p', { className: 'lead', textContent: tr('Finish a round and your results start here.') }));
}
function drawLogbook() {
  const { log, won } = totals();
  const head = [wanted(), ...trophies(), figures()];
  if (!log.length) {
    return $('records').replaceChildren(...head, el('p', { className: 'blank', textContent: tr('Nothing logged yet. Every character you find gets pinned here.') }), el('p', {}, el('a', { href: link('daily'), textContent: tr("Play today's daily") })));
  }
  const bands = [[1, 3], [4, 6], [7, 9], [10, 14], [15, Infinity]].map(([a, b]) => [b === Infinity ? tr('{0} or more', a) : tr('{0} to {1}', a, b), won.filter(r => r.n >= a && r.n <= b).length]);
  const bars = pairs('bars', bands), top = Math.max(1, ...bands.map(b => b[1]));
  bars.querySelectorAll('dd').forEach((dd, i) => dd.style.setProperty('--p', bands[i][1] / top));
  const best = new Map();
  for (const r of won) if (byName.has(r.name)) { const n = Math.min(r.n, best.get(r.name) ?? Infinity); best.delete(r.name); best.set(r.name, n); }
  $('records').replaceChildren(...head,
    el('p', { className: 'lead', textContent: tr('{0} played, {1} given up.', plural(log.length, 'round'), log.length - won.length) }),
    el('h2', { textContent: tr('Guesses needed') }), bars,
    el('h2', { textContent: tr('Characters found: {0} of {1}', best.size, G.chars.length) }),
    el('ul', { className: 'found-list' }, ...[...best].reverse().map(([name, n]) => el('li', {}, face(byName.get(name)), name, el('small', { textContent: plural(n, 'guess') })))));
}
function applyPrefs() {
  const p = prefs();
  document.documentElement.classList.toggle('still', !p.motion);
  $('sMotion').checked = p.motion;
  $('sPoster').checked = p.poster;
  $('sSound').checked = p.sound; sound.off = !p.sound;
  if (sound.off) { sound.stop(); music.stop(); }
}
$('sMotion').onchange = $('sPoster').onchange = $('sSound').onchange = () => { store.set('prefs', { motion: $('sMotion').checked, poster: $('sPoster').checked, sound: $('sSound').checked }); applyPrefs(); };
$('sReset').onclick = async () => {
  if (!await ask(tr('Delete all progress?'), tr("Your rounds, streaks and logbooks for every game are removed from this browser. This can't be undone."), tr('Delete progress'))) return;
  store.clear(); applyPrefs();
  // ponytail: another device that still has the old progress brings it back when it opens; a "cleared at" date in the account would stop that
  if (account.id) try { clearTimeout(soon); soon = 0; await account.save({ data: JSON.stringify(pack()) }); } catch { return $('sSay').textContent = tr("That didn't work. Check your connection and try again."); }
  $('sReset').textContent = tr('Deleted'); $('sReset').disabled = true;
};

// The code is this browser's identity: whoever has it plays under this name.
$('sCopy').onclick = async () => {
  const { name } = me(), text = myCode();
  if (!name) return $('sSay').textContent = tr('Pick a name on the Friends page first.');
  try { await navigator.clipboard.writeText(text); $('sSay').textContent = tr('Copied. Paste it in Settings on the other device.'); }
  catch { prompt(tr('Copy code'), text); }
};
$('sMove').onsubmit = async e => {
  e.preventDefault(); $('sSay').textContent = '';
  const [, id, key, name] = $('sCode').value.trim().match(/^([0-9a-f]{24})\.([0-9a-f]{24})\.([^.$#[\]/]{1,16})$/) || [], old = me();
  if (!id) return $('sSay').textContent = tr("That code doesn't work. Copy a new one on the other device.");
  if (old.name && old.id !== id && !await ask(tr('Play as {0}?', name), tr('This browser stops being {0}. Copy its code first if you want to come back to it.', old.name), tr('Use code'))) return;
  try { await room.claim({ id, key, name }); }
  catch (e) { return $('sSay').textContent = e.message === 'taken' ? tr("That code doesn't work. Copy a new one on the other device.") : tr("That didn't work. Check your connection and try again."); }
  store.set('me', { id, key, name });
  $('sCode').value = ''; $('fName').value = name;
  $('sSay').textContent = tr('Done. You now play as {0}.', name);
};

// ---------- pages (#home, #daily, #practice, #friends, #friends/ROOM, #leaders, #boss, #week, #duel, #higher, #logbook, #account, #settings; other games: #mcu, #mcu/daily, ...) ----------
const PAGES = {
  home: ['home', drawHome], daily: ['play', () => start('daily')], practice: ['play', () => { start('practice'); save(); }],
  friends: ['', () => drawFriends()], leaders: ['leaders', () => drawLeaders()], logbook: ['logbook', drawLogbook],
  account: ['account', () => drawAccount()], boss: ['boss', drawBoss], week: ['boss', drawWeek], duel: ['', drawDuels], higher: ['higher', drawHigher],
  settings: ['settings', () => { $('sCode1').hidden = $('sMove').hidden = account.on; $('sReset').textContent = tr('Delete progress'); $('sReset').disabled = false; $('sSay').textContent = $('sCode').value = ''; }],
};
function address() {
  const parts = location.hash.slice(1).split('/'), id = parts[0] !== 'op' && GAMES[parts[0]] ? parts.shift() : 'op', [p, code = ''] = parts;
  return [id, PAGES[p] ? p : 'home', /^[A-Z]{4}$/i.test(code) ? code.toUpperCase() : ''];
}
const page = () => address()[1];
const showView = view => {
  const hero = $({ home: 'hHero', friends: 'fHero', boss: 'bHero' }[view] || 'back'); // one scene, moved to where it shows; a saved older page has no #back
  if (hero && !hero.querySelector('.scene')) { morph.stop(); hero.prepend(...document.querySelectorAll('.scene')); }
  document.querySelectorAll('[data-view]').forEach(v => v.hidden = v.dataset.view !== view);
};
let shownDay;
function route() {
  const [id, name, code] = address(), [view, draw] = gated() ? PAGES.account : PAGES[name]; // the address stays: after logging in it opens
  if (room.code && (name !== 'friends' || code !== room.code)) { room.leave(); quiz = null; }
  duel = climb = raid = null; if (name !== 'duel') bout = null; // leaving a fight ends it
  if (id !== gameId) setGame(id);
  shownDay = dayNumber();
  if ($('ask').open) $('ask').close(''); // Back button while a question is open means no
  if (view) showView(view);
  document.querySelectorAll('.nav nav a').forEach(a => a.dataset.page === name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  const under = { leaders: 'friends', boss: 'home', week: 'home', duel: 'home', higher: 'home' }[name]; // pages without a place of their own in the menu
  if (under) document.querySelector(`.nav nav [data-page=${under}]`).setAttribute('aria-current', 'true');
  document.title = name === 'home' ? `${G.name} | MaxDle` : `${tr({ leaders: 'Global leaderboard', boss: 'Boss fight', week: 'Boss of the week', duel: 'Duels', higher: 'Higher or lower', account: 'Your profile' }[name] || name[0].toUpperCase() + name.slice(1))} | ${G.name} | MaxDle`;
  draw();
  scrollTo(0, 0);
}

// ---------- switching games ----------
function setGame(id) {
  const swap = gameId && ['home', 'friends'].includes(page()) && !document.querySelector(`[data-view=${page()}]`).hidden && moving();
  morph.stop();
  gameId = id; G = GAMES[id];
  byName = new Map(G.chars.map(c => [c.name, c]));
  AZ = [...G.chars].sort((a, b) => a.name.localeCompare(b.name));
  document.documentElement.dataset.game = id;
  const scenes = [...document.querySelectorAll('.scene')];
  scenes.forEach(s => s.style.display = s.dataset.game === id ? '' : 'none');
  music.here(id);
  if (swap) morph.run(...scenes, id === 'mcu');
  document.querySelectorAll('a[data-page]').forEach(a => a.href = link(a.dataset.page));
  $('games').replaceChildren(...Object.entries(GAMES).map(([k, g]) => {
    const a = el('a', { href: k === 'op' ? '#home' : '#' + k, textContent: g.name });
    if (k === id) a.setAttribute('aria-current', 'true');
    return a;
  }));
  $('hTitle').replaceChildren(G.name, el('span', { textContent: G.tagline }), ...(G.crowned ? [el('span', { className: 'crowned', textContent: G.crowned })] : [])); // the second: once Emperor Doom or Gear 5 is there (backdrop.js)
  $('hBossNote').textContent = tr('Beat {0}', G.boss[0]);
  $('t-voyage').textContent = G.stats;
  $('route').setAttribute('aria-label', tr('First appearance'));
  $('credits').replaceChildren(el('p', { textContent: G.spoilers }), el('p', {},
    tr('MaxDle is a fan project, not affiliated with {0}. Character data and images from the ', G.owner), el('a', { href: G.wiki[1], textContent: G.wiki[0] }), tr(' (text CC BY-SA).')),
    ...(gameId === 'op' ? [el('p', { textContent: tr('Quotes also from {0}.', 'Villains Wiki, Heroes Wiki, Koei Wiki (CC BY-SA), Animechan, aniSearch') })] : []));

  $('hLevels').replaceChildren(); $('poolBox').querySelectorAll('label').forEach(l => l.remove());
  for (const [k, l] of Object.entries(LEVELS)) {
    const n = inLevel(k).length;
    $('hLevels').append(el('button', { onclick: async () => {
      const s = store.round('practice');
      if (k !== level() || s?.over) { if (!await newPractice(k)) return; }
      location.hash = link('practice');
    } }, el('b', { textContent: l.name }), el('small', { textContent: tr('{0} characters', n) }), el('small', { textContent: l.note })));
    const radio = el('input', { type: 'radio', name: 'pool', value: k, className: 'sr', onchange: async () => { if (!await newPractice(k)) render(); } });
    $('poolBox').append(el('label', {}, radio, `${l.name} (${n})`));
  }
  $('cols').replaceChildren(...[tr('Your guess'), ...G.clues.map(c => tr(c.label))].map(t => el('span', { textContent: t })));
  const MEANING = [['hit', tr('Match. The answer has this too.')], ['near', tr('Partly right: related, or some of it matches.')], ['miss', tr('Wrong. Cross it off.')],
    ['up', tr('The answer is higher, or comes later.')], ['down', tr('The answer is lower, or comes earlier.')]];
  $('legend').replaceChildren(...MEANING.map(([r, t], i) => el('li', {}, tile('', G.legend[i], r), t)));
}

// ---------- start ----------
setGame(address()[0]);
// A One Piece daily finished before the logbook existed still counts.
const old = gameId === 'op' && store.round('daily');
if (old?.over && !store.get('log')) record({ mode: 'daily', day: old.day, name: dailyCharacter(CHARS, old.day, PINS).name, won: old.over === 'won', n: old.guesses.length });

$('skip').onclick = e => { e.preventDefault(); $('main').focus(); };
document.addEventListener('visibilitychange', () => { // came back after midnight
  if (!document.hidden && (page() === 'home' || page() === 'daily' && today !== dayNumber())) route();
});
const sceneWatch = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('off', !e.isIntersecting)));
document.querySelectorAll('.scene').forEach(s => sceneWatch.observe(s));
addEventListener('hashchange', route);
// Another tab saved something: show it here too, so tabs never overwrite each other or count a win twice.
addEventListener('storage', e => {
  const p = page();
  if (e.key === 'wtp-session' && !e.newValue !== !e.oldValue) location.reload(); // logged in or out in another tab
  else if (e.key === 'wtp-prefs') applyPrefs();
  else if (p === 'home' || p === 'logbook' || !e.key || e.key === G.store + p) PAGES[p][1]();
});
setInterval(() => {
  document.querySelectorAll('time').forEach(t => t.textContent = untilMidnight());
  if (shownDay !== dayNumber() && (page() === 'home' || page() === 'daily' && over)) route();
}, 15000);
applyPrefs();
drawBadge();
route();
if (account.id) sync().catch(() => {});
$('broken').hidden = true;
})();
