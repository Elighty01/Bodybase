// The leaderboard.
// A free server forgets everything each time it sleeps. So every phone keeps a copy of the table and gives it back when the server wakes.
// Each row carries this server's signature, so a copy that somebody has changed on the way is not accepted.
// A row holds a nickname, a class name if the player typed one, and points. There are no accounts and no addresses in it.
//
// Settings (environment variables), all optional:
//   BOARD_KEY    the secret the rows are signed with. Keep it the same, or old copies are refused
//   BOARD_HIDE   nicknames that must not be shown, separated by commas
//   DATA_DIR     a folder that survives a restart, if your server has one
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync, writeFile } from 'node:fs';
import { join } from 'node:path';

const E = process.env, DIR = E.DATA_DIR || '', FILE = DIR && join(DIR, 'board.json'), MAX = 5000, SEND = 500, TOP = 1e6, OLD = 200 * 864e5;
const sha = s => createHash('sha256').update(s), clean = (s, n, x) => String(s ?? '').normalize('NFKC').replace(x, '').replace(/\s+/g, ' ').trim().slice(0, n), int = (v, max) => Number.isFinite(+v) ? Math.min(max, Math.max(0, Math.round(+v))) : 0;
const day = s => /^20\d\d-\d\d-\d\d$/.test(s) && Date.parse(s) < Date.now() + 2 * 864e5 ? s : '';             // a phone whose clock runs far ahead must not get stuck in the future
const RUDE = 'shpx phag avttre avttn snttbg juber fyhg nffubyr ovgpu'.split(' ').map(w => w.replace(/[a-z]/g, c => String.fromCharCode((c.charCodeAt(0) - 84) % 26 + 97)));   // written so that nobody has to read them here
export const nick = s => { const n = clean(s, 20, /[^\p{L}\p{M}\p{N} .'’_-]/gu).replace(/\.(?=\S)/g, ' ').trim(), bare = n.toLowerCase().replace(/[0134$@5]/g, c => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', $: 's', '@': 'a', 5: 's' })[c]).replace(/[^a-z]/g, ''); return !n || RUDE.some(w => bare.includes(w)) ? 'Player' : n; };
export const klass = s => clean(s, 12, /[^\p{L}\p{N}]/gu).toUpperCase();

