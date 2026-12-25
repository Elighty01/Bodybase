// Bodybase server: serves the app and carries live rooms over WebSocket.
//   npm install && npm start        then open http://localhost:8080
// Nothing is stored. A room is only the people in it, and it is forgotten when they leave.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, normalize, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzip } from 'node:zlib';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import { WebSocketServer } from 'ws';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), 'public'), PORT = Number(process.env.PORT) || 8080, zip = promisify(gzip);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.bin': 'application/octet-stream', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8' };
const cache = new Map();                          // path -> { at, tag, raw, gz }

async function load(path) {
  const s = await stat(path); if (!s.isFile()) throw new Error('not a file'); const c = cache.get(path); if (c && c.at === s.mtimeMs) return c;
  const raw = await readFile(path), e = { at: s.mtimeMs, tag: '"' + createHash('sha1').update(raw).digest('base64url').slice(0, 20) + '"', raw, gz: null }; if (!/\.(webp|png|woff2)$/.test(path)) { const z = await zip(raw, { level: 7 }); if (z.length < raw.length * .95) e.gz = z; } cache.set(path, e); return e;
}
const server = createServer(async (req, res) => {
  const head = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin' };
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, head); return res.end(); }
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p === '/healthz') { res.writeHead(200, head); return res.end('ok'); } if (p.endsWith('/')) p += 'index.html';
    const path = normalize(join(ROOT, p)); if (path !== ROOT && !path.startsWith(ROOT + sep)) { res.writeHead(403, head); return res.end(); }
    const f = await load(path), ext = extname(path); Object.assign(head, { 'Content-Type': TYPES[ext] || 'application/octet-stream', ETag: f.tag, 'Cache-Control': /\.(bin|webp|png|woff2)$/.test(ext) ? 'public, max-age=604800' : 'no-cache', Vary: 'Accept-Encoding' });
    if (req.headers['if-none-match'] === f.tag) { res.writeHead(304, head); return res.end(); }
    const gz = f.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || ''), body = gz ? f.gz : f.raw; if (gz) head['Content-Encoding'] = 'gzip'; head['Content-Length'] = body.length; res.writeHead(200, head); res.end(req.method === 'HEAD' ? undefined : body);
  } catch { res.writeHead(404, { ...head, 'Content-Type': 'text/plain' }); res.end('Not found'); }
});

// ---------- rooms ----------
const MAX_PEOPLE = Number(process.env.MAX_PEOPLE) || 80, MAX_STATE = 8192, rooms = new Map(); const NAME = /^[a-z0-9_]{1,12}$/, ID = /^[a-z0-9]{6,24}$/;
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16384 }), send = (w, m) => { if (w.readyState === 1) w.send(JSON.stringify(m)); };
const room = n => { let r = rooms.get(n); if (!r) rooms.set(n, r = { people: new Map(), dirty: new Set(), gone: new Set(), timer: 0 }); return r; };
function tell(name, r) { if (r.timer) return; r.timer = setTimeout(() => { r.timer = 0; const p = [...r.dirty].filter(id => r.people.has(id)).map(id => ({ id, s: r.people.get(id).s })), gone = [...r.gone].filter(id => !r.people.has(id)); r.dirty.clear(); r.gone.clear(); if (!p.length && !gone.length) return; for (const [id, x] of r.people) { const mine = p.filter(q => q.id !== id); if (mine.length || gone.length) send(x.ws, { t: 'up', p: mine, gone }); } }, 45); }
wss.on('connection', ws => {
  let name = '', id = '', left = 60; ws.alive = true; ws.on('pong', () => { ws.alive = true; }); const refill = setInterval(() => { left = 60; }, 1000);
  ws.on('message', buf => {
    if (left-- <= 0) return; let m; try { m = JSON.parse(buf); } catch { return; } if (!m || typeof m.s !== 'object' || m.s === null || Array.isArray(m.s) || buf.length > MAX_STATE) return;
    if (m.t === 'join' && !name) { if (!NAME.test(m.room) || !ID.test(m.id)) return ws.close(); const r = room(m.room); if (r.people.size >= MAX_PEOPLE && !r.people.has(m.id)) { send(ws, { t: 'full' }); return ws.close(); } name = m.room; id = m.id; const old = r.people.get(id); r.people.set(id, { ws, s: m.s }); if (old && old.ws !== ws) old.ws.terminate(); r.dirty.add(id); send(ws, { t: 'peers', you: id, peers: [...r.people].map(([k, x]) => ({ id: k, s: x.s })) }); tell(name, r); }
    else if (m.t === 'set' && name) { const r = rooms.get(name), me = r?.people.get(id); if (me?.ws === ws) { me.s = m.s; r.dirty.add(id); tell(name, r); } }
  });
  ws.on('close', () => { clearInterval(refill); const r = rooms.get(name); if (r?.people.get(id)?.ws === ws) { r.people.delete(id); r.gone.add(id); tell(name, r); if (!r.people.size) { clearTimeout(r.timer); rooms.delete(name); } } }); ws.on('error', () => {});
});
setInterval(() => { for (const w of wss.clients) { if (!w.alive) { w.terminate(); continue; } w.alive = false; w.ping(); } }, 15000).unref();
server.listen(PORT, () => console.log(`Bodybase is running at http://localhost:${PORT}`));
