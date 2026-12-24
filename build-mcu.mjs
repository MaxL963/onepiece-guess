// Rebuilds mcu.js from the Marvel Cinematic Universe Wiki. Run: node build-mcu.mjs [cache.json]
import fs from 'node:fs';
import { wiki, infobox, text, lockDaily, stampVersions } from './wiki.mjs';

const { apiAll, pooled } = wiki('https://marvelcinematicuniverse.fandom.com/api.php');
const DAILY_POOL = 150, MID_POOL = 350;

// Release order. [name shown, wiki category without " Characters"; same as name if omitted]
// Left out on purpose: Avengers: Doomsday (December 18, 2026; add it once spoilers are fine), and the
// alternate-universe Marvel Zombies and Your Friendly Neighborhood Spider-Man.
const TITLES = [
  ['Iron Man', 'Iron Man (film)'], ['The Incredible Hulk'], ['Iron Man 2'], ['Thor', 'Thor (film)'], ['The First Avenger', 'Captain America: The First Avenger'],
  ['The Avengers'], ['Iron Man 3'], ['Agents of S.H.I.E.L.D.'], ['The Dark World', 'Thor: The Dark World'], ['The Winter Soldier', 'Captain America: The Winter Soldier'],
  ['Guardians Vol.\u00a01', 'Guardians of the Galaxy (film)'], ['Agent Carter', 'Agent Carter (TV series)'], ['Daredevil', 'Daredevil (TV series)'], ['Age of Ultron', 'Avengers: Age of Ultron'],
  ['Ant-Man', 'Ant-Man (film)'], ['Jessica Jones', 'Jessica Jones (TV series)'], ['Civil War', 'Captain America: Civil War'], ['Luke Cage', 'Luke Cage (TV series)'],
  ['Doctor Strange', 'Doctor Strange (film)'], ['Iron Fist', 'Iron Fist (TV series)'], ['Guardians Vol.\u00a02', 'Guardians of the Galaxy Vol. 2'], ['Homecoming', 'Spider-Man: Homecoming'],
  ['The Defenders'], ['Inhumans', 'Inhumans (TV series)'], ['Ragnarok', 'Thor: Ragnarok'], ['The Punisher'], ['Black Panther', 'Black Panther (film)'], ['Infinity War', 'Avengers: Infinity War'],
  ['Ant-Man and the Wasp'], ['Captain Marvel', 'Captain Marvel (film)'], ['Endgame', 'Avengers: Endgame'], ['Far From Home', 'Spider-Man: Far From Home'], ['WandaVision'],
  ['Falcon and Winter Soldier', 'The Falcon and The Winter Soldier'], ['Loki', 'Loki (TV series)'], ['Black Widow', 'Black Widow (film)'], ['What If...?'],
  ['Shang-Chi', 'Shang-Chi and the Legend of the Ten Rings'], ['Eternals', 'Eternals (film)'], ['Hawkeye', 'Hawkeye (TV series)'], ['No Way Home', 'Spider-Man: No Way Home'],
  ['Moon Knight', 'Moon Knight (TV series)'], ['Multiverse of Madness', 'Doctor Strange in the Multiverse of Madness'], ['Ms. Marvel', 'Ms. Marvel (TV series)'], ['Love and Thunder', 'Thor: Love and Thunder'],
  ['I Am Groot'], ['She-Hulk', 'She-Hulk: Attorney at Law'], ['Werewolf by Night', 'Werewolf by Night (TV special)'], ['Wakanda Forever', 'Black Panther: Wakanda Forever'],
  ['Holiday Special', 'The Guardians of the Galaxy Holiday Special'], ['Quantumania', 'Ant-Man and the Wasp: Quantumania'], ['Guardians Vol.\u00a03', 'Guardians of the Galaxy Vol. 3'],
  ['Secret Invasion', 'Secret Invasion (TV series)'], ['The Marvels'], ['Echo', 'Echo (TV series)'], ['Deadpool & Wolverine'], ['Agatha All Along'], ['Brave New World', 'Captain America: Brave New World'],
  ['Born Again', 'Daredevil: Born Again'], ['Thunderbolts*'], ['Ironheart', 'Ironheart (TV series)'], ['First Steps', 'The Fantastic Four: First Steps'], ['Eyes of Wakanda'],
  ['Wonder Man', 'Wonder Man (TV series)'], ['One Last Kill', 'The Punisher: One Last Kill'], ['Brand New Day', 'Spider-Man: Brand New Day'], ['VisionQuest'],
].map(([name, cat = name]) => ({ name, cat: cat + ' Characters' }));
// These older shows only add to someone's title count; being in one is not enough to join the roster.
const SIDE = new Set(['Agents of S.H.I.E.L.D.', 'Agent Carter', 'Daredevil', 'Jessica Jones', 'Luke Cage', 'Iron Fist', 'The Defenders', 'Inhumans', 'The Punisher']);

