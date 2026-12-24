// Rebuilds mcu.js from the Marvel Cinematic Universe Wiki. Run: node build-mcu.mjs [cache.json]
import fs from 'node:fs';
import { wiki, infobox, text, lockDaily, stampVersions } from './wiki.mjs';
import { FAMOUS } from './famous.mjs';

const { apiAll, pooled } = wiki('https://marvelcinematicuniverse.fandom.com/api.php');
const MID_POOL = 600;

// Release order. [name shown, wiki category without " Characters"; same as name if omitted]
// Left out on purpose: Avengers: Doomsday (December 18, 2026; add it once spoilers are fine), and the
// alternate-universe Marvel Zombies and Your Friendly Neighborhood Spider-Man.
const TITLES = [
  ['Iron Man', 'Iron Man (film)'], ['The Incredible Hulk'], ['Iron Man 2'], ['Thor', 'Thor (film)'], ['The First Avenger', 'Captain America: The First Avenger'],
  ['The Avengers'], ['Iron Man 3'], ['Agents of S.H.I.E.L.D.'], ['The Dark World', 'Thor: The Dark World'], ['The Winter Soldier', 'Captain America: The Winter Soldier'],
  ['Guardians Vol.\u00a01', 'Guardians of the Galaxy (film)'], ['Agent Carter', 'Agent Carter (TV series)'], ['Daredevil', 'Daredevil (TV series)'], ['Age of Ultron', 'Avengers: Age of Ultron'],
  ['Ant-Man', 'Ant-Man (film)'], ['Jessica Jones', 'Jessica Jones (TV series)'], ['Civil War', 'Captain America: Civil War'], ['Luke Cage', 'Luke Cage (TV series)'],
  ['Doctor Strange', 'Doctor Strange (film)'], ['Iron Fist', 'Iron Fist (TV series)'], ['Guardians Vol.\u00a02', 'Guardians of the Galaxy Vol. 2'], ['Homecoming', 'Spider-Man: Homecoming'],
  ['The Defenders'], ['Inhumans', 'Inhumans (TV series)'], ['Ragnarok', 'Thor: Ragnarok'], ['The Punisher'], ['Runaways', 'Runaways (TV series)'], ['Black Panther', 'Black Panther (film)'], ['Infinity War', 'Avengers: Infinity War'],
  ['Cloak & Dagger', 'Cloak & Dagger (TV series)'], ['Ant-Man and the Wasp'], ['Captain Marvel', 'Captain Marvel (film)'], ['Endgame', 'Avengers: Endgame'], ['Far From Home', 'Spider-Man: Far From Home'], ['Helstrom', 'Helstrom (TV series)'], ['WandaVision'],
  ['Falcon and Winter Soldier', 'The Falcon and The Winter Soldier'], ['Loki', 'Loki (TV series)'], ['Black Widow', 'Black Widow (film)'], ['What If...?'],
  ['Shang-Chi', 'Shang-Chi and the Legend of the Ten Rings'], ['Eternals', 'Eternals (film)'], ['Hawkeye', 'Hawkeye (TV series)'], ['No Way Home', 'Spider-Man: No Way Home'],
  ['Moon Knight', 'Moon Knight (TV series)'], ['Multiverse of Madness', 'Doctor Strange in the Multiverse of Madness'], ['Ms. Marvel', 'Ms. Marvel (TV series)'], ['Love and Thunder', 'Thor: Love and Thunder'],
  ['I Am Groot'], ['She-Hulk', 'She-Hulk: Attorney at Law'], ['Werewolf by Night', 'Werewolf by Night (TV special)'], ['Wakanda Forever', 'Black Panther: Wakanda Forever'],
  ['Holiday Special', 'The Guardians of the Galaxy Holiday Special'], ['Quantumania', 'Ant-Man and the Wasp: Quantumania'], ['Guardians Vol.\u00a03', 'Guardians of the Galaxy Vol. 3'],
  ['Secret Invasion', 'Secret Invasion (TV series)'], ['The Marvels'], ['Echo', 'Echo (TV series)'], ['Deadpool & Wolverine'], ['Agatha All Along'], ['Brave New World', 'Captain America: Brave New World'],
  ['Born Again', 'Daredevil: Born Again'], ['Thunderbolts*'], ['Ironheart', 'Ironheart (TV series)'], ['First Steps', 'The Fantastic Four: First Steps'], ['Eyes of Wakanda'],
  ['Wonder Man', 'Wonder Man (TV series)'], ['One Last Kill', 'The Punisher: One Last Kill'], ['Brand New Day', 'Spider-Man: Brand New Day'], ['VisionQuest'],
].map(([name, cat = name]) => ({ name, cat: cat + ' Characters' }));
// Film fans know these shows' casts less, so they count for less when picking the deep cuts.
const SIDE = new Set(['Agents of S.H.I.E.L.D.', 'Agent Carter', 'Daredevil', 'Jessica Jones', 'Luke Cage', 'Iron Fist', 'The Defenders', 'Inhumans', 'The Punisher', 'Runaways', 'Cloak & Dagger', 'Helstrom']);

