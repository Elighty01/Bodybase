// The video server, for big classes.
// Without it a phone that speaks or shows itself sends a copy to every listener, and no phone can do that for thirty. With it, each phone sends one
// copy to Cloudflare Realtime, and the others take it from there. It also works on networks that refuse calls from phone to phone.
//
// A phone must not know the secret of the account. So it asks this server, on its ordinary line, and this server asks Cloudflare. It asks only for
// people in a room, only for what somebody in the same room sends, and only until the month's allowance is used up. Sound and pictures never pass here.
//
// Settings (environment variables). Without the first two there is no video server, and calls work as before:
//   SFU_APP_ID, SFU_APP_SECRET   from dash.cloudflare.com: Realtime, then SFU, then create an app
//   SFU_GB                       how much it may send out in a month, 900 if you do not say. Cloudflare gives 1,000 GB a month for nothing
//   ORIGINS                      other web addresses whose pages may use it, for instance https://example.org. APP_URL and this server itself always may
import { deflateSync, inflateSync } from 'node:zlib';
import { board } from './board.js';
import { purse } from './purse.js';

const E = process.env, ID = String(E.SFU_APP_ID || '').trim(), SECRET = String(E.SFU_APP_SECRET || '').trim(), API = `${E.SFU_API || 'https://rtc.live.cloudflare.com/v1'}/apps/${encodeURIComponent(ID)}/sessions/`;
const VOICE = 36, CAMERA = 400, MOST = 2000, EDGE = 24;     // kbit a second: a voice with all its wrapping, a picture of unknown size, the largest picture we believe. EDGE: how many sounds and pictures one phone may take at once
export const money = purse('video', E.SFU_GB, 900);
const HOME = new Set([E.APP_URL, ...String(E.ORIGINS || '').split(/[\s,]+/)].filter(Boolean).map(u => { try { return new URL(u).origin; } catch { return ''; } }));
/** May the page at this address use the video server? */
export function welcome(origin, host) { try { const u = new URL(origin); return HOME.has(u.origin) || u.host === host || /^(localhost|127\.0\.0\.1)$/.test(u.hostname); } catch { return false; } }
let shut = 0; export const ready = () => !!(ID && SECRET) && Date.now() > shut && money.left > 0;      // shut: the keys are not accepted, so nobody need try before this time
/** For the page that checks a phone: on, off (no keys), keys (not accepted), page (not for the address this page comes from) or spent, and the gigabytes of this month. */
export const state = may => ({ s: !ID || !SECRET ? 'off' : Date.now() < shut ? 'keys' : !may ? 'page' : money.left <= 0 ? 'spent' : 'on', gb: Math.round(money.used / 1e8) / 10, of: money.limit / 1e9 });

