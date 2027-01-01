// The call in a live room: voices, cameras and a shared screen.
// There are three ways from phone to phone. In a small call everything goes straight, where the networks allow it. In a class, and on networks that
// do not allow it, each phone sends one copy to a video server and the others take it from there: see sfu.js. That needs a free account, so it may be
// missing. Then, and until another way stands, the voice and a small picture go through the class server: see relay.js. Nothing is recorded anywhere.
//
// What others need to know is in everybody's shared state:  av: [joined, microphone, camera (1) or screen (2), talking, I show faces small]   vw: whose picture I want to see
//   sf: I can use the video server, and where my voice and my picture are there
// The tutor's rules are in hs.cr:  lec only the tutor and people in ok may speak · mu / m1 mute everybody / one person · ask please speak · lock, out
import { sound } from './ui.js';
import { wire } from './net.js';
import { Relay } from './relay.js';
import { Sfu } from './sfu.js';

const RTC = globalThis.RTCPeerConnection;                                    // a few browsers have none: then only the class server is left
export const canCall = () => !!navigator.mediaDevices?.getUserMedia, canShare = () => !!navigator.mediaDevices?.getDisplayMedia && !/Mobi|Android/i.test(navigator.userAgent);
const SMALL = 8, FEW = 4, MOST = 10, ALONE = 24, EYES = 12, EARS = 16, now = () => Date.now(), arr = x => Array.isArray(x) ? x : [], num = x => typeof x === 'number' && isFinite(x) ? x : 0, phone = () => matchMedia('(pointer:coarse)').matches;      // up to SMALL people everybody is connected with everybody; above that only with those who speak. Each of them reaches MOST listeners directly and the rest through the class server, or ALONE when the server cannot help. Two people who can both use the video server are connected directly only in a call of up to FEW. EYES: how many get the camera as a video from the phone itself. EARS: how many open microphones one phone takes from the video server

// the text in which two browsers agree on a connection, squeezed so that it fits through any room
const squeeze = async (s, S) => new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new S('deflate'))).arrayBuffer());
const pack = async t => btoa(String.fromCharCode(...await squeeze(t, CompressionStream))), unpack = async t => new TextDecoder().decode(await squeeze(Uint8Array.from(atob(String(t)), c => c.charCodeAt(0)), DecompressionStream));
function thrifty(sdp) {                            // ask the other side for small voice parcels, and for silence while nobody speaks
  const pt = /a=rtpmap:(\d+) opus/i.exec(sdp)?.[1]; if (!pt) return sdp; const f = `a=fmtp:${pt} minptime=10;useinbandfec=1;usedtx=1;stereo=0;maxaveragebitrate=28000`, r = new RegExp(`a=fmtp:${pt} .*`); sdp = r.test(sdp) ? sdp.replace(r, f) : sdp.replace(new RegExp(`(a=rtpmap:${pt} .*)`), '$1\r\n' + f); return /a=ptime/.test(sdp) ? sdp : sdp.replace(f, f + '\r\na=ptime:40');
}
const only = (kind, re) => { try { const L = RTCRtpReceiver.getCapabilities(kind).codecs.filter(c => re.test(c.mimeType)); return L.length ? L : null; } catch { return null; } };

// what somebody says about the video server: { a, v, w }, each [connection, proof, name]. Or null
const card = c => { if (!c || c.r !== 1) return null; const e = x => Array.isArray(x) && x.length === 3 && x.every(q => typeof q === 'string' && q.length < 90) ? x : undefined; return { a: e(c.a), v: e(c.v), w: e(c.w) }; };
// of all servers that help to find a way, the video server itself needs only one that tells a phone its own address, and those that pass on
const way = L => { const T = arr(L).filter(s => /^turns?:/.test([s?.urls].flat()[0] || '')); return [{ urls: 'stun:stun.cloudflare.com:3478' }, ...T]; };

