// Rooms. One interface, three ways to reach people:
//   the claude.ai room (when published as an artifact), a WebSocket server (when self-hosted), or other tabs on this device.
// A copy on a plain web host such as GitHub Pages has no server of its own, so config.json can name a room server that runs elsewhere.
// A room holds one small state object per person. Nobody's word is trusted: it is all shown as plain text.
import { diff, patch } from './patch.js';
const MINE = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export const code = () => [...crypto.getRandomValues(new Uint8Array(4))].map(b => 'ABCDEFGHJKLMNPQRTUVWXY34679'[b % 27]).join('');
export const clean = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

export const hosted = !!globalThis.BODYBASE_HOSTED && !globalThis.claude?.use; export let server = null;   // once ready, on a web host: where the room server is, or none: true when nobody has set one up
function where(a) {
  a = String(a || '').trim(); if (/^(none|off)$/i.test(a)) return { none: true }; a = a.replace(/^\w+:\/\//, '').replace(/\/+(ws\/*)?$/, ''); if (!a) return { ws: `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws` };
  const s = /^(localhost|127\.|\[::1\])/.test(a) ? '' : 's'; return { far: true, ws: `ws${s}://${a}/ws`, web: `http${s}://${a}` };
}
export const ready = hosted ? (async () => {     // config.json is asked for each time, so a room server added later is found at the next visit
  const K = 'bodybase.rooms'; let a = null; try { const r = await fetch('config.json', { cache: 'no-cache' }); if (r.ok) a = String((await r.json()).rooms || ''); } catch { /* no connection */ } try { if (a === null) a = localStorage.getItem(K); else localStorage.setItem(K, a); } catch { /* private mode */ } server = where(a);
})() : Promise.resolve();
export const wake = () => ready.then(() => { if (server?.far) fetch(server.web + '/healthz', { cache: 'no-store' }).catch(() => {}); });   // a free room server sleeps between classes; one small request starts it

async function viaClaude(name) {
  const room = await globalThis.claude?.use?.('room').catch(() => null); if (!room) return null; let r = room, lobby = false, tag = {}; if (name !== '_lobby') { try { r = await room.join('bb-' + name.toLowerCase()); } catch (e) { if (e?.code === 'upstream_error') await new Promise(f => setTimeout(f, 900)), r = await room.join('bb-' + name.toLowerCase()).catch(() => null); else r = null; if (!r) { r = room; lobby = true; tag = { rk: name }; } } }
  const subs = new Set(), mine = { ...tag }; let offs = [], dead = false, tries = 0; const read = () => r.peers().filter(p => p.kind === 'viewer' && (!lobby || p.presence.rk === name)).map(p => ({ id: p.peer, me: p.sameTab, by: p.by, s: p.presence })), tell = x => subs.forEach(f => f(x));
  const listen = () => { offs = [r.onPeers(() => { tries = 0; tell(read()); }, async e => {   // a named room can end on its own; join it again before giving up
    offs.forEach(f => f()); if (dead) return; if (lobby || r === room || !['upstream_error', 'limit_reached'].includes(e?.code) || tries++ > 4) { dead = true; return tell(null); } await new Promise(f => setTimeout(f, 700 * tries)); if (dead) return; try { r = await room.join('bb-' + name.toLowerCase()); await r.presence(mine).catch(() => {}); listen(); } catch { dead = true; tell(null); } })]; }; listen(); if (lobby) r.presence(tag);
  return { kind: 'claude', name, id: () => r.peers().find(p => p.sameTab)?.peer || MINE, peers: read, set: p => { for (const k in p) if (p[k] === null) delete mine[k]; else mine[k] = p[k]; return dead ? Promise.resolve() : r.presence(p).catch(() => {}); }, on: f => { subs.add(f); queueMicrotask(() => f(read())); return () => subs.delete(f); }, leave: () => { dead = true; offs.forEach(f => f()); return lobby || r === room ? r.presence(Object.fromEntries(Object.keys(mine).map(k => [k, null]))).catch(() => {}) : r.leave().catch(() => {}); } };
}
function viaSocket(name, at, slow) {               // slow() is called when the first answer takes a while
  return new Promise((ok, no) => {
    const subs = new Set(), P = new Map(), HI = '{"t":"hi"}'; let ws, mine = {}, sent = {}, open = false, shut = false, id = MINE, q = 0, tries = 0, lost = 0, beat = 0, again = 0, heard = 0;
    const list = () => [...P].map(([k, s]) => ({ id: k, me: k === id, by: null, s: k === id ? mine : s })), tell = () => subs.forEach(f => f(list())), copy = () => { sent = JSON.parse(JSON.stringify(mine)); }, push = () => { q = 0; if (ws.readyState !== 1) return; const d = diff(sent, mine); if (d) { ws.send(JSON.stringify({ t: 'set', d })); copy(); } };
    const end = () => { shut = true; clearTimeout(t); clearTimeout(t2); clearTimeout(again); clearInterval(beat); removeEventListener('online', back); document.removeEventListener('visibilitychange', back); ws?.close(); }, fail = why => { end(); no(new Error(why)); };
    const api = { kind: 'server', name, id: () => id, peers: list, set: p => { for (const k in p) if (p[k] === null) delete mine[k]; else mine[k] = p[k]; if (!q) q = setTimeout(push, 40); tell(); return Promise.resolve(); }, on: f => { subs.add(f); queueMicrotask(() => f(list())); return () => subs.delete(f); }, leave: async () => { subs.clear(); end(); }, down: () => lost > 0 };
    const redial = ms => { clearTimeout(again); again = setTimeout(dial, ms); };
    function dial() {
      if (shut) return; let w; try { w = ws = new WebSocket(at.ws); } catch { return fail('address'); } w.onopen = () => { w.send(JSON.stringify({ t: 'join', room: name, id: MINE, s: mine })); copy(); };
      w.onmessage = e => { if (w !== ws || shut) return; heard = Date.now(); let m; try { m = JSON.parse(e.data); } catch { return; } if (m.t === 'full') return open ? 0 : fail('full'); if (m.t === 'hi') return; if (m.t === 'peers') { id = m.you; P.clear(); for (const x of m.peers) P.set(x.id, x.s); tries = 0; lost = 0; if (!open) { open = true; clearTimeout(t); clearTimeout(t2); ok(api); } } else if (m.t === 'up') { for (const x of m.p || []) P.set(x.id, x.s || patch(P.get(x.id) || {}, x.d)); for (const x of m.gone || []) P.delete(x); } tell(); };
      w.onclose = () => { if (shut || w !== ws) return; if (!open) return at.far && navigator.onLine ? redial(2500) : fail('socket'); if (document.hidden) lost = Date.now(); lost ||= Date.now(); if (Date.now() - lost > (at.far ? 9e4 : 25000)) { const all = [...subs]; end(); return all.forEach(f => f(null)); } redial(Math.min(6000, 400 * 2 ** tries++)); if (tries > 2) tell(); };
    }
    function back() {                              // the phone was put away or changed network: check the line at once instead of waiting for it to time out
      if (document.hidden || !open || shut) return; lost = tries = 0; if (ws.readyState > 1) return dial(); if (ws.readyState) { const w = ws, since = Date.now(); w.send(HI); setTimeout(() => { if (w === ws && !shut && heard < since) { w.onclose = null; w.close(); dial(); } }, 5000); }
    }
    const t = setTimeout(() => fail('timeout'), at.far ? 1e5 : 7000), t2 = slow && at.far ? setTimeout(slow, 2200) : 0; addEventListener('online', back); document.addEventListener('visibilitychange', back);
    if (at.far && name !== '_lobby') beat = setInterval(() => { if (ws.readyState === 1) ws.send(HI); }, 24e4);   // people who only listen still count as a class, so the server stays awake
    dial();
  });
}
function viaTabs(name) {                           // other tabs of this browser: enough to practise and to test
  const ch = new BroadcastChannel('bb-' + name), P = new Map(), subs = new Set(), mine = {}; let q = 0; const born = Date.now(), list = () => [{ id: MINE, me: true, by: null, s: mine }, ...[...P].map(([id, p]) => ({ id, me: false, by: null, s: p.s }))], tell = () => subs.forEach(f => f(list())), send = () => { q = 0; ch.postMessage({ id: MINE, s: JSON.parse(JSON.stringify(mine)) }); };
  ch.onmessage = e => { const m = e.data; if (m.bye) P.delete(m.id); else { const fresh = !P.has(m.id); P.set(m.id, { s: m.s, at: Date.now() }); if (fresh) send(); } tell(); }; const beat = setInterval(() => { send(); let ch2 = false; for (const [id, p] of P) if (Date.now() - p.at > 6500) { P.delete(id); ch2 = true; } if (ch2) tell(); }, 2000); const bye = () => ch.postMessage({ id: MINE, bye: 1 }); addEventListener('pagehide', bye); send();
  return { kind: 'device', name, id: () => MINE, peers: list, set: p => { for (const k in p) if (p[k] === null) delete mine[k]; else mine[k] = p[k]; if (!q) q = setTimeout(send, 33); tell(); return Promise.resolve(); }, on: f => { subs.add(f); queueMicrotask(() => f(list())); return () => subs.delete(f); }, leave: async () => { bye(); clearInterval(beat); removeEventListener('pagehide', bye); subs.clear(); ch.close(); } };
}
export async function openRoom(name, slow) {        // null, or an error that says why, when there is no way in
  if (globalThis.claude?.use) return Promise.race([viaClaude(name), new Promise(f => setTimeout(() => f(null), 14000))]).catch(() => null);       // inside Claude there is one road, or none
  if (!hosted) return viaTabs(name); await ready; if (server.none) return null; return viaSocket(name, server, slow);
}
