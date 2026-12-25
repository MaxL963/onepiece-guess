// Pure rules for every MaxDle game, shared by index.html and test.cjs.
const T = typeof tr === 'undefined' ? require('./lang.js').tr : tr; // Thai or English
const fmtBounty = b => b === null ? T('Unknown') : b === 0 ? T('None') :
  b >= 1e9 ? +(b / 1e9).toFixed(3) + 'B' : b >= 1e6 ? +(b / 1e6).toFixed(1) + 'M' : b.toLocaleString('en-US');

// The clues of each game. "kind" picks the rule:
// same: equal or not. set: equal, or partly shared. lead: like set, but the first entry is the main one.
// titles: like set, for a list of timeline steps. place: [region, town]. number: higher or lower. step: like number, but counts along the game's timeline.
const CLUES = {
  op: [
    { label: 'Gender', key: 'gender', kind: 'same' },
    { label: 'Affiliation', key: 'crew', kind: 'lead', near: 'Tied to ' },
    { label: 'Devil Fruit', key: 'fruit', kind: 'set', join: ' + ', near: 'Close to ', loose: t => t.replace(/^(Mythical|Ancient) /, '') },
    { label: 'Haki', key: 'haki', kind: 'set', join: ', ', near: 'Partly ' },
    { label: 'Last Bounty', key: 'bounty', kind: 'number', show: fmtBounty },
    { label: 'Height', key: 'height', kind: 'number', show: h => h ? h + T(' cm') : T('Unknown') },
    { label: 'Origin', key: 'origin', kind: 'place' },
    { label: 'First arc', key: 'arc', kind: 'step' },
  ],
  mcu: [
    { label: 'Gender', key: 'gender', kind: 'same' },
    { label: 'Species', key: 'species', kind: 'set', join: ', ', near: 'Partly ' },
    { label: 'Universe', key: 'universe', kind: 'same' },
    { label: 'First seen', key: 'arc', kind: 'step' },
    { label: 'Affiliation', key: 'crew', kind: 'lead', near: 'Tied to ' },
    { label: 'Superpower', key: 'powers', kind: 'set', join: ', ', near: 'Partly ' },
    { label: 'Weapon', key: 'weapons', kind: 'set', join: ', ', near: 'Partly ' },
    { label: 'Origin', key: 'from', kind: 'set', join: ', ', near: 'Partly ' },
    { label: 'Status', key: 'status', kind: 'same' },
    { label: 'Alignment', key: 'side', kind: 'same' },
    { label: 'Movies / series', key: 'seen', kind: 'titles', near: 'Shares one with ' },
  ],
};

// Optional hints, opened by the player. "at": guesses needed before it unlocks.
const HINTS = [
  { at: 4, kind: 'blurry', name: 'Blurry picture' },
  { at: 7, kind: 'quote', name: 'Quote' }, // left out when the character has none in quotes.js
  { at: 10, kind: 'clearer', name: 'Clearer picture' },
];
// What to show after n guesses. opened: kinds already opened. A clearer picture replaces the blurry one.
const hints = (n, opened, quote) => HINTS
  .filter(h => (h.kind !== 'quote' || quote) && (h.kind !== 'blurry' || !opened.includes('clearer')))
  .map(h => ({ ...h, left: Math.max(0, h.at - n), open: opened.includes(h.kind) }));

