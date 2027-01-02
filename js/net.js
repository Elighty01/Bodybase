// Rooms. One interface, three ways to reach people:
//   the claude.ai room (when published as an artifact), a WebSocket server (when self-hosted), or other tabs on this device.
// A copy on a plain web host such as GitHub Pages has no server of its own, so config.json can name a room server that runs elsewhere.
// A room holds one small state object per person. Nobody's word is trusted: it is all shown as plain text.
import { diff, patch } from './patch.js';
const MINE = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4), rnd = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => (b % 36).toString(36)).join(''), kept = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
const PASS = rnd(16); let DEV = kept('bodybase.dev'); if (!DEV) keep('bodybase.dev', DEV = rnd(16));      // known to the room server only: this page, so nobody else can sit down in its place, and this phone, so somebody shown out stays out
export const WEB = 'https://elighty01.github.io/Bodybase/';                    // the web version, for what the version inside Claude cannot do: calls
export const STUN = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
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
    const ears = new Set(), news = new Set(), text = m => ws?.readyState === 1 && (ws.send(JSON.stringify(m)), true), asks = new Map(), deny = (n, no, why) => { const a = asks.get(n); if (!a) return; asks.delete(n); clearTimeout(a.t); a.no(Object.assign(new Error(why || no), { no })); }, drop = why => { for (const n of [...asks.keys()]) deny(n, 'line', why); }; let count = 0; let can = 0, seen = null, icing = null, key = '', law = null, wanted = { a: 0, v: 0 }, asked = null, spent = false;      // for calls: what this server can do, and what others need from us
    const list = () => [...P].map(([k, s]) => ({ id: k, me: k === id, by: null, s: k === id ? mine : s })), tell = () => subs.forEach(f => f(list())), copy = () => { sent = JSON.parse(JSON.stringify(mine)); }, push = () => { q = 0; if (ws.readyState !== 1) return; const d = diff(sent, mine); if (d) { ws.send(JSON.stringify({ t: 'set', d })); copy(); } };
    const end = () => { shut = true; clearTimeout(t); clearTimeout(t2); clearTimeout(again); clearInterval(beat); removeEventListener('online', back); document.removeEventListener('visibilitychange', back); drop('over'); ws?.close(); }, fail = why => { end(); no(new Error(why)); };
    const api = { kind: 'server', name, id: () => id, peers: list, set: p => { for (const k in p) if (p[k] === null) delete mine[k]; else mine[k] = p[k]; if (!q) q = setTimeout(push, 40); tell(); return Promise.resolve(); }, on: f => { subs.add(f); queueMicrotask(() => f(list())); return () => subs.delete(f); }, leave: async () => { subs.clear(); ears.clear(); news.clear(); end(); }, down: () => lost > 0,
      // for calls. An older server knows none of this: then can() is 0
      can: () => can, video: () => seen, tell: (to, d) => text({ t: 'to', to, d }), hear: f => { ears.add(f); return () => ears.delete(f); }, line: () => ({ url: at.ws.replace(/\/ws$/, '/av'), room: name, id: MINE, key }), wanted: () => wanted, spent: () => spent, news: f => { news.add(f); return () => news.delete(f); }, ask: (op, d) => new Promise((ok, no) => { const n = ++count; asks.set(n, { ok, no, t: setTimeout(deny, 12000, n, 'line', 'the class server did not answer') }); if (!text({ t: 'sfu', n, op, ...d })) deny(n, 'line', 'no line to the class server'); }),      // a question about the video server, see sfu.js
      rule: r => { law = { ...law, ...r }; text({ t: 'rule', ...law }); if (law.out) law = { ...law, out: undefined }; },
      ice: () => can < 2 ? Promise.resolve(STUN) : icing ||= new Promise(f => { const t = setTimeout(() => f(STUN), 3000); asked = s => { clearTimeout(t); f(Array.isArray(s) && s.length ? s : STUN); }; text({ t: 'ice' }); }).finally(() => { icing = null; }) };
    const redial = ms => { clearTimeout(again); again = setTimeout(dial, ms); };
    function dial() {
      if (shut) return; let w; try { w = ws = new WebSocket(at.ws); } catch { return fail('address'); } w.onopen = () => { w.send(JSON.stringify({ t: 'join', room: name, id: MINE, s: mine, k: PASS, dev: DEV, u: kept('bodybase.relay') })); copy(); };
      w.onmessage = e => { if (w !== ws || shut) return; heard = Date.now(); let m; try { m = JSON.parse(e.data); } catch { return; } if (m.t === 'full') return open ? 0 : fail('full'); if (m.t === 'locked' || m.t === 'out') { if (!open) return fail(m.t); const all = [...subs]; end(); return all.forEach(f => f(null, m.t)); } if (m.u) keep('bodybase.relay', m.u); if (m.t === 'hi') return; if (m.t === 'to') return ears.forEach(f => f(m.from, m.d)); if (m.t === 'ice') return asked?.(m.s); if (m.t === 'want') { wanted = { a: +m.a || 0, v: +m.v || 0 }; return news.forEach(f => f()); } if (m.t === 'spent') { spent = true; return news.forEach(f => f()); } if (m.t === 'sfu') { if (m.no) return deny(m.n, m.no, m.why); const a = asks.get(m.n); if (a) { asks.delete(m.n); clearTimeout(a.t); a.ok(m); } return; } if (m.t === 'u') { if (m.can) { can = +m.can; news.forEach(f => f()); } return; } if (m.t === 'peers') { can = +m.can || 0; seen = m.video || null; spent = !!m.spent; key = m.key || ''; wanted = { a: 0, v: 0 }; if (law) text({ t: 'rule', ...law }); queueMicrotask(() => news.forEach(f => f('in'))); id = m.you; P.clear(); for (const x of m.peers) P.set(x.id, x.s); tries = 0; lost = 0; if (!open) { open = true; clearTimeout(t); clearTimeout(t2); ok(api); } } else if (m.t === 'up') { for (const x of m.p || []) P.set(x.id, x.s || patch(P.get(x.id) || {}, x.d)); for (const x of m.gone || []) P.delete(x); } tell(); };
      w.onclose = () => { if (w === ws) drop('the line to the class server broke'); if (shut || w !== ws) return; if (!open) return at.far && navigator.onLine ? redial(2500) : fail('socket'); if (document.hidden) lost = Date.now(); lost ||= Date.now(); if (Date.now() - lost > (at.far ? 9e4 : 25000)) { const all = [...subs]; end(); return all.forEach(f => f(null)); } redial(Math.min(6000, 400 * 2 ** tries++)); if (tries > 2) tell(); };
    }
    function back() {                              // the phone was put away or changed network: check the line at once instead of waiting for it to time out
      if (document.hidden || !open || shut) return; lost = tries = 0; if (ws.readyState > 1) return dial(); if (ws.readyState) { const w = ws, since = Date.now(); w.send(HI); setTimeout(() => { if (w === ws && !shut && heard < since) { w.onclose = null; w.close(); drop('the line to the class server broke'); dial(); } }, 5000); }
    }
    const t = setTimeout(() => fail('timeout'), at.far ? 1e5 : 7000), t2 = slow && at.far ? setTimeout(slow, 2200) : 0; addEventListener('online', back); document.addEventListener('visibilitychange', back);
    if (at.far && name !== '_lobby') beat = setInterval(() => { if (ws.readyState === 1) ws.send(HI); }, 24e4);   // people who only listen still count as a class, so the server stays awake
    dial();
  });
}
function viaTabs(name) {                           // other tabs of this browser: enough to practise and to test
  const ch = new BroadcastChannel('bb-' + name), P = new Map(), subs = new Set(), mine = {}; let q = 0; const born = Date.now(), list = () => [{ id: MINE, me: true, by: null, s: mine }, ...[...P].map(([id, p]) => ({ id, me: false, by: null, s: p.s }))], tell = () => subs.forEach(f => f(list())), send = () => { q = 0; ch.postMessage({ id: MINE, s: JSON.parse(JSON.stringify(mine)) }); };
  const ears = new Set(); ch.onmessage = e => { const m = e.data; if (m.to) return m.to === MINE ? ears.forEach(f => f(m.id, m.d)) : 0; if (m.bye) P.delete(m.id); else { const fresh = !P.has(m.id); P.set(m.id, { s: m.s, at: Date.now() }); if (fresh) send(); } tell(); }; const beat = setInterval(() => { send(); let ch2 = false; for (const [id, p] of P) if (Date.now() - p.at > 6500) { P.delete(id); ch2 = true; } if (ch2) tell(); }, 2000); const bye = () => ch.postMessage({ id: MINE, bye: 1 }); addEventListener('pagehide', bye); send();
  return { kind: 'device', name, can: () => 1, tell: (to, d) => ch.postMessage({ id: MINE, to, d }), hear: f => { ears.add(f); return () => ears.delete(f); }, ice: async () => STUN, wanted: () => ({ a: 0, v: 0 }), id: () => MINE, peers: list, set: p => { for (const k in p) if (p[k] === null) delete mine[k]; else mine[k] = p[k]; if (!q) q = setTimeout(send, 33); tell(); return Promise.resolve(); }, on: f => { subs.add(f); queueMicrotask(() => f(list())); return () => subs.delete(f); }, leave: async () => { bye(); clearInterval(beat); removeEventListener('pagehide', bye); subs.clear(); ch.close(); } };
}
export async function openRoom(name, slow) {        // null, or an error that says why, when there is no way in
  if (globalThis.claude?.use) return Promise.race([viaClaude(name), new Promise(f => setTimeout(() => f(null), 14000))]).catch(() => null);       // inside Claude there is one road, or none
  if (!hosted) return viaTabs(name); await ready; if (server.none) return null; return viaSocket(name, server, slow);
}