export class Call {
  constructor(L, on = {}) {                        // L: the live session. on: { change, alone, asked, muted, blocked }
    Object.assign(this, { L, on, links: new Map(), mic: false, cam: 0, face: 'user', mt: null, vt: null, view: [], thumbs: new Map(), used: { up: 0, down: 0 }, late: [], turns: new Map(), known: new Map(), over: new Set(), slow: new Map(), spoke: new Map(), sfu: null, gone: false, born: now(), talk: 0, ice: null, saver: false });
    const cr = L.hs?.cr || {}; this.done = { mu: num(cr.mu), m1: num(arr(cr.m1)[1]), ask: num(arr(cr.ask)[1]) }; this.wire = wire(L.raw); this.offs = [this.wire.hear((id, m) => this.hear(id, m)), L.raw.news?.(w => { if (w === 'in') this.sfu?.remind(); this.sync(); }) || (() => {})];
    this.relay = new Relay({ sound, voice: s => this.play('relay', s), picture: (id, b) => this.thumb(id, b), state: () => this.sync(), key: () => setTimeout(() => !this.gone && this.relay.live && this.relay.start(this.L.raw.line()), 900) });
    this.pool = []; this.els = new Map(); this.unlock(); this.say(); this.tick = setInterval(() => this.beat(), 1000); this.stats = setInterval(() => this.measure(), 4000); this.ears = setInterval(() => this.level(), 120);
    this.see = () => { if (document.hidden) { if (this.cam === 1) { this.paused = true; this.say(); } } else { this.paused = false; this.again(); this.awake(); this.say(); this.sfu?.wake(); this.sync(); for (const k of this.links.values()) if (k.pc && k.st !== 'up') this.mend(k); } }; document.addEventListener('visibilitychange', this.see); this.net = () => setTimeout(() => { this.sfu?.wake(); for (const k of this.links.values()) if (k.pc) this.mend(k, true); }, 600); addEventListener('online', this.net); this.awake(); L.raw.ice().then(s => { this.ice = s; this.sync(); });
  }
  get me() { return this.L.raw.id(); }
  get rules() { return this.L.hs?.cr || {}; }
  // ---- who
  people() {                                       // everybody in the call. When our own line to the room has just been down, people who are not back in the list yet stay for a moment
    const P = this.L.people().filter(p => p.me || Array.isArray(p.s.av)), here = new Set(P.map(p => p.id)); for (const p of P) this.known.set(p.id, { p, at: now(), first: this.known.get(p.id)?.first || now() }); for (const [id, k] of this.known) if (!here.has(id)) { if (k.p.me || now() - k.at > 15000 || now() - (this.shaky || 0) > 15000 || this.L.P?.some(q => q.id === id)) this.known.delete(id); else P.push(k.p); }
    const out = new Set(arr(this.rules.out)); return P.filter(p => !out.has(p.id)).map(p => { const a = arr(p.s.av); return { ...p, sf: p.me ? this.sfu?.card : card(p.s.sf), mic: p.me ? this.mic : !!a[1], cam: p.me ? this.cam : num(a[2]), talk: !!(p.me ? this.talk : a[3]), since: num(a[0]), may: this.may(p) }; });
  }
  may(p) { const r = this.rules; return !r.lec || p.host || arr(r.ok).includes(p.id); }
  mayI() { return this.L.isHost || this.may({ id: this.me, host: this.L.isHost }); }
  others() { return this.people().filter(p => !p.me); }
  direct(p, P) {                                   // should this phone and that one be connected? Both sides come to the same answer
    const me = P.find(q => q.me), both = (x, y) => !!(x?.sf && y?.sf), v = both(me, p); if (P.length <= (v ? FEW : SMALL)) return true; if (v) return false; const sends = q => !!(q.host || (q.mic || q.cam) && q.may), line = P.slice().sort((a, b) => !!b.host - !!a.host || a.since - b.since || (a.id < b.id ? -1 : 1)), most = this.L.raw.can?.() >= 2 && !this.L.raw.spent?.() ? MOST : ALONE;
    const near = (s, o) => line.filter(q => q.id !== s.id && !both(s, q) && sends(q) === sends(o)).findIndex(q => q.id === o.id) < most, a = sends(me), b = sends(p); return (a || b) && (!a || near(me, p)) && (!b || near(p, me));
  }
  // ---- what I tell the others
  say() { if (this.gone) return; const s = JSON.stringify([this.born, this.mic ? 1 : 0, this.paused && this.cam === 1 ? 0 : this.cam, this.talk, this.small || this.sfu?.level ? 1 : 0]), v = JSON.stringify(this.view), c = JSON.stringify(this.sfu?.card || null); if (s === this.said && v === this.saidv && c === (this.saidc || 'null')) return; const p = {}; if (s !== this.said) p.av = JSON.parse(s); if (v !== this.saidv) p.vw = this.view.length ? this.view : null; if (c !== (this.saidc || 'null')) p.sf = JSON.parse(c); this.said = s; this.saidv = v; this.saidc = c; this.L.raw.set(p); }
  look(ids, small) { ids = this.saver ? [] : ids.slice(0, 9); if (ids.join() === this.view.join() && !small === !this.small) return; this.view = ids; this.small = !!small; this.say(); this.sync(); }
  // ---- the round: called whenever something may have changed
  sync() { if (this.gone || this.q) return; this.q = setTimeout(() => { this.q = 0; try { this.round(); } catch (e) { console.error('call', e); } }, 30); }
  round() {
    if (this.gone) return; this.serve(); const P = this.people(), O = P.filter(p => !p.me), ids = new Set(O.map(p => p.id)); this.obey();
    for (const [id, k] of this.links) if (!ids.has(id)) this.drop(id, k); if (this.late.length) { const l = this.late.splice(0); for (const x of l) if (now() - x.at < 4000) this.hear(x.id, x.m, x.at); }
    for (const p of O) { const k = this.links.get(p.id), need = !!RTC && this.direct(p, P); need ? this.over.delete(p.id) : this.over.add(p.id); if (k && k.since !== p.since && k.since) { this.drop(p.id, k); } if (need && !this.links.has(p.id) && this.ice) { if (this.me < p.id) this.dial(p); else this.links.set(p.id, { id: p.id, st: 'wait', at: now(), since: p.since, fails: 0 }); } else if (!need && k) { k.idle ||= now(); if (now() - k.idle > 25000) this.drop(p.id, k, true); } else if (k) { k.idle = 0; k.since ||= p.since; } }
    const mine = this.mic && this.mayI() ? this.mt : null, pic = this.paused && this.cam === 1 ? null : this.vt, eye = O.filter(p => arr(p.s.vw).includes(this.me) && this.links.get(p.id)?.st === 'up').slice(0, EYES); for (const p of O) { const k = this.links.get(p.id); if (k?.sa) { this.feed(k.sa, mine); this.feed(k.sv, pic && eye.includes(p) ? pic : null); } if (k) this.start(k, p); } this.tune(eye); this.server(O, mine, pic); for (const p of O) { const a = this.els.get(p.id), b = this.els.get('~' + p.id); if (a) a.muted = !p.may || !!this.sfu?.live(p.sf?.a); if (b) b.muted = !p.may; }      // while both ways stand, only one of them is heard
    // whoever is not connected directly comes through the class server, if it can do that
    const far = p => this.links.get(p.id)?.st !== 'up', R = this.relay, can = this.L.raw.can?.() >= 2, need = (p, w) => far(p) && !this.soon(p, w); if (!can) { if (R.live) R.end(); } else { const a = O.filter(p => p.mic && p.may && need(p, 'a')).map(p => p.id), v = O.filter(p => p.cam && this.view.includes(p.id) && need(p, 'v')).map(p => p.id).slice(0, 4), w = this.L.raw.wanted(); if (!R.live && (a.length || v.length || w.a && mine || w.v && pic)) R.start(this.L.raw.line()); R.want(a, v); R.speak(w.a ? mine : null); this.shots(w.v && pic ? w.v : 0); }
    for (const id of this.thumbs.keys()) if (!ids.has(id) || !far({ id }) || this.picture(id)) { URL.revokeObjectURL(this.thumbs.get(id)); this.thumbs.delete(id); } this.on.change?.();
  }
  // ---- the video server
  serve() {                                        // is there one?
    const can = this.L.raw.can?.() >= 3; if (can && !this.sfu) this.sfu = new Sfu({ ask: this.L.raw.ask, ice: async () => way(this.ice || await this.L.raw.ice()), change: () => { this.say(); this.sync(); this.on.change?.(); } }); else if (!can && this.sfu) { this.sfu.close(); this.sfu = null; this.slow.clear(); } if (can) this.say();
  }
  near(p) { const k = this.links.get(p.id); return k?.st === 'up' && !k.idle; }      // connected directly, and meant to stay so
  server(O, mine, pic) {
    const F = this.sfu; if (!F) { for (const id of [...this.els.keys()]) if (id[0] === '~') this.quiet(id); return; } const t = now(), on = O.filter(p => p.sf && F.ok && !this.near(p) && !(this.links.has(p.id) && t - (this.known.get(p.id)?.first || 0) < 5000 && !this.links.get(p.id).idle && this.links.get(p.id).st !== 'down'));      // in a small call the direct way gets five seconds first
    // what I send. A voice stays there for a while after I have muted myself, so that my next first word is not lost
    const eyes = on.filter(p => arr(p.s.vw).includes(this.me)), scr = this.cam === 2; if (eyes.length) this.eyeAt = t; if (eyes.some(p => !arr(p.s.av)[4])) this.bigAt = t; if (eyes.some(p => arr(p.s.av)[4])) this.wee = t; const big = scr || t - (this.bigAt || 0) < 12000, a = on.length && (mine || this.mt && this.mutedAt && t - this.mutedAt < 90000 && F.mine.a?.track === this.mt) ? { track: mine || this.mt, kb: 28 } : null, v = on.length && pic && big && t - (this.eyeAt || 0) < 20000 ? { track: pic, kb: scr ? 900 : 420, fps: scr ? 8 : 18, scale: 1 } : null, w = on.length && pic && !scr && t - (this.wee || 0) < 20000 ? { track: pic, kb: 110, fps: 12, scale: 2 } : null; F.send({ a, v, w });      // v: the picture, w: a small version for small windows and weak connections
    // what I take: who is or was just speaking, and the pictures I show
    for (const p of O) if (p.talk || p.host) this.spoke.set(p.id, t); const A = on.filter(p => p.sf.a && p.may).sort((x, y) => !!y.host - !!x.host || (this.spoke.get(y.id) || 0) - (this.spoke.get(x.id) || 0)).slice(0, EARS), V = on.filter(p => p.cam && this.view.includes(p.id)).flatMap(p => { const k = this.wish(p), o = k === 'w' ? 'v' : 'w'; return [k && p.sf[k], k && !F.live(p.sf[k]) && F.live(p.sf[o]) && p.sf[o]].filter(Boolean); }); F.take([...A.map(p => [...p.sf.a, 0]), ...V.map(e => [...e, 1])]);      // while I change from the small one to the large one, the old one stays
    const here = new Set(); for (const p of A) { const s = F.got(p.sf.a), k = '~' + p.id; if (!s) continue; here.add(k); if (this.els.get(k)?.srcObject !== s) this.play(k, s); } for (const k of [...this.els.keys()]) if (k[0] === '~' && !here.has(k)) this.quiet(k);
  }
  wish(p) { const l = this.sfu.level; return l > 1 ? '' : p.cam === 2 ? 'v' : this.small || l ? 'w' : 'v'; }      // which of somebody's pictures I take: the large one (v), the small one (w), or none because my connection is weak
  soon(p, w) {                                     // does this voice (a) or picture (v) come from the video server, or will it in a moment? If not, the class server has to help. Where it helps already, it goes on until the other way stands
    const k = p.id + w, t = now(); if (!this.sfu?.ok || !p.sf) { this.slow.delete(k); return false; } if (w === 'v' && !this.wish(p)) return false; if (this.sfu.live(p.sf[w]) || w === 'v' && this.sfu.live(p.sf.w)) { this.slow.delete(k); return true; } if (this.relay[w].includes(p.id)) return false; if (!this.slow.has(k)) this.slow.set(k, t); return t - this.slow.get(k) < 4000;
  }
  obey() {                                         // the tutor's word
    const r = this.rules, d = this.done, host = this.L.isHost; if (num(r.mu) > d.mu) { d.mu = r.mu; if (!host && this.mic) { this.setMic(false); this.on.muted?.(1); } } const m = arr(r.m1); if (num(m[1]) > d.m1) { d.m1 = m[1]; if (m[0] === this.me && this.mic) { this.setMic(false); this.on.muted?.(0); } } const a = arr(r.ask); if (num(a[1]) > d.ask) { d.ask = a[1]; if (a[0] === this.me && !this.mic) this.on.asked?.(); }
    if (!host && this.mic && !this.mayI()) { this.setMic(false); this.on.muted?.(2); } if (arr(r.out).includes(this.me)) this.L.shown?.();
  }
  beat() { if (this.L.raw.down?.()) this.shaky = now(); this.sync(); if (this.mt && !this.mic && now() - this.mutedAt > 3e5) { this.mt.stop(); this.mt = null; this.meter = null; } for (const k of this.links.values()) { const t = now() - k.at; if (k.st === 'wait' && t > 9000 + 6000 * k.fails) { k.at = now(); k.fails++; this.wire.tell(k.id, { k: 'hi', b: this.born }); } else if (k.st !== 'up' && (k.pc || k.caller) && t > Math.min(180000, 11000 * (k.fails + 1) ** 1.6)) k.pc ? this.mend(k) : this.anew(k); } }      // a direct way that does not open is tried again, but less and less often

