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

// ---------- boss fight, higher or lower, your own bounty ----------
const mix = (list, rand = Math.random) => list.map(x => [rand(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
const BOSS = { health: 1200, hearts: 3, time: [8, 6], quote: 2, raid: 1000 }; // time: seconds for an answer, before and after he changes at half health; quote: that much more to read one; raid: health for each player in it
const blow = left => left > .75 ? 150 : Math.round(60 + 80 * left); // how hard a right answer hits. left: the share of the time that was left
const ASKS = { op: ['face', 'quote', 'first', 'bounty'], mcu: ['face', 'quote', 'first', 'seen'] }; // what a boss asks: who is this, who said this, who came first, whose bounty is highest, who is in the most titles
const MOST = { first: c => -1 - c.arc, bounty: c => c.bounty || null, seen: c => c.seen.length };
// One question with four answers, only one of them right. used: names that were the answer before.
function question(kind, pool, quotes, used = new Set(), rand = Math.random) {
  const most = MOST[kind], fresh = mix(pool.filter(c => !used.has(c.name)), rand), short = c => (quotes[c.name] || []).filter(q => q.length <= 120);
  if (most) { // four different values: the largest is right
    const four = [];
    for (const c of fresh) if (four.length < 4 && most(c) !== null && !four.some(o => most(o) === most(c))) four.push(c);
    return { kind, options: four, right: four.indexOf(four.reduce((a, c) => most(c) > most(a) ? c : a)) };
  }
  const c = fresh.find(c => kind === 'face' || short(c).length), person = c => c.name.split(' (')[0]; // "Loki" and "Loki (TVA)" would both be right
  const others = mix(pool.filter(o => person(o) !== person(c)), rand).sort((a, b) => (b.gender === c.gender) - (a.gender === c.gender)).slice(0, 3), options = mix([c, ...others], rand);
  return { kind, options, right: options.indexOf(c), quote: kind === 'quote' ? mix(short(c), rand)[0] : '' };
}
// Higher or lower: who comes next. Never the same value twice in a row, nobody seen lately, famous faces first.
const LADDER = { op: MOST.bounty, mcu: MOST.seen };
function rung(chars, value, now, seen, rand = Math.random) {
  const fits = chars.filter(c => (seen.length < 10 ? c.known : c.mid) && value(c) !== null && !(now && value(c) === value(now)));
  return mix(fits.filter(c => !seen.slice(-40).includes(c.name)), rand)[0] || mix(fits, rand)[0];
}
// What a win adds to your bounty: a round from the logbook (fewer guesses, more; the daily counts double), a beaten boss, a right answer in higher or lower.
const reward = r => r?.won ? 1e6 * Math.max(10, 110 - 10 * r.n) * (r.mode === 'daily' ? 2 : 1) : 0, PRIZE = { boss: 500e6, rung: 5e6, duel: 100e6, raid: 300e6, week: 300e6 };
// A boss is beaten, alone or in a raid: each pays once a day, however often he falls. paid: the days he paid; day: the last of them.
const ALONE = ['won', 'paid', 'day'], RAID = ['raids', 'raidsPaid', 'raidDay'];
const fell = (b, today, [won, paid, day] = ALONE) => ({ ...b, [won]: (b?.[won] || 0) + 1, ...(today > (b?.[day] ?? -1) && { [paid]: (b?.[paid] || 0) + 1, [day]: today }) });
// The famous pirates just below and just above that bounty.
function rivals(chars, worth) {
  const line = chars.filter(c => c.known && c.bounty).sort((a, b) => a.bounty - b.bounty);
  return [line.findLast(c => c.bounty <= worth), line.find(c => c.bounty > worth)];
}

// ---------- the boss of the week: everybody against the same one, for the best time ----------
const VILLAINS = { op: ['Kaidou', 'Crocodile', 'Charlotte Linlin', 'Enel', 'Donquixote Doflamingo', 'Marshall D. Teach', 'Arlong', 'Charlotte Katakuri', 'Rob Lucci', 'King', 'Sakazuki', 'Gecko Moria', 'Magellan'], mcu: ['Thanos', 'Loki', 'Hela', 'Ultron', 'Green Goblin', 'Erik Killmonger', 'Kingpin', 'Red Skull', 'Mysterio', 'Kang the Conqueror', 'Xu Wenwu', 'Doctor Octopus', 'Baron Zemo'] };
const weekOf = now => Math.floor((now - 3456e5) / 6048e5), weekEnds = week => 3456e5 + (week + 1) * 6048e5; // weeks start on Monday, 0:00 UTC, for everybody at the same moment
const villain = (game, week) => ({ name: VILLAINS[game][week % VILLAINS[game].length], likes: ASKS[game][week % 4] }); // likes: the question that comes twice as often

// ---------- duels: two players, the same two games, one after the other (who may write what: firebase-rules.json) ----------
// What a player does becomes a line in a text that can only grow: each name guessed; "=won" or "=lost"; then for each question "?" when it is shown and "2 0.71", the choice and the share of the time that was left. A "!" closes it. So nobody can take back anything or start again, and both browsers work out the same result.
// ponytail: the plan comes from the seed and this site's data, so new data ends the duels that are open (data: faceOrder); write the names into the duel if that ever hurts
const DUEL = { asks: 10, time: 8, days: 3, bonus: 300, health: 1800, week: 7, daily: 3, least: 100e6 }; // bonus: damage for winning the first game. week, daily, least: see paid
const dice = seed => () => (seed = seed * 48271 % 2147483647) / 2147483647; // the same row of numbers for both
function duelPlan(seed, chars, quotes, kinds) {
  const rand = dice(seed), known = chars.filter(c => c.known), answer = mix(known, rand)[0], used = new Set([answer.name]);
  const asks = Array.from({ length: DUEL.asks }, (_, i) => { const q = question(kinds[i % kinds.length], known, quotes, used, rand); used.add(q.options[q.right].name); return q; });
  return { answer, asks };
}
function readRun(run, plan) {
  const lines = (run?.steps || '').split('\n').filter(Boolean), end = lines.findIndex(l => l[0] === '='), later = end < 0 ? [] : lines.slice(end + 1);
  const hits = later.filter(l => /^-?\d/.test(l)).slice(0, DUEL.asks).map((l, i) => { const [pick, left] = l.split(' ').map(Number); return pick === plan.asks[i].right ? blow(Math.min(1, Math.max(0, left || 0))) : 0; });
  return { guesses: end < 0 ? lines : lines.slice(0, end), over: end < 0 ? '' : lines[end] === '=won' ? 'won' : 'lost', time: run?.mid ? run.mid - run.begun : 0, hits, asking: later.at(-1) === '?', closed: later.at(-1) === '!' };
}
function settle(a, b) { // a, b: from readRun. first: who won the first game. best: who won the duel
  const first = a.over !== b.over ? (a.over === 'won' ? 'a' : 'b') : a.over !== 'won' ? '' : a.guesses.length !== b.guesses.length ? (a.guesses.length < b.guesses.length ? 'a' : 'b') : a.time === b.time ? '' : a.time < b.time ? 'a' : 'b';
  const sum = (x, side) => x.hits.reduce((n, h) => n + h, 0) + (first === side ? DUEL.bonus : 0), total = { a: sum(a, 'a'), b: sum(b, 'b') };
  return { first, total, best: total.a > total.b ? 'a' : total.b > total.a ? 'b' : first };
}
// Which duels raise the bounty. Second accounts must not pay: one win a week against the same player, three a day in all, and only against someone who has earned something.
function paid(duels) {
  const last = new Map(), days = new Map();
  return duels.filter(d => d.res === 'won' && d.worth >= DUEL.least).sort((a, b) => a.at - b.at).filter(d => {
    const day = Math.floor(d.at / 864e5), n = days.get(day) || 0;
    if (n >= DUEL.daily || d.at - (last.get(d.rival) ?? -Infinity) < DUEL.week * 864e5) return false;
    days.set(day, n + 1); last.set(d.rival, d.at); return true;
  });
}

// ---------- what can be earned for the poster: frames and titles ----------
const EARN = { marble: ['emperor', 1], cloud: ['gear5', 1], gold: ['weeks', 3], red: ['rivals', 5], rookie: ['streak', 3], supernova: ['streak', 7], warlord: ['streak', 30], king: ['streak', 100], hunter: ['found', 100], raider: ['raids', 5], duelist: ['rivals', 10] };
const earned = facts => Object.keys(EARN).filter(k => facts[EARN[k][0]] >= EARN[k][1]);

// ---------- the same player on two devices ----------
// Joins what both have saved. Whatever is damaged or missing on one side is taken from the other. progress: { op: {...}, mcu: {...}, wanted }
// ponytail: boss wins and right answers take the larger count, so those made offline on both sides at once are not added up; keep one record each if that ever matters
const most = (a, b, f = Math.max) => a > 0 && b > 0 ? f(a, b) : a > 0 ? a : b > 0 ? b : 0;
const JOIN = {
  log(a, b) { // each round once, although both know it
    const key = r => [r.day, r.mode, r.name, r.won, r.n].join('|'), had = new Map(), list = x => Array.isArray(x) ? x.filter(r => r?.name) : [];
    for (const r of list(a)) had.set(key(r), (had.get(key(r)) || 0) + 1);
    const more = list(b).filter(r => { const n = had.get(key(r)) || 0; if (n) had.set(key(r), n - 1); return !n; });
    return more.length ? [...list(a), ...more].sort((x, y) => (x.day || 0) - (y.day || 0)).slice(-1000) : list(a);
  },
  stats: (a, b) => ({ ...((b?.last ?? -1) > (a?.last ?? -1) || b?.last === a?.last && b?.streak > a?.streak ? b : a), best: most(a?.best, b?.best) }),
  daily: (a, b) => { const rank = d => Array.isArray(d?.guesses) ? d.day * 1e6 + (d.over ? 5e5 : 0) + d.guesses.length : -1; return rank(b) > rank(a) ? b : a; },
  bosses: (a, b) => ({ won: most(a?.won, b?.won), tries: most(a?.tries, b?.tries), raids: most(a?.raids, b?.raids), best: most(a?.best, b?.best, Math.min), paid: most(a?.paid, b?.paid), day: most(a?.day, b?.day), raidsPaid: most(a?.raidsPaid, b?.raidsPaid), raidDay: most(a?.raidDay, b?.raidDay) }),
  weekly: (a, b) => { const all = { ...a }; for (const [w, ms] of Object.entries(b || {})) all[w] = most(all[w], ms, Math.min); return all; }, // week: best time
  ladder: (a, b) => ({ best: most(a?.best, b?.best), total: most(a?.total, b?.total) }),
};
// Duels: one that is decided says more than one that is open
function joinDuels(a, b) {
  const all = new Map(); for (const d of [...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])]) { if (!d?.at || !d.rival) continue; const k = [d.at, d.rival, d.mine].join(), old = all.get(k); if (!old || d.res && !old.res || d.res && d.me && !old.me) all.set(k, d); }
  return [...all.values()].sort((x, y) => x.at - y.at).slice(-600).map((d, i, l) => i < l.length - 20 && d.me ? { ...d, me: undefined, them: undefined } : d); // the details of the last twenty
}
function join(a, b) {
  const one = (x, y) => Object.fromEntries([...new Set([...Object.keys(JOIN), ...Object.keys(x || {}), ...Object.keys(y || {})])].filter(k => x?.[k] || y?.[k]).map(k => [k, x?.[k] && y?.[k] && JOIN[k] ? JOIN[k](x[k], y[k]) : x?.[k] || y?.[k]]));
  const worlds = [...new Set(['op', 'mcu', ...Object.keys(a || {}), ...Object.keys(b || {})])].filter(k => k !== 'wanted' && k !== 'duels'); // also those this version does not know yet: an older page must not wipe them from the account
  return { ...Object.fromEntries(worlds.map(k => [k, one(a?.[k], b?.[k])])), wanted: (b?.wanted?.at || 0) > (a?.wanted?.at || 0) ? b.wanted : a?.wanted || {}, duels: joinDuels(a?.duels, b?.duels) };
}

if (typeof module !== 'undefined') module.exports = { VILLAINS, weekOf, weekEnds, villain, DUEL, dice, duelPlan, readRun, settle, paid, EARN, earned, joinDuels, JOIN, join, mix, BOSS, blow, ASKS, MOST, question, LADDER, rung, reward, RAID, fell, PRIZE, rivals, CLUES, HINTS, hints, compare, deduce, arcRange, dayNumber, dailyCharacter, shuffled, unplayed, lineup, seal, faceOrder, names, search, fmtBounty };
