// MaxDle interface. Rules live in game.js, characters in data.js.
const $ = id => document.getElementById(id);
if (typeof CHARS === 'undefined' || typeof compare === 'undefined') {
  $('broken').hidden = false;
  throw Error('data.js or game.js did not load');
}

const LEVELS = {
  known: { name: 'Well-known', note: 'The most seen faces' },
  mid: { name: 'Deep cuts', note: 'For regular readers' },
  all: { name: 'Everyone', note: 'Brutal' },
};
const inLevel = k => k === 'all' ? CHARS : CHARS.filter(c => c[k]);
const CLUES = ['Gender', 'Affiliation', 'Devil Fruit', 'Haki', 'Last Bounty', 'Height', 'Origin', 'First arc'];
const MARK = { hit: '✓', near: '~', miss: '✕', up: '▲', down: '▼' };
const SAY = { hit: 'match', near: 'partly right', miss: 'wrong', up: 'answer is higher or later', down: 'answer is lower or earlier' };
const EMOJI = { hit: '🟩', near: '🟨', miss: '⬛', up: '🔼', down: '🔽' };
const byName = new Map(CHARS.map(c => [c.name, c]));
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : word.endsWith('s') ? 'es' : 's'}`;

// ---------- storage (keys kept from the first version, so saved games carry over) ----------
const KEYS = ['daily', 'practice', 'stats', 'pool', 'log', 'prefs'];
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('wtp-' + k)) ?? d; } catch { return d; } },
  round(k) { const s = store.get(k); return Array.isArray(s?.guesses) ? s : null; }, // damaged saves count as none
  log() { const l = store.get('log'); return Array.isArray(l) ? l.filter(r => r?.name) : []; },
  stats() { return { streak: 0, best: 0, ...store.get('stats') }; },
  set(k, v) { try { localStorage.setItem('wtp-' + k, JSON.stringify(v)); } catch {} },
  clear() { try { KEYS.forEach(k => localStorage.removeItem('wtp-' + k)); } catch {} },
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
let mode, today, answer, guesses = [], over = ''; // over: '', 'won' or 'lost'

function save() {
  const s = { guesses: guesses.map(c => c.name), over };
  if (mode === 'daily') store.set('daily', { ...s, day: today });
  else store.set('practice', { ...s, answer: answer.name });
}
function start(m, fresh) {
  mode = m; today = dayNumber();
  let s;
  if (mode === 'daily') {
    answer = dailyCharacter(CHARS, today, PINS);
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
  if (!over && compare(c, answer, ARCS).every(t => t.result === 'hit')) say(`Every clue matches, but it isn't ${c.name}. Someone very similar!`);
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
    ...compare(c, answer, ARCS).map((t, i) => tile(t.label, t.value, t.result, i)));
}
function say(text, warn = false) {
  $('status').textContent = text;
  $('status').className = warn ? 'warn' : '';
}
const BLANK = '<svg viewBox="0 0 100 74" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path fill="#2b1d10" d="M14 74c2-14 12-20 26-23v-5c-7-4-11-12-11-22 0-14 8-22 21-22s21 8 21 22c0 10-4 18-11 22v5c14 3 24 9 26 23z"/><text x="50" y="35" font-size="26" text-anchor="middle" fill="#e9d6aa" font-family="Dela Gothic One, sans-serif">?</text></svg>';
function drawPoster(fresh) {
  const show = prefs().poster || !!over;
  $('poster').hidden = !show;
  $('poster').parentElement.classList.toggle('no-poster', !show);
  if (!show) return;
  const facts = deduce(over ? [...guesses, answer] : guesses, answer, ARCS);
  const before = fresh ? deduce(guesses.slice(0, -1), answer, ARCS) : facts;
  const photo = el('div', { className: 'photo' });
  if (over) photo.append(face(answer, 420, 'eager')); else photo.innerHTML = BLANK;
  const list = pairs('', facts.map(f => [f.label, f.text || '?']));
  list.querySelectorAll('dd').forEach((dd, i) => {
    dd.classList.toggle('sure', !!facts[i].sure);
    dd.classList.toggle('fresh', facts[i].text !== before[i].text);
    dd.style.setProperty('--i', i);
  });
  $('poster').classList.toggle('found', !!over);
  $('poster').replaceChildren(el('h2', { textContent: 'Wanted' }), photo,
    el('p', { className: 'name', textContent: over ? answer.name : 'Name unknown' }), list);
}
function drawRoute() {
  const [lo, hi] = over ? [answer.arc, answer.arc] : arcRange(guesses, answer, ARCS);
  const tried = new Set(guesses.map(c => c.arc));
  const text = lo === hi ? ARCS[lo] : hi - lo + 1 === ARCS.length ? 'Could be any arc' : `${ARCS[lo]} to ${ARCS[hi]}`;
  const stops = el('div', { className: 'stops' }, ...ARCS.map((a, i) => el('i', {
    title: a,
    className: [i >= lo && i <= hi && 'in', tried.has(i) && 'tried', lo === hi && i === lo && 'here'].filter(Boolean).join(' '),
  })));
  stops.setAttribute('aria-hidden', 'true');
  $('route').replaceChildren(
    el('p', {}, 'First appears: ' + text, el('span', { textContent: lo === hi ? 'Arc found' : plural(hi - lo + 1, 'possible arc') })),
    stops,
    el('p', { className: 'ends' }, el('span', { textContent: ARCS[0] }), el('span', { textContent: ARCS.at(-1) })));
}
function untilMidnight() {
  const now = new Date(), next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const m = Math.max(1, Math.ceil((next - now) / 6e4));
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
}
const clock = () => el('time', { textContent: untilMidnight() }); // kept current by the timer at the bottom
function streak() { // a missed day ends the streak even before the next game
  const s = store.stats();
  return { now: s.last >= dayNumber() - 1 ? s.streak : 0, best: s.best };
}
function render(fresh) {
  const n = guesses.length, daily = mode === 'daily';
  $('pTitle').textContent = daily ? `Daily #${today + 1}` : 'Practice';
  say(over ? 'Round finished.' : n ? `${plural(n, 'guess')} so far. No limit.` : 'Guess as many times as you like.');
  $('poolBox').hidden = daily;
  document.querySelectorAll('[name=pool]').forEach(r => r.checked = r.value === level());
  $('finder').hidden = !!over;
  $('giveUp').hidden = !!over || !n;
  $('cols').hidden = !n;
  $('blank').hidden = !!n || !!over;
  $('end').hidden = !over;
  drawPoster(fresh);
  drawRoute();
  if (!over) return $('end').replaceChildren();

  const st = streak();
  $('end').className = 'result ' + over;
  $('end').replaceChildren(
    el('div', {},
      el('h2', { textContent: over === 'won' ? `Found in ${plural(n, 'guess')}` : `It was ${answer.name}` }),
      el('p', {}, ...(daily ? [`Streak ${st.now}, best ${st.best}. Next character in `, clock(), '.'] : [over === 'won' ? `${answer.name} is in your logbook.` : 'The trail went cold. Try another one.']))),
    el('nav', { ariaLabel: 'Next steps' },
      daily ? el('button', { className: 'btn gold', textContent: 'Play practice', onclick: () => location.hash = 'practice' })
        : el('button', { className: 'btn gold', textContent: 'Next character', onclick: () => { newPractice(); $('q').focus(); } }),
      el('button', { className: 'btn', textContent: 'Copy result', onclick: copy })));
}
async function copy(e) {
  const lines = guesses.map(g => compare(g, answer, ARCS).map(t => EMOJI[t.result]).join(''));
  const shown = lines.length > 10 ? [...lines.slice(0, 4), '...', ...lines.slice(-5)] : lines;
  const text = [`MaxDle One Piece, ${mode === 'daily' ? `daily #${today + 1}` : 'practice'}: ${over === 'won' ? plural(guesses.length, 'guess') : 'gave up'}`, ...shown].join('\n');
  try { await navigator.clipboard.writeText(text); e.target.textContent = 'Copied'; }
  catch { prompt('Copy your result:', text); }
}

// ---------- name search ----------
const AZ = [...CHARS].sort((a, b) => a.name.localeCompare(b.name));
let hits = [], active = -1;
const find = typed => typed ? search(CHARS.filter(c => !guesses.includes(c)), typed) : AZ.filter(c => !guesses.includes(c)).map(c => ({ c, via: '' }));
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
  $('hDailyNote').replaceChildren(...(live?.over ? ['Next in ', clock()] : [live?.guesses.length ? `${plural(live.guesses.length, 'guess')} so far` : `Character #${dayNumber() + 1}`]));
  $('hStats').replaceChildren(figures(), totals().log.length
    ? el('a', { href: '#logbook', textContent: 'Open your logbook' })
    : el('p', { className: 'lead', textContent: 'Finish a round and your results start here.' }));
}
function drawLogbook() {
  const { log, won } = totals();
  if (!log.length) {
    return $('records').replaceChildren(figures(), el('p', { className: 'blank', textContent: "Nothing logged yet. Every character you find gets pinned here." }), el('p', {}, el('a', { href: '#daily', textContent: "Play today's daily" })));
  }
  const bands = [[1, 3], [4, 6], [7, 9], [10, 14], [15, Infinity]].map(([a, b]) => [b === Infinity ? `${a} or more` : `${a} to ${b}`, won.filter(r => r.n >= a && r.n <= b).length]);
  const bars = pairs('bars', bands), top = Math.max(1, ...bands.map(b => b[1]));
  bars.querySelectorAll('dd').forEach((dd, i) => dd.style.setProperty('--p', bands[i][1] / top));
  const best = new Map();
  for (const r of won) if (byName.has(r.name)) { const n = Math.min(r.n, best.get(r.name) ?? Infinity); best.delete(r.name); best.set(r.name, n); }
  $('records').replaceChildren(figures(),
    el('p', { className: 'lead', textContent: `${plural(log.length, 'round')} played, ${log.length - won.length} given up.` }),
    el('h2', { textContent: 'Guesses needed' }), bars,
    el('h2', { textContent: `Characters found: ${best.size} of ${CHARS.length}` }),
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
  if (!await ask('Delete all progress?', "Your rounds, streak and logbook are removed from this browser. This can't be undone.", 'Delete progress')) return;
  store.clear(); applyPrefs();
  $('sReset').textContent = 'Deleted'; $('sReset').disabled = true;
};

// ---------- pages (#home, #daily, #practice, #logbook, #settings) ----------
const PAGES = {
  home: ['home', drawHome], daily: ['play', () => start('daily')], practice: ['play', () => { start('practice'); save(); }],
  logbook: ['logbook', drawLogbook],
  settings: ['settings', () => { $('sReset').textContent = 'Delete progress'; $('sReset').disabled = false; }],
};
const page = () => PAGES[location.hash.slice(1)] ? location.hash.slice(1) : 'home';
let shownDay;
function route() {
  const name = page(), [view, draw] = PAGES[name];
  shownDay = dayNumber();
  if ($('ask').open) $('ask').close(''); // Back button while a question is open means no
  document.querySelectorAll('[data-view]').forEach(v => v.hidden = v.dataset.view !== view);
  document.querySelectorAll('.nav nav a').forEach(a => a.hash === '#' + name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  document.title = name === 'home' ? 'MaxDle' : `${name[0].toUpperCase() + name.slice(1)} | MaxDle`;
  draw();
  scrollTo(0, 0);
}

// ---------- start ----------
for (const [k, l] of Object.entries(LEVELS)) {
  const n = inLevel(k).length;
  $('hLevels').append(el('button', { onclick: async () => {
    const s = store.round('practice');
    if (k !== level() || s?.over) { if (!await newPractice(k)) return; }
    location.hash = 'practice';
  } }, el('b', { textContent: l.name }), el('small', { textContent: `${n} characters` }), el('small', { textContent: l.note })));
  const radio = el('input', { type: 'radio', name: 'pool', value: k, className: 'sr', onchange: async () => { if (!await newPractice(k)) render(); } });
  $('poolBox').append(el('label', {}, radio, `${l.name} (${n})`));
}
$('cols').append(...['Your guess', ...CLUES].map(t => el('span', { textContent: t })));
$('legend').append(...[
  ['Female', 'hit', 'Match. The answer has this too.'],
  ['Mythical Zoan', 'near', 'Partly right: related, or some of it matches.'],
  ['East Blue', 'miss', 'Wrong. Cross it off.'],
  ['174 cm', 'up', 'The answer is higher, or first appears later.'],
  ['3B', 'down', 'The answer is lower, or first appears earlier.'],
].map(([v, r, t]) => el('li', {}, tile('', v, r), t)));

// A daily finished before the logbook existed still counts.
const old = store.round('daily');
if (old?.over && !store.get('log')) record({ mode: 'daily', day: old.day, name: dailyCharacter(CHARS, old.day, PINS).name, won: old.over === 'won', n: old.guesses.length });

$('skip').onclick = e => { e.preventDefault(); $('main').focus(); };
document.addEventListener('visibilitychange', () => { // came back after midnight
  if (!document.hidden && (page() === 'home' || page() === 'daily' && today !== dayNumber())) route();
});
new IntersectionObserver(([e]) => e.target.classList.toggle('off', !e.isIntersecting)).observe(document.querySelector('.scene'));
addEventListener('hashchange', route);
// Another tab saved something: show it here too, so tabs never overwrite each other or count a win twice.
addEventListener('storage', e => {
  const p = page();
  if (e.key === 'wtp-prefs') applyPrefs();
  else if (p === 'home' || p === 'logbook' || !e.key || e.key === 'wtp-' + p) PAGES[p][1]();
});
setInterval(() => {
  document.querySelectorAll('time').forEach(t => t.textContent = untilMidnight());
  if (shownDay !== dayNumber() && (page() === 'home' || page() === 'daily' && over)) route();
}, 15000);
applyPrefs();
route();
