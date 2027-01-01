// Progress for one learner. Kept on the device, and in the app's database when the viewer has one.
const KEY = 'bodybase.v1', DAY = 864e5;
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fresh = () => ({ v: 1, name: '', xp: 0, days: {}, done: {}, box: {}, wins: 0, games: 0, best: {}, lv: {}, ld: {}, ten: ['', 0], cls: '', key: '', seen: {}, sets: [], notes: {}, bd: {}, test: {}, own: [], duels: 0, z: 0, set: { sound: true, narrate: false, rate: 1, still: false, big: false }, at: 0 });     // notes: lesson → text; bd: badge → day; test: course → [best per cent, day]; own: questions a tutor wrote; z: how often everything was erased
const stored = () => { try { return localStorage.getItem(KEY); } catch { return null; } }; let seen = stored();      // the stored copy as this tab last read or wrote it
export const S = Object.assign(fresh(), tidy(seen)); const subs = new Set();
function tidy(text) {                              // whatever is damaged starts afresh, so a bad save can never keep the app from opening
  const kind = x => Array.isArray(x) ? 'list' : x === null ? 'none' : typeof x, keep = (o, ok) => { for (const k in o) if (!ok(o[k])) delete o[k]; }, num = Number.isFinite, str = x => typeof x === 'string';
  try {
    const o = JSON.parse(text), f = fresh(); if (kind(o) !== 'object') return {}; for (const k in f) if (k in o && kind(o[k]) !== kind(f[k])) delete o[k];
    keep(o.days, num); keep(o.done, num); keep(o.best, num); keep(o.box, Array.isArray); keep(o.lv, Array.isArray); keep(o.notes, str); keep(o.bd, str); keep(o.test, x => Array.isArray(x) && num(x[0])); for (const k of ['xp', 'wins', 'games', 'at', 'duels', 'z']) if (k in o && !num(o[k])) delete o[k]; if (o.sets) o.sets = o.sets.filter(s => s && Array.isArray(s.m)); if (o.own) o.own = o.own.filter(q => q && str(q.q) && Array.isArray(q.o) && q.o.every(str)); if (o.set) o.set = { ...f.set, ...o.set }; return o;
  } catch { return {}; }
}
export const onStore = f => { subs.add(f); return () => subs.delete(f); };
let t1 = 0, remote = null, busy = false, again = false;
// Two tabs of one reader: each takes over what the other has saved, and nobody writes over somebody's points.
const swap = o => { for (const k in S) delete S[k]; Object.assign(S, fresh(), o); };
function take(text) { seen = text; const o = tidy(text); if ((o.z || 0) > S.z) swap(o); else if ((o.z || 0) === S.z) merge(o); }
addEventListener('storage', e => { if (e.key !== KEY || !e.newValue || e.newValue === seen) return; seen = e.newValue; const o = tidy(seen); if (o.v === 1 && (o.z || 0) >= S.z) { swap(o); subs.forEach(f => f(S)); } });
export function save() { const now = stored(); if (now && now !== seen) take(now); S.at = Date.now(); seen = JSON.stringify(S); try { localStorage.setItem(KEY, seen); } catch { /* private mode */ } subs.forEach(f => f(S)); clearTimeout(t1); t1 = setTimeout(push, 2500); }
async function push() { if (!remote) return; if (busy) { again = true; return; } busy = true; try { await remote.mine.set(JSON.parse(JSON.stringify(S))); } catch { remote = null; } busy = false; if (again) { again = false; push(); } }
// Two devices, one learner: keep the furthest progress from each.
function merge(o) { if (!o || typeof o !== 'object') return; S.xp = Math.max(S.xp, +o.xp || 0); S.wins = Math.max(S.wins, +o.wins || 0); S.games = Math.max(S.games, +o.games || 0); if (!S.name && typeof o.name === 'string') S.name = o.name; for (const k in o.days || {}) S.days[k] = Math.max(S.days[k] || 0, +o.days[k] || 0); for (const k in o.done || {}) S.done[k] = Math.max(S.done[k] || 0, +o.done[k] || 0); for (const k in o.best || {}) S.best[k] = Math.max(S.best[k] || 0, +o.best[k] || 0); for (const k in o.lv || {}) { const a = S.lv[k] || [0, 0, '', 0], b = o.lv[k]; if (Array.isArray(b)) S.lv[k] = [Math.max(a[0], +b[0] || 0), Math.max(a[1], +b[1] || 0), a[2] > b[2] ? a[2] : b[2], a[2] === b[2] ? Math.max(a[3], +b[3] || 0) : a[2] > b[2] ? a[3] : +b[3] || 0]; } for (const k in o.ld || {}) S.ld[k] ||= o.ld[k]; if (Array.isArray(o.ten) && o.ten[0] > S.ten[0]) S.ten = o.ten; if (!S.cls && typeof o.cls === 'string') S.cls = o.cls; if (!S.key && typeof o.key === 'string') S.key = o.key; Object.assign(S.seen, o.seen || {}); for (const k in o.box || {}) if (!S.box[k] || (o.box[k]?.[1] || 0) > S.box[k][1]) S.box[k] = o.box[k]; for (const s of o.sets || []) if (!S.sets.some(x => x.id === s.id)) S.sets.push(s); for (const k in o.notes || {}) if (!S.notes[k] || o.notes[k].length > S.notes[k].length && o.notes[k].startsWith(S.notes[k])) S.notes[k] = o.notes[k]; for (const k in o.bd || {}) S.bd[k] ||= o.bd[k]; for (const k in o.test || {}) if (!(S.test[k]?.[0] >= o.test[k][0])) S.test[k] = o.test[k]; if (Array.isArray(o.own) && !S.own.length) S.own = o.own; S.duels = Math.max(S.duels, +o.duels || 0); if ((o.at || 0) > S.at && o.set) Object.assign(S.set, o.set); }
export async function connect() {
  const use = globalThis.claude?.use; if (!use) return null; const [db, user] = await Promise.all([use('db').catch(() => null), use('user').catch(() => null)]); const id = await user?.id?.(); if (!S.name) { const me = await user?.me?.(); if (me?.name) S.name = me.name.split(' ')[0]; } if (!db || !id) { subs.forEach(f => f(S)); return null; }
  try {
    const mine = db.doc(`data/users/${id}/progress`); let snap = await mine.get(); if (snap.metadata?.fromCache) snap = await new Promise(ok => { let off; const end = x => { clearTimeout(t); off?.(); ok(x); }, t = setTimeout(() => end(null), 10000); off = mine.onSnapshot(x => { if (!x.metadata?.fromCache) queueMicrotask(() => end(x)); }, () => end(null)); });
    if (!snap) return null;                      // no sure answer about what is stored, so never write over it
    const was = snap.exists ? JSON.stringify(snap.data()) : ''; if (was) { const o = snap.data(); if ((o.z || 0) > S.z) swap(tidy(was)); else if ((o.z || 0) === S.z) merge(o); } seen = JSON.stringify(S); try { localStorage.setItem(KEY, seen); } catch { /* private mode */ } remote = { db, id, user, mine, board: db.doc(`board/${id}`) }; subs.forEach(f => f(S)); if ((S.xp || S.sets.length) && JSON.stringify(S) !== was) t1 = setTimeout(push, 2500); return remote;
  } catch { return null; }
}
export const cloud = () => remote; export const leaveBoard = () => remote?.board.delete().catch(() => {});

