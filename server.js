// Bodybase server: serves the app and carries live rooms over WebSocket.
//   npm install && npm start        then open http://localhost:8080
// A room is only the people in it, and it is forgotten when they leave. The leaderboard (board.js) keeps nicknames and points, nothing else.
// When the app itself is somewhere else (GitHub Pages, say), set APP_URL to its address: this server then only carries rooms and sends visitors there.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, normalize, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzip } from 'node:zlib';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import { WebSocketServer } from 'ws';
import { diff, patch } from './public/js/patch.js';
import { serve } from './board.js';
import { ice, lines, open, enter, leave, spent } from './relay.js';
import { slips, takeBack } from './purse.js';
import * as video from './sfu.js';

const APP = /^https?:\/\//.test(process.env.APP_URL || '') ? process.env.APP_URL : ''; const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), 'public'), PORT = Number(process.env.PORT) || 8080, zip = promisify(gzip);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.bin': 'application/octet-stream', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8' };
const cache = new Map();                          // path -> { at, tag, raw, gz }

async function load(path) {
  const s = await stat(path); if (!s.isFile()) throw new Error('not a file'); const c = cache.get(path); if (c && c.at === s.mtimeMs) return c;
  const raw = await readFile(path), e = { at: s.mtimeMs, tag: '"' + createHash('sha1').update(raw).digest('base64url').slice(0, 20) + '"', raw, gz: null }; if (!/\.(webp|png|woff2)$/.test(path)) { const z = await zip(raw, { level: 7 }); if (z.length < raw.length * .95) e.gz = z; } cache.set(path, e); return e;
}
const server = createServer(async (req, res) => {
  const head = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin' };
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p === '/board') return await serve(req, res, head, zip);
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, head); return res.end(); }
    if (p === '/healthz') { res.writeHead(200, { ...head, 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }); return res.end('ok'); } if (APP) { res.writeHead(302, { ...head, Location: APP }); return res.end(); } if (p.endsWith('/')) p += 'index.html';
    const path = normalize(join(ROOT, p)); if (path !== ROOT && !path.startsWith(ROOT + sep)) { res.writeHead(403, head); return res.end(); }
    const f = await load(path), ext = extname(path); Object.assign(head, { 'Content-Type': TYPES[ext] || 'application/octet-stream', ETag: f.tag, 'Cache-Control': /\.(bin|webp|png|woff2)$/.test(ext) ? 'public, max-age=604800' : 'no-cache', Vary: 'Accept-Encoding' });
    if (req.headers['if-none-match'] === f.tag) { res.writeHead(304, head); return res.end(); }
    const gz = f.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || ''), body = gz ? f.gz : f.raw; if (gz) head['Content-Encoding'] = 'gzip'; head['Content-Length'] = body.length; res.writeHead(200, head); res.end(req.method === 'HEAD' ? undefined : body);
  } catch { if (res.headersSent) return res.end(); res.writeHead(404, { ...head, 'Content-Type': 'text/plain' }); res.end('Not found'); }
});

