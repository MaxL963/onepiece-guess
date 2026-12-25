// Run: node test.cjs
const assert = require('node:assert');
const { ARCS, CHARS, PINS } = require('./data.js');
const MCU = require('./mcu.js');
const QUOTES = require('./quotes.js');
const { CLUES, hints, compare, deduce, arcRange, dayNumber, dailyCharacter, shuffled, names, search, seal, faceOrder } = require('./game.js');
const OP = { clues: CLUES.op, steps: ARCS };
const get = n => CHARS.find(c => c.name === n) || assert.fail('missing ' + n);
const row = (g, a) => Object.fromEntries(compare(get(g), get(a), OP).map(x => [x.label, x.result]));

// data
assert(CHARS.length > 900);
assert.equal(new Set(CHARS.map(c => c.name)).size, CHARS.length, 'names unique');
for (const c of CHARS) assert(ARCS[c.arc] && c.origin[0] && c.bounty !== undefined && !Number.isNaN(c.height), c.name);
const luffy = get('Monkey D. Luffy');
assert.deepEqual([luffy.bounty, luffy.height, luffy.fruit[0], luffy.haki.length], [3e9, 174, 'Mythical Zoan', 3]);
assert.equal(get('Edward Newgate').bounty, 5046000000, 'struck-out bounty of the dead still counts');
assert.equal(get('Buggy').height, 192);
assert.equal(get('Sabo').height, 187);

for (const n of ['Roronoa Zoro', 'Sanji', 'Shanks', 'Trafalgar D. Water Law', 'Portgas D. Ace']) assert(get(n).known, n + ' is well-known');

for (const c of CHARS) assert(!c.known || c.mid, c.name + ' tiers nest');

for (const n of ['Monkey D. Garp', 'Camie', 'Pappag', 'Hina']) get(n); // debuted on a chapter cover
assert(get('Monkey D. Garp').known);
for (const n of ['Z', 'Ain', 'Binz']) assert(!CHARS.some(c => c.name === n), n + ' is movie-only');
for (const [d, n] of Object.entries(PINS)) assert.equal(dailyCharacter(CHARS, +d, PINS).name, n, 'locked daily');

for (const [n, f] of [['Jaygarcia Saturn', 'Mythical Zoan'], ['Urouge', 'Paramecia'], ['Dalmatian', 'Zoan'], ['Laffitte', 'Unknown']]) assert.deepEqual(get(n).fruit, [f], n);
assert.deepEqual(get('Figarland Shamrock').haki, ['Unknown']);
assert(!CHARS.some(c => c.crew.some(x => /^(his|her|their) own/i.test(x))), 'two loners are not crewmates');

assert.equal(get('Buggy').bounty, 3189000000, 'old bounty not glued to the new one');
for (const c of CHARS) assert(c.bounty === null || c.bounty < 1e10 && Number.isInteger(c.bounty), c.name + ' bounty');
for (const n of ['Doberman', 'Onigumo', 'Strawberry', 'Gion']) assert.deepEqual(get(n).haki, ['Unknown'], n + ': every vice admiral has Haki');
assert(!CHARS.some(c => [...c.crew, ...c.origin].some(x => /[\\{}<>[\]|]|^(On a|At a) /.test(x))), 'no wiki leftovers in clues');

// rules
for (const c of CHARS) assert(compare(c, c, OP).every(x => x.result === 'hit'), c.name);
const nz = row('Nami', 'Roronoa Zoro');
assert.equal(nz.Gender, 'miss'); assert.equal(nz.Affiliation, 'hit'); assert.equal(nz['Last Bounty'], 'up');
assert.equal(nz.Height, 'up'); assert.equal(nz.Origin, 'near'); assert.equal(nz['First arc'], 'down');
assert.equal(row('Roronoa Zoro', 'Nami').Height, 'down');
assert.equal(row('Buggy', 'Shanks').Affiliation, 'near', 'both ex-Roger Pirates');

