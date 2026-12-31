// The call, for phones that cannot reach each other.
// Voices and pictures go straight from phone to phone. Some networks do not allow that. Then this server passes them on, on a line of its own (/av):
// only inside one room, only what somebody asked for, and counted, because a free server may only send a few gigabytes a month. Nothing is kept.
//
// Settings (environment variables), all optional:
//   RELAY_GB                        how much the server may pass on in a month, 4 if you do not say. 0 switches this off
//   TURN_KEY_ID, TURN_KEY_TOKEN     a Cloudflare Realtime TURN key. With one, phones on strict networks get full video as well
//   TURN_URL, TURN_USER, TURN_PASS  or any other TURN server
import { WebSocketServer } from 'ws';
import { randomBytes } from 'node:crypto';
import { board } from './board.js';

const E = process.env, LIMIT = (E.RELAY_GB === undefined || E.RELAY_GB === '' ? 4 : Math.max(0, Number(E.RELAY_GB) || 0)) * 1e9, VOICE = 1, PICTURE = 2, HEAD = 70;      // HEAD: what the network itself adds to every small packet
const SHARE = { [VOICE]: { rate: 5000, burst: 15000, wait: 9000 }, [PICTURE]: { rate: 9000, burst: 24000, wait: 12000 } };   // bytes a second for one speaker, and how much may pile up for a slow listener before packets are left out
const say = (w, m) => { if (w?.readyState === 1) w.send(JSON.stringify(m)); }, obj = x => x !== null && typeof x === 'object' && !Array.isArray(x);

// ---------- where phones can ask for their own address, and for a way through ----------
const STUN = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }]; let turn = null, until = 0;
export async function ice() {
  if (E.TURN_URL) return [...STUN, { urls: E.TURN_URL.split(/[\s,]+/).filter(Boolean), username: E.TURN_USER || '', credential: E.TURN_PASS || '' }]; if (!E.TURN_KEY_ID || !E.TURN_KEY_TOKEN) return STUN; if (turn && Date.now() < until) return turn;
  try {
    const r = await fetch(`${E.TURN_API || 'https://rtc.live.cloudflare.com'}/v1/turn/keys/${encodeURIComponent(E.TURN_KEY_ID)}/credentials/generate-ice-servers`, { method: 'POST', headers: { Authorization: 'Bearer ' + E.TURN_KEY_TOKEN, 'Content-Type': 'application/json' }, body: '{"ttl":43200}', signal: AbortSignal.timeout(6000) });
    if (!r.ok) throw new Error('it answered ' + r.status); const a = (await r.json()).iceServers; turn = (Array.isArray(a) ? a : [a]).filter(obj); until = Date.now() + 6 * 36e5; return turn;
  } catch (e) { console.error('No answer from the TURN service:', e.message); return turn || STUN; }
}

// ---------- the month's allowance. A free server forgets it when it sleeps, so phones bring the last signed count back ----------
const month = () => new Date().toISOString().slice(0, 7); let now = month(), used = 0;
const purse = { get left() { if (now !== month()) { now = month(); used = 0; } return LIMIT - used; }, slip() { this.left; const r = ['relay', now, Math.ceil(used / 1e6)]; return `${r[1]}.${r[2]}.${board.sign(r)}`; }, take(s) { const [m, mb, sig] = String(s || '').split('.'); if (m === month() && +mb >= 0 && this.left < Infinity && board.honest(['relay', m, +mb], sig || '')) used = Math.max(used, +mb * 1e6); } };
export const slip = () => purse.slip(), take = s => purse.take(s), spent = () => purse.left <= 0;

// ---------- the lines ----------
export const lines = new WebSocketServer({ noServer: true, maxPayload: 20000, perMessageDeflate: false });
export function enter(r, id, x, old) { x.key = randomBytes(12).toString('base64url'); x.a = new Set(); x.v = new Set(); x.told = ''; old?.av?.close(); wants(r, id); if (old) for (const k of new Set([...old.a, ...old.v])) wants(r, k); }
export function leave(r, x) { x.av?.close(); const mine = [...x.a, ...x.v]; x.a = new Set(); x.v = new Set(); for (const id of mine) wants(r, id); }
function wants(r, id) {                            // tell a speaker how many people need the server for his voice or his picture
  const x = r.people.get(id); if (!x) return; let a = 0, v = 0; if (purse.left > 0) for (const [k, y] of r.people) if (k !== id) { if (y.a?.has(id)) a++; if (y.v?.has(id)) v++; } const s = a + '|' + v; if (s !== x.told) { const first = !x.told; x.told = s; if (!first || a || v) say(x.ws, { t: 'want', a, v }); }
}
export function open(rooms) {
  lines.on('connection', ws => {
    let r = null, id = '', x = null; ws.alive = true; ws.on('pong', () => { ws.alive = true; }); const late = setTimeout(() => ws.close(), 10000), box = { [VOICE]: SHARE[VOICE].burst, [PICTURE]: SHARE[PICTURE].burst }; let at = Date.now();
    const ids = (l, n) => new Set((Array.isArray(l) ? l : []).filter(k => typeof k === 'string' && k.length < 25 && k !== id).slice(0, n));
    ws.on('message', (buf, bin) => {
      if (!bin) {
        let m; try { m = JSON.parse(buf); } catch { return; } if (!obj(m)) return; if (m.t === 'hi') return say(ws, { t: 'hi' });
        if (m.t === 'in' && !x) { const q = rooms.get(m.room), y = q?.people.get(m.id); if (!y || !y.key || y.key !== m.key) return ws.close(4003); clearTimeout(late); r = q; id = m.id; x = y; x.av?.close(); x.av = ws; say(ws, { t: 'in', ok: purse.left > 0 ? 1 : 0 }); return; }
        if (m.t === 'sub' && x) { const was = [...x.a, ...x.v]; x.a = ids(m.a, 100); x.v = ids(m.v, 4); for (const k of new Set([...was, ...x.a, ...x.v])) wants(r, k); } return;
      }
      const t = buf[0], S = SHARE[t]; if (!x || !S || buf.length < 2 || r.people.get(id) !== x) return; const n = Date.now(); for (const k in box) box[k] = Math.min(SHARE[k].burst, box[k] + (n - at) / 1000 * SHARE[k].rate); at = n; if (box[t] < buf.length) return; box[t] -= buf.length;
      let out = null; for (const [k, y] of r.people) { if (k === id || !(t === VOICE ? y.a : y.v)?.has(id) || y.av?.readyState !== 1 || y.av.bufferedAmount > S.wait) continue; out ||= Buffer.concat([Buffer.from([t, id.length]), Buffer.from(id), buf.subarray(1)]); y.av.send(out); used += out.length + HEAD; }
      if (out && purse.left <= 0) { for (const q of rooms.values()) for (const [k, y] of q.people) { wants(q, k); say(y.ws, { t: 'spent', u: slip() }); } } else if (out && used - (r.noted || 0) > 25e6) { r.noted = used; for (const y of r.people.values()) say(y.ws, { t: 'u', u: slip() }); }
    });
    ws.on('close', () => { clearTimeout(late); if (x && x.av === ws) { x.av = null; const mine = [...x.a, ...x.v]; x.a = new Set(); x.v = new Set(); for (const k of mine) wants(r, k); } }); ws.on('error', () => {});
  });
}
