// Rooms where friends race to find the same character. Everything goes through one Firebase Realtime Database,
// used by its plain web address: EventSource to listen, fetch to write. Who may write what: firebase-rules.json.
// In a race round.answer is the seal of the name (game.js), and guesses are seals too. In the timed mode round.answer is the time in seconds and round.turn the place in the line of pictures.
// rooms/CODE = { made, game, mode, level, round: { n, at, answer, turn }, players: { p0 to p7: { id, name, seen, points, n, state, count, guesses, done } } }
const ROOM_DB = 'https://maxdle-7f1c4-default-rtdb.asia-southeast1.firebasedatabase.app';
const NOW = { '.sv': 'timestamp' }; // the server fills in its own clock, so nobody's wrong clock decides a race
const SLOTS = ['p0', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7'];
const READY = 3500, TIMES = [30, 60, 120, 180]; // timed mode ('minute'): a short countdown, then the game for one of these times, in seconds
const lasts = round => (TIMES.find(s => s === +round?.answer) || 60) * 1000;
const goal = tree => tree?.mode === 'minute' ? 10 : 30; // the first player with this many points wins the whole game
const prize = place => [3, 2][place] || 1; // race: points for finding the character first, second, or later. Timed mode: one point for the winner
const BEAT = 25e3, AWAY = 90e3; // browsers slow timers of hidden tabs down to one a minute

// Applies one change sent by the database to our copy of the room.
function applyChange(tree, path, data, patch) {
  if (patch) return Object.entries(data).reduce((t, [k, v]) => applyChange(t, path + '/' + k, v), tree);
  const keys = path.split('/').filter(Boolean), last = keys.pop();
  if (!last) return data;
  tree ??= {};
  let at = tree;
  for (const k of keys) at = at[k] ??= {};
  if (data === null) delete at[last]; else at[last] = data;
  return tree;
}
// Who is here, who leads the room (first slot that is online) and who won: the first to find the character,
// or in the timed mode, once time is up, the most names (a tie goes to whoever got there first).
// gain: points from this round. champion: who reached the goal first, so the game is over. now: the server's time.
function standings(tree, now) {
  const n = tree?.round?.n || 0, all = SLOTS.filter(s => tree?.players?.[s]?.id).map(slot => ({ slot, ...tree.players[slot] }));
  const newest = Math.max(...all.map(p => p.seen));
  const players = all.map(p => ({ slot: p.slot, id: p.id, name: p.name, points: p.points || 0, online: newest - p.seen < AWAY,
    ...(n && p.n === n ? { state: p.state, count: p.count, guesses: p.guesses || '', done: p.done } : { state: 'play', count: 0, guesses: '' }) }));
  const timed = tree?.mode === 'minute', ended = timed && now >= tree.round?.at + READY + lasts(tree.round);
  const best = players.filter(p => p.done && (timed ? ended && p.count : p.state === 'won')).sort((a, b) => (timed ? b.count - a.count : 0) || a.done - b.done), winner = best[0];
  (timed ? best.slice(0, 1) : best).forEach((p, i) => p.points += p.gain = timed ? 1 : prize(i)); // saved for good when the next round starts
  const champion = players.filter(p => p.points >= goal(tree)).sort((a, b) => (a.done || 0) - (b.done || 0))[0];
  return { players: players.filter(p => p.online || p.count || p.points), host: players.find(p => p.online), winner, champion };
}

const room = (() => {
  let slot = '', clock = 0, me, stream, timer, heard = 0, unsent = null, busy = false;
  const r = { code: '', tree: null, offline: false, onchange() {}, onclosed() {} };
  const url = path => `${ROOM_DB}/rooms/${path}.json`;
  async function send(method, path, body) {
    const a = await fetch(url(path) + (method === 'GET' ? '' : '?print=silent'), { method, body: body && JSON.stringify(body) });
    if (!a.ok) throw Object.assign(Error('Room server: ' + a.status), { refused: a.status === 401 || a.status === 403 });
    return method === 'GET' ? a.json() : null;
  }
  const mine = () => r.tree?.players?.[slot];

  // Sends the last unsent result, or only "still here". Failed sends are tried again.
  async function push() {
    if (busy || !slot) return;
    busy = true;
    const code = r.code, now = unsent, last = mine()?.n === now?.n ? mine() : null;
    // The moment that counts: when the race ended for me, or in the timed mode, my latest right answer.
    const done = now && (r.tree.mode === 'minute' ? (now.count ? now.count === last?.count && last.done || NOW : null) : now.state === 'play' ? null : last?.done || NOW);
    let ok = true;
    try { await send('PATCH', `${code}/players/${slot}`, { seen: NOW, ...(now ? { ...now, done } : {}) }); } catch { ok = false; }
    busy = false;
    if (r.code !== code) return;
    if (ok && unsent === now) unsent = null;
    if (unsent) setTimeout(push, ok ? 0 : 3000);
  }
  function listen() {
    stream?.close();
    const s = stream = new EventSource(url(r.code));
    heard = Date.now();
    const change = patch => e => {
      if (s !== stream) return;
      heard = Date.now(); r.offline = false;
      const { path, data } = JSON.parse(e.data);
      r.tree = applyChange(r.tree, path, data, patch);
      if (!r.tree) return stop(), r.onclosed();
      if (mine()?.id !== me.id) return r.join(r.code, me).catch(() => { stop(); r.onclosed(); }); // away so long that someone took the seat
      r.onchange();
    };
    s.addEventListener('put', change(false));
    s.addEventListener('patch', change(true));
    s.addEventListener('keep-alive', () => heard = Date.now());
    s.onerror = () => {
      if (s !== stream) return;
      r.offline = true; r.onchange();
      if (s.readyState === EventSource.CLOSED) setTimeout(() => { if (s === stream) listen(); }, 3000);
    };
  }
  function beat() {
    push();
    if (Date.now() - heard > 65e3) listen(); // the phone slept and the line went dead without a word
  }
  function stop() {
    stream?.close(); stream = null; clearInterval(timer);
    slot = ''; unsent = null; Object.assign(r, { code: '', tree: null, offline: false });
  }

  r.now = () => Date.now() + clock;
  r.create = async setup => {
    for (let i = 0; i < 6; i++) {
      const code = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]).join('');
      try { await send('PUT', code, { made: NOW, ...setup }); return code; } catch (e) { if (!e.refused) throw e; } // refused: code in use
    }
    throw Error('No free room');
  };
  // Takes the player's old seat back, or a free one, or one whose player left long ago (the rules decide what is long).
  r.join = async (code, who) => {
    stop();
    r.code = code; me = who;
    const tree = await send('GET', code);
    if (r.code !== code) return false; // went elsewhere meanwhile
    if (!tree?.made) { stop(); throw Error('missing'); }
    const taken = tree.players || {}, old = SLOTS.find(s => taken[s]?.id === who.id);
    const seats = old ? [old] : [...SLOTS.filter(s => !taken[s]), ...SLOTS.filter(s => taken[s]).sort((a, b) => taken[a].seen - taken[b].seen)];
    for (const s of seats) {
      try { await send(old ? 'PATCH' : 'PUT', `${code}/players/${s}`, { id: who.id, name: who.name, seen: NOW, ...(old ? {} : { points: 0 }) }); }
      catch (e) { if (e.refused) continue; stop(); throw e; }
      if (r.code !== code) return false;
      slot = s; r.tree = await send('GET', code);
      if (r.code !== code) return false;
      clock = mine().seen - Date.now(); // the server's clock, give or take the time a message needs
      timer = setInterval(beat, BEAT);
      listen();
      return true;
    }
    stop();
    throw Error('full');
  };
  r.report = result => { unsent = result; push(); };
  r.next = round => { // saves the points of this round; after a champion, everyone starts again at 0
    const { players, champion } = standings(r.tree, r.now());
    const points = Object.fromEntries(champion ? Object.keys(r.tree.players).map(s => [`players/${s}/points`, 0]) : players.filter(p => p.gain).map(p => [`players/${p.slot}/points`, p.points]));
    return send('PATCH', r.code, { round: { n: (r.tree.round?.n || 0) + 1, at: NOW, ...round }, ...points });
  };
  // Names are unique: names/NAME = the ID it belongs to, until that player renames or stays away for 90 days.
  r.claim = async who => {
    const name = who.name.toLowerCase();
    const a = await fetch(ROOM_DB + '/.json?print=silent', { method: 'PATCH', body: JSON.stringify({ [`keys/${who.id}`]: { key: who.key, t: NOW, name }, [`names/${name}`]: who.id }) });
    if (!a.ok) throw Error(a.status === 401 || a.status === 403 ? 'taken' : 'Room server: ' + a.status);
  };
  // Global leaderboard: scores/ID = { name, rounds, wins, guesses, at }. Only the browser that knows keys/ID/key can add to it.
  r.score = async (who, win, guesses, tries = 4) => {
    const add = n => ({ '.sv': { increment: n } }), s = `scores/${who.id}/`;
    const row = { [`keys/${who.id}`]: { key: who.key, t: NOW, name: who.name.toLowerCase() }, [s + 'name']: who.name, [s + 'at']: NOW, [s + 'rounds']: add(1), [s + 'wins']: add(win ? 1 : 0), [s + 'guesses']: add(Math.min(guesses, 300)) };
    try { const a = await fetch(ROOM_DB + '/.json?print=silent', { method: 'PATCH', body: JSON.stringify(row) }); if (!a.ok) throw 0; }
    catch { if (tries > 1) setTimeout(() => r.score(who, win, guesses, tries - 1), 6000); } // offline, or two rounds within five seconds
  };
  r.leaders = async (by, id) => {
    const read = async q => { const a = await fetch(`${ROOM_DB}/scores${q}`); if (!a.ok) throw Error('Room server: ' + a.status); return a.json(); };
    const [top, own] = await Promise.all([read(`.json?orderBy="${by}"&limitToLast=50`), read(`/${id}.json`)]);
    return { top: Object.entries(top || {}).map(([id, s]) => ({ id, ...s })).sort((a, b) => b[by] - a[by] || b.wins - a.wins || a.rounds - b.rounds), own };
  };
  const bye = () => { if (slot) navigator.sendBeacon(url(`${r.code}/players/${slot}`) + '?x-http-method-override=PATCH', '{"seen":0}'); };
  r.leave = () => { bye(); stop(); };
  if (typeof document !== 'undefined') {
    addEventListener('pagehide', bye);
    addEventListener('pageshow', e => { if (e.persisted && slot) { push(); listen(); } });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && slot) beat(); });
  }
  return r;
})();
if (typeof module !== 'undefined') module.exports = { applyChange, standings, goal };