// ---------- rooms ----------
// Each person keeps one small state object in their room and hears about everyone else's: whole when somebody new arrives, then only
// what changed. The lobby is the list of open rooms. Anyone may look at it, so there it is only passed on who has a room to show.
// People in a call also send each other messages (to one, or to several at once; a long one to many counts as several), and the one who opened the room can lock it or show somebody out (rule).
// For the video server they send requests (sfu, numbered by n), see sfu.js. The other two apps, Metabolis and PhysioQuest, use these rooms for their calls.
const MAX_PEOPLE = Number(process.env.MAX_PEOPLE) || 80, MAX_LOOKING = 3000, MAX_STATE = 8192, MAX_NOTE = 14000, LOBBY = '_lobby', NAME = /^[a-z0-9_]{1,12}$/, ID = /^[a-z0-9]{6,24}$/, KEY = /^[\w-]{8,64}$/, key = x => typeof x === 'string' && KEY.test(x) ? x : '';
const wss = new WebSocketServer({ noServer: true, maxPayload: 16384 }), rooms = new Map(), obj = x => x !== null && typeof x === 'object' && !Array.isArray(x), send = (w, m) => { if (w.readyState === 1) w.send(typeof m === 'string' ? m : JSON.stringify(m)); };
const room = n => { let r = rooms.get(n); if (!r) rooms.set(n, r = { name: n, people: new Map(), dirty: new Set(), gone: new Set(), timer: 0 }); return r; }, seen = (r, x) => r.name !== LOBBY || !!x.s.rm;
const tell = (r, id) => { if (id) r.dirty.add(id); r.timer ||= setTimeout(flush, 45, r); };
function flush(r) {
  clearTimeout(r.timer); r.timer = 0; const p = [], gone = [...r.gone].filter(id => !r.people.has(id)); for (const id of r.dirty) { const x = r.people.get(id); if (!x) continue; if (!x.shown) p.push({ id, s: x.s }); else { const d = diff(x.shown, x.s); if (d) p.push({ id, d }); } x.shown = x.s; }
  r.dirty.clear(); r.gone.clear(); if (!p.length && !gone.length) return; const all = JSON.stringify({ t: 'up', p, gone }), own = new Set(p.map(q => q.id)); for (const [id, x] of r.people) { if (!own.has(id)) send(x.ws, all); else { const rest = p.filter(q => q.id !== id); if (rest.length || gone.length) send(x.ws, { t: 'up', p: rest, gone }); } }
}
server.on('upgrade', (req, sock, head) => { const p = String(req.url).split('?')[0], w = p === '/ws' ? wss : p === '/av' ? lines : null; if (!w) return sock.destroy(); w.handleUpgrade(req, sock, head, ws => w.emit('connection', ws, req)); }); open(rooms);
wss.on('connection', (ws, req) => {
  let r = null, id = '', left = 60, notes = 400; const may = video.welcome(req.headers.origin, req.headers.host); ws.alive = true; ws.on('pong', () => { ws.alive = true; }); const refill = setInterval(() => { left = 60; notes = Math.min(400, notes + 60); }, 1000), late = setTimeout(() => ws.close(), 15000);
  const join = m => {
    if (!NAME.test(m.room) || !ID.test(m.id) || !obj(m.s)) return ws.close(); const no = t => { send(ws, { t }); ws.close(); }, q = room(m.room), old = q.people.get(m.id), dev = key(m.dev), k = key(m.k); if (old && old.k !== k) return no('full'); if (q.out?.has(m.id) || dev && q.out?.has(dev)) return no('out'); if (!old && q.lock && !q.lock.has(m.id)) return no('locked'); takeBack(m.u);
    if (!old && q.people.size >= (q.name === LOBBY ? MAX_LOOKING : MAX_PEOPLE)) { send(ws, { t: 'full' }); return ws.close(); }
    clearTimeout(late); if (q.timer) flush(q); r = q; id = m.id; const me = { ws, s: m.s, shown: old?.shown, k, dev, sfu: old?.sfu || q.away?.get(id)?.sfu }; q.away?.delete(id); r.people.set(id, me); if (old && old.ws !== ws) old.ws.terminate(); if (q.name !== LOBBY) enter(q, id, me, old); send(ws, { t: 'peers', you: id, can: may && video.ready() ? 3 : 2, video: video.state(may), spent: spent() ? 1 : undefined, key: me.key, u: slips(), peers: [...r.people].filter(([k, x]) => k === id || seen(r, x)).map(([k, x]) => ({ id: k, s: x.s })) }); if (seen(r, me) || me.shown) tell(r, id);
  };
  // the first who brings a key owns the room. After a restart the server has forgotten him, so his phone says it again, with the list of who is in
  const rule = m => {
    const own = key(m.own); if (!own || r.name === LOBBY) return; r.own ||= own; if (r.own !== own) return; clearTimeout(r.free); r.people.get(id).boss = true; if (m.lock !== undefined) r.lock = m.lock ? new Set([...r.people.keys(), ...(Array.isArray(m.in) ? m.in : []).filter(x => ID.test(x)).slice(0, 200)]) : null;
    for (const x of (Array.isArray(m.out) ? m.out : []).slice(0, 50)) { if (!ID.test(x) || x === id) continue; (r.out ||= new Set()).add(x); r.lock?.delete(x); const y = r.people.get(x); if (y) { if (y.dev) r.out.add(y.dev); video.cut(y); send(y.ws, { t: 'out' }); y.ws.close(); } }
  };
  ws.on('message', buf => {
    const note = /^{"t":"(to|sfu)"/.test(buf.subarray(0, 10).toString()); if (buf.length > (note ? MAX_NOTE : MAX_STATE) || (note ? notes-- : left--) <= 0) return; let m; try { m = JSON.parse(buf); } catch { return; } if (!obj(m)) return; if (m.t === 'hi') return send(ws, '{"t":"hi"}'); if (m.t === 'join' && !r) return join(m); const me = r?.people.get(id); if (me?.ws === ws && r.name !== LOBBY) { if (m.t === 'to') { const t = JSON.stringify({ t: 'to', from: id, d: m.d }), L = Array.isArray(m.to) ? m.to.slice(0, MAX_PEOPLE) : [m.to]; notes -= Math.floor(L.length * t.length / MAX_NOTE); for (const k of L) send(r.people.get(k)?.ws || {}, t); return; } if (m.t === 'sfu') { const back = a => send(ws, { t: 'sfu', n: m.n, ...a }); return may ? void video.answer(r, id, me, m).then(back, e => back({ no: e.no || 'api', why: String(e.message).slice(0, 160) })) : back({ no: 'off' }); } if (m.t === 'ice') return void ice().then(s => send(ws, { t: 'ice', s })); if (m.t === 'rule') return rule(m); } if (m.t !== 'set' || me?.ws !== ws || !obj(m.d)) return;
    const s = patch(me.s, m.d); if (JSON.stringify(s).length > MAX_STATE) return ws.close(); const was = seen(r, me); me.s = s; if (was || seen(r, me)) tell(r, id);
  });
  // a phone's line to the video server outlives its line to this one, so what it takes there is still counted for a while (away)
  ws.on('close', () => { clearInterval(refill); clearTimeout(late); const me = r?.people.get(id); if (me?.ws !== ws) return; r.people.delete(id); if (r.name !== LOBBY) leave(r, me); if (me.sfu?.takes.size) (r.away ||= new Map()).set(id, { sfu: me.sfu, at: Date.now() }); if (me.boss) { const q = r; clearTimeout(q.free); q.free = setTimeout(() => { q.own = ''; q.lock = null; }, 120000); q.free.unref(); }   // nobody stays locked out by somebody who is gone
    if (seen(r, me)) { r.gone.add(id); tell(r); } if (!r.people.size) { clearTimeout(r.timer); rooms.delete(r.name); } }); ws.on('error', () => {});
});
video.count(rooms, r => { const m = { t: 'u', u: slips(), can: video.ready() ? undefined : 2 }; for (const x of r.people.values()) send(x.ws, m); });
setInterval(() => { for (const w of [...wss.clients, ...lines.clients]) { if (!w.alive) { w.terminate(); continue; } w.alive = false; w.ping(); } }, 15000).unref();
server.listen(PORT, () => console.log(APP ? `Bodybase rooms are open on port ${PORT}. The app is at ${APP}` : `Bodybase is running at http://localhost:${PORT}`));
