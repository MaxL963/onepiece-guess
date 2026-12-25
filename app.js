// MaxDle interface. Rules live in game.js, characters in data.js (One Piece) and mcu.js.
(() => { // closed off, so typing "answer" in the browser's console shows nothing
const $ = id => document.getElementById(id);
if (typeof CHARS === 'undefined' || typeof MCU === 'undefined' || typeof QUOTES === 'undefined' || typeof compare === 'undefined' || typeof morph === 'undefined' || typeof room === 'undefined') {
  $('broken').hidden = false;
  throw Error('data.js, mcu.js, quotes.js, game.js, morph.js or room.js did not load');
}

// Everything that differs between games. To add one: build its data file, give it clues in game.js, and list it here.
const GAMES = {
  op: {
    name: 'One Piece', cover: ['Monkey D. Luffy', 'Roronoa Zoro', 'Nami'], tagline: tr("Who's that pirate?"), chars: CHARS, steps: ARCS, pins: PINS, clues: CLUES.op,
    store: 'wtp-', first: 0, // storage prefix, and the day number of daily #1
    poster: [tr('Wanted'), tr('Name unknown')], stats: tr('Your voyage'), step: 'arc', debut: tr('First appears: '),
    legend: [tr('Female'), tr('Mythical Zoan'), tr('East Blue'), 174 + tr(' cm'), '3B'],
    spoilers: tr('Spoilers: clues use the latest manga chapters.'),
    owner: 'Eiichiro Oda, Shueisha or Toei', wiki: ['One Piece Wiki', 'https://onepiece.fandom.com'],
  },
  mcu: {
    name: 'MCU', cover: ['Doctor Doom', 'Iron Man', 'Spider-Man'], tagline: tr("Who's behind the mask?"), chars: MCU.CHARS, steps: MCU.TITLES, pins: MCU.PINS, clues: CLUES.mcu,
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
const KEYS = ['daily', 'practice', 'room', 'stats', 'pool', 'log'];
const keyOf = k => (k === 'prefs' || k === 'me' ? 'wtp-' : G.store) + k; // settings are shared by all games
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(keyOf(k))) ?? d; } catch { return d; } },
  round(k) { const s = store.get(k); return Array.isArray(s?.guesses) ? s : null; }, // damaged saves count as none
  log() { const l = store.get('log'); return Array.isArray(l) ? l.filter(r => r?.name) : []; },
  stats() { return { streak: 0, best: 0, ...store.get('stats') }; },
  set(k, v) { try { localStorage.setItem(keyOf(k), JSON.stringify(v)); } catch {} },
  clear() { try { localStorage.removeItem('wtp-prefs'); for (const g of Object.values(GAMES)) KEYS.forEach(k => localStorage.removeItem(g.store + k)); } catch {} },
};
const prefs = () => ({ motion: true, poster: true, ...store.get('prefs') });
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
  turn = mode === 'daily' ? today : mode === 'room' ? room.tree.round.turn : s ? s.turn || 0 : Math.floor(Math.random() * 1000);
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
  $('pTitle').textContent = daily ? tr('{0} daily #{1}', G.name, dailyNo(today)) : mode === 'room' ? tr('Room {0}', room.code) : tr('{0} practice', G.name);
  say(over ? tr('Round finished.') : n ? tr('{0} so far. No limit.', plural(n, 'guess')) : tr('Guess as many times as you like.'));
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

  const st = streak();
  $('end').className = 'result ' + over;
  $('end').replaceChildren(
    el('div', {},
      el('h2', { textContent: over === 'won' ? tr('Found in {0}', plural(n, 'guess')) : tr('It was {0}', answer.name) }),
      el('p', {}, ...(daily ? [tr('Streak {0}, best {1}. Next character in ', st.now, st.best), clock(), lang === 'th' ? '' : '.'] : [over === 'won' ? tr('{0} is in your logbook.', answer.name) : tr('The trail went cold. Try another one.')]))),
    el('nav', { ariaLabel: tr('Next steps') },
      daily ? el('button', { className: 'btn gold', textContent: tr('Play practice'), onclick: () => location.hash = link('practice') })
        : el('button', { className: 'btn gold', textContent: tr('Next character'), onclick: () => { newPractice(); $('q').focus(); } }),
      el('button', { className: 'btn', textContent: tr('Copy result'), onclick: copy })));
}
async function copy(e) {
  const lines = guesses.map(g => compare(g, answer, G).map(t => EMOJI[t.result]).join(''));
  const shown = lines.length > 10 ? [...lines.slice(0, 4), '...', ...lines.slice(-5)] : lines;
  const text = [`MaxDle ${G.name}, ${mode === 'daily' ? tr('daily #{0}', dailyNo(today)) : mode === 'room' ? tr('Room {0}', room.code) : tr('practice')}: ${over === 'won' ? plural(guesses.length, 'guess') : tr('gave up')}${opened.length ? ', ' + plural(opened.length, 'hint') : ''}`, ...shown].join('\n');
  try { await navigator.clipboard.writeText(text); e.target.textContent = tr('Copied'); }
  catch { prompt(tr('Copy your result:'), text); }
}