  // ---- one connection
  start(k, p) {                                    // somebody begins to speak or shows a picture. Before a browser may use the microphone it hides the phone's address in the local network, so a connection made earlier may have failed. Now it gets a fresh start at once
    const n = (this.mic || this.cam ? 1 : 0) + (p.mic || p.cam ? 1 : 0), more = n > (k.n ?? 9) && k.st !== 'up'; k.n = n; if (more) { k.fails = 0; if (k.caller) this.anew(k); }
  }
  async anew(k) { const p = this.others().find(p => p.id === k.id); this.drop(k.id, k); if (!p || !this.direct(p, this.people())) return; this.links.set(k.id, { id: k.id, st: 'wait', at: now(), fails: k.fails, since: p.since }); await this.dial(p); }
  make(id, g, caller) {
    const old = this.links.get(id), pc = new RTCPeerConnection({ iceServers: this.ice, bundlePolicy: 'max-bundle' }), k = { id, g, pc, caller, st: 'try', at: now(), fails: old?.fails || 0, since: old?.since || this.L.people().find(p => p.id === id)?.s.av?.[0] || 0, in: [], out: [], timer: 0 }; if (old?.pc) this.shut(old); this.links.set(id, k);
    pc.onicecandidate = e => { if (!e.candidate?.candidate) return; k.out.push([e.candidate.candidate, e.candidate.sdpMLineIndex]); k.timer ||= setTimeout(() => { k.timer = 0; if (k.told && k.out.length) this.wire.tell(id, { k: 'c', g, c: k.out.splice(0) }); }, this.L.raw.can?.() ? 90 : 350); };
    pc.ontrack = e => { if (e.track.kind === 'audio') { k.at_ = e.track; this.play(id, new MediaStream([e.track])); } else { k.pic = new MediaStream([e.track]); e.track.onunmute = e.track.onmute = () => this.on.change?.(); } this.on.change?.(); };
    pc.onconnectionstatechange = () => { if (this.links.get(id) !== k) return; const s = pc.connectionState; if (s === 'connected') { k.st = 'up'; k.fails = 0; k.at = now(); this.sync(); } else if (s === 'disconnected') { clearTimeout(k.wait); k.wait = setTimeout(() => { if (pc.connectionState === 'disconnected') { k.st = 'down'; k.at = now(); this.mend(k); this.sync(); } }, 2500); } else if (s === 'failed') { k.st = 'down'; this.mend(k); this.sync(); } }; return k;
  }
  async dial(p) {                                  // of any two, the one with the smaller number calls
    let k = this.links.get(p.id); try { k = this.make(p.id, Math.random().toString(36).slice(2, 8), true); k.since = p.since; const a = k.pc.addTransceiver('audio', { direction: 'sendrecv' }), v = k.pc.addTransceiver('video', { direction: 'sendrecv' }); this.ready(k, a, v); await this.offer(k); } catch (e) { console.warn('call: no connection could be made', e?.message); if (this.gone || k && this.links.get(p.id) !== k) return; if (k) this.drop(p.id, k); this.links.set(p.id, { id: p.id, st: 'down', at: now(), since: p.since, fails: (k?.fails || 0) + 1, caller: true }); }
  }
  async offer(k, again) { const pc = k.pc; await pc.setLocalDescription(await pc.createOffer(again ? { iceRestart: true } : undefined)); k.told = false; await this.send(k, 'o'); }
  async send(k, kind) { const s = await pack(k.pc.localDescription.sdp); if (this.links.get(k.id) !== k) return; this.wire.tell(k.id, { k: kind, g: k.g, b: this.born, s }); k.told = true; if (k.out.length) this.wire.tell(k.id, { k: 'c', g: k.g, c: k.out.splice(0) }); }
  ready(k, a, v) { const A = only('audio', /opus$/i), V = only('video', /(VP8|H264|rtx)$/i); try { if (A) a.setCodecPreferences(A); if (V) v.setCodecPreferences(V.sort((x, y) => /VP8/i.test(y.mimeType) - /VP8/i.test(x.mimeType))); } catch { /* an older browser: any order will do */ } k.sa = a.sender; k.sv = v.sender; }
  hear(id, m, at = now()) { this.turns.set(id, (this.turns.get(id) || Promise.resolve()).then(() => this.take(id, m, at))); }      // one after the other, in the order in which they were sent
  async take(id, m, at) {
    if (this.gone || !m || typeof m !== 'object') return; const known = this.others().some(p => p.id === id); if (!known || !this.ice) { if (now() - at < 4000) this.late.push({ id, m, at }); return; } let k = this.links.get(id);
    try {
      if (m.k === 'o') {
        if (this.me < id || !RTC) return; if (!k?.pc || k.g !== m.g) k = this.make(id, String(m.g), false); k.since ||= num(m.b); k.at = now(); await k.pc.setRemoteDescription({ type: 'offer', sdp: thrifty(await unpack(m.s)) }); if (!k.sa) { const T = k.pc.getTransceivers(), a = T.find(t => t.receiver.track.kind === 'audio'), v = T.find(t => t.receiver.track.kind === 'video'); if (!a || !v) throw new Error('no tracks'); a.direction = v.direction = 'sendrecv'; this.ready(k, a, v); }
        await this.taken(k); await k.pc.setLocalDescription(await k.pc.createAnswer()); await this.send(k, 'a'); this.sync();
      } else if (m.k === 'hi') { if (this.me < id && k?.st !== 'up') { if (k?.pc && now() - k.at < 6000) return; if (k) this.drop(id, k); this.sync(); } }
      else if (!k?.pc || k.g !== m.g) return; else if (m.k === 'a') { if (k.pc.signalingState !== 'have-local-offer') return; await k.pc.setRemoteDescription({ type: 'answer', sdp: thrifty(await unpack(m.s)) }); await this.taken(k); this.sync(); }
      else if (m.k === 'c') { k.in.push(...arr(m.c)); if (k.pc.remoteDescription) await this.taken(k); } else if (m.k === 'r') this.mend(k, true);
    } catch (e) { console.warn('call: a connection did not work out', e?.message); if (k && this.links.get(id) === k) { k.st = 'down'; k.at = now(); this.sync(); } }
  }
  async taken(k) { for (const [c, i] of k.in.splice(0)) await k.pc.addIceCandidate({ candidate: String(c), sdpMLineIndex: num(i) }).catch(() => {}); }
  async mend(k, soon) {                            // look for a new way, for instance after a change from wifi to mobile data
    if (this.gone || this.links.get(k.id) !== k || !k.pc || !soon && k.mended && now() - k.mended < 7000) return; k.mended = k.at = now(); if (!soon) k.fails++; if (!k.caller) return this.wire.tell(k.id, { k: 'r', g: k.g });
    if (k.fails > 1 && k.fails % 2 === 0 || k.pc.signalingState === 'closed') return this.anew(k); try { if (k.pc.signalingState === 'have-local-offer') await this.send(k, 'o'); else await this.offer(k, true); } catch (e) { console.warn('call: no new way yet', e?.message); }
  }
  feed(s, t) { if (s && s.track !== t && s.next !== t) { s.next = t; s.replaceTrack(t).catch(() => {}).finally(() => { if (s.next === t) s.next = undefined; }); } }
  shut(k) { clearTimeout(k.timer); clearTimeout(k.wait); k.pc && (k.pc.onconnectionstatechange = k.pc.onicecandidate = k.pc.ontrack = null, k.pc.close()); }
  drop(id, k) { this.shut(k); if (this.links.get(id) === k) this.links.delete(id); this.quiet(id); }
  tune(eye) {                                      // a face in a small window needs little; and the more people watch, the smaller the picture for each
    const scr = this.cam === 2, big = eye.filter(p => scr || !arr(p.s.av)[4]).length, rest = (phone() ? 900 : 2400) - (eye.length - big) * 110, each = Math.max(80, Math.min(scr ? 900 : big < 2 ? 480 : 340, rest / Math.max(1, big)));
    const up = [...this.links.values()].filter(k => k.st === 'up' && k.sa), kv = up.length > 14 ? 16000 : 28000; for (const k of up) if (kv !== (k.kv || 28000)) { k.kv = kv; try { const q = k.sa.getParameters(); if (!q.encodings?.length) q.encodings = [{}]; q.encodings[0].maxBitrate = kv; k.sa.setParameters(q).catch(() => {}); } catch { /* as it is */ } }      // one voice for many people: a little plainer
    for (const p of eye) {
      const k = this.links.get(p.id), kb = Math.round(scr || !arr(p.s.av)[4] ? each : Math.min(110, each)), key = kb + '|' + scr; if (!k?.sv?.track || k.tuned === key) continue; k.tuned = key;
      try { const q = k.sv.getParameters(); if (!q.encodings?.length) q.encodings = [{}]; Object.assign(q.encodings[0], { maxBitrate: kb * 1000, scaleResolutionDownBy: scr ? 1 : kb < 130 ? 2.2 : kb < 240 ? 1.5 : 1, maxFramerate: scr ? 8 : kb < 130 ? 12 : 18 }); k.sv.setParameters(q).catch(() => { k.tuned = ''; }); } catch { /* the browser decides */ }
    }
  }

