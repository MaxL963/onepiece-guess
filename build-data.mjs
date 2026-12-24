// Rebuilds data.js from the One Piece Wiki. Run: node build-data.mjs [cache.json]
// The optional cache file stores the wiki download so reruns skip it.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';

const API = 'https://onepiece.fandom.com/api.php';
const DAILY_POOL = 250; // characters in the most chapters, used for daily and "well-known"

async function api(params) {
  const url = API + '?' + new URLSearchParams({ format: 'json', formatversion: 2, ...params });
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
      const j = r.ok && await r.json();
      if (j && !j.error) return j;
    } catch {}
    await new Promise(r => setTimeout(r, 1500 * (i + 1)));
  }
  throw Error('Wiki request failed: ' + url);
}
async function apiAll(params, each) {
  let next = {};
  do { const j = await api({ ...params, ...next }); each(j); next = j.continue; } while (next);
}
async function pooled(items, fn, size = 5) {
  const queue = [...items];
  await Promise.all(Array.from({ length: size }, async () => { while (queue.length) await fn(queue.shift()); }));
}

async function download() {
  const pages = {};
  await apiAll({ action: 'query', list: 'embeddedin', eititle: 'Template:Char Box', einamespace: 0, eilimit: 500 },
    j => j.query.embeddedin.forEach(x => pages[x.pageid] = { title: x.title, cats: [] }));
  const ids = Object.keys(pages), batches = [];
  for (let i = 0; i < ids.length; i += 50) batches.push(ids.slice(i, i + 50));
  await pooled(batches, b => apiAll(
    { action: 'query', pageids: b.join('|'), prop: 'categories|pageprops', cllimit: 500 },
    j => j.query.pages.forEach(p => {
      if (p.pageprops) pages[p.pageid].pp = p.pageprops;
      (p.categories || []).forEach(c => pages[p.pageid].cats.push(c.title.slice(9)));
    })));
  const s = await api({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', titles: 'Story Arcs' });
  return { pages: Object.values(pages), arcs: s.query.pages[0].revisions[0].slots.main.content };
}

// Wiki links used on each manga chapter page, to count how often characters appear.
async function downloadChapters() {
  const batches = [], out = [];
  for (let i = 1; i <= 1400; i += 50) batches.push(Array.from({ length: 50 }, (_, k) => `Chapter ${i + k}`));
  await pooled(batches, b => apiAll({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', titles: b.join('|') },
    j => j.query.pages.forEach(p => {
      const t = p.revisions?.[0].slots.main.content;
      if (t) out.push([...new Set([...t.matchAll(/\[\[([^\]|#]+)/g)].map(m => m[1].replace(/_/g, ' ').trim()))]);
    })));
  return out;
}

const cacheFile = process.argv[2];
const raw = cacheFile && fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, 'utf8')) : await download();
raw.chapters ??= await downloadChapters();
if (cacheFile) fs.writeFileSync(cacheFile, JSON.stringify(raw));

// ---------- parsing ----------
const text = html => html
  .replace(/<(sup|small)\b[\s\S]*?<\/\1>/g, '').replace(/<br\s*\/?>|<\/p>/g, ' ; ').replace(/<[^>]+>/g, '')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n)).replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ').trim();

function infobox(page) {
  // The wiki sometimes emits invalid JSON escapes such as "Party\Pirates".
  const json = page.pp.infoboxes.replace(/\\(u[0-9a-fA-F]{4}|["\\/bfnrt])|\\/g, (m, ok) => ok ? m : '\\\\');
  const f = {};
  const walk = n => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (!n?.type) return;
    if (n.type === 'image') f.img ??= [].concat(n.data)[0]?.url;
    else if (n.type === 'data' && n.data.source) f[n.data.source] ??= text(String(n.data.value));
    else if (Array.isArray(n.data?.value)) walk(n.data.value);
  };
  JSON.parse(json).forEach(b => walk(b.data));
  return f;
}

// Split on ; and , but not inside parentheses.
function split(s = '') {
  const out = ['']; let depth = 0;
  for (const c of s) {
    if (c === '(') depth++; else if (c === ')') depth = Math.max(0, depth - 1);
    if (!depth && (c === ';' || c === ',')) out.push(''); else out[out.length - 1] += c;
  }
  return out.map(x => x.trim()).filter(Boolean);
}

const arcs = [...raw.arcs.matchAll(/^====\[\[(.+?) Arc\]\]====[\s\S]*?Arc Chapters\|Chapters\]\]:.*?\((\d+)-/gm)]
  .map(m => ({ name: m[1], start: +m[2] })).sort((a, b) => a.start - b.start);
const arcOf = ch => arcs.findLastIndex(a => a.start <= ch);

// Titles and alliances are not crews; using them would make strangers "match".
const NOT_CREWS = /^(Four Emperors|Seven Warlords of the Sea|Clan of D\.|Straw Hat Grand Fleet|Ninja-Pirate-Mink-Samurai Alliance|Worst Generation|Criminal brand|(his|her|their) own )/i;
const people = new Set(raw.pages.map(p => p.title)); // a person is not a crew
function affiliations(s, self) {
  const list = split(s).map(x => ({
    former: /\(.*(former|defected|resigned|disbanded|revoked|temporary|espionage)/i.test(x),
    name: x.replace(/\s*\(.*$/, '').replace(/ \d+\w\w Division$/, '').replace(/^Marines? .*(Branch|Corps|Headquarters).*$/, 'Marines')
      .replace(/^Charlotte Family$/, 'Big Mom Pirates').replace(/^Subordinate of/, 'Subordinates of').trim(),
  })).filter(x => x.name && !NOT_CREWS.test(x.name) && x.name !== self && !people.has(x.name));
  list.sort((a, b) => a.former - b.former);
  return [...new Set(list.map(x => x.name))];
}

function height(s = '') {
  const opts = s.split(';').map(x => ({ x, m: x.match(/([\d,.]+)\s*(cm|m)\b/) })).filter(o => o.m);
  const best = opts.find(o => /current|after|post/i.test(o.x)) || opts.find(o => !/flashback|child/i.test(o.x)) || opts[0];
  return best ? Math.round(parseFloat(best.m[1].replace(/,/g, '')) * (best.m[2] === 'm' ? 100 : 1)) : null;
}

const TYPE = /((Mythical|Ancient) )?Zoan|Paramecia|Logia/;
function fruits(f, cats) {
  const listed = [f.dftype, f.dftype2].filter(Boolean).flatMap(split).map(t => t.match(TYPE)?.[0] || 'Unknown');
  if (listed.length) return [...new Set(listed)];
  // Some infoboxes omit the fruit (Five Elders, Urouge) and only the page categories mention it.
  const tags = cats.filter(c => /Devil Fruit Users$/.test(c) && !/^Non-Canon/.test(c));
  const types = [...new Set(tags.map(c => c.match(TYPE)?.[0]).filter(Boolean))];
  const exact = types.filter(t => t !== 'Zoan' || !types.some(x => / Zoan$/.test(x)));
  return exact.length ? exact : tags.length ? ['Unknown'] : [];
}

const FIXES = { // wiki infobox lists the pre-reveal type first
  'Monkey D. Luffy': { fruit: ['Mythical Zoan'] },
};
const NICKNAMES = { // searchable names the wiki infobox lacks
  Bentham: ['Mr. 2 Bon Clay'], Usopp: ['God Usopp'], Hatchan: ['Octopus Hachi'], 'Kurozumi Tama': ['O-Tama'], Franky: ['Cutty Flam'], Camie: ['Keimi'], Aramaki: ['Greenbull'],
};
const HAKI = { Armament: 'Armament Haki Users', Observation: 'Observation Haki Users', Conqueror: 'Supreme King Haki Users' };

// ---------- fame: number of manga chapters the character appears in ----------
const seen = {};
raw.chapters.forEach(links => links.forEach(t => seen[t] = (seen[t] || 0) + 1));
const fame = page => seen[page] || 0;

const chars = [];
for (const p of raw.pages) {
  const sub = p.title.includes('/');
  if (!p.pp?.infoboxes || (sub && !/^Vegapunk\/[^/]+$/.test(p.title))) continue;
  if (p.cats.some(c => /^Non-Canon (Male|Female) Characters/.test(c))) continue;
  const f = infobox(p);
  // Garp, Camie and others debuted on a chapter cover. Movie characters list their film first or are tagged non-canon.
  const first = f.first || '';
  const debut = first.match(/Chapter ([1-9]\d*)(?!\d)(?! \(cover)/) || first.match(/^Chapter ([1-9]\d*)(?!\d)/);
  if (!debut || !f.img) continue;
  const name = p.title.replace(/^Vegapunk\//, '').replace(/ \(.*\)$/, '');
  const bounty = f.bounty === undefined ? 0 : +(f.bounty.match(/\d[\d,]*/)?.[0].replace(/,/g, '')) || null;
  const haki = Object.keys(HAKI).filter(k => p.cats.includes(HAKI[k]));
  const c = {
    name,
    aka: [...new Set([...(NICKNAMES[name] || []), ...split(f.ename), ...split(f.epithet), ...split(f.alias)]
      .map(x => x.replace(/^\w+: /, '').replace(/\s*[(（].*$/, '').replace(/["“”]/g, '').trim()).filter(x => x && x !== name && x.length < 40))],
    img: f.img.replace(/\/revision\/latest.*/, '/revision/latest/scale-to-width-down/160'),
    gender: p.cats.includes('Female Characters') ? 'Female' : p.cats.includes('Male Characters') ? 'Male' : 'Other / unknown',
    crew: affiliations(f.affiliation, name),
    fruit: fruits(f, p.cats),
    haki: haki.length || !p.cats.includes('Haki Users') ? haki : ['Unknown'], // has Haki, type not shown yet
    bounty,
    height: height(f.height),
    origin: [f.origin?.replace(/\s*[(;].*$/, '') || 'Unknown', f.origin?.match(/\(([^)]+)\)/)?.[1] || ''],
    arc: arcOf(+debut[1]),
    ...FIXES[name],
  };
  if (c.origin[0] === 'Sky Island') c.origin[0] = 'Sky Islands';
  if (c.origin[0] === 'Wano Country') c.origin = ['Grand Line', 'Wano Country'];
  // "mid" characters have solid clues. Others need enough appearances to be guessable at all.
  if (c.height || c.bounty || c.haki.length) c.mid = 1;
  else {
    const clues = [c.crew.length, c.origin[0] !== 'Unknown', c.fruit.length, !c.gender.startsWith('Other')].filter(Boolean).length;
    if (!(fame(p.title) >= 10 || fame(p.title) >= 3 && clues >= 2)) continue;
  }
  c.page = p.title;
  chars.push(c);
}

// Same display name twice would make guesses ambiguous.
const count = {}; chars.forEach(c => count[c.name] = (count[c.name] || 0) + 1);
chars.forEach(c => { if (count[c.name] > 1) c.name = c.page.replace('Vegapunk/', ''); });


chars.sort((a, b) => fame(b.page) - fame(a.page) || (a.name < b.name ? -1 : 1));
let left = DAILY_POOL;
for (const c of chars) {
  if (left && c.height && c.crew.length) { c.known = 1; left--; }
  delete c.page;
}
// Changing the roster reshuffles the daily, so lock the days being played right now (any time zone) to their old answer.
const PINS = {};
if (fs.existsSync('data.js')) {
  const require = createRequire(import.meta.url), old = require('./data.js'), { dailyCharacter, dayNumber } = require('./game.js');
  for (let d = dayNumber() - 1; d <= dayNumber() + 1; d++) PINS[d] = dailyCharacter(old.CHARS, d, old.PINS).name;
}
fs.writeFileSync('data.js', '// Generated by build-data.mjs from onepiece.fandom.com (CC BY-SA)\n' +
  `const ARCS = ${JSON.stringify(arcs.map(a => a.name))};\nconst CHARS = [\n${chars.map(c => JSON.stringify(c)).join(',\n')}\n];\n` +
  `const PINS = ${JSON.stringify(PINS)};\nif (typeof module !== 'undefined') module.exports = { ARCS, CHARS, PINS };\n`);
// Version the file links so browsers never mix a new page with old cached files.
const version = f => createHash('sha256').update(fs.readFileSync(f, 'utf8').replace(/\r/g, '')).digest('hex').slice(0, 8);
fs.writeFileSync('index.html', fs.readFileSync('index.html', 'utf8').replace(/((?:data|game|app)\.js|style\.css)\?v=\w+/g, (_, f) => `${f}?v=${version(f)}`));
console.log(`${chars.length} characters, ${chars.filter(c => c.known).length} well-known, ${chars.filter(c => c.mid).length} with solid clues, ${arcs.length} arcs`);
