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

const APP = /^https?:\/\//.test(process.env.APP_URL || '') ? process.env.APP_URL : ''; const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), 'public'), PORT = Number(process.env.PORT) || 8080, zip = promisify(gzip);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.bin': 'application/octet-stream', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8' };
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
const MAX_PEOPLE = Number(process.env.MAX_PEOPLE) || 80, MAX_LOOKING = 3000, MAX_STATE = 8192, LOBBY = '_lobby', NAME = /^[a-z0-9_]{1,12}$/, ID = /^[a-z0-9]{6,24}$/;
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16384 }), rooms = new Map(), obj = x => x !== null && typeof x === 'object' && !Array.isArray(x), send = (w, m) => { if (w.readyState === 1) w.send(typeof m === 'string' ? m : JSON.stringify(m)); };
const room = n => { let r = rooms.get(n); if (!r) rooms.set(n, r = { name: n, people: new Map(), dirty: new Set(), gone: new Set(), timer: 0 }); return r; }, seen = (r, x) => r.name !== LOBBY || !!x.s.rm;
const tell = (r, id) => { if (id) r.dirty.add(id); r.timer ||= setTimeout(flush, 45, r); };
function flush(r) {
  clearTimeout(r.timer); r.timer = 0; const p = [], gone = [...r.gone].filter(id => !r.people.has(id)); for (const id of r.dirty) { const x = r.people.get(id); if (!x) continue; if (!x.shown) p.push({ id, s: x.s }); else { const d = diff(x.shown, x.s); if (d) p.push({ id, d }); } x.shown = x.s; }
  r.dirty.clear(); r.gone.clear(); if (!p.length && !gone.length) return; const all = JSON.stringify({ t: 'up', p, gone }), own = new Set(p.map(q => q.id)); for (const [id, x] of r.people) { if (!own.has(id)) send(x.ws, all); else { const rest = p.filter(q => q.id !== id); if (rest.length || gone.length) send(x.ws, { t: 'up', p: rest, gone }); } }
}
wss.on('connection', ws => {
  let r = null, id = '', left = 60; ws.alive = true; ws.on('pong', () => { ws.alive = true; }); const refill = setInterval(() => { left = 60; }, 1000), late = setTimeout(() => ws.close(), 15000);
  const join = m => {
    if (!NAME.test(m.room) || !ID.test(m.id) || !obj(m.s)) return ws.close(); const q = room(m.room), old = q.people.get(m.id); if (!old && q.people.size >= (q.name === LOBBY ? MAX_LOOKING : MAX_PEOPLE)) { send(ws, { t: 'full' }); return ws.close(); }
    clearTimeout(late); if (q.timer) flush(q); r = q; id = m.id; const me = { ws, s: m.s, shown: old?.shown }; r.people.set(id, me); if (old && old.ws !== ws) old.ws.terminate(); send(ws, { t: 'peers', you: id, peers: [...r.people].filter(([k, x]) => k === id || seen(r, x)).map(([k, x]) => ({ id: k, s: x.s })) }); if (seen(r, me) || me.shown) tell(r, id);
  };
  ws.on('message', buf => {
    if (left-- <= 0 || buf.length > MAX_STATE) return; let m; try { m = JSON.parse(buf); } catch { return; } if (!obj(m)) return; if (m.t === 'hi') return send(ws, '{"t":"hi"}'); if (m.t === 'join' && !r) return join(m); const me = r?.people.get(id); if (m.t !== 'set' || me?.ws !== ws || !obj(m.d)) return;
    const s = patch(me.s, m.d); if (JSON.stringify(s).length > MAX_STATE) return ws.close(); const was = seen(r, me); me.s = s; if (was || seen(r, me)) tell(r, id);
  });
  ws.on('close', () => { clearInterval(refill); clearTimeout(late); const me = r?.people.get(id); if (me?.ws !== ws) return; r.people.delete(id); if (seen(r, me)) { r.gone.add(id); tell(r); } if (!r.people.size) { clearTimeout(r.timer); rooms.delete(r.name); } }); ws.on('error', () => {});
});
setInterval(() => { for (const w of wss.clients) { if (!w.alive) { w.terminate(); continue; } w.alive = false; w.ping(); } }, 15000).unref();
server.listen(PORT, () => console.log(APP ? `Bodybase rooms are open on port ${PORT}. The app is at ${APP}` : `Bodybase is running at http://localhost:${PORT}`));