// a row: [id, name, class, week, points this week, day, points for today's ten, points in all, stars, changed (seconds), gone]
const ID = 0, NAME = 1, CLASS = 2, WEEK = 3, W = 4, DAY = 5, D = 6, ALL = 7, STARS = 8, AT = 9, GONE = 10;
export class Board {
  constructor({ keys, load, save } = {}) {
    this.rows = new Map(); this.came = new Map(); this.seq = 0; this.boot = randomBytes(5).toString('hex'); this.last = 0; this.saver = save; const kept = load?.() || {};
    this.keys = (keys || [E.BOARD_KEY, E.RENDER_SERVICE_ID && sha('bodybase board ' + E.RENDER_SERVICE_ID).digest('hex')]).filter(Boolean); if (!this.keys.length) this.keys = [kept.key || randomBytes(24).toString('hex')];
    this.hide = new Set((E.BOARD_HIDE || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean)); for (const r of kept.rows || []) if (Array.isArray(r) && r.length === 11) this.set(r, 1);
  }
  sign(r, k = this.keys[0]) { return createHmac('sha256', k).update(JSON.stringify(r)).digest('base64url').slice(0, 22); }
  honest(r, s) { const a = Buffer.from(String(s)); return this.keys.some(k => { const b = Buffer.from(this.sign(r, k)); return a.length === b.length && timingSafeEqual(a, b); }); }
  now() { return this.last = Math.max(this.last + 1, Math.floor(Date.now() / 1000)); }                // the newest version of a row wins
  // a player's own phone says how they stand. It knows best, but it can only add
  put(key, me) {
    if (typeof key !== 'string' || key.length < 16 || key.length > 64 || !me || typeof me !== 'object') return ''; const id = sha(key).digest('base64url').slice(0, 14), old = this.rows.get(id);
    if (me.x) { if (old && !old[GONE]) this.set([id, '', '', '', 0, '', 0, 0, 0, this.now(), 1]); return id; }
    const was = old && !old[GONE] ? old : null, week = day(me.wk), today = day(me.day), r = [id, nick(me.n), klass(me.c), week, int(me.w, TOP), today, int(me.d, 1000), int(me.t, TOP), int(me.st, 3000), 0, 0];
    if (was) { if (was[WEEK] === week) r[W] = Math.max(r[W], was[W]); else if (was[WEEK] > week) { r[WEEK] = was[WEEK]; r[W] = was[W]; } if (was[DAY] === today && was[D]) r[D] = was[D]; else if (was[DAY] > today) { r[DAY] = was[DAY]; r[D] = was[D]; } r[ALL] = Math.max(r[ALL], was[ALL]); r[STARS] = Math.max(r[STARS], was[STARS]); }   // the first try at today's ten is the one that counts
    r[ALL] = Math.max(r[ALL], r[W]); if (!was || r.some((v, i) => i !== AT && v !== was[i])) { r[AT] = this.now(); this.set(r); } return id;
  }
  // rows that phones kept for us while we were asleep
  back(list) { let n = 0; for (const q of (Array.isArray(list) ? list : []).slice(0, 1200)) { if (!Array.isArray(q) || q.length !== 12) continue; const r = q.slice(0, 11), old = this.rows.get(r[ID]); if (old && old[AT] >= r[AT] || !this.honest(r, q[11])) continue; this.last = Math.max(this.last, r[AT]); this.set(r); n++; } return n; }
  set(r, quiet) {
    this.rows.set(r[ID], r); this.came.set(r[ID], ++this.seq);                                        // in order of arrival, so a phone can ask for what is new
    if (this.rows.size > MAX) for (const [id] of [...this.rows].sort((a, b) => a[1][AT] - b[1][AT]).slice(0, this.rows.size - MAX * .9)) { this.rows.delete(id); this.came.delete(id); }
    if (this.saver && !quiet && !this.t) this.t = setTimeout(() => { this.t = 0; this.saver({ key: this.keys[0], rows: [...this.rows.values()] }); }, 3000).unref?.() || 1;
  }
  view({ since = 0, wk = '', day: today = '', c = '', me = '' }) {
    const live = [], out = [], old = Date.now() / 1000 - OLD / 1000, fresh = r => this.came.get(r[ID]) > since; for (const r of this.rows.values()) { if (r[AT] < old || this.hide.has(String(r[NAME]).toLowerCase())) continue; if (r[GONE]) { if (fresh(r)) out.push(r); } else live.push(r); }
    const rank = f => { const L = live.map(r => [f(r), r]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0] || a[1][AT] - b[1][AT]).map(x => x[1]), i = L.findIndex(r => r[ID] === me); return { L, i: i + 1, n: L.length }; };
    const R = { w: rank(r => r[WEEK] === wk ? r[W] : 0), d: rank(r => r[DAY] === today ? r[D] : 0), t: rank(r => r[ALL]) }; let pick = live;
    if (live.length > SEND) { const S = new Set(); for (const k in R) for (const r of R[k].L.slice(0, 120)) S.add(r); for (const r of live) if (r[ID] === me || c && r[CLASS] === c) S.add(r); pick = [...S].slice(0, SEND * 2); }
    for (const r of pick) if (fresh(r)) out.push(r); return { list: out.slice(0, 1200).map(r => [...r, this.sign(r)]), rank: Object.fromEntries(Object.entries(R).map(([k, x]) => [k, [x.i, x.n]])), n: live.length };
  }
  answer(q) { const you = q.key ? this.put(q.key, q.me) || sha(String(q.key)).digest('base64url').slice(0, 14) : '', got = q.have ? this.back(q.have) : 0; return { v: 1, boot: this.boot, at: this.seq, you, got, ...this.view({ since: q.boot === this.boot && !q.have ? int(q.since, 1e11) : 0, wk: day(q.wk), day: day(q.day), c: klass(q.c), me: you }) }; }
}

const disk = FILE ? { load() { try { return JSON.parse(readFileSync(FILE, 'utf8')); } catch { return null; } }, save(o) { try { mkdirSync(DIR, { recursive: true }); } catch { /* it is there */ } writeFile(FILE, JSON.stringify(o), () => {}); } } : {};
export const board = new Board(disk), calls = new Map(); setInterval(() => calls.clear(), 60000).unref();
export async function serve(req, res, head, zip) {   // POST /board with {key, me, have, boot, since, wk, day, c}
  Object.assign(head, { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store', 'Content-Type': 'application/json; charset=utf-8' }); const end = (n, o) => { res.writeHead(n, head); res.end(typeof o === 'string' ? o : JSON.stringify(o)); };
  if (req.method === 'OPTIONS') { res.writeHead(204, { ...head, 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Max-Age': '86400' }); return res.end(); } if (req.method !== 'POST') return end(200, { v: 1, boot: board.boot, n: board.rows.size });
  const who = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0], n = (calls.get(who) || 0) + 1; calls.set(who, n); if (n > 240) return end(429, { e: 'slow down' });   // a whole class can share one address
  let s = '', size = 0; req.setEncoding('utf8'); for await (const c of req) { size += c.length; if (size > 4e5) return end(413, { e: 'too big' }); s += c; } let q; try { q = JSON.parse(s); } catch { return end(400, { e: 'not json' }); } if (!q || typeof q !== 'object') return end(400, { e: 'not json' });
  const t = JSON.stringify(board.answer(q)); if (t.length > 1400 && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) { const z = await zip(t); head['Content-Encoding'] = 'gzip'; res.writeHead(200, head); return res.end(z); } end(200, t);
}