// The wiki titles pages by a hero's newest codename, which several people have shared.
const NAMES = {
  Nomad: 'Steve Rogers', 'Captain America': 'Sam Wilson', Falcon: 'Joaquin Torres', 'Black Panther': 'Shuri', 'Black Widow': 'Yelena Belova', 'God Loki': 'Loki (TVA)', 'Power Broker': 'Sharon Carter',
};
const NICKNAMES = {
  'Steve Rogers': ['Captain America'], 'Sam Wilson': ['Captain America', 'Falcon'], 'Joaquin Torres': ['Falcon'], Shuri: ['Black Panther'], "T'Challa": ['Black Panther'],
  'Yelena Belova': ['Black Widow'], 'Natasha Romanoff': ['Black Widow'], 'Winter Soldier': ['Bucky Barnes'], 'Watcher Informant': ['Stan Lee'], 'Sharon Carter': ['Agent 13'],
};
// Best-known teams first, so the tile shows the one people would name. A former membership slips one place.
const TEAMS = ['Guardians of the Galaxy', 'Avengers', 'X-Men', 'Fantastic Four', 'Eternals', 'New Avengers', 'Masters of the Mystic Arts', 'Black Order', 'Time Variance Authority',
  'Hydra', 'S.H.I.E.L.D.', 'Ten Rings', 'Asgardian Royal Family', 'Starforce', 'Ravagers', 'Revengers', 'Dora Milaje', 'Einherjar', 'S.W.O.R.D.', 'Red Room'];
const FIRST_TEAM = { 'Peggy Carter': 'Strategic Scientific Reserve', Thor: 'Avengers', Crossbones: 'Hydra' }; // undercover jobs and short stays would win otherwise

async function download() {
  const pages = {};
  await pooled(TITLES.filter(t => !SIDE.has(t.name)), t => apiAll(
    { action: 'query', list: 'categorymembers', cmtitle: 'Category:' + t.cat, cmlimit: 500, cmnamespace: 0 },
    j => j.query.categorymembers.forEach(m => { if (!m.title.includes('/')) pages[m.pageid] = { title: m.title, cats: [] }; }))); // "/" pages are variants
  const ids = Object.keys(pages), batches = [];
  for (let i = 0; i < ids.length; i += 50) batches.push(ids.slice(i, i + 50));
  await pooled(batches, b => apiAll({ action: 'query', pageids: b.join('|'), prop: 'categories|pageprops|info', cllimit: 500 },
    j => j.query.pages.forEach(p => {
      if (p.pageprops) pages[p.pageid].pp = { infoboxes: p.pageprops.infoboxes };
      if (p.length) pages[p.pageid].length = p.length;
      (p.categories || []).forEach(c => pages[p.pageid].cats.push(c.title.slice(9)));
    })));
  return Object.values(pages);
}
const cacheFile = process.argv[2];
const raw = cacheFile && fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, 'utf8')) : await download();
if (cacheFile) fs.writeFileSync(cacheFile, JSON.stringify(raw));