// ---------- streak, points, level ----------
export function addXp(n) { const k = today(); S.days[k] = (S.days[k] || 0) + n; S.xp += n; save(); }
export function streak() { let n = 0; const d = new Date(); if (!S.days[today(d)]) d.setDate(d.getDate() - 1); while (S.days[today(d)]) { n++; d.setDate(d.getDate() - 1); } return n; }
const monday = () => { const d = new Date(); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; }; export const weekKey = () => today(monday());
export const weekXp = () => { let n = 0; const d = monday(); for (let i = 0; i < 7; i++) { n += S.days[today(d)] || 0; d.setDate(d.getDate() + 1); } return n; };
const LV = ['Bystander', 'First-aider', 'Fresher', 'Dissector', 'Clerk', 'House officer', 'Registrar', 'Consultant', 'Professor', 'Vesalius'], AT = [0, 120, 350, 750, 1400, 2400, 3800, 5800, 8500, 12000];
export function level() { let i = 0; while (i < AT.length - 1 && S.xp >= AT[i + 1]) i++; return { i, name: LV[i], from: AT[i], to: AT[i + 1] ?? null }; }

// ---------- points for the leaderboard: a level gives up to 1,000 and only the best try counts, so nobody gets ahead by repeating an easy one ----------
export const LESSON = 200, stars = p => p >= 850 ? 3 : p >= 600 ? 2 : p >= 300 ? 1 : 0;
export function record(id, p) { const w = weekKey(), o = S.lv[id] || [0, 0, '', 0]; p = Math.min(1000, Math.max(0, Math.round(p))); S.lv[id] = [Math.max(o[0], p), Math.max(o[1], stars(p)), w, o[2] === w ? Math.max(o[3], p) : p]; S.games++; save(); return { p, was: o[0], best: p > o[0], stars: stars(p) }; }
export const learned = k => { S.ld[k] ||= weekKey(); };                      // the week a lesson was first finished
export function points() { const w = weekKey(); let all = Object.keys(S.done).length * LESSON, week = 0, st = 0; for (const k in S.ld) if (S.ld[k] === w) week += LESSON; for (const k in S.lv) { const v = S.lv[k]; all += v[0]; st += v[1]; if (v[2] === w) week += v[3]; } return { all, week, stars: st, ten: S.ten[0] === today() ? S.ten[1] : 0 }; }
export const secret = () => { if (!S.key) { S.key = [...crypto.getRandomValues(new Uint8Array(18))].map(b => (b % 36).toString(36)).join('') + Date.now().toString(36); save(); } return S.key; };       // proves to the leaderboard that this is the same player

// ---------- spaced repetition: six boxes, longer gaps each time you get it right ----------
const GAP = [0, 1, 3, 7, 16, 35];
export function mark(name, ok) { if (!name) return; const b = S.box[name] || [0, 0, 0]; const n = ok ? Math.min(5, b[0] + 1) : Math.max(0, b[0] - 2); S.box[name] = [n, Date.now() + (GAP[n] || .007) * DAY - 36e5, (b[2] || 0) + 1]; save(); }
export function meet(names) { let n = 0; for (const k of names) if (!S.box[k]) { S.box[k] = [1, Date.now() + DAY * .8, 0]; n++; } if (n) save(); return n; }
export const due = () => Object.entries(S.box).filter(([, b]) => b[1] <= Date.now()).sort((a, b) => a[1][1] - b[1][1]).map(([k]) => k);
export const known = () => Object.keys(S.box); export const mastery = n => (S.box[n]?.[0] || 0) / 5;
export function reset() { const z = S.z + 1; swap({ z }); seen = stored(); save(); }

// ---------- a copy to keep, or to take to another phone ----------
export const backup = () => JSON.stringify(S);
export function restore(text) { const o = tidy(text); if (o.v !== 1 || !('xp' in o)) throw new Error('not a backup'); if (o.key) S.key = o.key; merge(o); if (o.name) S.name = o.name; save(); }
