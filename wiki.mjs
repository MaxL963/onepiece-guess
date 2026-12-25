// Shared by the character builders: wiki requests, infobox parsing, daily locking and file versions.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';

export function wiki(API) {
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
  return { api, apiAll, pooled };
}

export const text = html => html
  .replace(/<(sup|small)\b[\s\S]*?<\/\1>/g, '').replace(/<br\s*\/?>|<\/p>/g, ' ; ').replace(/<[^>]+>/g, '')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n)).replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ').trim();

export function infobox(page, clean = text) {
  // The wiki sometimes emits invalid JSON escapes such as "Party\Pirates".
  const json = page.pp.infoboxes.replace(/\\(u[0-9a-fA-F]{4}|["\\/bfnrt])|\\/g, (m, ok) => ok ? m : '\\\\');
  const f = {};
  const walk = n => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (!n?.type) return;
    if (n.type === 'image') f.img ??= [].concat(n.data)[0]?.url;
    else if (n.type === 'data' && n.data.source) f[n.data.source] ??= clean(String(n.data.value));
    else if (Array.isArray(n.data?.value)) walk(n.data.value);
  };
  JSON.parse(json).forEach(b => walk(b.data));
  return f;
}

// Split on ; and , but not inside parentheses.
export function split(s = '') {
  const out = ['']; let depth = 0;
  for (const c of s) {
    if (c === '(') depth++; else if (c === ')') depth = Math.max(0, depth - 1);
    if (!depth && (c === ';' || c === ',')) out.push(''); else out[out.length - 1] += c;
  }
  return out.map(x => x.trim()).filter(Boolean);
}


// Changing the roster reshuffles the daily, so lock the days being played right now (any time zone) to their old answer.
export function lockDaily(file) {
  const pins = {};
  if (!fs.existsSync(file)) return pins;
  const require = createRequire(import.meta.url), old = require('./' + file), { dailyCharacter, dayNumber } = require('./game.js');
  for (let d = dayNumber() - 1; d <= dayNumber() + 1; d++) pins[d] = dailyCharacter(old.CHARS, d, old.PINS).name;
  return pins;
}

// Version the file links so browsers never mix a new page with old cached files.
export function stampVersions() {
  const version = f => createHash('sha256').update(fs.readFileSync(f, 'utf8').replace(/\r/g, '')).digest('hex').slice(0, 8);
  // the still pictures first: their versions are part of the files stamped after them
  for (const f of ['style.css', 'backdrop.js']) fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/((?:doom|nika)\.webp)(?:\?v=\w+)?/g, (_, p) => `${p}?v=${version(p)}`));
  fs.writeFileSync('index.html', fs.readFileSync('index.html', 'utf8').replace(/((?:lang|data|mcu|quotes|quotes-th|game|morph|room|account|app|sound|backdrop|scene-op|scene-joyboy|scene-mcu|scene-emperor|scene-coronation)\.js|style\.css)\?v=\w+/g, (_, f) => `${f}?v=${version(f)}`));
}
// After editing the page by hand: node wiki.mjs
if (process.argv[1]?.endsWith('wiki.mjs')) stampVersions();
