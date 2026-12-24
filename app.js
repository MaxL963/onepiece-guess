// MaxDle interface. Rules live in game.js, characters in data.js (One Piece) and mcu.js.
const $ = id => document.getElementById(id);
if (typeof CHARS === 'undefined' || typeof MCU === 'undefined' || typeof QUOTES === 'undefined' || typeof compare === 'undefined' || typeof morph === 'undefined') {
  $('broken').hidden = false;
  throw Error('data.js, mcu.js, quotes.js, game.js or morph.js did not load');
}

// Everything that differs between games. To add one: build its data file, give it clues in game.js, and list it here.
const GAMES = {
  op: {
    name: 'One Piece', tagline: "Who's that pirate?", chars: CHARS, steps: ARCS, pins: PINS, clues: CLUES.op,
    store: 'wtp-', first: 0, // storage prefix, and the day number of daily #1
    poster: ['Wanted', 'Name unknown'], stats: 'Your voyage', step: 'arc', debut: 'First appears: ',
    legend: ['Female', 'Mythical Zoan', 'East Blue', '174 cm', '3B'],
    spoilers: 'Spoilers: clues use the latest manga chapters.',
    owner: 'Eiichiro Oda, Shueisha or Toei', wiki: ['One Piece Wiki', 'https://onepiece.fandom.com'],
  },
  mcu: {
    name: 'MCU', tagline: "Who's behind the mask?", chars: MCU.CHARS, steps: MCU.TITLES, pins: MCU.PINS, clues: CLUES.mcu,
    store: 'wtp-mcu-', first: 357, // December 24, 2026
    poster: ['Case file', 'Identity unknown'], stats: 'Your record', step: 'title', debut: 'First seen: ',
    legend: ['Female', 'Asgardian, Human', 'Earth-616', 'Endgame', 'Thor'],
    spoilers: 'Spoilers: covers films and shows up to VisionQuest, but not Avengers: Doomsday, so Status is from before that film.',
    owner: 'Marvel or Disney', wiki: ['MCU Wiki', 'https://marvelcinematicuniverse.fandom.com'],
  },
};
let gameId, G, byName, AZ;
const link = p => gameId === 'op' ? '#' + p : p === 'home' ? '#' + gameId : `#${gameId}/${p}`; // One Piece keeps its original links
const LEVELS = {
  known: { name: 'Well-known', note: 'The famous faces' },
  mid: { name: 'Deep cuts', note: 'For regular readers' },
  all: { name: 'Everyone', note: 'Brutal' },
};
const inLevel = k => k === 'all' ? G.chars : G.chars.filter(c => c[k]);
const MARK = { hit: '✓', near: '~', miss: '✕', up: '▲', down: '▼' };
const SAY = { hit: 'match', near: 'partly right', miss: 'wrong', up: 'answer is higher or later', down: 'answer is lower or earlier' };
const EMOJI = { hit: '🟩', near: '🟨', miss: '⬛', up: '🔼', down: '🔽' };
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : word.endsWith('s') ? 'es' : 's'}`;

// ---------- storage (keys kept from the first version, so saved games carry over) ----------
const KEYS = ['daily', 'practice', 'stats', 'pool', 'log'];
const keyOf = k => (k === 'prefs' ? 'wtp-' : G.store) + k; // settings are shared by all games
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
let mode, today, answer, guesses = [], opened = [], over = ''; // over: '', 'won' or 'lost'

function save() {
  const s = { guesses: guesses.map(c => c.name), hints: opened, over };
  if (mode === 'daily') store.set('daily', { ...s, day: today });
  else store.set('practice', { ...s, answer: answer.name });
}
function start(m, fresh) {
  mode = m; today = dayNumber();
  let s;
  if (mode === 'daily') {
    answer = dailyCharacter(G.chars, today, G.pins);
    s = store.round('daily');
    if (s?.day !== today) s = null;
  } else {
    s = fresh ? null : store.round('practice');
    answer = s && byName.get(s.answer);
    if (!answer) {
      s = null;
      const pool = inLevel(level());
      answer = pool[Math.floor(Math.random() * pool.length)];
    }
  }
  guesses = (s?.guesses || []).map(n => byName.get(n)).filter(Boolean);
  opened = HINTS.map(h => h.kind).filter(k => Array.isArray(s?.hints) && s.hints.includes(k));
  over = s?.over || '';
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
  if (mode === 'daily' && today !== dayNumber()) { start('daily'); return say('A new day started, so here is a new character.'); }
  $('q').value = '';
  closeList();
  if (over || guesses.includes(c)) return;
  guesses.push(c);
  const li = row(c, true);
  $('board').prepend(li);
  if (c === answer) finish('won');
  save(); render(true);
  if (!over && compare(c, answer, G).every(t => t.result === 'hit')) say(`Every clue matches, but it isn't ${c.name}. Someone very similar!`);
  if (matchMedia('(max-width: 760px)').matches) (over ? $('end') : li).scrollIntoView({ block: 'center', behavior: prefs().motion ? 'smooth' : 'auto' });
}
async function newPractice(k = level()) {
  const s = store.round('practice');
  const busy = s && !s.over && s.guesses.length;
  if (busy && !await ask('Leave this round?', `You have ${plural(s.guesses.length, 'guess')} in your current practice round. Starting another level drops it.`, 'Start new round')) return false;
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
  const quote = QUOTES[gameId][answer.name];
  $('hints').replaceChildren(...hints(guesses.length, opened, quote).map(h => {
    if (!h.open) return el('button', { className: 'btn', disabled: h.left > 0, onclick: () => openHint(h.kind) }, h.name,
      el('small', { textContent: h.left ? plural(h.left, 'more guess') : 'Open hint' }));
    if (h.kind === 'quote') return el('blockquote', { textContent: `“${quote}”` });
    const pic = face(answer, 160, 'eager');
    pic.alt = `${h.name} of the answer`;
    return el('div', { className: 'blur ' + h.kind }, pic);
  }));
}
function openHint(kind) {
  if (mode === 'daily' && today !== dayNumber()) { start('daily'); return say('A new day started, so here is a new character.'); }
  opened.push(kind);
  save(); drawHints();
  $('hints').focus({ preventScroll: true }); // the button that had focus is gone
}
function drawRoute() {
  const [lo, hi] = over ? [answer.arc, answer.arc] : arcRange(guesses, answer, G.steps);
  const tried = new Set(guesses.map(c => c.arc));
  const text = lo === hi ? G.steps[lo] : hi - lo + 1 === G.steps.length ? `could be any ${G.step}` : `${G.steps[lo]} to ${G.steps[hi]}`;
  const stops = el('div', { className: G.steps.length > 40 ? 'stops many' : 'stops' }, ...G.steps.map((a, i) => el('i', {
    title: a,
    className: [i >= lo && i <= hi && 'in', tried.has(i) && 'tried', lo === hi && i === lo && 'here'].filter(Boolean).join(' '),
  })));
  stops.setAttribute('aria-hidden', 'true');
  $('route').replaceChildren(
    el('p', {}, G.debut + text, el('span', { textContent: lo === hi ? `${G.step[0].toUpperCase() + G.step.slice(1)} found` : plural(hi - lo + 1, 'possible ' + G.step) })),
    stops,
    el('p', { className: 'ends' }, el('span', { textContent: G.steps[0] }), el('span', { textContent: G.steps.at(-1) })));
}
function untilMidnight() {
  const now = new Date(), next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const m = Math.max(1, Math.ceil((next - now) / 6e4));
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
}
const clock = () => el('time', { textContent: untilMidnight() }); // kept current by the timer at the bottom
const dailyNo = day => day - G.first + 1;
function streak() { // a missed day ends the streak even before the next game
  const s = store.stats();
  return { now: s.last >= dayNumber() - 1 ? s.streak : 0, best: s.best };
}
function render(fresh) {
  const n = guesses.length, daily = mode === 'daily';
  $('pTitle').textContent = `${G.name} ${daily ? 'daily #' + dailyNo(today) : 'practice'}`;
  say(over ? 'Round finished.' : n ? `${plural(n, 'guess')} so far. No limit.` : 'Guess as many times as you like.');
  $('poolBox').hidden = daily;
  document.querySelectorAll('[name=pool]').forEach(r => r.checked = r.value === level());
  $('finder').hidden = !!over;
  $('giveUp').hidden = !!over || !n;
  $('cols').hidden = !n;
  $('blank').hidden = !!n || !!over;
  $('end').hidden = !over;
  drawPoster(fresh);
  drawHints();
  drawRoute();
  if (!over) return $('end').replaceChildren();

  const st = streak();
  $('end').className = 'result ' + over;
  $('end').replaceChildren(
    el('div', {},
      el('h2', { textContent: over === 'won' ? `Found in ${plural(n, 'guess')}` : `It was ${answer.name}` }),
      el('p', {}, ...(daily ? [`Streak ${st.now}, best ${st.best}. Next character in `, clock(), '.'] : [over === 'won' ? `${answer.name} is in your logbook.` : 'The trail went cold. Try another one.']))),
    el('nav', { ariaLabel: 'Next steps' },
      daily ? el('button', { className: 'btn gold', textContent: 'Play practice', onclick: () => location.hash = link('practice') })
        : el('button', { className: 'btn gold', textContent: 'Next character', onclick: () => { newPractice(); $('q').focus(); } }),
      el('button', { className: 'btn', textContent: 'Copy result', onclick: copy })));
}
async function copy(e) {
  const lines = guesses.map(g => compare(g, answer, G).map(t => EMOJI[t.result]).join(''));
  const shown = lines.length > 10 ? [...lines.slice(0, 4), '...', ...lines.slice(-5)] : lines;
  const text = [`MaxDle ${G.name}, ${mode === 'daily' ? 'daily #' + dailyNo(today) : 'practice'}: ${over === 'won' ? plural(guesses.length, 'guess') : 'gave up'}${opened.length ? ', ' + plural(opened.length, 'hint') : ''}`, ...shown].join('\n');
  try { await navigator.clipboard.writeText(text); e.target.textContent = 'Copied'; }
  catch { prompt('Copy your result:', text); }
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
  return done ? `You already guessed ${done.c.name}.` : `No character matches "${typed}". Try a first name, last name or nickname.`;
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
  if (matchMedia('(max-height: 480px)').matches) $('finder').scrollIntoView(); // phone held sideways: make room for the list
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
  else refuse(typed ? noMatch(typed) : 'Type a name or pick someone from the list first.');
};
$('giveUp').onclick = async () => {
  if (await ask('Give up?', mode === 'daily' ? 'This shows the answer and ends your daily streak.' : 'This shows the answer and ends the round.', 'Show the answer') && !over) { finish('lost'); save(); render(); }
};

