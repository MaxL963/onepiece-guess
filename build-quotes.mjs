// Rebuilds quotes.js, the lines behind the "Quote" hint, from both wikis. Run: node build-quotes.mjs [cache.json]
// Only lines the wiki credits to the character count. Whoever has none simply gets no quote hint.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { wiki, stampVersions } from './wiki.mjs';

const require = createRequire(import.meta.url);
const OP = require('./data.js').CHARS, MCU = require('./mcu.js').CHARS;

// Checked by hand. A start of a wiki quote picks that one; [text, source] adds a line the wiki does not have; null means none fits.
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
  const ids = new Set(), out = { op: {}, mcu: {}, moved: {} };
  const ask = { action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main' };
  const keep = to => j => j.query.pages.forEach(p => { const t = p.revisions?.[0].slots.main.content; if (t) to[p.title] = t; });
  await Promise.all([
    (async () => {
      for (const t of ['Template:Cquote', 'Template:Quote'])
        await op.apiAll({ action: 'query', list: 'embeddedin', eititle: t, einamespace: 0, eilimit: 500 }, j => j.query.embeddedin.forEach(x => ids.add(x.pageid)));
      await op.pooled(batches([...ids]), b => op.apiAll({ ...ask, pageids: b.join('|') }, keep(out.op)), 4);
    })(),
    mcu.pooled(batches(MCU.map(c => pageOf(c.name))), b => mcu.apiAll({ ...ask, redirects: 1, titles: b.join('|') }, j => {
      (j.query.redirects || []).forEach(r => out.moved[r.from] = r.to);
      keep(out.mcu)(j);
    }), 4),
  ]);
  return out;
}
const pageOf = name => name.replace(/ \((.+)\)$/, '/$1');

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
    const who = clean(named[2] ?? rest.shift() ?? ''), from = rest.join();
    if (text && who && !line.includes('{{') && !NOT_YET.test(from)) found.push({ page, text, who });
  }
  return found;
}

const words = s => s.split(/[\s"()]+/).filter(w => w.length > 2 && /^[A-Z]/.test(w));
const COMMON = /^(The|Mr\.?|Mrs\.?|Miss|Ms\.?|Captain|Doctor|Dr\.?|Agent|King|Queen|Lord|Lady|God|Big|Black|White|Red|Man|Woman|Girl|Boy|Kid|War|Iron|Winter|Soldier|Death|Vision|Ancient|One|New|Old|Fire|Pirate|Pirates|World|Human|Thing|Little|Straw|Hat|America|Marvel)$/;
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Hides the character's own names, so the line does not give them away.
function hide(text, c) {
  const full = [c.name, ...c.aka].filter(x => x.length > 2);
  const parts = full.flatMap(x => /\b(of|the)\b/i.test(x) ? [] : words(x)).filter(w => !COMMON.test(w));
  const all = [...new Set([...full, ...parts])].sort((a, b) => b.length - a.length);
  return text.replace(new RegExp(`(?<![\\p{L}])(${all.map(esc).join('|')})s?(?![\\p{L}])`, 'giu'), '____').replace(/____(?:[\s-]+____)+/g, '____');
}

const good = q => q.text.length >= 18 && q.text.length <= 260 && q.text.split(' ').length >= 4 && !/ \/ |"\s*"|^\S+( \S+)?: |[{}[\]|]|\p{Script=Cyrillic}|\*\*|fuck|shit|bitch|nigg/iu.test(q.text);
// "Luffy to Nami" is Luffy speaking. "Kurozumi Orochi" is not Kurozumi Kanjuro, "Luffy's dream" may be anyone, "Tony and Steve" is two people.
const saidBy = (who, key) => who.startsWith(key) && !/^([\p{L}-]|\.\p{L}|\s+\p{Lu}|\s+of\b|,?\s*(and|&|\/)\s|,\s*\p{Lu}|'s (?!(final|last|famous|words|response|reply|reaction|warning|message|introduction|opinion|view|statement|declaration|answer|challenge|motto|catchphrase)\b))/u.test(who.slice(key.length));

function choose(chars, all, keysOf, picks) {
  const out = {};
  for (const c of chars) {
    const pick = picks[c.name];
    if (pick === null) continue;
    if (Array.isArray(pick)) { out[c.name] = hide(pick[0], c); continue; }
    const mine = typeof pick === 'string' ? all(c).filter(q => q.text.startsWith(pick) && !q.text.includes(' / ')) : all(c).filter(q => good(q) && keysOf(c, q).some(k => saidBy(q.who, k)));
    if (pick && !mine.length) throw Error(`Picked quote of ${c.name} is no longer on the wiki: ${pick}`);
    // Best: hides nothing, neither a scrap nor a speech.
    const cost = t => (t.match(/____/g) || []).length * 60 + Math.max(0, 45 - t.length) * 2 + Math.max(0, t.length - 170);
    const best = mine.map(q => hide(q.text, c)).filter(t => pick || t.split('____').length < 4 && t.replace(/____/g, '').match(/\p{L}+/gu)?.length >= 4).sort((a, b) => cost(a) - cost(b))[0];
    if (best) out[c.name] = best;
  }
  return out;
}

const cacheFile = process.argv[2];
const raw = cacheFile && fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, 'utf8')) : await download();
if (cacheFile) fs.writeFileSync(cacheFile, JSON.stringify(raw));

// One Piece: quotes sit on many pages. A single name ("Law") counts when only one character has it, or on the character's own page.
const opQuotes = Object.entries(raw.op).flatMap(([p, t]) => quotes(p, t));
const owners = {};
for (const c of OP) for (const w of new Set([...words(c.name), ...c.aka])) (owners[w] ??= []).push(c.name);
const own = (c, page) => page.split('/')[0] === c.name;
const op = choose(OP, () => opQuotes, (c, q) => [c.name, ...c.aka.filter(a => owners[a].length === 1 || own(c, q.page)), ...words(c.name).filter(w => owners[w].length === 1 || own(c, q.page))], PICK.op);

// MCU: only the character's own page, where the wiki always names the speaker.
const mcuQuotes = c => { const p = pageOf(c.name), page = raw.moved[p] || p; return quotes(page, raw.mcu[page] || ''); };
const mcu = choose(MCU, mcuQuotes, c => [c.name.replace(/ \(.*$/, ''), ...c.aka], PICK.mcu);

fs.writeFileSync('quotes.js', '// Generated by build-quotes.mjs from onepiece.fandom.com and marvelcinematicuniverse.fandom.com (CC BY-SA)\n' +
  `const QUOTES = ${JSON.stringify({ op, mcu }, null, 0).replace(/","/g, '",\n"')};\nif (typeof module !== 'undefined') module.exports = QUOTES;\n`);
stampVersions();
for (const [game, chars, q] of [['One Piece', OP, op], ['MCU', MCU, mcu]])
  console.log(`${game}: ${Object.keys(q).length} quotes, ${chars.filter(c => c.known && q[c.name]).length} of ${chars.filter(c => c.known).length} well-known`);
