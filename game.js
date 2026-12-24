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

// Days since 2026-01-01 in the player's own calendar.
const dayNumber = (d = new Date()) =>
  Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 0, 1)) / 864e5);

// Fixed shuffle, so nobody repeats until the whole well-known pool has been used.
function dailyCharacter(chars, day) {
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
  const rank = s => { const p = plain(s); return p === q ? 0 : p.startsWith(q) ? 1 : q.length > 1 && p.includes(' ' + q) ? 2 : 9; };
  return chars.map(c => {
    let score = rank(c.name), via = '';
    if (q.length > 1) for (const a of c.aka) { const r = rank(a) + .5; if (r < score) { score = r; via = a; } }
    return { c, score, via };
  }).filter(x => x.score < 9).sort((a, b) => a.score - b.score);
}

if (typeof module !== 'undefined') module.exports = { compare, dayNumber, dailyCharacter, search, fmtBounty };
