// Rooms. One interface, three ways to reach people:
//   the claude.ai room (when published as an artifact), a WebSocket server (when self-hosted), or other tabs on this device.
// A room holds one small state object per person. Nobody's word is trusted: it is all shown as plain text.
const MINE = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export const code = () => [...crypto.getRandomValues(new Uint8Array(4))].map(b => 'ABCDEFGHJKLMNPQRTUVWXY34679'[b % 27]).join('');
export const clean = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

async function viaClaude(name) {
  const room = await globalThis.claude?.use?.('room').catch(() => null); if (!room) return null; let r = room, lobby = false, tag = {}; if (name !== '_lobby') { try { r = await room.join('bb-' + name.toLowerCase()); } catch (e) { if (e?.code === 'upstream_error') await new Promise(f => setTimeout(f, 900)), r = await room.join('bb-' + name.toLowerCase()).catch(() => null); else r = null; if (!r) { r = room; lobby = true; tag = { rk: name }; } } }
  const subs = new Set(), mine = { ...tag }; let offs = [], dead = false, tries = 0; const read = () => r.peers().filter(p => p.kind === 'viewer' && (!lobby || p.presence.rk === name)).map(p => ({ id: p.peer, me: p.sameTab, by: p.by, s: p.presence })), tell = x => subs.forEach(f => f(x));
  const listen = () => { offs = [r.onPeers(() => { tries = 0; tell(read()); }, async e => {   // a named room can end on its own; join it again before giving up
    offs.forEach(f => f()); if (dead) return; if (lobby || r === room || !['upstream_error', 'limit_reached'].includes(e?.code) || tries++ > 4) { dead = true; return tell(null); } await new Promise(f => setTimeout(f, 700 * tries)); if (dead) return; try { r = await room.join('bb-' + name.toLowerCase()); await r.presence(mine).catch(() => {}); listen(); } catch { dead = true; tell(null); } })]; }; listen(); if (lobby) r.presence(tag);
  return { kind: 'claude', name, id: () => r.peers().find(p => p.sameTab)?.peer || MINE, peers: read, set: p => { for (const k in p) if (p[k] === null) delete mine[k]; else mine[k] = p[k]; return dead ? Promise.resolve() : r.presence(p).catch(() => {}); }, on: f => { subs.add(f); queueMicrotask(() => f(read())); return () => subs.delete(f); }, leave: () => { dead = true; offs.forEach(f => f()); return lobby || r === room ? r.presence(Object.fromEntries(Object.keys(mine).map(k => [k, null]))).catch(() => {}) : r.leave().catch(() => {}); } };
}
function viaSocket(name, url) {
  return new Promise((ok, no) => {
    const subs = new Set(), P = new Map(); let ws, mine = {}, open = false, shut = false, id = MINE, q = 0, tries = 0, lost = 0; const list = () => [...P].map(([k, s]) => ({ id: k, me: k === id, by: null, s: k === id ? mine : s })), tell = () => subs.forEach(f => f(list())), push = () => { q = 0; if (ws.readyState === 1) ws.send(JSON.stringify({ t: 'set', s: mine })); };
    const api = { kind: 'server', name, id: () => id, peers: list, set: p => { for (const k in p) if (p[k] === null) delete mine[k]; else mine[k] = p[k]; if (!q) q = setTimeout(push, 40); tell(); return Promise.resolve(); }, on: f => { subs.add(f); queueMicrotask(() => f(list())); return () => subs.delete(f); }, leave: async () => { shut = true; subs.clear(); ws.close(); } };
    const dial = () => { ws = new WebSocket(url); ws.onopen = () => ws.send(JSON.stringify({ t: 'join', room: name, id: MINE, s: mine })); ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.t === 'full') return no(new Error('full')); if (m.t === 'peers') { id = m.you; P.clear(); for (const x of m.peers) P.set(x.id, x.s); tries = 0; lost = 0; if (!open) { open = true; clearTimeout(t); ok(api); } } else if (m.t === 'up') { for (const x of m.p || []) P.set(x.id, x.s); for (const x of m.gone || []) P.delete(x); } tell(); }; ws.onclose = () => { if (shut) return; if (!open) return no(new Error('socket')); lost ||= Date.now(); if (Date.now() - lost > 25000) { shut = true; subs.forEach(f => f(null)); return; } setTimeout(dial, Math.min(6000, 400 * 2 ** tries++)); }; };
    const t = setTimeout(() => { if (!open) { shut = true; ws.close(); no(new Error('timeout')); } }, 7000); dial();
  });
}
function viaTabs(name) {                           // other tabs of this browser: enough to practise and to test
  const ch = new BroadcastChannel('bb-' + name), P = new Map(), subs = new Set(), mine = {}; let q = 0; const born = Date.now(), list = () => [{ id: MINE, me: true, by: null, s: mine }, ...[...P].map(([id, p]) => ({ id, me: false, by: null, s: p.s }))], tell = () => subs.forEach(f => f(list())), send = () => { q = 0; ch.postMessage({ id: MINE, s: JSON.parse(JSON.stringify(mine)) }); };
  ch.onmessage = e => { const m = e.data; if (m.bye) P.delete(m.id); else { const fresh = !P.has(m.id); P.set(m.id, { s: m.s, at: Date.now() }); if (fresh) send(); } tell(); }; const beat = setInterval(() => { send(); let ch2 = false; for (const [id, p] of P) if (Date.now() - p.at > 6500) { P.delete(id); ch2 = true; } if (ch2) tell(); }, 2000); const bye = () => ch.postMessage({ id: MINE, bye: 1 }); addEventListener('pagehide', bye); send();
  return { kind: 'device', name, id: () => MINE, peers: list, set: p => { for (const k in p) if (p[k] === null) delete mine[k]; else mine[k] = p[k]; if (!q) q = setTimeout(send, 33); tell(); return Promise.resolve(); }, on: f => { subs.add(f); queueMicrotask(() => f(list())); return () => subs.delete(f); }, leave: async () => { bye(); clearInterval(beat); removeEventListener('pagehide', bye); subs.clear(); ch.close(); } };
}
export async function openRoom(name) {
  if (globalThis.claude?.use) return Promise.race([viaClaude(name), new Promise(f => setTimeout(() => f(null), 14000))]).catch(() => null);       // inside Claude there is one road, or none
  const url = globalThis.BODYBASE_WS || (globalThis.BODYBASE_HOSTED ? `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws` : null); if (url) return viaSocket(name, url).catch(() => null); return viaTabs(name);
}