// ---------- racing friends in a room (the connection is in room.js) ----------
const secret = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
const me = () => { const m = store.get('me'); return { id: m?.id || secret(), key: m?.key || secret(), name: m?.name || '' }; };
let roomShown = '';
function syncRoom() { // something changed: a player, a guess, a new round or the connection
  const r = room.tree.round;
  if (!r) return drawLobby();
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
  const t = problem || [tr(room.tree.mode === 'minute' ? 'Name them fast' : 'First to find'), GAMES[room.tree.game].name, LEVELS[room.tree.level].name, tr('first to {0} points wins', goal(room.tree))].join(', ');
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
  $('roomNext').textContent = champion ? tr('Play again') : going ? tr('Next round') : tr('Start the race');
  $('roomNote').textContent = room.offline ? tr('Connection lost. Trying again...') : lead ? (!going ? tr('Send the link to your friends, then start.') : champion && over ? tr('Everyone starts again at 0 points.') : '') : going && !over || !host ? '' : tr('Waiting for {0} to start.', host.name);
  $('champion').hidden = !champion;
  $('champion').textContent = !champion ? '' : champion.id === id ? tr('🏆 You are the champion with {0} points!', champion.points) : tr('🏆 {0} is the champion with {1} points!', champion.name, champion.points);
  if (champion) players.sort((a, b) => (b.slot === champion.slot) - (a.slot === champion.slot) || b.points - a.points); // the final ranking
  $('racers').replaceChildren(...players.map(p => {
    const first = p.slot === (champion || winner)?.slot; // the trophy: this round's, or the whole game's
    const state = quiz ? (!p.online && !p.count ? tr('Away') : plural(p.count, 'name')) : !p.online && p.state === 'play' ? tr('Away') : p.state === 'won' ? '✓ ' + plural(p.count, 'guess') : p.state === 'lost' ? tr('Gave up') : going ? plural(p.count, 'guess') : p.slot === host?.slot ? tr('Host') : tr('Ready');
    return el('li', { className: [first && 'first', !p.online && 'away'].filter(Boolean).join(' ') },
      el('b', { textContent: (first ? '🏆 ' : '') + p.name + (p.id === id ? tr(' (you)') : '') }), el('span', { textContent: state + (p.gain ? ` +${p.gain}` : '') }), el('span', { textContent: `${p.points}/${goal(room.tree)}`, title: tr('Points') }),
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
  const n = room.tree.round?.n, busy = standings(room.tree, room.now()).players.filter(p => n && p.online && p.state === 'play').length;
  if (busy && !await ask(tr('Start the next round?'), tr('Still searching: {0}. Their round ends now.', plural(busy, 'player')), tr('Next round'))) return;
  if (!room.tree || room.tree.round?.n !== n) return; // it already started
  const timed = room.tree.mode === 'minute', seen = Math.max(quiz ? quiz.i + 1 : 0, ...standings(room.tree, room.now()).players.map(p => n ? p.count + 1 : 0)); // pictures shown in the last round
  try { await room.next(timed ? { turn: (room.tree.round?.turn || 0) + seen, answer: $('roomTime').querySelector(':checked').value } : (turn => ({ turn, answer: seal(draw(inLevel(room.tree.level)).name, turn) }))(Math.floor(Math.random() * 1e9))); }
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
  const line = (s, rank) => el('tr', { className: s.id === id ? 'me' : '' }, el('td', { textContent: rank }), el('th', { scope: 'row', textContent: s.name + (s.id === id ? tr(' (you)') : '') }), ...cells(s));
  if (!top.length) return $('lTable').replaceChildren(el('p', { className: 'lead', textContent: tr('Nobody is here yet. Play a round with a friend to be the first.') }));
  $('lTable').replaceChildren(el('table', {}, el('thead', {}, el('tr', {}, ...['#', tr('Name'), SORTS.rounds, SORTS.wins, SORTS.guesses].map(t => el('th', { scope: 'col', textContent: t })))),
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
  $('hStats').replaceChildren(figures(), totals().log.length
    ? el('a', { href: link('logbook'), textContent: tr('Open your logbook') })
    : el('p', { className: 'lead', textContent: tr('Finish a round and your results start here.') }));
}
function drawLogbook() {
  const { log, won } = totals();
  if (!log.length) {
    return $('records').replaceChildren(figures(), el('p', { className: 'blank', textContent: tr('Nothing logged yet. Every character you find gets pinned here.') }), el('p', {}, el('a', { href: link('daily'), textContent: tr("Play today's daily") })));
  }
  const bands = [[1, 3], [4, 6], [7, 9], [10, 14], [15, Infinity]].map(([a, b]) => [b === Infinity ? tr('{0} or more', a) : tr('{0} to {1}', a, b), won.filter(r => r.n >= a && r.n <= b).length]);
  const bars = pairs('bars', bands), top = Math.max(1, ...bands.map(b => b[1]));
  bars.querySelectorAll('dd').forEach((dd, i) => dd.style.setProperty('--p', bands[i][1] / top));
  const best = new Map();
  for (const r of won) if (byName.has(r.name)) { const n = Math.min(r.n, best.get(r.name) ?? Infinity); best.delete(r.name); best.set(r.name, n); }
  $('records').replaceChildren(figures(),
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
}
$('sMotion').onchange = $('sPoster').onchange = () => { store.set('prefs', { motion: $('sMotion').checked, poster: $('sPoster').checked }); applyPrefs(); };
$('sReset').onclick = async () => {
  if (!await ask(tr('Delete all progress?'), tr("Your rounds, streaks and logbooks for every game are removed from this browser. This can't be undone."), tr('Delete progress'))) return;
  store.clear(); applyPrefs();
  $('sReset').textContent = tr('Deleted'); $('sReset').disabled = true;
};

// The code is this browser's identity: whoever has it plays under this name.
$('sCopy').onclick = async () => {
  const { id, key, name } = me(), text = [id, key, name].join('.');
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

// ---------- pages (#home, #daily, #practice, #friends, #friends/ROOM, #leaders, #logbook, #settings; other games: #mcu, #mcu/daily, ...) ----------
const PAGES = {
  home: ['home', drawHome], daily: ['play', () => start('daily')], practice: ['play', () => { start('practice'); save(); }],
  friends: ['', () => drawFriends()], leaders: ['leaders', () => drawLeaders()], logbook: ['logbook', drawLogbook],
  settings: ['settings', () => { $('sReset').textContent = tr('Delete progress'); $('sReset').disabled = false; $('sSay').textContent = $('sCode').value = ''; }],
};
function address() {
  const parts = location.hash.slice(1).split('/'), id = parts[0] !== 'op' && GAMES[parts[0]] ? parts.shift() : 'op', [p, code = ''] = parts;
  return [id, PAGES[p] ? p : 'home', /^[A-Z]{4}$/i.test(code) ? code.toUpperCase() : ''];
}
const page = () => address()[1];
const showView = view => {
  const hero = view === 'home' ? $('hHero') : view === 'friends' ? $('fHero') : $('back'); // one scene, moved to where it shows; a saved older page has no #back
  if (hero && !hero.querySelector('.scene')) { morph.stop(); hero.prepend(...document.querySelectorAll('.scene')); }
  document.querySelectorAll('[data-view]').forEach(v => v.hidden = v.dataset.view !== view);
};
let shownDay;
function route() {
  const [id, name, code] = address(), [view, draw] = PAGES[name];
  if (room.code && (name !== 'friends' || code !== room.code)) { room.leave(); quiz = null; }
  if (id !== gameId) setGame(id);
  shownDay = dayNumber();
  if ($('ask').open) $('ask').close(''); // Back button while a question is open means no
  if (view) showView(view);
  document.querySelectorAll('.nav nav a').forEach(a => a.dataset.page === name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (name === 'leaders') document.querySelector('.nav [data-page=friends]').setAttribute('aria-current', 'true');
  document.title = name === 'home' ? `${G.name} | MaxDle` : `${tr(name === 'leaders' ? 'Global leaderboard' : name[0].toUpperCase() + name.slice(1))} | ${G.name} | MaxDle`;
  draw();
  scrollTo(0, 0);
}

// ---------- switching games ----------
function setGame(id) {
  const swap = gameId && ['home', 'friends'].includes(page()) && !document.querySelector(`[data-view=${page()}]`).hidden && !document.documentElement.classList.contains('still') && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  morph.stop();
  gameId = id; G = GAMES[id];
  byName = new Map(G.chars.map(c => [c.name, c]));
  AZ = [...G.chars].sort((a, b) => a.name.localeCompare(b.name));
  document.documentElement.dataset.game = id;
  const scenes = [...document.querySelectorAll('.scene')];
  scenes.forEach(s => s.style.display = s.dataset.game === id ? '' : 'none');
  if (swap) morph.run(...scenes, id === 'mcu');
  document.querySelectorAll('a[data-page]').forEach(a => a.href = link(a.dataset.page));
  $('games').replaceChildren(...Object.entries(GAMES).map(([k, g]) => {
    const a = el('a', { href: k === 'op' ? '#home' : '#' + k, textContent: g.name });
    if (k === id) a.setAttribute('aria-current', 'true');
    return a;
  }));
  $('hTitle').replaceChildren(G.name, el('span', { textContent: G.tagline }));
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
  if (e.key === 'wtp-prefs') applyPrefs();
  else if (p === 'home' || p === 'logbook' || !e.key || e.key === G.store + p) PAGES[p][1]();
});
setInterval(() => {
  document.querySelectorAll('time').forEach(t => t.textContent = untilMidnight());
  if (shownDay !== dayNumber() && (page() === 'home' || page() === 'daily' && over)) route();
}, 15000);
applyPrefs();
route();
$('broken').hidden = true;
})();
