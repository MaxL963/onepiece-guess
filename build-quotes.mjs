// Rebuilds quotes.js, the lines behind the "Quote" hint, from the wikis and quotes-extra.mjs. Run: node build-quotes.mjs [cache.json]
// Only lines the wiki credits to the character count. Whoever has none simply gets no quote hint.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { wiki, stampVersions } from './wiki.mjs';
import { EXTRA } from './quotes-extra.mjs';

const require = createRequire(import.meta.url);
const OP = require('./data.js').CHARS, MCU = require('./mcu.js').CHARS;

const MOST = 6, MOST_MINOR = 3; // lines kept per character: well-known, others

// Checked by hand, always kept. A start of a wiki quote picks that one; [text, source] adds a line the wiki does not have.
const PICK = {
  op: {
    'Nefertari Vivi': ['But if we ever see each other again... will you call me your shipmate?!!', 'One Piece Card Game EB03-011, official English card'],
    'Monkey D. Luffy': 'Pirates have to sing', Sanji: "I'll do what you can't do", Usopp: "I'm a sniper, and backup", 'Nico Robin': 'I WANT TO LIVE!', Franky: "I'm feeling especially super",
    Brook: 'I made a promise with a friend', Jinbe: "It's not my body that hurts", 'Trafalgar D. Water Law': 'The weak do not get', "Kin'emon": 'Luffy-dono is different', 'Charlotte Linlin': 'If you obey me',
    Kaidou: 'It may not be the way', 'Donquixote Doflamingo': "It's finally starting", 'Kouzuki Momonosuke': "Everyone, don't mind me", 'Rob Lucci': 'They were criminals, so', Buggy: "You're not who I thought",
    Crocodile: 'Dogs that run away', Shanks: 'Listen up', Yamato: 'Well, Kouzuki Oden was a man', 'Bartholomew Kuma': 'If you were to go on a vacation', Kaku: "A bullet isn't needed", 'Eustass Kid': 'You think the last gasps',
    'Gol D. Roger': 'My treasure?', 'Monkey D. Garp': "Don't be tied down", 'Marshall D. Teach': 'The age of pirate dreams', Smoker: 'As long as humanity', 'Kouzuki Oden': 'Leaving the country', Enel: 'People do not fear God',
    'Jewelry Bonney': 'Here are our ironclad', 'Kurozumi Orochi': 'Kill them!! I command', 'Boa Hancock': 'Whether I kick a kitten', Kalifa: 'It is possible to be fast', 'Polo Marco': 'The world hates us', Borsalino: 'Acceleration...',
    Sakazuki: 'We have to be thorough', 'Charlotte Pudding': 'Quit dreaming', 'Kouzuki Hiyori': 'If I believe I am right', Viola: 'I do not wish to be saved', Zeff: 'You are a hundred years', 'Donquixote Rosinante': 'Walk, Law.', Krieg: 'You know that above all',
  },
  mcu: {
    'Steve Rogers': 'I can do this all day.', Vision: "I've always been alone, so", Thanos: 'I used the Stones', Thing: "It's clobberin' time!",
    Hulk: ["That's my secret, Cap. I'm always angry.", 'The Avengers, wiki page of Hulk'],
    Loki: ["I've come too far for anything else. I am Loki of Asgard, and I am burdened with glorious purpose.", 'The Avengers, wiki page of Loki'],
  },
};

