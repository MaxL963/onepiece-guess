// Pure game rules, shared by index.html and test.cjs.
const fmtBounty = b => b === null ? 'Unknown' : b === 0 ? 'None' :
  b >= 1e9 ? +(b / 1e9).toFixed(3) + 'B' : b >= 1e6 ? +(b / 1e6).toFixed(1) + 'M' : b.toLocaleString('en-US');

function compare(guess, answer, arcs) {
  const overlap = (a, b) => a.some(x => b.includes(x));
  const sameSet = (a, b) => a.length === b.length && a.every(x => b.includes(x));
  const three = (same, near) => same ? 'hit' : near ? 'near' : 'miss';
  const number = (a, b) => a === b ? 'hit' : a === null || b === null ? 'miss' : b > a ? 'up' : 'down';
  const base = list => list.map(t => t.replace(/^(Mythical|Ancient) /, ''));
  const [sea, town] = guess.origin;
  return [
    ['Gender', guess.gender, three(guess.gender === answer.gender)],
    ['Affiliation', guess.crew[0] || 'None', three(guess.crew[0] === answer.crew[0], overlap(guess.crew, answer.crew))],
    ['Devil Fruit', guess.fruit.join(' + ') || 'None', three(sameSet(guess.fruit, answer.fruit), overlap(base(guess.fruit), base(answer.fruit)))],
    ['Haki', guess.haki.join(', ') || 'None', three(sameSet(guess.haki, answer.haki), overlap(guess.haki, answer.haki))],
    ['Last Bounty', fmtBounty(guess.bounty), number(guess.bounty, answer.bounty)],
    ['Height', guess.height ? guess.height + ' cm' : 'Unknown', number(guess.height, answer.height)],
    ['Origin', town ? `${sea} (${town})` : sea, three(sea === answer.origin[0] && town === answer.origin[1], sea === answer.origin[0])],
    ['First arc', arcs[guess.arc], number(guess.arc, answer.arc)],
  ].map(([label, value, result]) => ({ label, value, result }));
}

// What the guesses so far prove about the answer, one line per clue ('' = nothing yet).
// Uses only guesses and their results, so it never reveals more than the board does.
function deduce(guesses, answer, arcs) {
  const rows = guesses.map(c => ({ c, r: compare(c, answer, arcs) }));
  const NEAR = { Affiliation: 'Tied to ', 'Devil Fruit': 'Close to ', Haki: 'Partly ' };
  const NUM = { 'Last Bounty': ['bounty', fmtBounty], Height: ['height', h => h + ' cm'], 'First arc': ['arc', a => arcs[a]] };
  return ['Gender', 'Affiliation', 'Devil Fruit', 'Haki', 'Last Bounty', 'Height', 'Origin', 'First arc'].map((label, i) => {
    const hit = rows.find(x => x.r[i].result === 'hit');
    if (hit) return { label, text: hit.r[i].value, sure: true };
    if (!NUM[label]) {
      const near = rows.findLast(x => x.r[i].result === 'near');
      return { label, text: !near ? '' : label === 'Origin' ? near.c.origin[0] : NEAR[label] + near.r[i].value };
    }
    const [key, fmt] = NUM[label];
    if (rows.some(x => x.r[i].result === 'miss' && x.c[key] !== null)) return { label, text: 'Unknown', sure: true };
    const lo = Math.max(...rows.filter(x => x.r[i].result === 'up').map(x => x.c[key]));
    const hi = Math.min(...rows.filter(x => x.r[i].result === 'down').map(x => x.c[key]));
    const [over, under] = key === 'arc' ? ['After ', 'Before '] : ['Over ', 'Under '];
    if (key === 'arc' && hi - lo === 2) return { label, text: arcs[lo + 1], sure: true };
    const text = lo > -Infinity && hi < Infinity ? (key === 'arc' ? `After ${fmt(lo)}, before ${fmt(hi)}` : `${fmt(lo).replace(' cm', '')} to ${fmt(hi)}`)
      : lo > -Infinity ? over + fmt(lo) : hi < Infinity ? under + fmt(hi) : '';
    return { label, text };
  });
}

// First and last story arc the answer could still debut in, as [low, high] indexes.
function arcRange(guesses, answer, arcs) {
  let lo = 0, hi = arcs.length - 1;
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
  const pool = chars.filter(c => c.known).sort((a, b) => a.name < b.name ? -1 : 1);
  let s = 1997;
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
  return pool[((day % pool.length) + pool.length) % pool.length];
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

if (typeof module !== 'undefined') module.exports = { compare, deduce, arcRange, dayNumber, dailyCharacter, search, fmtBounty };