// game: { clues: one of CLUES, steps: names along the timeline }
function show({ key, kind, join, show }, c, steps) {
  const v = c[key];
  if (kind === 'step') return steps[v];
  if (kind === 'titles') return v.slice(0, 2).map(i => steps[i]).join(', ') + (v.length > 2 ? T(' +{0} more', v.length - 2) : '');
  if (kind === 'lead') return v[0] || T('None');
  if (kind === 'set') return v.map(x => T(x)).join(join) || T('None');
  if (kind === 'place') return v[1] ? `${T(v[0])} (${v[1]})` : T(v[0]);
  return show ? show(v) : T(v);
}
function judge({ key, kind, loose = x => x }, guess, answer) {
  const a = guess[key], b = answer[key];
  const three = (same, near) => same ? 'hit' : near ? 'near' : 'miss';
  const overlap = () => a.map(loose).some(x => b.map(loose).includes(x));
  if (kind === 'same') return three(a === b);
  if (kind === 'lead') return three(a[0] === b[0], overlap());
  if (kind === 'set' || kind === 'titles') return three(a.length === b.length && a.every(x => b.includes(x)), overlap());
  if (kind === 'place') return three(a[0] === b[0] && a[1] === b[1], a[0] === b[0]);
  return a === b ? 'hit' : a === null || b === null ? 'miss' : b > a ? 'up' : 'down';
}
const compare = (guess, answer, game) =>
  game.clues.map(clue => ({ label: T(clue.label), value: show(clue, guess, game.steps), result: judge(clue, guess, answer) }));

// What the guesses so far prove about the answer, one line per clue ('' = nothing yet).
// Uses only guesses and their results, so it never reveals more than the board does.
function deduce(guesses, answer, { clues, steps }) {
  return clues.map(clue => {
    const { key, kind } = clue, label = T(clue.label), rows = guesses.map(c => ({ name: c.name, v: c[key], text: show(clue, c, steps), result: judge(clue, c, answer) }));
    const hit = rows.find(x => x.result === 'hit');
    if (hit) return { label, text: hit.text, sure: true };
    if (kind !== 'number' && kind !== 'step') {
      const near = rows.findLast(x => x.result === 'near');
      return { label, text: !near ? '' : kind === 'place' ? T(near.v[0]) : T(clue.near) + (kind === 'titles' ? near.name : near.text) };
    }
    if (rows.some(x => x.result === 'miss' && x.v !== null)) return { label, text: T('Unknown'), sure: true };
    const step = kind === 'step', fmt = v => show(clue, { [key]: v }, steps);
    const lo = Math.max(...rows.filter(x => x.result === 'up').map(x => x.v));
    const hi = Math.min(...rows.filter(x => x.result === 'down').map(x => x.v));
    const both = s => T(s, step ? fmt(lo) : fmt(lo).replace(T(' cm'), ''), fmt(hi));
    const [over, under] = step ? [T('After '), T('Before ')] : [T('Over '), T('Under ')];
    if (step && hi - lo === 2) return { label, text: steps[lo + 1], sure: true };
    const text = lo > -Infinity && hi < Infinity ? (step ? both('After {0}, before {1}') : both('{0} to {1}'))
      : lo > -Infinity ? over + fmt(lo) : hi < Infinity ? under + fmt(hi) : '';
    return { label, text };
  });
}

// First and last step of the timeline (story arc, film) the answer could still debut in, as [low, high] indexes.
function arcRange(guesses, answer, steps) {
  let lo = 0, hi = steps.length - 1;
  for (const { arc } of guesses) {
    if (arc === answer.arc) return [arc, arc];
    if (arc < answer.arc) lo = Math.max(lo, arc + 1); else hi = Math.min(hi, arc - 1);
  }
  return [lo, hi];
}

// Days since 2026-01-01 in the player's own calendar.
const dayNumber = (d = new Date()) =>
  Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 0, 1)) / 864e5);