// The wiki titles pages by a hero's newest codename, which several people have shared.
const NAMES = {
  Nomad: 'Steve Rogers', 'Captain America': 'Sam Wilson', Falcon: 'Joaquin Torres', 'Black Panther': 'Shuri', 'Black Widow': 'Yelena Belova', 'God Loki': 'Loki (TVA)', 'Power Broker': 'Sharon Carter',
};
const NICKNAMES = {
  Hulk: ['Bruce Banner'],
  'Steve Rogers': ['Captain America'], 'Sam Wilson': ['Captain America', 'Falcon'], 'Joaquin Torres': ['Falcon'], Shuri: ['Black Panther'], "T'Challa": ['Black Panther'],
  'Yelena Belova': ['Black Widow'], 'Natasha Romanoff': ['Black Widow'], 'Winter Soldier': ['Bucky Barnes'], 'Watcher Informant': ['Stan Lee'], 'Sharon Carter': ['Agent 13'],
};
// Best-known teams first, so the tile shows the one people would name. A former membership slips one place.
const TEAMS = ['Guardians of the Galaxy', 'Avengers', 'X-Men', 'Fantastic Four', 'Eternals', 'New Avengers', 'Defenders', 'Masters of the Mystic Arts', 'Black Order', 'Time Variance Authority',
  'Hydra', 'S.H.I.E.L.D.', 'Ten Rings', 'Asgardian Royal Family', 'Starforce', 'Ravagers', 'Revengers', 'Dora Milaje', 'Einherjar', 'S.W.O.R.D.', 'Red Room'];
const FIRST_TEAM = {
  Quake: 'S.H.I.E.L.D.', 'Jemma Simmons': 'S.H.I.E.L.D.', 'Leo Fitz': 'S.H.I.E.L.D.', 'Lance Hunter': 'S.H.I.E.L.D.', 'Bobbi Morse': 'S.H.I.E.L.D.', Daredevil: 'Defenders', 'Luke Cage': 'Defenders', 'Jessica Jones': 'Defenders', 'Iron Fist': 'Defenders',
  'Ms. Marvel': 'Marvels', 'She-Hulk': 'Goodman, Lieber, Kurtzberg & Holliway', 'Peggy Carter': 'Strategic Scientific Reserve', Thor: 'Avengers', Crossbones: 'Hydra' }; // undercover jobs and short stays would win otherwise