  // ---- hearing
  unlock() {                                       // must run inside a tap: iPhones only let sound start then, so a few players are started in advance
    try { sound(); } catch { return; } if (this.pool.length || this.els.size) return void Promise.all([...this.els.values()].map(a => a.play())).then(() => { this.blocked = false; this.on.change?.(); }, () => {}); const box = this.box = document.createElement('div'); box.hidden = true; document.body.append(box); let still = null; try { still = sound().createMediaStreamDestination().stream; } catch { /* no sound */ } for (let i = 0; i < 9; i++) { const a = this.player(); if (still) { a.srcObject = still; a.play().catch(() => {}); } this.pool.push(a); }
  }
  player() { const a = document.createElement('audio'); a.autoplay = true; a.setAttribute('playsinline', ''); this.box?.append(a); return a; }
  play(id, stream) { if (this.gone) return; let a = this.els.get(id); if (!a) this.els.set(id, a = this.pool.pop() || this.player()); a.srcObject = stream; a.muted = false; a.play().then(() => { if (this.blocked) { this.blocked = false; this.on.change?.(); } }, e => { if (e.name === 'NotAllowedError') { this.blocked = true; this.on.blocked?.(); } }); this.sync(); }
  again() { try { sound(); } catch { /* no sound */ } for (const a of this.els.values()) if (a.paused) a.play().catch(() => {}); }      // after a phone call, or when the microphone has just started, a phone may have stopped the voices
  quiet(id) { const a = this.els.get(id); if (!a) return; this.els.delete(id); a.srcObject = null; this.pool.push(a); }