// poster: right phrasing, and everything marked sure is true
const facts = (gs, a) => Object.fromEntries(deduce(gs.map(get), get(a), OP).map(x => [x.label, x.text]));
assert.deepEqual(facts([], 'Nami').Gender, '');
assert.equal(facts(['Roronoa Zoro'], 'Nami').Height, 'Under 181 cm');
assert.equal(facts(['Roronoa Zoro', 'Tony Tony Chopper'], 'Nami').Height, '90 to 181 cm');
assert(!JSON.stringify(deduce(['Buggy', 'Yamato'].map(get), get('Monkey D. Luffy'), OP)).includes('undefined'));
assert.match(compare(MCU.CHARS[0], MCU.CHARS[0], { clues: CLUES.mcu, steps: MCU.TITLES }).at(-1).value, / \+\d+ more$/);
assert.equal(facts(['Shanks'], 'Buggy').Affiliation, 'Tied to Red Hair Pirates');
const sorted = s => s.split(', ').sort().join(); // "American, Pakistani" is the same fact either way round
const honest = (chars, game) => {
  for (let i = 0; i < 3000; i++) {
    const pick = k => chars[(i * k + k) % chars.length], a = pick(7);
    const truth = compare(a, a, game);
    assert(truth.every(x => x.result === 'hit'), a.name);
    const [lo, hi] = arcRange([pick(13), pick(101)], a, game.steps);
    assert(lo <= a.arc && a.arc <= hi, 'route line always contains the answer');
    deduce([pick(13), pick(101), pick(389)], a, game).forEach((d, k) => d.sure && assert.equal(sorted(d.text), sorted(String(truth[k].value)), a.name + ' ' + d.label));
  }
};
honest(CHARS, OP);

// MCU
const M = { clues: CLUES.mcu, steps: MCU.TITLES }, hero = n => MCU.CHARS.find(c => c.name === n) || assert.fail('missing ' + n);
honest(MCU.CHARS, M);
assert(MCU.CHARS.length > 3000 && new Set(MCU.CHARS.map(c => c.name)).size === MCU.CHARS.length);
for (const c of MCU.CHARS) assert(c.species[0] && c.from[0] && c.universe && c.status && c.side && c.seen[0] === c.arc && c.seen.every(i => MCU.TITLES[i]) && (!c.known || c.mid), c.name);
for (const n of ['Iron Man', 'Steve Rogers', 'Thanos', 'Groot', 'Drax the Destroyer', 'Loki', 'Shuri', 'Deadpool', 'Captain Marvel', 'Ant-Man', 'Gamora', 'Daredevil', 'Luke Cage']) assert(hero(n).known, n);
assert.equal(MCU.TITLES[hero('Steve Rogers').arc], 'The First Avenger');
for (const [n, g] of [['Thor', 'Avengers'], ['Rocket Raccoon', 'Guardians of the Galaxy'], ['Crossbones', 'Hydra'], ['Jemma Simmons', 'S.H.I.E.L.D.'], ['Daredevil', 'Defenders']]) assert.equal(hero(n).crew[0], g);
for (const [q, n] of [['tony stark', 'Iron Man'], ['captain america', 'Steve Rogers'], ['captain america', 'Sam Wilson'], ['black widow', 'Natasha Romanoff'], ['bucky', 'Winter Soldier'], ['peter parker', 'Spider-Man'], ['wanda', 'Scarlet Witch']])
  assert(search(MCU.CHARS, q).some(x => x.c.name === n), q);
for (const [q, n] of [['tony stark', 'Iron Man'], ['peter parker', 'Spider-Man'], ['wanda maximoff', 'Scarlet Witch'], ['bruce banner', 'Hulk'], ['stephen strange', 'Doctor Strange'], ['thor', 'Thor'], ['loki', 'Loki'], ['peter quill', 'Star-Lord'], ['carol danvers', 'Captain Marvel'], ['matt murdock', 'Daredevil'], ['captain carter', 'Captain Carter']])
  assert.equal(search(MCU.CHARS, q)[0].c.name, n, q + ' finds the main version first');
