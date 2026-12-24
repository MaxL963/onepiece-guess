// Run: node test.cjs
const assert = require('node:assert');
const { ARCS, CHARS, PINS } = require('./data.js');
const { compare, deduce, arcRange, dayNumber, dailyCharacter, search } = require('./game.js');
const get = n => CHARS.find(c => c.name === n) || assert.fail('missing ' + n);
const row = (g, a) => Object.fromEntries(compare(get(g), get(a), ARCS).map(x => [x.label, x.result]));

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

// rules
for (const c of CHARS) assert(compare(c, c, ARCS).every(x => x.result === 'hit'), c.name);
const nz = row('Nami', 'Roronoa Zoro');
assert.equal(nz.Gender, 'miss'); assert.equal(nz.Affiliation, 'hit'); assert.equal(nz['Last Bounty'], 'up');
assert.equal(nz.Height, 'up'); assert.equal(nz.Origin, 'near'); assert.equal(nz['First arc'], 'down');
assert.equal(row('Roronoa Zoro', 'Nami').Height, 'down');
assert.equal(row('Buggy', 'Shanks').Affiliation, 'near', 'both ex-Roger Pirates');

// poster: right phrasing, and everything marked sure is true
const facts = (gs, a) => Object.fromEntries(deduce(gs.map(get), get(a), ARCS).map(x => [x.label, x.text]));
assert.deepEqual(facts([], 'Nami').Gender, '');
assert.equal(facts(['Roronoa Zoro'], 'Nami').Height, 'Under 181 cm');
assert.equal(facts(['Roronoa Zoro', 'Tony Tony Chopper'], 'Nami').Height, '90 to 181 cm');
assert.equal(facts(['Shanks'], 'Buggy').Affiliation, 'Tied to Red Hair Pirates');
for (let i = 0; i < 3000; i++) {
  const pick = k => CHARS[(i * k + k) % CHARS.length], a = pick(7);
  const truth = compare(a, a, ARCS);
  const [lo, hi] = arcRange([pick(13), pick(101)], a, ARCS);
  assert(lo <= a.arc && a.arc <= hi, 'route line always contains the answer');
  deduce([pick(13), pick(101), pick(389)], a, ARCS).forEach((d, k) => d.sure && assert.equal(d.text, truth[k].value, a.name + ' ' + d.label));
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
for (const f of ['data.js', 'game.js', 'app.js', 'style.css']) {
  const v = require('node:crypto').createHash('sha256').update(fs.readFileSync(f, 'utf8').replace(/\r/g, '')).digest('hex').slice(0, 8);
  assert(fs.readFileSync('index.html', 'utf8').includes(`${f}?v=${v}"`), `index.html needs ${f}?v=${v} (build-data.mjs sets it)`);
}
console.log('ok', CHARS.length, 'characters');