  // ---- my microphone, camera and screen. All three can throw: the screen explains what to do (see trouble in callui.js)
  async setMic(on) {
    if (on && !this.mt) { const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }), t = s.getAudioTracks()[0]; if (this.gone) return t.stop(); this.mt = t; setTimeout(() => this.again(), 250); t.onended = () => { if (this.mt === t) { this.mt = null; this.meter = null; this.setMic(false); this.on.lost?.('mic'); } }; try { const c = sound(), a = c.createAnalyser(); a.fftSize = 1024; c.createMediaStreamSource(s).connect(a); this.meter = { a, b: new Uint8Array(1024), hi: 0, lo: 0 }; } catch { this.meter = null; } }
    this.mic = !!on; if (this.mt) this.mt.enabled = !!on; if (!on) { this.mutedAt = now(); this.talk = 0; } this.say(); this.sync();
  }
  async setCam(kind, face, given) {                // 0 off, 1 camera, 2 screen
    const stop = () => { const t = this.vt; this.vt = null; if (t) { t.onended = null; t.stop(); } }; if (!kind) { stop(); this.cam = 0; this.say(); return this.sync(); } let t;
    if (kind === 2) { t = (await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 6, max: 10 }, width: { max: 1600 } }, audio: false })).getVideoTracks()[0]; stop(); try { t.contentHint = 'detail'; } catch { /* only a hint */ } }
    else { if (face) this.face = face; if (this.cam === 1) stop(); t = given?.readyState === 'live' ? given : await this.camera(this.face); if (this.cam === 2) stop(); }
    if (this.gone) return t.stop(); this.vt = t; this.cam = kind; t.onended = () => { if (this.vt === t) { this.setCam(0); if (kind === 1) this.on.lost?.('cam'); } }; for (const k of this.links.values()) k.tuned = ''; this.say(); this.sync();
  }
  async camera(face) { const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: face, width: { ideal: 480 }, height: { ideal: 360 }, frameRate: { ideal: 15, max: 20 } } }); return s.getVideoTracks()[0]; }
  myPicture() { if (!this.vt) return null; if (this.mine?.getVideoTracks()[0] !== this.vt) this.mine = new MediaStream([this.vt]); return this.mine; }
  picture(id) { if (id === this.me) return this.myPicture(); const k = this.links.get(id), c = card(this.known.get(id)?.p.s.sf), a = this.small ? 'w' : 'v'; return !this.near({ id }) && (this.sfu?.got(c?.[a], true) || this.sfu?.got(c?.[a === 'w' ? 'v' : 'w'], true)) || (k?.st === 'up' && k.pic ? k.pic : null); }      // a stream, or for people far away a still in thumbs
  thumb(id, blob) { const old = this.thumbs.get(id), u = URL.createObjectURL(blob); this.thumbs.set(id, u); this.on.still?.(id, u); if (old) setTimeout(() => URL.revokeObjectURL(old), 400); }
  shots(n) {                                       // small stills for people the camera cannot reach directly: about one a second, fewer when many watch, because the server may only send a few gigabytes a month
    const ms = !n ? 0 : this.cam === 2 ? 3000 : n < 4 ? 1200 : n < 12 ? 2500 : 5000; if (ms === this.shot) return; this.shot = ms; clearInterval(this.shotT); if (!ms) { this.eye = null; return; } const go = async () => { const s = this.myPicture(); if (!s) return; let v = this.eye; if (!v) { v = this.eye = document.createElement('video'); v.muted = true; v.setAttribute('playsinline', ''); } if (v.srcObject !== s) { v.srcObject = s; await v.play().catch(() => {}); } if (this.eye === v) this.relay.picture(v, this.cam === 2 ? 640 : 160); }; this.shotT = setInterval(go, ms); go();
  }
  level() {                                        // am I talking? The others see it as a ring around my picture
    const m = this.meter; if (!m || !this.mic) return; m.a.getByteTimeDomainData(m.b); let e = 0; for (let i = 0; i < m.b.length; i += 4) e += ((m.b[i] - 128) / 128) ** 2; e = Math.sqrt(e / (m.b.length / 4)); this.loud = e; const t = now(); if (e > .025) { m.hi++; m.lo = t; } else m.hi = 0; const talk = m.hi > 1 ? 1 : t - m.lo > 900 ? 0 : this.talk; if (talk !== this.talk) { this.talk = talk; this.say(); this.on.change?.(); }
  }
  async measure() {                                // how much data the call has used, and how good each connection is
    let up = 0, down = 0; for (const k of this.links.values()) { if (!k.pc) continue; try { const r = await k.pc.getStats(); let u = 0, d = 0, lost = 0, got = 0, rtt = 0, way = '', tr = false; r.forEach(x => { if (x.type === 'transport' && x.bytesSent !== undefined) tr = true; }); r.forEach(x => { if (x.type === 'transport') { u += x.bytesSent || 0; d += x.bytesReceived || 0; const c = x.selectedCandidatePairId && r.get(x.selectedCandidatePairId); if (c) { rtt = c.currentRoundTripTime || 0; way = r.get(c.localCandidateId)?.candidateType || ''; } } if (x.type === 'candidate-pair' && !tr && (x.selected || x.nominated && x.state === 'succeeded')) { u += x.bytesSent || 0; d += x.bytesReceived || 0; rtt ||= x.currentRoundTripTime || 0; } if (x.type === 'inbound-rtp' && x.kind === 'audio') { lost = x.packetsLost || 0; got = x.packetsReceived || 0; } }); const q = k.q0 || { lost: 0, got: 0 }, dl = lost - q.lost, dg = got - q.got; k.q0 = { lost, got }; k.weak = dg + dl > 20 && dl / (dg + dl) > .12 || rtt > 1.2; k.way = way; if (way === 'host' && rtt < .03 && k.st === 'up' && this.mic && !this.nearby && arr(this.known.get(k.id)?.p.s.av)[1]) { this.nearby = true; this.on.near?.(); } k.u = u; k.d = d; } catch { /* closed meanwhile */ } }
    for (const k of this.links.values()) { const du = (k.u || 0) - (k.pu || 0), dd = (k.d || 0) - (k.pd || 0); if (du > 0) up += du; if (dd > 0) down += dd; k.pu = k.u; k.pd = k.d; } for (const pc of this.sfu?.pcs || []) try { (await pc.getStats()).forEach(x => { if (x.type !== 'transport' && (x.type !== 'candidate-pair' || !x.nominated)) return; const o = this.meters ||= new WeakMap(), m = o.get(pc) || {}; if (x.type === 'transport' ? x.bytesSent === undefined : m.t) return; if (x.type === 'transport') m.t = 1; up += Math.max(0, (x.bytesSent || 0) - (m.u || 0)); down += Math.max(0, (x.bytesReceived || 0) - (m.d || 0)); m.u = x.bytesSent || 0; m.d = x.bytesReceived || 0; o.set(pc, m); }); } catch { /* closed meanwhile */ } const R = this.relay, ru = Math.max(0, R.up - (this.ru || 0)), rd = Math.max(0, R.down - (this.rd || 0)); this.ru = R.up; this.rd = R.down; this.used.up += up + ru; this.used.down += down + rd; this.rate = Math.round((up + down + ru + rd) * 8 / 4000);
  }
  // how a person reaches me: 'direct', 'video' through the video server, 'server' through the class server, 'wait', 'none', or 'idle' while neither of us has anything to send
  way(id) { const k = this.links.get(id), s = this.known.get(id)?.p.s || {}, a = arr(s.av), c = card(s.sf); if (k?.st === 'up' && !(k.idle && c)) return 'direct'; if (c && this.sfu?.ok && (a[1] && this.may({ id, host: this.known.get(id)?.p.host }) ? this.sfu.live(c.a) : a[1] || a[2] || this.mic || this.cam)) return 'video'; if (!this.mic && !this.cam && !a[1] && !a[2]) return 'idle'; if (this.L.raw.can?.() >= 2 && this.relay.ok !== false && !this.L.raw.spent?.()) return 'server'; return this.over.has(id) ? 'none' : !k || now() - this.born < 15000 || k.fails < 1 ? 'wait' : 'none'; }
  async awake() { try { if (!document.hidden && !this.gone && (!this.lock || this.lock.released)) this.lock = await navigator.wakeLock?.request('screen'); } catch { /* battery saver */ } }
  end() {
    if (this.gone) return; this.gone = true; clearInterval(this.tick); clearInterval(this.stats); clearInterval(this.ears); clearInterval(this.shotT); clearTimeout(this.q); this.offs.forEach(f => f()); document.removeEventListener('visibilitychange', this.see); removeEventListener('online', this.net); for (const k of this.links.values()) this.shut(k); this.links.clear(); this.sfu?.close(); this.relay.end(); this.wire.end(); for (const t of [this.mt, this.vt]) if (t) { t.onended = null; t.stop(); } this.mt = this.vt = null;
    for (const a of [...this.els.values(), ...this.pool]) { a.pause(); a.srcObject = null; } this.box?.remove(); this.thumbs.forEach(u => URL.revokeObjectURL(u)); this.lock?.release?.().catch(() => {}); this.L.raw.set({ av: null, vw: null, sf: null });
  }
}