const NAME = /^[a-z0-9]{1,16}$/, SESSION = /^[\w-]{8,80}$/, MID = /^[\w-]{1,16}$/, size = kb => Math.min(MOST, Math.max(VOICE, +kb || VOICE)), no = (code, why, api) => Object.assign(new Error(why || code), { no: code, api }), list = (x, n) => (Array.isArray(x) ? x : []).slice(0, n);
const pack = s => deflateSync(s).toString('base64'), unpack = s => { try { return inflateSync(Buffer.from(String(s), 'base64'), { maxOutputLength: 200000 }).toString(); } catch { throw no('bad', 'the description could not be read'); } };
async function api(method, path, body) {
  let r, j = {}; try { r = await fetch(API + path, { method, headers: { Authorization: 'Bearer ' + SECRET, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(9000) }); j = await r.json().catch(() => ({})); } catch (e) { throw no('api', 'no answer from the video server: ' + e.message); }
  if (r.ok && !j.errorCode) return j; if (r.status === 401 || r.status === 403) { if (Date.now() > shut) console.error('The video server does not accept SFU_APP_ID and SFU_APP_SECRET. Calls go on without it.'); shut = Date.now() + 6e5; } throw no(r.status === 410 || r.status === 404 || /session/.test(j.errorCode || '') && r.status !== 406 ? 'gone' : 'api', `${r.status} ${j.errorCode || ''} ${String(j.errorDescription || '').slice(0, 120)}`.trim(), String(j.errorCode || ''));
}
const sizes = new Map(); setInterval(() => { const t = Date.now(); for (const [k, v] of sizes) if (t - v.at > 6 * 36e5) sizes.delete(k); }, 6e5).unref();      // how large each picture is that somebody sends, for the count
const own = (r, id, s) => board.sign(['sfu own', r.name, id, s]), share = (r, s) => board.sign(['sfu', r.name, s]);      // proof that a connection belongs to this person, and that it belongs to this room. So nothing is lost when this server restarts

const session = async (r, id) => { const { sessionId: s } = await api('POST', 'new'); if (!SESSION.test(s)) throw no('api', 'no connection'); return { s, o: own(r, id, s), g: share(r, s) }; };
/** One request of a phone. r: the room, id: who asks, x: that person, m: the request. Gives the answer, or throws one with .no */
export async function answer(r, id, x, m) {
  if (!ID || !SECRET) throw no('off'); if (money.left <= 0 && m.op !== 'end' && m.op !== 'bye') throw no('spent'); const f = x.sfu ||= { left: 24, at: Date.now(), takes: new Map() }, t = Date.now(); f.left = Math.min(24, f.left + (t - f.at) / 400); f.at = t; if (f.left < 1) throw no('busy'); f.left--;
  if (m.s ? !SESSION.test(m.s) || !board.honest(['sfu own', r.name, id, m.s], m.o) : m.op !== 'pub' && m.op !== 'get') throw no('gone');
  if (m.op === 'pub') {                            // this phone sends: tr [[line, name, kbit a second]]. Without a connection (s) it gets a new one
    const T = list(m.tr, 4).filter(a => MID.test(a?.[0]) && NAME.test(a[1])), sdp = unpack(m.sdp); if (!T.length) throw no('bad'); const c = m.s ? { s: m.s } : await session(r, id), j = await api('POST', c.s + '/tracks/new', { sessionDescription: { type: 'offer', sdp }, tracks: T.map(([mid, trackName]) => ({ location: 'local', mid, trackName })) });
    const wrong = list(j.tracks, 9).find(q => q?.errorCode); if (wrong) throw no('api', wrong.errorCode); for (const [, n, kb] of T) sizes.set(c.s + n, { kb: size(kb), at: t }); return { ...c, sdp: pack(j.sessionDescription?.sdp || '') };
  }
  if (m.op === 'get') {                            // this phone takes: tr [[connection, its proof, name, 1 for a picture]]
    const T = list(m.tr, EDGE).filter(a => SESSION.test(a?.[0]) && NAME.test(a[2]) && board.honest(['sfu', r.name, a[0]], a[1])); if (!T.length) throw no('bad'); if (m.s && f.takes.size + T.length > EDGE * 2) throw no('busy');
    const c = m.s ? { s: m.s } : await session(r, id), got = []; if (!m.s) { f.lines = [...(f.lines || []), c.s].slice(-2); for (const k of f.takes.keys()) if (!f.lines.includes(k.split(' ')[0])) f.takes.delete(k); }      // a phone has one such connection, and two for a moment while it changes over. What it took on older ones is over
    const j = await api('POST', c.s + '/tracks/new', { tracks: T.map(([sessionId, , trackName, v]) => ({ location: 'remote', sessionId, trackName, kind: v ? 'video' : 'audio' })) }).catch(e => { if (/track/i.test(e.api || '')) return { tracks: T.map(() => ({ errorCode: e.api })) }; throw e; });      // somebody has just stopped sending: that is no fault of this connection
    list(j.tracks, 99).forEach((q, i) => { const a = T.find(a => a[0] === q?.sessionId && a[2] === q.trackName) || T[i]; if (!a) return; if (q.errorCode || !q.mid) return got.push([0, a[0], a[2], String(q.errorCode || 'none').slice(0, 40)]); f.takes.set(c.s + ' ' + q.mid, { key: a[0] + a[2], v: a[3] ? 1 : 0 }); got.push([q.mid, a[0], a[2]]); });
    return { ...c, tr: got, sdp: j.sessionDescription?.sdp ? pack(j.sessionDescription.sdp) : undefined, ans: j.requiresImmediateRenegotiation ? 1 : 0 };
  }
  const s = m.s; if (m.op === 'ans') { await api('PUT', s + '/renegotiate', { sessionDescription: { type: 'answer', sdp: unpack(m.sdp) } }); return {}; }
  if (m.op === 'end') { const T = list(m.mids, 64).filter(a => MID.test(a)); for (const a of T) f.takes.delete(s + ' ' + a); if (T.length) await api('PUT', s + '/tracks/close', { tracks: T.map(mid => ({ mid })), force: true }); return {}; }
  if (m.op === 'size') { for (const [n, kb] of list(m.tr, 4)) if (NAME.test(n)) sizes.set(s + n, { kb: size(kb), at: t }); return {}; }
  if (m.op === 'have') { for (const a of list(m.tr, EDGE * 2)) if (MID.test(a?.[0]) && SESSION.test(a[1]) && NAME.test(a[2])) f.takes.set(s + ' ' + a[0], { key: a[1] + a[2], v: a[3] ? 1 : 0 }); return {}; }      // after this server has restarted: what the phone is still taking, for the count
  if (m.op === 'bye') { for (const k of f.takes.keys()) if (k.startsWith(s + ' ')) f.takes.delete(k); return {}; }      // the phone has closed this connection itself
  throw no('bad');
}

/** Somebody was shown out of the room: what they are still taking ends here. */
export function cut(x) { const S = new Map(); for (const k of x.sfu?.takes.keys() || []) { const [s, mid] = k.split(' '); S.set(s, [...(S.get(s) || []), { mid }]); } x.sfu?.takes.clear(); for (const [s, tracks] of S) api('PUT', s + '/tracks/close', { tracks, force: true }).catch(e => console.error('The pictures of somebody who was shown out could not be stopped:', e.message)); }

/** Counts what the video server sends out: every sound and picture that somebody takes, at its largest. rooms: all rooms. told(room) passes the new count on to the phones, which keep it for a server that forgets when it sleeps. */
export function count(rooms, told, every = 10000) {
  if (!ID || !SECRET) return; let last = Date.now(), noted = 0; setInterval(() => {
    const t = Date.now(), dt = Math.min(60, (t - last) / 1000); last = t; let kb = 0; const busy = []; for (const r of rooms.values()) { let n = 0; for (const [k, x] of r.away || []) if (t - x.at > 60000) r.away.delete(k); for (const x of [...r.people.values(), ...(r.away?.values() || [])]) for (const q of x.sfu?.takes.values() || []) n += q.v ? sizes.get(q.key)?.kb || CAMERA : VOICE; if (n) { kb += n; busy.push(r); } }
    if (!kb) return; money.use(kb * 1000 / 8 * dt); if (money.used - noted > 2e8 || money.left <= 0) { noted = money.used; busy.forEach(told); }
  }, every).unref();
}
if (ID && SECRET) api('POST', 'new').then(() => console.log('The video server answers. It may send ' + money.limit / 1e9 + ' GB a month.'), e => console.error('The video server does not answer yet:', e.message));