for (const [n, k, v] of [['Thor', 'status', 'Alive'], ['Ant-Man', 'status', 'Alive'], ['Loki (TVA)', 'status', 'Alive'], ['Iron Man', 'status', 'Deceased'], ['Mister Fantastic', 'universe', 'Earth-828'], ['Deadpool', 'universe', 'Earth-10005'], ['Jemma Simmons', 'universe', 'Earth-616'],
  ['Thanos', 'side', 'Villain'], ['Vanessa Fisk', 'side', 'Villain'], ['Ho Yinsen', 'side', 'Hero'], ['Thanos', 'from', ['Titan']], ['Talos', 'from', ['Skrullos']], ['Kaecilius', 'species', ['Human']],
  ['Doctor Doom', 'arc', MCU.TITLES.indexOf('First Steps')], ['Mobius M. Mobius', 'arc', MCU.TITLES.indexOf('Loki')], ['Quicksilver', 'weapons', []], ['Punisher', 'side', 'Anti-hero'], ['Thor', 'weapons', ['Hammer', 'Axe']], ['Hawkeye', 'powers', []], ['Quicksilver', 'powers', ['Super speed']]]) assert.deepEqual(hero(n)[k], v, n + ' ' + k);
const mcuRow = Object.fromEntries(compare(hero('Hawkeye'), hero('Iron Man'), M).map(x => [x.label, x]));
assert.equal(mcuRow['Movies / series'].result, 'near'); assert.equal(mcuRow.Superpower.value, 'None'); assert.equal(mcuRow.Alignment.result, 'hit');
assert(!MCU.TITLES.some(t => /Doomsday/.test(t)), 'no Doomsday spoilers yet');
for (const [d, n] of Object.entries(MCU.PINS)) assert.equal(dailyCharacter(MCU.CHARS, +d, MCU.PINS).name, n, 'locked MCU daily');

// hints: the pictures on the sheet belong to these characters, and what rooms send does not hold the name
for (const [g, chars] of [['op', CHARS], ['mcu', MCU.CHARS]]) {
  assert(require('node:fs').existsSync(`hint-${g}-${faceOrder(chars)}.webp`), `the characters changed: make the ${g} sheet again with art/hints.html`);
  assert.equal(new Set(chars.map(c => seal(c.name, 5))).size, chars.length, 'every seal is different');
}
assert(seal('Nami', 5) !== seal('Nami', 6) && !/nami/i.test(seal('Nami', 5)));
// hints: unlock on time, no quote button without a quote, the clearer picture replaces the blurry one
const kinds = (n, opened, quote) => hints(n, opened, quote).map(h => h.kind + (h.open ? '!' : h.left)).join(' ');
assert.equal(kinds(0, [], 'x'), 'blurry4 quote7 clearer10');
assert.equal(kinds(7, ['blurry'], 'x'), 'blurry! quote0 clearer3');
assert.equal(kinds(12, ['blurry', 'clearer'], undefined), 'clearer!');
for (const [q, chars] of [[QUOTES.op, CHARS], [QUOTES.mcu, MCU.CHARS]]) for (const [n, lines] of Object.entries(q)) for (const line of lines) {
  assert(chars.some(c => c.name === n), 'quote of nobody: ' + n);
  assert(!new RegExp(`(?<!\\p{L})${n.replace(/[^\p{L}\p{N}]/gu, '.')}(?!\\p{L})`, 'iu').test(line) && !/[{}[\]<>|]| \/ /.test(line), 'quote gives the name away or has leftovers: ' + n);
}
{ // Thai quotes: every line has one, same hidden names, nothing left from lines that are gone
  const TH = require('./quotes-th.js'), names = s => (s.match(/____/g) || []).length;
  const lines = new Set(Object.values(QUOTES).flatMap(q => Object.values(q).flat()));
  assert.deepEqual([...lines].filter(l => !TH[l]), [], 'needs Thai in quotes-th.js');
  assert.deepEqual(Object.keys(TH).filter(l => !lines.has(l) || names(l) !== names(TH[l])), [], 'Thai of an old line, or it shows a hidden name');
}
assert.equal(QUOTES.op['Donquixote Rosinante'][0].slice(0, 5), 'Walk,');
assert(CHARS.filter(c => c.known).length === 100 && MCU.CHARS.filter(c => c.known).length === 100);