// Keep "(formerly)" notes, which the wiki prints in <small>, and turn list items and headings into separate entries.
const clean = h => text(h.replace(/<small>\(formerly\)<\/small>/g, '(formerly)').replace(/<!--[\s\S]*?-->/g, '').replace(/<\/?(li|ul|div)\b[^>]*>|<u><b>|<\/b><\/u>/g, '<br>'));
const parts = (s = '') => s.split(';').map(x => x.replace(/^[\s*]+/, '').trim()).filter(Boolean); // names contain commas
const items = s => parts(s).map(x => ({ former: /\(formerly\)/.test(x), name: x.replace(/\s*\(.*$/, '').trim() })).filter(x => x.name);
const currentFirst = list => [...new Set([...list].sort((a, b) => a.former - b.former).map(x => x.name))];

// Outside the known teams, prefer the group most characters share: it says more than a one-person job.
const shared = {};
const SHORT = { 'Massachusetts Institute of Technology': 'MIT', 'Midtown School of Science and Technology': 'Midtown School', 'New York City Police Department': 'NYPD', 'United States Department of Damage Control': 'Damage Control', 'Coles Academic High School': 'Coles Academic', 'Strategic Operations Command Center': 'Strategic Operations', 'California Department of Corrections and Rehabilitation': 'California Corrections' };
const short = t => SHORT[t] || t.replace(/^United States /, 'US ').replace(/^New York City /, 'NYC ');
function teams(f, cats, name) {
  const list = items(f.affiliation);
  for (const t of TEAMS) if (!list.some(x => x.name === t) && cats.includes(t + ' Members')) list.push({ name: t, former: true });
  if (cats.includes('Eternals') && !list.some(x => x.name === 'Titan Royal Family')) list.push({ name: 'Eternals' });
  const rank = x => x.name === FIRST_TEAM[name] ? -1 : TEAMS.includes(x.name) ? TEAMS.indexOf(x.name) + (x.former ? 1.5 : 0) : 99 - (shared[x.name] || 0) / 1000;
  return [...new Set(list.sort((a, b) => rank(a) - rank(b)).map(x => short(x.name)))];
}
const BRITISH = /^(English|Scottish|Welsh)$/;
const HEADINGS = /^(Codenames?|Nicknames?|Derivatives?|In-Universe Media|Undercover Aliases|Organizational Names?|Legal Names?|Online Aliases)$/i;

for (const p of raw) if (p.pp?.infoboxes) for (const t of new Set(items(infobox(p, clean).affiliation).map(x => x.name))) shared[t] = (shared[t] || 0) + 1;

const chars = [];
for (const p of raw) {
  if (!p.pp?.infoboxes) continue;
  const f = infobox(p, clean), seen = TITLES.flatMap((t, i) => p.cats.includes(t.cat) ? [i] : []);
  if (!f.img || !seen.length) continue;
  const name = NAMES[p.title] || p.title;
  const species = currentFirst(items((f.species || '').replace(/\//g, ';')).map(x => ({ ...x, name: x.name.replace(/^Flora colossus$/, 'Flora Colossus') })));
  const from = [...new Set(currentFirst(items(f.citizenship)).map(x => BRITISH.test(x) ? 'British' : x))];
  const hair = p.cats.filter(c => / Hair$/.test(c)).map(c => c === 'No Hair' ? 'None' : c === 'Bald Hair' ? 'Bald' : c.replace(' Hair', ''));
  const c = {
    name,
    aka: [...new Set([...(NICKNAMES[name] || []), ...(name === p.title ? [] : [p.title]), ...parts(f['real name']), ...parts(f.alias)]
      .map(x => x.replace(/\s*\(.*$/, '').replace(/["“”]/g, '').trim()).filter(x => x && x !== name && x.length < 40 && !HEADINGS.test(x)))],
    img: f.img.replace(/\/revision\/latest.*/, '/revision/latest/scale-to-width-down/160'),
    gender: ['Male', 'Female', 'Fluid'].find(g => f.gender?.startsWith(g)) || 'Other / unknown',
    species: species.length ? species : ['Unknown'],
    crew: teams(f, p.cats, name),
    hair: hair.length ? hair : ['Unknown'],
    from: from.length ? from : ['Unknown'],
    titles: seen.length, arc: seen[0], last: seen.at(-1),
  };
  const solid = [c.species[0] !== 'Unknown', c.crew.length, c.hair[0] !== 'Unknown', c.from[0] !== 'Unknown', c.gender[0] !== 'O'].filter(Boolean).length;
  const enough = solid >= 4 ? p.length >= 3000 || seen.length > 1 : solid === 3 && p.length >= 4500;
  if (!enough || /^(Unnamed|Unidentified)/.test(name)) continue;
  chars.push({ c, fame: p.length * Math.sqrt(seen.length) * (SIDE.has(TITLES[seen[0]].name) ? .3 : 1), // film fans know the older shows' casts less
    nameless: p.cats.includes('Characters with Conjectural Names') });
}
chars.sort((a, b) => b.fame - a.fame);
let known = 0, mid = 0;
for (const { c, nameless } of chars) {
  if (mid < MID_POOL && !nameless) { c.mid = 1; mid++; if (known < DAILY_POOL) { c.known = 1; known++; } }
}
const CHARS = chars.map(x => x.c);
fs.writeFileSync('mcu.js', '// Generated by build-mcu.mjs from marvelcinematicuniverse.fandom.com (CC BY-SA)\n' +
  `const MCU = {\nTITLES: ${JSON.stringify(TITLES.map(t => t.name))},\nCHARS: [\n${CHARS.map(c => JSON.stringify(c)).join(',\n')}\n],\n` +
  `PINS: ${JSON.stringify(lockDaily('mcu.js'))},\n};\nif (typeof module !== 'undefined') module.exports = MCU;\n`);
stampVersions();
console.log(`${CHARS.length} characters, ${known} well-known, ${mid} deep cuts, ${TITLES.length} titles`);