// ---------- home, logbook, settings ----------
function totals() {
  const log = store.log(), won = log.filter(r => r.won);
  return { log, won, avg: won.length ? (won.reduce((s, r) => s + r.n, 0) / won.length).toFixed(1) : '-' };
}
function figures() {
  const t = totals(), s = streak();
  return pairs('figures', [['Daily streak', s.now, 'streak'], ['Best streak', s.best], ['Found', t.won.length], ['Average guesses', t.avg]]);
}
function drawHome() {
  const d = store.round('daily'), live = d?.day === dayNumber() ? d : null;
  $('hDaily').textContent = live?.over ? "Today's result" : live?.guesses.length ? "Continue today's daily" : "Play today's daily";
  $('hDailyNote').replaceChildren(...(live?.over ? ['Next in ', clock()] : [live?.guesses.length ? `${plural(live.guesses.length, 'guess')} so far` : `Character #${dailyNo(dayNumber())}`]));
  $('hStats').replaceChildren(figures(), totals().log.length
    ? el('a', { href: link('logbook'), textContent: 'Open your logbook' })
    : el('p', { className: 'lead', textContent: 'Finish a round and your results start here.' }));
}
function drawLogbook() {
  const { log, won } = totals();
  if (!log.length) {
    return $('records').replaceChildren(figures(), el('p', { className: 'blank', textContent: "Nothing logged yet. Every character you find gets pinned here." }), el('p', {}, el('a', { href: link('daily'), textContent: "Play today's daily" })));
  }
  const bands = [[1, 3], [4, 6], [7, 9], [10, 14], [15, Infinity]].map(([a, b]) => [b === Infinity ? `${a} or more` : `${a} to ${b}`, won.filter(r => r.n >= a && r.n <= b).length]);
  const bars = pairs('bars', bands), top = Math.max(1, ...bands.map(b => b[1]));
  bars.querySelectorAll('dd').forEach((dd, i) => dd.style.setProperty('--p', bands[i][1] / top));
  const best = new Map();
  for (const r of won) if (byName.has(r.name)) { const n = Math.min(r.n, best.get(r.name) ?? Infinity); best.delete(r.name); best.set(r.name, n); }
  $('records').replaceChildren(figures(),
    el('p', { className: 'lead', textContent: `${plural(log.length, 'round')} played, ${log.length - won.length} given up.` }),
    el('h2', { textContent: 'Guesses needed' }), bars,
    el('h2', { textContent: `Characters found: ${best.size} of ${G.chars.length}` }),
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
  if (!await ask('Delete all progress?', "Your rounds, streaks and logbooks for every game are removed from this browser. This can't be undone.", 'Delete progress')) return;
  store.clear(); applyPrefs();
  $('sReset').textContent = 'Deleted'; $('sReset').disabled = true;
};

// ---------- pages (#home, #daily, #practice, #logbook, #settings; other games: #mcu, #mcu/daily, ...) ----------
const PAGES = {
  home: ['home', drawHome], daily: ['play', () => start('daily')], practice: ['play', () => { start('practice'); save(); }],
  logbook: ['logbook', drawLogbook],
  settings: ['settings', () => { $('sReset').textContent = 'Delete progress'; $('sReset').disabled = false; }],
};
function address() {
  const [a, b] = location.hash.slice(1).split('/'), id = a !== 'op' && GAMES[a] ? a : 'op', p = id === 'op' ? a : b;
  return [id, PAGES[p] ? p : 'home'];
}
const page = () => address()[1];
let shownDay;
function route() {
  const [id, name] = address(), [view, draw] = PAGES[name];
  if (id !== gameId) setGame(id);
  shownDay = dayNumber();
  if ($('ask').open) $('ask').close(''); // Back button while a question is open means no
  document.querySelectorAll('[data-view]').forEach(v => v.hidden = v.dataset.view !== view);
  document.querySelectorAll('.nav nav a').forEach(a => a.dataset.page === name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  document.title = name === 'home' ? `${G.name} | MaxDle` : `${name[0].toUpperCase() + name.slice(1)} | ${G.name} | MaxDle`;
  draw();
  scrollTo(0, 0);
}

// ---------- switching games ----------
function setGame(id) {
  const swap = gameId && address()[1] === 'home' && !document.querySelector('[data-view=home]').hidden && !document.documentElement.classList.contains('still') && !matchMedia('(prefers-reduced-motion: reduce)').matches;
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
  $('route').setAttribute('aria-label', 'First appearance');
  $('credits').replaceChildren(el('p', { textContent: G.spoilers }), el('p', {},
    `MaxDle is a fan project, not affiliated with ${G.owner}. Character data and images from the `, el('a', { href: G.wiki[1], textContent: G.wiki[0] }), ' (text CC BY-SA).'));

  $('hLevels').replaceChildren(); $('poolBox').querySelectorAll('label').forEach(l => l.remove());
  for (const [k, l] of Object.entries(LEVELS)) {
    const n = inLevel(k).length;
    $('hLevels').append(el('button', { onclick: async () => {
      const s = store.round('practice');
      if (k !== level() || s?.over) { if (!await newPractice(k)) return; }
      location.hash = link('practice');
    } }, el('b', { textContent: l.name }), el('small', { textContent: `${n} characters` }), el('small', { textContent: l.note })));
    const radio = el('input', { type: 'radio', name: 'pool', value: k, className: 'sr', onchange: async () => { if (!await newPractice(k)) render(); } });
    $('poolBox').append(el('label', {}, radio, `${l.name} (${n})`));
  }
  $('cols').replaceChildren(...['Your guess', ...G.clues.map(c => c.label)].map(t => el('span', { textContent: t })));
  const MEANING = [['hit', 'Match. The answer has this too.'], ['near', 'Partly right: related, or some of it matches.'], ['miss', 'Wrong. Cross it off.'],
    ['up', 'The answer is higher, or comes later.'], ['down', 'The answer is lower, or comes earlier.']];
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
(window.requestIdleCallback || setTimeout)(() => morph.warm(...document.querySelectorAll('.scene'))); // so the first switch of games starts at once