// Sections of the page text that hold clues the infobox lacks.
function sections(w) {
  const part = re => { // text under the first heading that matches, up to the next heading of the same or higher level
    const m = w.match(new RegExp('^(=+) *(?:\\[\\[)?(?:' + re + ')(?:\\]\\])? *=+ *$', 'm'));
    if (!m) return '';
    const rest = w.slice(m.index + m[0].length), end = rest.search(new RegExp('^={2,' + m[1].length + '}[^=]', 'm'));
    return end < 0 ? rest : rest.slice(0, end);
  };
  const plain = t => t.replace(/\[\[File:[^\n]*?\]\]\]\]|\[\[File:[^\]]*\]\]/g, '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/\{\{[^{}|]*\|(?:[^{}|]*\|)*([^{}|]*)\}\}/g, '$1');
  const entries = t => [...t.matchAll(/^[:*]*\* *'''(.+?)'''(.*)$/gm)].map(m => [plain(m[1]), plain(m[2]).slice(0, 160)]);
  const links = t => [...new Set([...t.matchAll(/^\*+[^\n]*?\[\[([^\]|#/]+)/gm)].map(m => m[1].trim()))];
  const home = w.match(/\{\{(?:AltUniverse|MarvelLegacy)\b(.*)/); // the wiki's own "this character is from another universe" banner
  return {
    powers: entries(part('Powers')).map(x => x[0]),
    weapons: entries(part('(?:Former )?Weapons')), gear: entries(part('Equipment')).map(x => x[0]), armors: /Iron Man Armors/.test(part('Equipment').slice(0, 400)),
    allies: links(part('Allies')), enemies: links(part('Enemies')),
    universe: !home ? 'Earth-616' : home[1].match(/\[\[(Earth-\w+)\]\]/)?.[1] || 'Other universe',
    nameless: /\|\s*name\s*=\s*\{\{Conjecture\||DISPLAYTITLE:\s*\{\{Conjecture\|/.test(w),
  };
}
// Worth asking about: has a picture and a name, and is in a listed title. "Name/Universe" pages are variants, kept only when they have a real story.
function candidate(p) {
  if (!p.pp?.infoboxes || /^(Unnamed|Unidentified|List of)|\/Residents/.test(p.title)) return false;
  return p.length >= (/\/(?!Earth-)/.test(p.title) ? 9000 : 1500) && TITLES.some(t => p.cats.includes(t.cat));
}
async function download() {
  const pages = {}, batches = (ids, n) => Array.from({ length: Math.ceil(ids.length / n) }, (_, i) => ids.slice(i * n, i * n + n));
  await apiAll({ action: 'query', list: 'categorymembers', cmtitle: 'Category:Characters', cmlimit: 500, cmnamespace: 0 },
    j => j.query.categorymembers.forEach(m => pages[m.pageid] = { title: m.title, cats: [] }));
  await pooled(batches(Object.keys(pages), 50), b => apiAll({ action: 'query', pageids: b.join('|'), prop: 'categories|pageprops|info', cllimit: 500 },
    j => j.query.pages.forEach(p => {
      if (p.pageprops) pages[p.pageid].pp = { infoboxes: p.pageprops.infoboxes };
      if (p.length) pages[p.pageid].length = p.length;
      (p.categories || []).forEach(c => pages[p.pageid].cats.push(c.title.slice(9)));
    })));
  const keep = Object.keys(pages).filter(id => candidate(pages[id]));
  await pooled(batches(keep, 25), b => apiAll({ action: 'query', pageids: b.join('|'), prop: 'revisions', rvprop: 'content', rvslots: 'main' },
    j => j.query.pages.forEach(p => { const w = p.revisions?.[0].slots.main.content; if (w) pages[p.pageid].wikitext = w; })));
  return keep.map(id => pages[id]);
}
const cacheFile = process.argv[2];
const raw = cacheFile && fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, 'utf8')) : await download();
if (cacheFile) fs.writeFileSync(cacheFile, JSON.stringify(raw));
for (const p of raw) p.text = sections(p.wikitext);
raw.sort((a, b) => a.title.includes('/') - b.title.includes('/') || b.length - a.length); // main versions get first pick of a name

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
// ---------- powers, weapons, universe, status, alignment ----------
// Rarest first: tiles show the first few, so the most telling one leads.
const POWERS = [
  ['Reality warping', /\breality|chaos magic|matter manip|molecular manip|transmut|omnipoten/i], ['Magic', /\bmagic|chaos magic|sorcer|witchcraft|spell|mystic|astral/i], ['Time powers', /\btime (manip|travel|loop|stop|slip)|chrono|precog|clairvoy|divinat|temporal/i], ['Size changing', /\bsize|shrink|\bgrow|giant form/i], ['Stretching', /elastic|stretch/i],
  ['Shapeshifting', /shape-?shift|metamorph|polymorph|mimicry/i], ['Wall-crawling', /wall-?crawl/i], ['Invisibility', /invisib|camoufl/i], ['Phasing', /intangib|phasing/i], ['Mind powers', /telepath|telekin|\bmind|psionic|\bmental|hypno|memory|empath/i],
  ['Elements', /weather|storm|lightning|thunder|electr|\bfire|pyro|flame|\bice\b|cryo|hydro|\bheat|freez|metal manip|\bwater|geokin|\bearth manip|\bplant|\bsand|shadow|darkness|magnet|gravi/i],
  ['Energy', /energy|plasma|photon|\blight\b|blast|radiation|cosmic|\bchi\b|sonic|force field|detonat/i], ['Teleport', /teleport|portal/i], ['Illusions', /illusion/i], ['Super senses', /senses|sonar|echoloc/i], ['Flight', /flight|levitat|gliding/i], ['Healing', /heal|regenerat|immortal|resurrect/i], ['Super intellect', /intellect|intelligence|cognit/i], ['Machine control', /computer|technopath/i], ['Super speed', /speed/i], ['Super agility', /agility|reflex|stamina/i], ['Long life', /longevity|long life/i], ['Super strength', /strength|durab/i],
];
const WEAPONS = [
  ['Ten Rings', /^ten rings/i], ['Power armor', /(iron man|hydra stomper) armor/i],
  ['Hammer', /hammer|mj[øo]lnir|\bmace\b/i], ['Bow or arrow', /\b(cross)?bow\b|arrow/i], ['Shield', /\bshield(?!\.)/i], ['Claws', /claw|talon/i], ['Webs', /web-?shooter|webbing/i], ['Whip or chain', /\bwhip|\bchain|rope dart|flail/i], ['Axe', /\bax(e|es)?\b|hatchet|stormbreaker/i],
  ['Spear or staff', /spear|halberd|truncheon|universal weapon|\bstick\b|\bstaff|trident|\blance|baton|billy club|\bcane\b|nunchaku|escrima|glaive|gungnir/i], ['Sword', /sword|\bblade|katana|\bsais?\b|machete|sab(re|er)/i], ['Gauntlets', /gauntlet|\bglove|bracelet|bracer|widow's bite/i],
  ['Energy weapon', /blaster|thunderbolt|cannon|energy|plasma|laser|repulsor|hadron/i], ['Explosives', /bomb|grenade|molotov|nitramene|explosi|missile|launcher|dynamite|\bC-?4\b/i], ['Club', /baseball bat|\bclub|crowbar|wrench/i], ['Taser', /taser/i], ['Knife', /knife|razor|ka-bar|knives|dagger|switchblade|kunai/i],
  ['Gun', /\bgun|shotgun|pistol|rifle|revolver|glock|sig[- ]sauer|beretta|firearm|\bcolt|smith & wesson|heckler|walther|carbine|sniper|\buzi|\bak-?\d|\bm\d+|handgun|\brpk|\biwi\b|tokyo marui|maxim 9|desert eagle|denix|musket|blunderbuss|i\.c\.e\.r|remington/i],
];
const kinds = (table, texts) => table.filter(([, re]) => texts.some(t => re.test(t))).map(x => x[0]);
// What someone is best known for, where the wiki's long lists would bury it.
const SIGNATURE = {
  'Iron Man': 'Power armor', 'Steve Rogers': 'Shield', 'Spider-Man': 'Webs', 'Amazing Spider-Man': 'Webs', Thor: 'Hammer|Axe', Hulk: '', 'Natasha Romanoff': 'Gun|Gauntlets', 'Winter Soldier': 'Gun|Knife', 'Sam Wilson': 'Wings|Shield', 'Joaquin Torres': 'Wings', Vulture: 'Wings',
  Kingpin: 'Spear or staff', 'Yelena Belova': 'Gun|Spear or staff', Ultron: '', Wong: 'Sword', 'Moon Knight': 'Knife|Spear or staff', Echo: 'Gun', 'Captain Marvel': '', Quicksilver: '',
  Hawkeye: 'Bow or arrow|Sword', 'Kate Bishop': 'Bow or arrow|Sword', Yondu: 'Bow or arrow', 'Kraglin Obfonteri': 'Bow or arrow', 'War Machine': 'Power armor|Gun', 'Rocket Raccoon': 'Gun|Explosives', Loki: 'Knife|Spear or staff', 'Loki (TVA)': 'Knife|Sword', 'Star-Lord': 'Energy weapon',
  Nebula: 'Sword|Energy weapon', Gamora: 'Sword', Thanos: 'Infinity Stones|Sword', 'Drax the Destroyer': 'Knife', "T'Challa": 'Claws', Shuri: 'Claws|Gauntlets', 'Erik Killmonger': 'Claws|Spear or staff', Punisher: 'Gun|Knife', Groot: '', 'Groot (Original)': '', 'Pepper Potts': 'Power armor', Vision: 'Infinity Stones',
  'Mighty Thor': 'Hammer', Odin: 'Spear or staff', Okoye: 'Spear or staff', Ayo: 'Spear or staff', "M'Baku": 'Spear or staff', Hela: 'Sword', 'Ronan the Accuser': 'Hammer', Daredevil: 'Spear or staff', Wolverine: 'Claws', Deadpool: 'Sword|Gun', 'Captain Carter': 'Shield|Sword', 'U.S. Agent': 'Shield|Gun', 'Red Guardian': 'Shield',
  Taskmaster: 'Shield|Sword', 'Shang-Chi': 'Ten Rings', 'Xu Wenwu': 'Ten Rings', 'Dar-Benn': 'Hammer', Whiplash: 'Whip or chain', 'Iron Monger': 'Power armor', Ironheart: 'Power armor', Valkyrie: 'Sword|Spear or staff', Heimdall: 'Sword', Volstagg: 'Axe', Hogun: 'Hammer', 'Doctor Octopus': 'Mechanical arms', 'Ulysses Klaue': 'Energy weapon', Mysterio: 'Drones', Namor: 'Spear or staff', 'Phil Coulson': 'Gun', 'Nick Fury': 'Gun',
};
const GIFTS = {
  Davos: 'Energy', 'Adam Warlock': 'Energy|Flight|Super strength', Electro: 'Elements|Energy', Lizard: 'Healing|Super strength', 'Arthur Harrow': 'Magic', "T'Chaka": 'Super strength', 'Calvin Zabo': 'Super strength', 'Gorr the God Butcher': 'Teleport|Super strength',
  Mysterio: '', 'Kraglin Obfonteri': '', 'Alphonso Mackenzie': '', 'Ulysses Klaue': '',
  Daredevil: 'Super senses', 'Human Torch': 'Elements|Flight', 'Invisible Woman': 'Invisibility|Energy', Namor: 'Flight|Super strength', 'Hank Pym': 'Size changing', Speed: 'Super speed', Quicksilver: 'Super speed', Vision: 'Phasing|Flight|Super strength',
  'Green Goblin': 'Super strength', 'Ms. Marvel': 'Energy|Size changing', 'Captain Marvel': 'Energy|Flight|Super strength',
};
function weapons(name, t) {
  if (name in SIGNATURE) return SIGNATURE[name].split('|').filter(Boolean);
  const first = ([item, about]) => kinds(WEAPONS, [item])[0] || kinds(WEAPONS, [about])[0];
  return [...new Set([t.armors && 'Power armor', ...t.weapons.map(first)].filter(Boolean))].slice(0, 2); // the wiki lists signature weapons first
}
const GIFTED = /^(Enhanced Individuals|Gods|Inhumans|Mutants|Super Soldier Serum Users)$/;
function powers(name, p) {
  if (name in GIFTS) return GIFTS[name].split('|').filter(Boolean);
  let list = kinds(POWERS, p.text.powers.filter(x => !/immunity|resist|psychic shield/i.test(x)));
  if (p.cats.some(c => /^(Sorcerers|Witches)$/.test(c)) && !list.includes('Magic')) list.unshift('Magic');
  if (!list.length && p.text.powers.some(x => !/physiology/i.test(x))) return ['Other power'];
  if (!list.length) return p.text.powers.length || p.cats.some(c => GIFTED.test(c)) ? ['Unknown'] : [];
  // Nearly everyone with powers is strong, fast and tough, so those only show when little else does.
  if (list.includes('Super strength')) list = list.filter(x => x !== 'Super speed');
  if (list.length > 1) list = list.filter(x => x !== 'Long life' && (x !== 'Super agility' || !/Super s(trength|peed)/.test(list.join())));
  const strong = list.includes('Super strength'), rare = list.filter(x => x !== 'Super strength');
  return [...rare.slice(0, strong ? 2 : 3), ...(strong ? ['Super strength'] : [])];
}
// Since Avengers: Doomsday the wiki marks almost everyone "Unknown"; that tag means they were alive before it.
// Deaths in Doomsday itself (reference "AD") are spoilers, so those count as alive too.
const status = (f, { cats, wikitext }) => cats.includes('Characters Killed by Doctor Doom') || /\|\s*DOD\s*=.*\{\{Ref\|AD\}\}/.test(wikitext) ? 'Alive' : /Deceased/.test(f.status) ? 'Deceased' : /Destroyed|Deleted|Inactive/.test(f.status) ? 'Destroyed'
  : /Alive|Custody|Active/.test(f.status) || cats.includes('Articles with unknown status due to Avengers: Doomsday') ? 'Alive' : 'Unknown';

// The wiki has no alignment field. The big names are set by hand; everyone else is judged by whom the page lists as allies and enemies.
const HEROES = 'May Parker|Edwin Jarvis|Ho Yinsen|Elsa Bloodstone|Dane Whitman|Black Bolt|Medusa|Karnak|Krugarr|Stakar Ogord|Mainframe|Martinex|Zuri|Red Dagger|Ying Li|Ying Nan|Hydra Stomper|Eitri|Bill Foster|Darcy Lewis|Helen Cho|Micro|Ben Urich|Odin|Dinah Madani|Ramonda|Bobbi Morse|Battlestar|Enoch|Jean Grey|Soren|X-23|White Tiger|Mar-Vell|Simon Williams|Professor X|Captain Carter|Human Torch|Blade|Beast|Iron Man|Steve Rogers|Spider-Man|Thor|Phil Coulson|Hulk|Nick Fury|Natasha Romanoff|Sam Wilson|Hawkeye|Scarlet Witch|War Machine|Doctor Strange|Rocket Raccoon|Star-Lord|Peggy Carter|T\'Challa|Groot|Iron Fist|Wong|Pepper Potts|Vision|Mantis|Maria Hill|Wasp|Wiccan|Mobius M. Mobius|Ned Leeds|Mighty Thor|Shuri|Happy Hogan|Ms. Marvel|Heimdall|Michelle Jones|Karen Page|Monica Rambeau|Talos|Okoye|Sif|Foggy Nelson|Kraglin Obfonteri|Janet van Dyne|Hank Pym|Erik Selvig|Volstagg|Fandral|Hogun|Claire Temple|Korg|Speed|Ayo|Shang-Chi|M\'Baku|J.A.R.V.I.S.|Jimmy Woo|Mister Fantastic|Invisible Woman|Human Torch|Thing|Nakia|Ancient One|Joaquin Torres|Ironheart|Sersi|Thena|Ikaris|Kingo|Makkari|Phastos|Gilgamesh|Ajak|Druig|Drax the Destroyer|Gamora|Captain Marvel|Ant-Man|Valkyrie|Kate Bishop|America Chavez|Cassie Lang|Daredevil|Luke Cage|Jessica Jones|She-Hulk|Uatu|Kahhori|Howard Stark|Luis|Amazing Spider-Man|Friendly Neighborhood Spider-Man|Wolverine|Groot (Original)|Maria Rambeau|Bruno Carrelli|F.R.I.D.A.Y.|Goose|Cosmo the Spacedog|Yusuf Khan|Muneeba Khan|Scarlet Scarab|Colleen Wing|Misty Knight|Quake|Melinda May|Leo Fitz|Jemma Simmons|Alphonso Mackenzie|Yo-Yo Rodriguez|Sharon Davis|Frigga|Laura Barton|B-15|Ouroboros|Isaiah Bradley|Abraham Erskine|Chester Phillips|Katy Chen|Everett Ross'.split('|');
const VILLAINS = 'Vanessa Fisk|Agent Orange|Sidewinder|Comanche|Synthetic Man|Vasily Karpov|Maximus|Evanora Harkness|Luca|Rafael Scarfe|Absorbing Man|Calvin Zabo|Eleanor Bishop|Lash|Kilgrave|Grandmaster|Thanos|Kingpin|Gideon Malick|Erik Killmonger|Red Skull|Xu Wenwu|Crossbones|Jasper Sitwell|Bullseye|Leader|Iron Monger|Mysterio|Arnim Zola|Ulysses Klaue|Ronan the Accuser|Vulture|Hela|Kang the Conqueror|Gravik|Batroc the Leaper|Whiplash|Kaecilius|Arthur Harrow|Minn-Erva|Justin Hammer|Ultron|Ego|Baron Zemo|Aldrich Killian|Malekith|Kurse|Gorr the God Butcher|Dar-Benn|Doctor Doom|Green Goblin|Doctor Octopus|Electro|Sandman|Lizard|High Evolutionary|Cassandra Nova|Alexander Pierce|Baron Strucker|Ebony Maw|Proxima Midnight|Corvus Glaive|Cull Obsidian|M.O.D.O.K.|Yellowjacket|Yon-Rogg|Dreykov|Surtur|Galactus|Laufey|Karl Mordo|Dormammu|Killgrave|Cottonmouth|Diamondback|Mariah Dillard|Grant Ward|John Garrett|Billy Russo|Hood|Shocker|Scorpion|Tinkerer|Eric Savin|Raza Hamidmi al-Wazar|Loki|Infinity Ultron|Muse|Alioth|He Who Remains|Mephisto|Titania'.split('|');
const ANTI = 'Attuma|Maya Hansen|Prowler|Ezekiel Stane|Razor Fist|Holden Radcliffe|W\'Kabi|Stick|Will Simpson|Sprite|Melina Vostokoff|Classic Loki|Namora|Death|Winter Soldier|Punisher|Nebula|Loki (TVA)|Yelena Belova|Agatha Harkness|Moon Knight|Deadpool|Echo|Ghost|Quicksilver|Yondu|Sylvie Laufeydottir|Sharon Carter|Elektra|Taskmaster|Sentry|Namor|U.S. Agent|Red Guardian|Red Hulk|Abomination|Strange Supreme|Karli Morgenthau|Adam Warlock|Trevor Slattery|Valentina Allegra de Fontaine|Hulk/Sakaar|Silver Surfer|Swordsman|Typhoid Mary|Gambit|Executioner|Wonder Man|Werewolf by Night|Ghost Rider|Madame Gao|Xu Xialing|G\'iah'.split('|');
const NEUTRAL = ['Ralph Bohner'];
const BAD = /^(Terrorists|Serial Killers|Drug Dealers|Arms Dealers|(Hydra|Black Order|Ten Rings|A\.I\.M\.|Tracksuit Mafia|Cassandra Nova's Henchmen|Hand|Zealots|Flag Smashers|Adrian Toomes' Crew|Quentin Beck's Crew|Anti-Vigilante Task Force|Black Widows|Centipede Project|Watchdogs|Sons of the Serpent) (Members|Operatives|Leaders|Agents|Officers|Soldiers))$/;
const GOOD = /^((Avengers|New Avengers|Guardians of the Galaxy|S\.H\.I\.E\.L\.D\.|S\.W\.O\.R\.D\.|S\.A\.B\.E\.R\.|Howling Commandos|Masters of the Mystic Arts|Dora Milaje|Defenders|Fantastic Four|X-Men|Runaways|Nova Corps|Strategic Scientific Reserve|Starforce) (Members|Agents|Leaders|Officers|Soldiers)|Vigilantes)$/;
const title = n => Object.keys(NAMES).find(k => NAMES[k] === n) || n;
const heroPages = new Set(HEROES.map(title)), villainPages = new Set(VILLAINS.map(title));
function alignment(name, p) {
  if (HEROES.includes(name)) return 'Hero';
  if (VILLAINS.includes(name)) return 'Villain';
  if (ANTI.includes(name)) return 'Anti-hero';
  if (NEUTRAL.includes(name)) return 'Neutral';
  const count = (list, set) => list.filter(x => set.has(x)).length, { allies, enemies } = p.text;
  const good = count(allies, heroPages) + count(enemies, villainPages), bad = count(enemies, heroPages) + count(allies, villainPages);
  const badTag = p.cats.some(c => BAD.test(c)), goodTag = p.cats.some(c => GOOD.test(c)) && !badTag;
  if (bad > good || badTag && bad >= good) return 'Villain';
  return goodTag || p.title.includes('/') && heroPages.has(p.title.split('/')[0]) || good > bad && p.cats.includes('Enhanced Individuals') ? 'Hero' : 'Neutral';
}

// Homeworlds the wiki names in the text but not in the "citizenship" field, by character or by species
const HOMES = { Thanos: 'Titan', Gamora: 'Zen-Whoberi', 'Rocket Raccoon': 'Halfworld', 'Kraglin Obfonteri': 'Xandar', Skrull: 'Skrullos', Halfworlder: 'Halfworld', Zehoberei: 'Zen-Whoberi', Titan: 'Titan', Chronicom: 'Chronyca-2', Xandarian: 'Xandar' };

const BRITISH = /^(English|Scottish|Welsh)$/;
const HEADINGS = /^(Codenames?|Nicknames?|Derivatives?|In-Universe Media|Undercover Aliases|Organizational Names?|Legal Names?|Online Aliases)$/i;

for (const p of raw) if (p.pp?.infoboxes) for (const t of new Set(items(infobox(p, clean).affiliation).map(x => x.name))) shared[t] = (shared[t] || 0) + 1;

const chars = [], used = new Set(), aliases = new Set();
for (const p of raw) {
  if (!p.pp?.infoboxes) continue;
  const f = infobox(p, clean); let seen = TITLES.flatMap((t, i) => p.cats.includes(t.cat) ? [i] : []);
  if (!f.img || !seen.length) continue;
  // Being mentioned is not an appearance, and neither is the Endgame re-release that added later characters.
  const note = i => p.wikitext.match(new RegExp(`\\[\\[${TITLES[i].cat.slice(0, -11).replace(/[.*+?()|\\]/g, '\\$&')}(?:\\|[^\\]]*)?\\]\\]''\\s*(?:\\{\\{Ref[^}]*\\}\\}|<ref[^>]*/>)?\\s*<small>\\((.*?)\\)</small>`))?.[1] || '';
  const real = seen.filter(i => !/^(indirectly )?mentioned\b|Encore\]\]'' version/.test(note(i)));
  if (real.length) seen = real;
  if (p.text.nameless) continue;
  // "Captain Carter/Super Soldier Peggy Carter" becomes "Captain Carter", or keeps its universe when the plain name is taken.
  const [base, where] = p.title.split('/');
  const plainName = NAMES[p.title] || base, name = where && (used.has(base) || aliases.has(base)) ? `${base} (${where})` : plainName;
  if (used.has(name)) continue;
  used.add(name).add(base);
  const species = p.title === 'Kaecilius' ? ['Human'] : currentFirst(items((f.species || '').replace(/\//g, ';')).map(x => ({ ...x, name: x.name.replace(/^Flora colossus$/, 'Flora Colossus') })));
  const from = [...new Set(currentFirst(items(f.citizenship)).map(x => BRITISH.test(x) ? 'British' : x))];
  const c = {
    name,
    aka: [...new Set([...(NICKNAMES[name] || []), ...(name === p.title || where ? [] : [p.title]), ...parts(f['real name']).flatMap(x => [x, x.replace(/^(\S+) .* (\S+)$/, '$1 $2')]), ...parts(f.alias)]
      .map(x => x.replace(/\s*\(.*$/, '').replace(/["“”]/g, '').trim()).filter(x => x && x !== name && x.length < 40 && !HEADINGS.test(x)))],
    img: f.img.replace(/\/revision\/latest.*/, '/revision/latest/scale-to-width-down/160'),
    gender: ['Male', 'Female', 'Fluid'].find(g => f.gender?.startsWith(g)) || 'Other / unknown',
    species: species.length ? species : ['Unknown'],
    crew: teams(f, p.cats, name),
    universe: p.text.universe,
    powers: powers(name, p),
    weapons: weapons(name, p.text),
    from: from.length ? from : [HOMES[base] || HOMES[species[0]] || 'Unknown'],
    status: status(f, p), side: alignment(name, p),
    seen, arc: seen[0],
  };
  if (!where) c.aka.forEach(x => aliases.add(x)); // so "Tony Stark" finds Iron Man, not one of his variants
  const solid = [c.species[0] !== 'Unknown', c.crew.length, c.from[0] !== 'Unknown', c.gender[0] !== 'O', c.powers.length || c.weapons.length].filter(Boolean).length;
  if (solid < (p.length >= 4500 ? 2 : 3)) continue;
  chars.push({ c, fame: p.length * Math.sqrt(seen.length) * (SIDE.has(TITLES[seen[0]].name) ? .3 : 1) * (where ? .4 : 1) });
}
chars.sort((a, b) => b.fame - a.fame);
for (const n of FAMOUS.mcu) if (!chars.some(x => x.c.name === n)) throw Error('famous.mjs: no character named ' + n);
chars.forEach(({ c }, i) => {
  if (i < MID_POOL || FAMOUS.mcu.includes(c.name)) c.mid = 1;
  if (FAMOUS.mcu.includes(c.name)) c.known = 1;
});
const CHARS = chars.map(x => x.c);
fs.writeFileSync('mcu.js', '// Generated by build-mcu.mjs from marvelcinematicuniverse.fandom.com (CC BY-SA)\n' +
  `const MCU = {\nTITLES: ${JSON.stringify(TITLES.map(t => t.name))},\nCHARS: [\n${CHARS.map(c => JSON.stringify(c)).join(',\n')}\n],\n` +
  `PINS: ${JSON.stringify(lockDaily('mcu.js'))},\n};\nif (typeof module !== 'undefined') module.exports = MCU;\n`);
stampVersions();
console.log(`${CHARS.length} characters, ${FAMOUS.mcu.length} well-known, ${CHARS.filter(c => c.mid).length} deep cuts, ${TITLES.length} titles`);