const batches = (list, size = 20) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, i * size + size));
async function download() {
  const op = wiki('https://onepiece.fandom.com/api.php'), mcu = wiki('https://marvelcinematicuniverse.fandom.com/api.php');
  const ids = new Set(), out = { op: {}, fans: {}, mcu: {}, moved: {} };
  const ask = { action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main' };
  const keep = to => j => j.query.pages.forEach(p => { const t = p.revisions?.[0].slots.main.content; if (t) to[p.title] = t; });
  await Promise.all([
    (async () => {
      for (const t of ['Template:Cquote', 'Template:Quote'])
        await op.apiAll({ action: 'query', list: 'embeddedin', eititle: t, einamespace: 0, eilimit: 500 }, j => j.query.embeddedin.forEach(x => ids.add(x.pageid)));
      await op.pooled(batches([...ids]), b => op.apiAll({ ...ask, pageids: b.join('|') }, keep(out.op)), 4);
    })(),
    ...['villains', 'hero'].map(async host => { // one page per character, titled "Sugar (One Piece)"
      const { apiAll, pooled } = wiki(`https://${host}.fandom.com/api.php`), pages = [], got = {};
      await apiAll({ action: 'query', list: 'categorymembers', cmtitle: `Category:One Piece ${host === 'hero' ? 'Heroes' : 'Villains'}`, cmlimit: 500, cmnamespace: 0 },
        j => j.query.categorymembers.forEach(x => { if (!/Netflix|Live.?Action|\//i.test(x.title)) pages.push(x.pageid); }));
      await pooled(batches(pages), b => apiAll({ ...ask, pageids: b.join('|') }, keep(got)), 4);
      out.fans[host] = got;
    }),
    mcu.pooled(batches([...new Set(MCU.flatMap(c => pagesOf(c.name)))]), b => mcu.apiAll({ ...ask, redirects: 1, titles: b.join('|') }, j => {
      (j.query.redirects || []).forEach(r => out.moved[r.from] = r.to);
      keep(out.mcu)(j);
    }), 4),
  ]);
  return out;
}
// "Loki (Sakaar)" can be the page "Loki/Sakaar" or really be titled with brackets.
const RENAMED = { 'Loki (TVA)': 'God Loki', 'Sam Wilson': 'Captain America', 'Steve Rogers': 'Nomad', 'Joaquin Torres': 'Falcon', Shuri: 'Black Panther', 'Yelena Belova': 'Black Widow', 'Sharon Carter': 'Power Broker' }; // as NAMES in build-mcu.mjs
const pagesOf = name => [...new Set([RENAMED[name] || name, name.replace(/ \((.+)\)$/, '/$1')])];

const clean = s => s.replace(/<ref[\s\S]*?(<\/ref>|\/>)/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/\{\{[\s\S]*\}\}/g, '')
  .replace(/'{2,}/g, '').replace(/<br\s*\/?>/gi, ' / ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\\"/g, '"').replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();

const NOT_YET = /Doomsday/; // the game has no spoilers for this film
// Every {{Quote|text|speaker}} and {{Cquote|...}} of a page.
function quotes(page, t) {
  const found = [];
  for (const m of t.matchAll(/\{\{ ?c?quote\s*\|/gi)) {
    const args = [''];
    for (let i = m.index + m[0].length, deep = 0; i < t.length; i++) {
      const two = t.slice(i, i + 2);
      if (two === '}}' && !deep) break;
      if (/^(\{\{|\[\[|\}\}|\]\])$/.test(two)) { deep += /[{[]/.test(two[0]) ? 1 : -1; args[args.length - 1] += two; i++; }
      else if (t[i] === '|' && !deep) args.push(''); else args[args.length - 1] += t[i];
    }
    const named = {}, rest = [];
    for (const a of args) { const k = a.match(/^\s*([12])\s*=([\s\S]*)$/); if (k) named[k[1]] = k[2]; else rest.push(a); }
    const line = (named[1] ?? rest.shift() ?? '').replace(/\{\{[QR]ef[^{}]*\}\}/gi, ''), text = clean(line).replace(/^"([^"]*)"$/, '$1');
    const by = named[2] ?? rest.shift() ?? '', who = clean(by), from = rest.join();
    if (text && who && !line.includes('{{') && !NOT_YET.test(from)) found.push({ page, text, who, line, by });
  }
  return found;
}

const words = s => s.split(/[\s"()]+/).filter(w => w.length > 2 && /^[A-Z]/.test(w));
const COMMON = /^(The|Mr\.?|Mrs\.?|Miss|Ms\.?|Captain|Doctor|Dr\.?|Agent|King|Queen|Lord|Lady|God|Big|Black|White|Red|Man|Woman|Girl|Boy|Kid|War|Iron|Winter|Soldier|Death|Vision|Ancient|One|New|Old|Fire|Pirate|Pirates|World|Human|Thing|Little|Straw|Hat|America|Marvel)$/;
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Hides the character's own names, so the line does not give them away.
function hide(text, c) {
  const full = [c.name, ...c.aka.filter(x => x.length > 2)];
  const parts = [...words(c.name.split(' the ')[0]), ...full.flatMap(x => /\b(of|the)\b/i.test(x) ? [] : words(x))].filter(w => !COMMON.test(w));
  const all = [...new Set([...full, ...parts])].sort((a, b) => b.length - a.length);
  return text.replace(new RegExp(`(?<![\\p{L}])(${all.map(esc).join('|')})s?(?![\\p{L}])`, 'giu'), '____').replace(/____(?:[\s-]+____)+/g, '____');
}

// The last four are Mayan lines with no translation on the wiki.
const good = q => q.text.length >= 9 && q.text.length <= 260 && q.text.split(' ').length >= 2 && !/ \/ |"\s*"|^\S+( \S+)?: |[{}[\]|]|\([^)]*(:|\b(then|began|to laugh)\b)|(?=\p{L})\P{Script=Latin}|\*\*|translates? from|fuck|shit|bitch|nigg|\bdicks?\b|\bcum\b|pussy|\bhomo\b|\braped?\b|blow job|barely twelve|bald-headed bishop|sh'la|o'hool|kunalook|nukuch/iu.test(q.text);
// "Luffy to Nami" is Luffy speaking. "Kurozumi Orochi" is not Kurozumi Kanjuro, "Luffy's dream" may be anyone, "Tony and Steve" is two people.
const saidBy = (who, key) => who.startsWith(key) && !/^([\p{L}-]|\.\p{L}|\s+\p{Lu}|\s+of\b|,?\s*(and|&|\/)\s|,\s*\p{Lu}|'s (?!(final|last|famous|words|response|reply|reaction|warning|message|introduction|opinion|view|statement|declaration|answer|challenge|motto|catchphrase)\b))/u.test(who.slice(key.length));

// lines: what a character may have said, as { text, weight }. Best first: hides nothing, neither a scrap nor a speech.
// Two translations of one line share most of their words.
const bag = t => new Set(t.toLowerCase().match(/\p{L}+/gu));
const same = (a, b) => { const A = bag(a), B = bag(b), both = [...A].filter(w => B.has(w)).length; return both / Math.min(A.size, B.size) > 0.6; };
function choose(c, lines, sure = []) {
  const cost = x => (x.t.match(/____/g) || []).length * 60 + Math.max(0, 45 - x.t.length) * 2 + Math.max(0, x.t.length - 170) + (x.weight || 0);
  const fits = lines.filter(q => good(q)).map(q => ({ t: hide(q.text, c), weight: q.weight }))
    .filter(x => x.t.split('____').length < 4 && x.t.replace(/____/g, '').match(/\p{L}+/gu)?.length >= 2).sort((a, b) => cost(a) - cost(b));
  const kept = [], most = c.known ? MOST : MOST_MINOR;
  [...sure.map(t => hide(t, c)), ...fits.map(x => x.t)].forEach((t, i) => {
    if (kept.length < most && (t.length >= 24 || i < sure.length || !kept.length) && !kept.some(k => same(k, t))) kept.push(t);
  });
  return kept;
}
// A line that two characters seem to say ("Yes, sir.") points to nobody.
function unshared(said) {
  const who = new Map();
  for (const [c, l] of said) for (const q of l) who.set(q.text, (who.get(q.text) || new Set()).add(c.name));
  return said.map(([c, l]) => [c, l.filter(q => who.get(q.text).size === 1)]);
}
function picked(c, picks, all) {
  const pick = picks[c.name];
  if (!pick) return [];
  if (Array.isArray(pick)) return [pick[0]];
  const q = all.find(q => q.text.startsWith(pick) && !q.text.includes(' / '));
  if (!q) throw Error(`Picked quote of ${c.name} is no longer on the wiki: ${pick}`);
  return [q.text];
}

const cacheFile = process.argv[2];
const raw = cacheFile && fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, 'utf8')) : await download();
if (cacheFile) fs.writeFileSync(cacheFile, JSON.stringify(raw));

// One Piece: quotes sit on many pages. A single name ("Law") counts when only one character has it, or on the character's own page.
const plain = t => t.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '');
const owners = {};
for (const c of OP) for (const w of new Set([...words(c.name), ...c.aka])) (owners[w] ??= []).push(c.name);
const called = new Map();
for (const c of OP) for (const a of c.aka) called.set(plain(a), called.has(plain(a)) ? '' : c.name); // '' = two people share it
for (const c of OP) called.set(plain(c.name), c.name);
const opQuotes = [...Object.entries(raw.op).flatMap(([p, t]) => quotes(p, t)),
  ...Object.values(raw.fans).flatMap(pages => Object.entries(pages).flatMap(([p, t]) => {
    const name = called.get(plain(p.replace(/ \(.*/, ''))); // "Akainu" is Sakazuki here
    return name ? quotes(name, t).map(q => ({ ...q, weight: 25 })) : [];
  }))];
const own = (c, page) => page.split('/')[0] === c.name;
const opKeys = (c, q) => [c.name, ...c.aka.filter(a => owners[a].length === 1 || own(c, q.page)), ...words(c.name).filter(w => owners[w].length === 1 || own(c, q.page))];
const op = {};
for (const n of Object.keys(EXTRA)) if (!OP.some(c => c.name === n)) throw Error('No such character in quotes-extra.mjs: ' + n);
const opSaid = OP.map(c => [c, opQuotes.filter(q => opKeys(c, q).some(k => saidBy(q.who, k)))]);
for (const [c, said] of unshared(opSaid)) {
  const l = c.name === 'Nika' ? [] /* a fan wiki line that is not from the story */ : choose(c, said, [...picked(c, PICK.op, opQuotes), ...(EXTRA[c.name] || []).map(x => x[0])]);
  if (l.length) op[c.name] = l;
}

// MCU: the wiki links every speaker except the page's own character, and names them in the order they speak.
const pageChar = new Map(), nameChar = new Map();
for (const c of MCU) {
  const p = pagesOf(c.name).map(p => raw.moved[p] || p).find(p => raw.mcu[p]);
  if (p && !pageChar.has(p)) pageChar.set(p, c);
  if (!c.name.includes(' (')) for (const a of [c.name, ...c.aka]) nameChar.set(a, nameChar.has(a) && nameChar.get(a) !== c ? null : c); // null = shared, like Captain America
}
const mcuLines = new Map(MCU.map(c => [c, []]));
for (const [page, t] of Object.entries(raw.mcu)) for (const q of quotes(page, t)) {
  const owner = pageChar.get(page);
  const names = q.by.replace(/<ref[\s\S]*?(<\/ref>|\/>)|\{\{[\s\S]*?\}\}|'{2,}/g, '').split(/ (?:to|about|on|regarding|describing|in|as|when|while)\b/)[0].split(/\s+and\s+|\s*,\s*/).filter(Boolean).map(x => x.trim());
  const people = names.map(n => {
    const link = n.match(/^\[\[([^\]|]+)(?:\|([^\]]*))?\]\]$/);
    if (link) return pageChar.get(link[1]) || pageChar.get(raw.moved[link[1]]) || (link[1].includes('/') ? null : nameChar.get(link[1]));
    const known = owner && [owner.name.replace(/ \(.*$/, ''), page.split('/')[0].replace(/ \(.*$/, ''), ...owner.aka];
    return known && (known.includes(n) || words(n).some(w => !COMMON.test(w) && known.some(k => words(k).includes(w)))) ? owner : null;
  });
  const said = q.line.split(/\\?"\s*<br\s*\/?>\s*\\?"/i).map(x => clean(x).replace(/^"|"$/g, ''));
  // One speaker, or lines that alternate between two, or one line for each of several.
  const talk = people.length === 1 ? said.length === 1 : said.length >= people.length && (people.length === 2 || said.length === people.length);
  if (talk) said.forEach((text, i) => { const c = people[i % people.length]; if (c) mcuLines.get(c).push({ text, weight: people.length > 1 ? 45 : 0 }); });
}
const mcu = {};
for (const [c, said] of unshared([...mcuLines])) {
  const l = choose(c, said, picked(c, PICK.mcu, mcuLines.get(c)));
  if (l.length) mcu[c.name] = l;
}

fs.writeFileSync('quotes.js', '// Generated by build-quotes.mjs from onepiece.fandom.com and marvelcinematicuniverse.fandom.com (CC BY-SA)\n' +
  `const QUOTES = ${JSON.stringify({ op, mcu }).replace(/\],"/g, '],\n"')};\nif (typeof module !== 'undefined') module.exports = QUOTES;\n`);
stampVersions();
for (const [game, chars, q] of [['One Piece', OP, op], ['MCU', MCU, mcu]])
  console.log(`${game}: ${Object.keys(q).length} quotes, ${chars.filter(c => c.known && q[c.name]).length} of ${chars.filter(c => c.known).length} well-known`);