// Messages from one person to another, for setting up a call. The room server passes them on by itself; an older one only knows shared state, up to 8 KB of it,
// so there each message waits in the sender's state until the receiver's state says that it has arrived.
export function wire(room) {
  if (room.can?.()) return { tell: room.tell, hear: room.hear, end() {} }; const out = [], ears = new Set(), got = {}; let n = 0, last = '', offs = null;
  const publish = () => { const so = [], free = 7300 - JSON.stringify({ ...room.peers().find(p => p.me)?.s, so: 0, sa: 0 }).length; let size = 0; for (const o of out) { const l = JSON.stringify(o).length; if (so.length && size + l > Math.min(5200, free)) break; so.push(o); size += l; } const k = so.map(o => o[0]).join() + '|' + JSON.stringify(got); if (k === last) return; last = k; room.set({ so: so.length ? so : null, sa: Object.keys(got).length ? { ...got } : null }); };
  offs = room.on(P => {
    if (!P) return; const me = room.id(), here = new Set(P.map(p => p.id)); for (const k in got) if (!here.has(k)) delete got[k]; for (let i = out.length - 1; i >= 0; i--) { const p = P.find(p => p.id === out[i][1]); if (!p || out[i][0] <= (p.s?.sa?.[me] || 0)) out.splice(i, 1); }
    for (const p of P) if (!p.me) for (const o of Array.isArray(p.s?.so) ? p.s.so : []) if (Array.isArray(o) && o[1] === me && o[0] > (got[p.id] || 0)) { got[p.id] = o[0]; queueMicrotask(() => ears.forEach(f => f(p.id, o[2]))); } publish();
  });
  return { tell: (to, d) => { out.push([++n, to, d]); publish(); }, hear: f => { ears.add(f); return () => ears.delete(f); }, end() { offs?.(); ears.clear(); out.length = 0; room.set({ so: null, sa: null }); } };
}