// Fixed shuffle, so nobody repeats until the whole well-known pool has been used.
// pins: { day: name } answers kept from before a roster update.
function dailyCharacter(chars, day, pins = {}) {
  const pinned = chars.find(c => c.name === pins[day]);
  if (pinned) return pinned;
  const pool = shuffled(chars.filter(c => c.known), 1997);
  return pool[((day % pool.length) + pool.length) % pool.length];
}
// The same seed gives everyone the same order.
// A fingerprint of a text (cyrb53). Rooms send this in place of the answer's name, so reading the traffic does not give it away.
function seal(text, salt = '') {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (const ch of salt + '|' + text) { const c = ch.codePointAt(0); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909);
  b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
const faceOrder = chars => seal(chars.map(c => c.name + c.img).join('|')); // tells whether the sheet of hint pictures belongs to these characters
// Who may come next: anyone not played yet. had: names already played, oldest first. Once all were played, the half played longest ago.
function unplayed(pool, had) {
  const last = new Map(had.map((name, i) => [name, i])), never = pool.filter(c => !last.has(c.name));
  return never.length ? never : [...pool].sort((a, b) => last.get(a.name) - last.get(b.name)).slice(0, Math.ceil(pool.length / 2));
}
// One long line of pictures for a whole room, read from place `from`: nobody comes back before everyone had a turn.
function lineup(pool, seed, from) {
  const lap = Math.floor(from / pool.length), rest = shuffled(pool, seed + lap).slice(from % pool.length);
  return [...rest, ...shuffled(pool, seed + lap + 1).filter(c => !rest.includes(c))];
}
function shuffled(chars, seed) {
  const pool = [...chars].sort((a, b) => a.name < b.name ? -1 : 1);
  let s = seed;
  const rand = () => { // mulberry32
    s = s + 0x6D2B79F5 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
}

const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/-/g, ' ').replace(/[^a-z0-9 ]/g, '');
// One letter: only names that lead with it. Longer: also last names and nicknames ("zoro", "whitebeard"), listed after.
function search(chars, query) {
  const q = plain(query).trim();
  if (!q) return [];
  const parts = q.split(/ +/), joined = parts.join('');
  const rank = s => {
    const p = plain(s), words = p.split(/ +/);
    if (p === q) return 0;
    if (p.startsWith(q)) return 1;
    if (q.length > 1 && p.includes(' ' + q)) return 2;
    if (parts.length > 1 && parts.every(x => words.some(w => w.startsWith(x)))) return 3; // "monkey luffy"
    return joined.length > 2 && words.some((_, i) => words.slice(i).join('').startsWith(joined)) ? 3 : 9; // "bonclay"
  };
  return chars.map(c => {
    let score = rank(c.name), via = '';
    if (q.length > 1) for (const a of c.aka) { const r = rank(a) + .5; if (r < score) { score = r; via = a; } }
    return { c, score, via };
  }).filter(x => x.score < 9).sort((a, b) => a.score - b.score);
}

// Timed game: does this text name the character? A full name or nickname always does. A part ("zoro", "monkey luffy") does
// unless it also fits another name in the pool. Small typos are forgiven.
const VAGUE = new Set('the of and man woman boy girl king queen lord lady captain doctor dr mr ms mrs agent black white red green iron big little great old new one two hat straw war son general prince princess hero mad devil soldier master guy super'.split(' '));
function names(c, typed, pool) {
  const words = s => plain(s).split(/ +/).filter(Boolean), t = words(typed), all = [c.name, ...c.aka].map(words), flat = t.join('');
  if (!flat) return false;
  if (all.some(w => w.join('') === flat)) return true;
  if (pool.some(o => o !== c && plain(o.name).replace(/ /g, '') === flat)) return false; // exactly someone else
  const others = pool.filter(o => o !== c).map(o => words(o.name));
  const clear = part => part.join('').length > 2 && !part.every(x => VAGUE.has(x) || x.length < 3) && !others.some(o => part.every(x => o.includes(x)));
  if (all.some(w => t.every(x => w.includes(x))) && clear(t)) return true;
  const slips = flat.length < 4 ? 0 : flat.length < 10 ? 1 : 2, close = x => x.length > 4 && near(x, flat, slips);
  return slips > 0 && !others.some(o => o.includes(flat)) && all.some(w => close(w.join('')) || w.some(x => close(x) && clear([x])));
}
function near(a, b, max) { // letters to add, drop or change, at most max
  if (Math.abs(a.length - b.length) > max) return false;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
    row = next;
  }
  return row[b.length] <= max;
}

if (typeof module !== 'undefined') module.exports = { CLUES, HINTS, hints, compare, deduce, arcRange, dayNumber, dailyCharacter, shuffled, unplayed, lineup, seal, faceOrder, names, search, fmtBounty };