// Thai: every text the page and the code use has a translation, with the same blanks to fill in
{
  const { readFileSync } = require('node:fs'), { TH } = require('./lang.js');
  const app = readFileSync('app.js', 'utf8'), game = readFileSync('game.js', 'utf8'), html = readFileSync('index.html', 'utf8').replace(/<!--[\s\S]*?-->|<(svg|noscript|script|title)\b[\s\S]*?<\/\1>/g, '');
  const used = [...(app + game).matchAll(/\b(?:tr|T|both)\((?:'([^']+)'|"([^"]+)")[,)]/g)].map(m => m[1] || m[2]);
  assert(used.length > 90);
  used.push(...[...app.matchAll(/plural\([^()]*(?:\([^()]*\))?[^()]*, '([\w ]+)'\)/g)].map(m => '# ' + m[1]), '# possible arc', '# possible title', 'could be any arc', 'could be any title', 'Arc found', 'Title found', 'Home', 'Daily', 'Practice', 'Logbook', 'Settings');
  used.push(...[...html.slice(html.indexOf('<body>')).matchAll(/>([^<>]+)</g)].map(m => m[1].trim()).filter(x => x && !/^(MaxDle|TH|EN)$/.test(x)), ...[...html.matchAll(/(?:aria-label|placeholder)="([^"]+)"/g)].map(m => m[1]));
  used.push(...Object.values(CLUES).flat().flatMap(c => [c.label, c.near]).filter(Boolean), ...hints(0, [], 'x').map(h => h.name));
  used.push(...CHARS.flatMap(c => [c.gender, ...c.fruit, ...c.haki]), ...MCU.CHARS.flatMap(c => [c.gender, c.status, c.side, ...c.powers, ...c.weapons]));
  assert.deepEqual([...new Set(used)].filter(x => !TH[x]), [], 'needs Thai in lang.js');
  const blanks = s => (s.match(/\{\d\}/g) || []).sort().join();
  for (const [en, th] of Object.entries(TH)) assert(en[0] === '#' ? blanks(th) === '{0}' : blanks(en) === blanks(th), 'blanks differ: ' + en);
}

// daily: stable, and no repeat within one full cycle
const n = CHARS.filter(c => c.known).length;
assert.equal(new Set(Array.from({ length: n }, (_, i) => dailyCharacter(CHARS, i).name)).size, n);
assert.equal(dayNumber(new Date(2026, 0, 2, 23, 59)), 1);
assert.equal(dayNumber(new Date(2026, 0, 3, 0, 1)), 2);

// search by common names the wiki does not use as titles
for (const [q, name] of [['zoro', 'Roronoa Zoro'], ['whitebeard', 'Edward Newgate'], ['kaido', 'Kaidou'], ['bon clay', 'Bentham']])
  assert(search(CHARS, q).some(x => x.c.name === name), q);
assert.equal(search(CHARS, 'charlotte').length, CHARS.filter(c => [c.name, ...c.aka].some(n => /charlotte/i.test(n))).length, 'search shows every match');
const s = search(CHARS, 's').map(x => x.c.name);
assert.deepEqual([...s].sort(), CHARS.map(c => c.name).filter(n => /^s/i.test(n)).sort(), 'one letter: exactly the names leading with it');
for (const [q, name] of [['luffy', 'Monkey D. Luffy'], ['ace', 'Portgas D. Ace'], ['law', 'Trafalgar D. Water Law'], ['tama', 'Kurozumi Tama'], ['kizaru', 'Borsalino'], ['mr. 3', 'Galdino'], ['s-hawk', 'S-Hawk'],
  ['monkey luffy', 'Monkey D. Luffy'], ['trafalgar law', 'Trafalgar D. Water Law'], ['gol roger', 'Gol D. Roger'], ['bonclay', 'Bentham'], ['mr2', 'Bentham'], ['otama', 'Kurozumi Tama'], ['greenbull', 'Aramaki'], ['keimi', 'Camie']])
  assert(search(CHARS, q).some(x => x.c.name === name), q);
assert(!search(CHARS, 'an').some(x => x.c.name === 'Sanji'), 'never matches mid-word');
const fs = require('node:fs');

// timed mode: what counts as naming someone
{
  const known = { op: CHARS.filter(c => c.known), mcu: MCU.CHARS.filter(c => c.known) };
  const says = (g, name, typed) => names(known[g].find(c => c.name === name) || assert.fail(name), typed, known[g]);
  for (const [g, name, ...ok] of [['op', 'Monkey D. Luffy', 'luffy', 'Monkey Luffy', 'lufy', 'monkey d luffy'], ['op', 'Roronoa Zoro', 'ZORO', 'roronoa', 'roronoa zorro'], ['op', 'Donquixote Doflamingo', 'doflamingo', 'dofflamingo'], ['op', 'Edward Newgate', 'whitebeard'],
    ['mcu', 'Iron Man', 'ironman', 'tony stark', 'tony'], ['mcu', 'Spider-Man', 'spiderman', 'spider man', 'peter parker'], ['mcu', "T'Challa", 'tchalla', 'black panther'], ['mcu', 'Hulk', 'bruce banner', 'hulk']])
    for (const t of ok) assert(says(g, name, t), t + ' names ' + name);
  for (const [g, name, ...no] of [['op', 'Monkey D. Luffy', 'monkey', 'd', 'boy', 'garp', 'x', 'Monkey D. Garp'], ['op', 'Nami', 'sanji', 'name'], ['mcu', 'Iron Man', 'man', 'iron', 'ant-man'], ['mcu', 'Hulk', 'she-hulk'], ['mcu', 'She-Hulk', 'hulk'], ['mcu', 'Thor', 'the', '...']])
    for (const t of no) assert(!says(g, name, t), t + ' does not name ' + name);
  for (const g in known) for (const c of known[g]) assert(names(c, c.name, known[g]), c.name);
  assert.deepEqual(shuffled(CHARS, 5).slice(0, 9), shuffled([...CHARS].reverse(), 5).slice(0, 9), 'same order for everyone');
}

// nobody comes back too soon
{
  const { unplayed, lineup } = require('./game.js'), pool = CHARS.filter(c => c.known), had = [];
  for (let i = 0; i < pool.length; i++) had.push(unplayed(pool, had)[0].name);
  assert.equal(new Set(had).size, pool.length, 'everyone once before anyone twice');
  assert(unplayed(pool, had).every(c => had.indexOf(c.name) < pool.length / 2), 'then those from longest ago');
  const line = [0, 30, 60].flatMap(from => lineup(pool, 7, from).slice(0, 30));
  assert.equal(new Set(line).size, 90, 'three rounds of 30 pictures, no repeats');
  for (const from of [0, 95, 230]) assert.equal(new Set(lineup(pool, 7, from)).size, pool.length, 'everyone is in the line once');
}

// boss fight, higher or lower, your own bounty
{
  const { BOSS, blow, ASKS, MOST, question, LADDER, rung, reward, rivals } = require('./game.js'), worlds = { op: CHARS, mcu: MCU.CHARS };
  for (const g in worlds) for (const tier of ['known', 'mid']) {
    const pool = worlds[g].filter(c => c[tier]);
    for (const kind of ASKS[g]) for (let i = 0, used = new Set(); i < 25; i++) {
      const q = question(kind, pool, QUOTES[g], used), c = q.options[q.right], most = MOST[kind];
      assert(q.options.length === 4 && new Set(q.options).size === 4 && c && !used.has(c.name), g + ' ' + kind + ': four answers, a new one right');
      if (most) assert.equal(q.options.filter(o => most(o) >= most(c)).length, 1, kind + ': only one is right');
      if (kind === 'quote') assert(q.options.filter(o => QUOTES[g][o.name]?.includes(q.quote)).length === 1 && q.quote.length <= 120, q.quote);
      used.add(c.name);
    }
    const seen = [];
    for (let i = 0, now; i < 60; i++) { const c = rung(worlds[g], LADDER[g], now, seen); assert(!now || LADDER[g](c) !== LADDER[g](now)); assert(!seen.slice(-40).includes(c.name), 'back too soon'); seen.push(c.name); now = c; }
  }
  assert.deepEqual([blow(1), blow(.76), blow(.75), blow(0)], [150, 150, 120, 60], 'faster hits harder');
  assert(BOSS.health / blow(1) >= 8 && BOSS.health / blow(0) <= 20, 'a fight is 8 to 20 right answers');
  assert.deepEqual([{ won: true, n: 1 }, { won: true, n: 5, mode: 'daily' }, { won: true, n: 40 }, { won: false, n: 1 }, null].map(reward), [100e6, 120e6, 10e6, 0, 0]);
  const [below, above] = rivals(CHARS, 1.1e9); assert(below.bounty <= 1.1e9 && above.bounty > 1.1e9);
  assert.deepEqual([rivals(CHARS, 0)[0], rivals(CHARS, 1e12)[1]], [undefined, undefined], 'nobody below nothing, nobody above everyone');
}

// duels, the boss of the week, what can be earned
{
  const { DUEL, duelPlan, readRun, settle, paid, ASKS, VILLAINS, villain, weekOf, weekEnds, earned, joinDuels, blow } = require('./game.js');
  for (const [g, chars] of [['op', CHARS], ['mcu', MCU.CHARS]]) {
    for (let seed = 1; seed < 60; seed++) {
      const p = duelPlan(seed * 7919, chars, QUOTES[g], ASKS[g]), again = duelPlan(seed * 7919, chars, QUOTES[g], ASKS[g]);
      assert.deepEqual([p.answer.name, p.asks.map(q => [q.kind, q.right, q.quote, q.options.map(c => c.name)])], [again.answer.name, again.asks.map(q => [q.kind, q.right, q.quote, q.options.map(c => c.name)])], 'both players get the same duel');
      assert(p.asks.length === DUEL.asks && p.asks.every(q => q.options.length === 4 && q.options[q.right]), 'ten whole questions');
    }
    for (const n of VILLAINS[g]) assert(chars.find(c => c.name === n)?.known, n + ' is well-known');
    assert(new Set(Array.from({ length: 26 }, (_, w) => villain(g, w).name)).size === VILLAINS[g].length);
  }
  const monday = Date.UTC(2026, 11, 28); assert.equal(weekOf(monday), weekOf(monday - 1) + 1); assert.equal(weekEnds(weekOf(monday - 1)), monday);
  const plan = duelPlan(5, CHARS, QUOTES.op, ASKS.op), right = i => plan.asks[i].right, wrong = i => (right(i) + 1) % 4;
  const run = (steps, time = 9) => readRun({ begun: 0, mid: time, steps }, plan), a = run(`Nami\nUsopp\n=won\n?\n${right(0)} 0.9\n?\n${wrong(1)} 0.9\n?\n-1 0\n!`), b = run(`Nami\n=won\n?\n${right(0)} 0.5\n!`);
  assert.deepEqual([a.guesses, a.over, a.hits, a.closed, a.asking], [['Nami', 'Usopp'], 'won', [blow(1), 0, 0], true, false]);
  assert.deepEqual(settle(a, b), { first: 'b', total: { a: 150, b: 100 + DUEL.bonus }, best: 'b' }, 'fewer guesses, a head start');
  assert.equal(settle(run('Nami\n=won\n!', 5), run('Usopp\n=won\n!', 9)).best, 'a', 'as many guesses: the quicker one'); assert.equal(settle(run('=lost\n!'), run('=lost\n!')).best, '', 'a draw');
  assert(run('Nami\n=won\n?\n').asking && !run('Nami\n').over && !run('').guesses.length && run(`=won\n?\n${right(0)} 99\n`).hits[0] === blow(1), 'an impossible answer hits no harder than the best one');
  // second accounts do not pay
  const day = 864e5, win = (at, rival, more) => ({ at: at * day, rival, res: 'won', worth: 2e8, ...more });
  assert.equal(paid([win(1, 'x'), win(2, 'x'), win(7.9, 'x'), win(8, 'x')]).length, 2, 'the same rival pays once a week'); assert.equal(paid(['p', 'q', 'r', 's', 't'].map((r, i) => win(3 + i / 10, r))).length, 3, 'three a day');
  assert.equal(paid([win(1, 'x', { worth: 0 }), win(1, 'y', { res: 'lost' }), win(1, 'z', { res: '' })]).length, 0, 'fresh accounts, lost and open duels pay nothing');
  assert.deepEqual(earned({ gear5: 1, streak: 7, rivals: 5 }), ['cloud', 'red', 'rookie', 'supernova']);
  const open = { at: 5, rival: 'x', mine: 'a' }, done = { ...open, res: 'won', me: { n: 1 } }; assert.deepEqual(joinDuels([open], [done]), [done]); assert.deepEqual(joinDuels([done], [open, { at: 6, rival: 'x', mine: 'a' }]).length, 2); assert.deepEqual(joinDuels(null, 'broken'), []);
}

// one player on two devices: nothing is lost, nothing counts twice
{
  const { join } = require('./game.js'), r = (day, name, n = 3) => ({ mode: 'daily', day, name, won: true, n });
  const a = { op: { log: [r(1, 'Nami'), r(3, 'Sanji')], stats: { streak: 1, best: 4, last: 3 }, bosses: { won: 2, tries: 5, best: 40000 }, daily: { day: 3, guesses: ['x'], over: 'won' } }, mcu: {}, wanted: { photo: 'old', at: 5 } };
  const b = { op: { log: [r(1, 'Nami'), r(2, 'Usopp')], stats: { streak: 2, best: 2, last: 2 }, bosses: { won: 1, tries: 9 }, daily: { day: 3, guesses: ['x', 'y'], over: '' } }, mcu: { ladder: { best: 3, total: 9 } }, wanted: { photo: 'new', at: 6 } };
  const both = join(a, b);
  assert.deepEqual(both.op.log.map(x => x.name), ['Nami', 'Usopp', 'Sanji']);
  assert.deepEqual([both.op.stats, both.op.bosses, both.op.daily.over, both.mcu.ladder.total, both.wanted.photo], [{ streak: 1, best: 4, last: 3 }, { won: 2, tries: 9, raids: 0, best: 40000, paid: 0, day: 0, raidsPaid: 0, raidDay: 0 }, 'won', 9, 'new']);
  assert.deepEqual(join(both, both), both, 'joining again changes nothing'); assert.deepEqual(join(both, a), both); assert.deepEqual(join(both, b), both);
  assert.deepEqual(join(null, a).op, a.op); assert.deepEqual(join(a, {}).op, a.op); assert.deepEqual(join({ op: { log: 'broken' } }, a).op.log, a.op.log);
  const newer = { ...a, jjk: { log: [r(1, 'Panda')], bosses: { won: 1 }, later: 5 } }; assert.deepEqual([join(a, newer).jjk, join(newer, a).jjk], [newer.jjk, newer.jjk], 'a world this version does not know is kept');
  const { fell, RAID } = require('./game.js'), first = fell(undefined, 7), again = fell(first, 7), next = fell(again, 8);
  assert.deepEqual([first, again, next].map(b => [b.won, b.paid]), [[1, 1], [2, 1], [3, 2]], 'a boss pays once a day'); assert.equal(fell({ won: 1, paid: 1, day: 9 }, 8).paid, 1, 'and not for a clock set back');
  const raided = fell(fell(first, 7, RAID), 7, RAID); assert.deepEqual([raided.raids, raided.raidsPaid, raided.won, raided.paid], [2, 1, 1, 1], 'raids too, apart from the fight alone');
  const twice = { op: { log: [r(1, 'Nami'), r(1, 'Nami')] } }; assert.equal(join(twice, twice).op.log.length, 2, 'the same result twice on one day stays two');
}

// rooms
{
  const { applyChange, standings, goal } = require('./room.js');
  const P = (id, seen, more) => ({ id, name: id, seen, points: 0, ...more });
  let t = applyChange(null, '/', { made: 1, round: { n: 2, answer: 'x', turn: 1 }, players: { p0: P('a', 1000), p1: P('b', 200000, { points: 3 }) } });
  t = applyChange(t, '/players/p2', P('c', 199000, { n: 2, state: 'won', count: 5, done: 60 }));
  t = applyChange(t, '/', { 'players/p1/n': 2, 'players/p1/state': 'won', 'players/p1/count': 9, 'players/p1/done': 50 }, true);
  let s = standings(t);
  assert.deepEqual([s.host.id, s.winner.id, s.winner.points, s.players.map(p => p.id).join('')], ['b', 'b', 6, 'bc'], 'host is the first one online, winner the first one done');
  assert.deepEqual(standings({ round: { n: 1 }, players: { p0: P('a', 9, { n: 1, state: 'won', done: 7 }), p1: P('b', 9, { n: 1, state: 'won', done: 5 }), p2: P('c', 9, { n: 1, state: 'won', done: 8 }), p3: P('d', 9, { n: 1, state: 'won', done: 9 }), p4: P('e', 9, { n: 1, state: 'lost', done: 1 }) } }).players.map(p => p.points), [2, 3, 1, 1, 0], '3, 2, then 1 each, nothing for giving up');
  t = applyChange(t, '/round', { n: 3, answer: 'y', turn: 1 });
  s = standings(t);
  assert.deepEqual([s.winner, s.players[0].count, s.players[0].points], [undefined, 0, 3], 'a new round forgets old results');
  assert.equal(applyChange(t, '/players/p1', null).players.p1, undefined);
  const last = { round: { n: 9 }, players: { p0: P('a', 9, { points: 3 }), p1: P('b', 9, { points: goal() - 1, n: 9, state: 'play', count: 2 }) } };
  assert.equal(standings(last).champion, undefined, 'one point short');
  assert.equal(standings(applyChange(last, '/players/p1', { state: 'won', done: 5 }, true)).champion.id, 'b', 'the last point makes the champion at once');
  assert.equal(standings(applyChange(last, '/players/p0', { points: 27, n: 9, state: 'won', done: 4 }, true)).champion.id, 'a', 'two reach the goal in one round: the faster one, not the one with more points');
  const m = { mode: 'minute', round: { n: 1, at: 0 }, players: { p0: P('a', 9, { n: 1, state: 'over', count: 4, done: 50 }), p1: P('b', 9, { n: 1, state: 'over', count: 4, done: 40 }), p2: P('c', 9, { n: 1, state: 'over', count: 1, done: 1 }) } };
  assert.deepEqual([goal(m), goal({}), standings(m, 64000).players.map(p => p.points).join()], [10, 30, '0,1,0'], 'timed mode: one point, up to 10');
  assert.deepEqual([standings(m, 63000).winner, standings(m, 64000).winner.id], [undefined, 'b'], 'most names once time is up, ties to the faster');
  m.round.answer = '120';
  assert.deepEqual([standings(m, 123000).winner, standings(m, 124000).winner.id], [undefined, 'b'], 'the host set two minutes');
  assert.equal(standings(null).host, undefined);
  assert.equal(Object.keys(JSON.parse(fs.readFileSync('firebase-rules.json', 'utf8')).rules).join(), 'rooms,keys,names,scores,logins,accounts,runs,duels,quiet,weeks', 'nothing else is open');
}
// Turning a phone moves the scene the way the phone turns, however it is held.
{
  const { pose, turned } = new Function(fs.readFileSync('backdrop.js', 'utf8').split('(() => {')[0] + 'return { pose, turned };')();
  const near = (got, want, what) => got.forEach((v, i) => assert(Math.abs(v - want[i]) < .01, `${what}: ${got} is not ${want}`)), d = Math.sin(10 * Math.PI / 180);
  near(turned(pose(0, 90, 0), pose(350, 90, 0)), [d, 0], 'upright, turn right');
  near(turned(pose(0, 90, 0), pose(0, 100, 0)), [0, -d], 'upright, look up');
  near(turned(pose(0, 0, 0), pose(0, 0, -10)), [d, 0], 'flat, lean left');
  near(turned(pose(0, 0, 0), pose(350, 0, 0)), [d, 0], 'flat, spin clockwise');
  near(turned(pose(0, 0, 90), pose(350, 0, 90), 270), [d, 0], 'on its right side, turn right');
  near(turned(pose(0, 0, -90), pose(350, 0, -90), 90), [d, 0], 'on its left side, turn right');
  near(turned(pose(0, 89.9, 0), pose(180, 89.9, 180)), [0, 0], 'upright, the angles jump but the phone does not');
}
for (const f of ['lang.js', 'data.js', 'mcu.js', 'quotes.js', 'quotes-th.js', 'game.js', 'morph.js', 'room.js', 'account.js', 'app.js', 'sound.js', 'backdrop.js', 'scene-op.js', 'scene-joyboy.js', 'scene-mcu.js', 'scene-emperor.js', 'scene-coronation.js', 'style.css']) {
  const v = require('node:crypto').createHash('sha256').update(fs.readFileSync(f, 'utf8').replace(/\r/g, '')).digest('hex').slice(0, 8);
  assert(fs.readFileSync('index.html', 'utf8').includes(`${f}?v=${v}"`), `index.html needs ${f}?v=${v} (build-data.mjs sets it)`);
}
console.log('ok', CHARS.length, 'One Piece and', MCU.CHARS.length, 'MCU characters');
