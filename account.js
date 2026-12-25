// Accounts: a player name and a password. Google's Firebase Authentication keeps the passwords; nothing here ever stores one.
// Firebase wants an email address. Players have none here, so each account gets a made-up one that can never receive mail (.invalid). That is why a forgotten password needs the recovery code.
// logins/ID = { mail, uid }: which Firebase account belongs to a player (ID, key and name: see room.js). accounts/ID = { key, name, data, t }: open to that player only. Who may write what: firebase-rules.json.
const AUTH_KEY = 'AIzaSyBKqpRai74lGVqcm8Zehph4bpaZlcPUw1s'; // the Web API Key of the Firebase project, which is public. Empty: no accounts, and the site works as it did before
const account = (() => {
  const SAVED = 'wtp-session', USERS = 'https://identitytoolkit.googleapis.com/v1/accounts:', TOKENS = 'https://securetoken.googleapis.com/v1/token';
  const WHY = { INVALID_LOGIN_CREDENTIALS: 'wrong', INVALID_PASSWORD: 'wrong', EMAIL_NOT_FOUND: 'wrong', USER_DISABLED: 'wrong', TOO_MANY_ATTEMPTS_TRY_LATER: 'wait', WEAK_PASSWORD: 'weak', PASSWORD_DOES_NOT_MEET_REQUIREMENTS: 'weak' };
  let now = null; // who is logged in on this browser: { id, refresh, token, until }
  try { now = JSON.parse(localStorage.getItem(SAVED)); } catch {}
  if (!AUTH_KEY || !now?.id || !now.refresh) now = null;
  const keep = s => { now = s; try { if (s) localStorage.setItem(SAVED, JSON.stringify({ id: s.id, refresh: s.refresh })); else localStorage.removeItem(SAVED); } catch {} };
  const begin = (id, s) => keep({ id, refresh: s.refreshToken, token: s.idToken, until: Date.now() + s.expiresIn * 1000 });
  async function user(what, body) {
    const a = await fetch(`${USERS}${what}?key=${AUTH_KEY}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ returnSecureToken: true, ...body }) }), b = await a.json().catch(() => ({}));
    if (a.ok) return b;
    const why = String(b.error?.message).split(' ')[0]; throw Error(WHY[why] || why);
  }
  async function data(method, path, token, body) {
    const [p, q] = path.split('?'), a = await fetch(`${ROOM_DB}/${p}.json?${q ? q + '&' : ''}${method === 'GET' ? '' : 'print=silent&'}${token ? 'auth=' + token : ''}`, { method, body: body && JSON.stringify(body) });
    if (!a.ok) throw Error(a.status === 401 || a.status === 403 ? 'refused' : 'Room server: ' + a.status);
    return method === 'GET' ? a.json() : null;
  }
  async function token() { // good for an hour, then a new one: this is what keeps a player logged in
    if (!now) throw Error('out');
    if (now.token && now.until > Date.now() + 60e3) return now.token;
    const was = now, a = await fetch(`${TOKENS}?key=${AUTH_KEY}`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: now.refresh }) });
    if (now !== was) throw Error('out'); // logged out meanwhile
    if (a.status === 400) { keep(null); api.onout(); throw Error('out'); } // the password was changed elsewhere, or the account is gone
    if (!a.ok) throw Error('Login server: ' + a.status);
    const b = await a.json(); keep({ id: now.id, refresh: b.refresh_token, token: b.id_token, until: Date.now() + b.expires_in * 1000 }); return now.token;
  }
  const mailOf = async id => (await data('GET', 'logins/' + id))?.mail;
  const api = {
    on: !!AUTH_KEY, onout() {},
    get id() { return now?.id || ''; },
    // Gives a player a password. who: { id, key, name }. With the recovery code (id and key) the same call sets a new password: what was saved stays
    async create(who, password) {
      await room.claim(who); // throws "taken"
      const mail = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('') + '@players.maxdle.invalid', s = await user('signUp', { email: mail, password });
      try { await data('PATCH', '', s.idToken, { [`keys/${who.id}`]: { key: who.key, t: NOW, name: who.name.toLowerCase() }, [`logins/${who.id}`]: { mail, uid: s.localId }, [`accounts/${who.id}/key`]: who.key, [`accounts/${who.id}/name`]: who.name, [`accounts/${who.id}/t`]: NOW }); }
      catch (e) { user('delete', { idToken: s.idToken }).catch(() => {}); throw e; }
      begin(who.id, s);
    },
    async enter(name, password) { // returns the player
      const id = await data('GET', 'names/' + encodeURIComponent(name.toLowerCase())), mail = id && await mailOf(id);
      if (!mail) throw Error(id ? 'open' : 'nobody'); // open: someone played under this name before there were passwords
      const s = await user('signInWithPassword', { email: mail, password }), a = await data('GET', 'accounts/' + id, s.idToken);
      begin(id, s); return { id, key: a.key, name: a.name };
    },
    async load() { try { return await data('GET', 'accounts/' + now?.id, await token()); } catch (e) { if (e.message === 'refused') { keep(null); api.onout(); } throw e; } }, // refused: a new password was set with the recovery code
    async save(what) { const t = await token(); return data('PATCH', 'accounts/' + now.id, t, { ...what, t: NOW }); },
    async password(old, fresh) {
      const s = await user('signInWithPassword', { email: await mailOf(now.id), password: old }), b = await user('update', { idToken: s.idToken, password: fresh });
      begin(now.id, b.idToken ? b : await user('signInWithPassword', { email: b.email, password: fresh }));
    },
    async remove(password, more = []) { // everything of this player that is kept online
      const { id } = now, s = await user('signInWithPassword', { email: await mailOf(id), password });
      await data('PATCH', '', s.idToken, { [`accounts/${id}`]: null, [`scores/${id}`]: null, [`logins/${id}`]: null, ...Object.fromEntries(more.map(p => [p, null])) });
      await user('delete', { idToken: s.idToken }); keep(null);
    },
    leave() { keep(null); },
    async db(method, path, body) { return data(method, path, await token(), body); }, // for what only a player who is logged in may do: duels, the ranking of the week
  };
  return api;
})();
