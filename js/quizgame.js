// Question games: Body hunt, On call, Move it, today's ten, review, and quizzes in a live room. One engine, four kinds of question.
import { h, ib, icon, clear, sfx, buzz, rich, rng, toast, sideName, plural } from './ui.js';
import { D, note, makeQuestions } from './data.js';
import { S, mark, due, known } from './store.js';
import { targetsOf } from './quiz.js';
import { applyView } from './learn.js';
import { Frame, choices, cols, toward, about, first, bare, low, PAL, rgb, clearPoses } from './gkit.js';
import { Mover, MUSCLES, LOOK, DOES, SIDED } from './moves.js';
import { portrait } from './portrait.js';

// ---------- the pictures ----------
function peeled(st, T) { const k = st.packs.muscles, d = k.meta.depth, lim = Math.min(...T.map(i => d[i - k.base] ?? 1)) - 1e-6, belly = st.parts[T[0]].name === 'Rectus abdominis'; return ['sys:skeletal', ...st.find('sys:muscular').filter(i => st.parts[i].pack !== 'muscles' || (d[i - k.base] >= lim && !(belly && /oblique$/.test(st.parts[i].name))))]; }      // dissect down to the layer a muscle lies in
export function viewFor(A, q) {
  const st = A.stage, T = targetsOf(st, q.t), p = T.length ? st.parts[T[0]] : null, under = (D.peel || []).includes(q.t) && p?.sys === 'muscular' && p.space === 'body', lay = v => under && v.s?.includes('sys:muscular') ? { ...v, s: peeled(st, T) } : v;
  if (q.view && p?.sys === 'skeletal' && p.space === 'body' && q.view.s?.includes('sys:muscular')) q = { ...q, view: { ...q.view, s: q.view.s.filter(x => x !== 'sys:muscular') } };   // bones are asked on a bare skeleton
  if (q.k === 'find') { let v = q.view; if (!v) v = p.space === 'body' ? { s: p.sys === 'muscular' ? ['sys:muscular', 'sys:skeletal'] : p.sys === 'skeletal' ? ['sys:skeletal'] : ['sys:' + p.sys, ...T], g: ['sys:skeletal'], az: 14, el: 4, z: 1.04 } : { s: ['space:' + p.space], az: 16, el: 8 }; const vis = new Set(st.find(v.s)); if (!T.some(i => vis.has(i))) v = { ...v, s: [...(v.s || []), ...T] }; return lay(v); }
  const base = q.view && st.find(q.view.s || []).some(i => T.includes(i)) ? q.view : null, body = p.space === 'body', one = T.filter(i => st.parts[i].side !== 'R'), H = one.length ? one : T, b = st.box(H).c;
  return { s: base ? base.s : body ? p.sys === 'muscular' ? ['sys:muscular', 'sys:skeletal'] : p.sys === 'skeletal' ? ['sys:skeletal'] : H : ['space:' + p.space], g: base ? base.g : body ? [...(['brain', 'ear', 'eyes'].includes(p.pack) ? [] : ['sys:skeletal']), ...(['heart', 'brain', 'organs', 'lungs', 'ear', 'eyes'].includes(p.pack) ? ['pack:' + p.pack] : [])] : [], gv: p.pack === 'brain' ? .36 : .6, h: H, d: .85, f: H, z: st.room(H), c: base?.c, az: body && b[2] < -.035 && Math.abs(b[0]) < .16 ? 165 : base?.az ?? 16, el: base?.el ?? 8 };
}
// turn to the side from which the glowing part shows best; if it is buried from every side, make what covers it glass
export function aim(A, ids, v, pad) {
  const st = A.stage, one = ids.filter(i => st.parts[i].side !== 'R'), F = one.length ? one : ids, shown = st.visible(); if (!F.length || !st.ready(shown)) return; let best = null; if (F.every(i => st.isGlass(i))) best = { az: st.parts[F[0]].name === 'Skin' ? 16 : 64, n: 0 }; else for (const az of [v.az ?? 16, 55, -40, 95, -85, 165, -140, 130]) { const n = st.seen(F, { az, el: v.el ?? 8, pad }); if (!best || n > best.n * 1.5) best = { az, n }; if (n > 700) break; }
  if (best.n < 22 || best.n < .3 * st.seen(F, { az: best.az, el: v.el ?? 8, pad }, true)) { const O = new Set(ids), flesh = st.parts[ids[0]].sys === 'muscular'; st.view({ show: ids, ghost: st.visible(true).filter(i => !O.has(i) && !(flesh && st.parts[i].sys === 'muscular')), gv: v.gv || .6, hi: ids, fast: true }); } st.frame(F, { az: best.az, el: v.el ?? 8, pad });
}
const nameOf = (st, i) => { const p = st.parts[i], two = st.find(p.name).length > 1 && p.side; return [two ? sideName(p.side) : '', p.name].filter(Boolean).join(' '); };
const the = n => /^(Rib|C\d|T\d|L\d|Atlas|Axis)/.test(n) ? n : 'the ' + low(n);
const speak = (G, t) => G.A.sayBtn(t);

// ---------- one kind of question each: draws the sheet, calls done once, says afterwards what there is to know ----------
function find(G, q, done) {
  const { st, A } = G, T = targetsOf(st, q.t), nm = bare(q.t), msg = h('p.sub', matchMedia('(hover:hover) and (pointer:fine)').matches ? 'Drag to turn the body. Scroll to come closer.' : 'Turn the body with one finger. Pinch to come closer.'); let n = 0; applyView(A, viewFor(A, q), { quiet: true });
  G.say(G.head('Tap', h('span.withsay', nm, speak(G, nm)), 'target'), msg);
  const off = st.on('tap', e => { if (e.part == null) return; if (T.includes(e.part)) { off(); return done({ ok: true, part: e.part, x: e.x, y: e.y }); } n++; G.cost(.25); sfx('bad'); buzz(30); if (n >= 3) { off(); return done({ ok: false }); } msg.className = 'sub miss'; msg.textContent = `That is ${the(nameOf(st, e.part))}. ${n > 1 ? first(about(st, q.t)) + ' ' : ''}${toward(st, e.point || st.parts[e.part].c, T)}`; A.layout(); });
  return { end: off, late: () => { off(); done({ ok: false, late: 1 }); }, after(r) { const one = T.filter(i => st.parts[i].side !== 'R'); st.show(T); st.highlight(T, true); if (!r.ok) aim(A, T, { az: st.goal.az, el: st.goal.el }, st.room(one.length ? one : T)); st.setLabels([{ ids: r.part != null ? [r.part] : T, text: nm, cls: 'on' }]); return { t: nm, x: about(st, q.t) }; } };
}
function name(G, q, done) {
  const { st, A } = G, T = targetsOf(st, q.t), v = viewFor(A, q), nm = bare(q.t); let n = 0; applyView(A, v, { quiet: true, fast: true, fly: 1 }).then(() => !G.dead && G.now === q && aim(A, T, v, v.z)).catch(() => {});
  const btns = q.o.map((o, k) => h('button.opt', { onclick: () => pick(k) }, h('span', bare(o)))), msg = h('p.sub.miss', { hidden: true }), pick = k => { if (btns[k].disabled) return; btns[k].disabled = true; if (k === q.a) { btns[k].classList.add('right'); lock(); return done({ ok: true }); } btns[k].classList.add('wrong'); n++; sfx('bad'); buzz(30); if (n > 1 || !G.L.solo) { lock(); btns[q.a].classList.add('right'); return done({ ok: false }); } G.cost(.45); msg.hidden = false; msg.textContent = `No. ${first(about(st, q.t))}`; A.layout(); }, lock = () => btns.forEach(b => { b.disabled = true; });
  G.say(G.head(null, 'What is glowing?'), msg, h('div.opts', { class: cols(q.o.map(bare)) }, btns));
  return { key: k => btns[k] && pick(k), late: () => { lock(); btns[q.a].classList.add('right'); done({ ok: false, late: 1 }); }, after() { st.setLabels([{ ids: T, text: nm, cls: 'on' }]); return { t: nm, x: about(st, q.t) }; } };
}
// a patient: story, two checks, four coloured parts
const CTX = { heart: ['Ventricles', 'Left atrium', 'Right atrium'], brain: ['@gyri'], ear: ['@skull'], lungs: ['@lungview', 'sys:skeletal'] };
function patient(G, q, done) {
  const { st, A } = G, c = q.c, opts = q.o.map(o => ({ n: o.n, ids: st.find(o.a) })), right = q.a, p = st.parts[opts[right].ids[0]], all = opts.flatMap(o => o.ids), kind = p.space !== 'body' ? 0 : p.sys === 'skeletal' && opts.every(o => st.parts[o.ids[0]].sys === 'skeletal') ? 1 : p.sys === 'muscular' || p.name === 'Achilles tendon' ? 2 : 3; let wrong = 0;
  const packs = new Set(opts.map(o => st.parts[o.ids[0]].pack)), ghosts = kind === 0 ? ['space:' + p.space] : kind === 3 ? [...new Set([...packs].flatMap(k => CTX[k] || ['sys:skeletal']))] : [], show = kind === 1 ? ['sys:skeletal'] : kind === 2 ? ['sys:skeletal', ...all] : all; clearPoses(st);
  st.spin = 0; A.motion.stop(); st.slice(null); st.view({ show, ghost: ghosts.length ? st.find(ghosts).filter(i => !all.includes(i)) : [], gv: .75 }); const C = choices(G, opts, k => pick(k)), big = Math.max(...st.box(all).h); st.frame(all, { az: p.pack === 'brain' ? 62 : p.pack === 'ear' ? 32 : kind === 2 && st.box(opts[right].ids).c[2] < -.02 ? 155 : p.pack === 'nerves' ? 12 : 16, el: p.pack === 'brain' ? 10 : 5, pad: big < .05 ? 1.7 : 1.18 });
  const face = h('div.face', portrait(c.look, 'ill')), checks = h('div.checks', c.k.map(([t, f]) => { const b = h('button.check', { onclick: () => { b.replaceWith(h('p.found', h('b', t + ': '), f)); sfx('tap'); checks.classList.toggle('open', true); A.layout(); } }, icon({ Look: 'eye', Press: 'hand', Touch: 'hand', Ask: 'chat', Listen: 'sound', Squeeze: 'hand', Pull: 'hand', Tap: 'hand', Swallow: 'eye' }[t] || 'search'), t); return b; })), msg = h('p.sub.miss', { hidden: true });
  const pick = k => { if (k === right) { C.mark(k, 'right'); C.lock(); return done({ ok: true }); } wrong++; C.mark(k, 'wrong'); sfx('bad'); buzz([40, 40, 40]); if (wrong > 1 || !G.L.solo) { C.mark(right, 'right'); C.lock(); return done({ ok: false }); } G.cost(.4); clear(face, portrait(c.look, 'worse')); msg.hidden = false; msg.textContent = `Not ${the(opts[k].n)}. Check the patient and think again.`; A.layout(); };
  G.say(h('div.row.qh', face, h('div.grow', h('h2', c.n), h('p.sub', c.age ? `${c.age}, ${c.w}` : c.w)), G.ring), h('p.txt', c.x), checks, msg, h('b.askq', c.q || 'What is the trouble?'), C.el);
  return { key: C.key, end: () => C.end(), late: () => { C.mark(right, 'right'); C.lock(); done({ ok: false, late: 1 }); }, after(r) { C.end(); const T = opts[right].ids, one = T.filter(i => st.parts[i].side !== 'R'), told = { t: c.d, x: c.y, face: portrait(c.look, r.ok ? 'well' : 'ill'), more: h('div.first', h('b', 'What to do first'), h('p', c.do)) }; if (c.r?.g) { const gl = st.find(c.r.g); st.view({ show: [...st.find(c.r.s), ...T.filter(i => !gl.includes(i))], ghost: gl, gv: 1 }); st.frame(st.find(c.r.f), { az: st.goal.az, el: st.goal.el, pad: c.r.z || 1.2 }); st.setLabels((c.r.l || []).map(x => { const [k, t] = x.split('>'); return { ids: st.find(k), text: t || bare(k), cls: 'on' }; })); return told; } st.show(T); st.highlight(T, true); if (c.r) { const extra = Object.fromEntries(['w', 'b', 'm', 't'].filter(k => c.r[k]).map(k => [k, c.r[k]])); st.need3(st.find([...(c.r.s || []), ...T])).then(() => G.now === q && !G.dead && st.hurt(extra)); } const at = c.r?.b ? [c.r.b[1], .085] : c.r?.w ? [c.r.w[0][2], Math.min(.09, Math.max(.045, c.r.w[0][3] * 1.9))] : null; st.frame(one.length ? one : T, { pad: at ? 1.3 : Math.min(3.2, st.room(one.length ? one : T) * 1.35), box: at && { c: at[0], h: [at[1], at[1], at[1]] }, az: st.goal.az, el: st.goal.el }); st.setLabels([{ ids: T, text: opts[right].n, cls: 'on' }]);
    return told; } };
}
// a muscle: the skeleton shows a movement, the player finds the muscle, and the body does what that muscle really does
const wave = t => { const p = t % 3.6; return p < 1.1 ? ease(p / 1.1) : p < 1.7 ? 1 : p < 2.9 ? 1 - ease((p - 1.7) / 1.2) : 0; }, ease = x => x * x * (3 - 2 * x);
function muscle(G, q, done) {
  const { st, A } = G, M = G.mover ||= new Mover(st), opts = q.o.map(n => ({ n, ids: SIDED(n) ? M.L(n) : st.find(n) })), all = opts.flatMap(o => o.ids), right = q.a; let wrong = 0, busy = false, t0 = 0, J = null, held = null, act = right, stop = null; M.rest(); A.motion.stop(); st.spin = 0; st.slice(null); st.hurt(null);
  const key = n => MUSCLES[n][0], run = (k, hs, squeeze) => { J = M.joint(key(q.o[k])); held = hs; act = k; t0 = 0; st.fx.set('mover', t => { t0 ||= t; const w = st.reduced ? 1 : wave(t - t0); M.set(J, J.from + (J.to - J.from) * w, held, squeeze ? w : 0); }); };
  const look = k => { const m = key(q.o[k]), j = M.joint(m); st.frame(all, { box: M.box(m, j), az: LOOK[m][0], el: LOOK[m][1], pad: 1.1 }); }; const scene = only => st.view({ show: ['sys:skeletal', ...(only || all)], hi: only || [], dim: only ? .35 : 0 });
  scene(); look(right); const C = choices(G, opts, k => pick(k)), msg = h('p.sub', 'Watch the skeleton. Which of the four muscles can do that?'); st.need3([...all, ...st.find('sys:skeletal')]).then(() => { if (G.dead || G.now !== q) return; held = opts.map(o => M.hold(o.n)); run(right, held); });
  const pick = k => { if (busy || !held) return; if (k === right) { C.mark(k, 'right'); C.lock(); return done({ ok: true }); } wrong++; C.mark(k, 'wrong'); sfx('bad'); buzz(30); if (wrong > 1 || !G.L.solo) { C.mark(right, 'right'); C.lock(); return done({ ok: false }); } G.cost(.4); busy = true; const o = opts[k]; st.tint(o.ids, null); scene([...o.ids, ...M.L('Achilles tendon').filter(() => /Gastro|Soleus/.test(o.n))]); look(k); run(k, [M.hold(o.n)], true); msg.className = 'sub miss'; msg.textContent = `No. ${bare(o.n)} ${DOES[key(o.n)]}. Watch.`; A.layout(); G.later(() => { if (G.now !== q) return; busy = false; opts.forEach((x, n) => st.tint(x.ids, n === k ? [.4, .36, .33, .55] : rgb(PAL[n]))); scene(); look(right); run(right, opts.map(x => M.hold(x.n))); msg.className = 'sub'; msg.textContent = 'And now again: which muscle does this?'; }, st.reduced ? 2200 : 4200); };
  G.say(G.head(q.m.t, q.m.q), msg, C.el);
  return { key: C.key, end: () => { C.end(); st.fx.delete('mover'); M.rest(); }, late: () => { C.mark(right, 'right'); C.lock(); done({ ok: false, late: 1 }); }, after() { C.end(); const o = opts[right], extra = /Gastro|Soleus/.test(o.n) ? M.L('Achilles tendon') : []; scene([...o.ids, ...extra]); look(right); st.need3(o.ids).then(() => { if (!G.dead && G.now === q) run(right, [M.hold(o.n)], true); }); st.setLabels([{ ids: o.ids, text: o.n, cls: 'on' }]); return { t: o.n, x: q.m.y }; } };
}
const KIND = { find, name, case: patient, move: muscle }, SECS = { find: 12, name: 10, case: 40, move: 18 }, LIMIT = { find: 24, name: 18, case: 50, move: 30 };

// ---------- what to ask ----------
const pickName = (r, t, pool) => { const o = r.shuffle([t, ...r.shuffle(pool.filter(x => x !== t)).slice(0, 3)]); return { o, a: o.indexOf(t) }; };
export function hunt(l, seed) {
  const r = rng(seed), view = l.v || D.sets[l.set]?.v, buried = new Set(l.v ? [] : D.hide[l.set] || []), P = r.shuffle(l.m), ask = (k, t) => k === 'find' && !buried.has(t) ? { k: 'find', t, view } : { k: 'name', t, view, ...pickName(r, t, l.m) }, n = P.length, twice = n > 6 ? P.slice(0, 10 - n > 0 ? 10 - n : 2) : P;
  const A = P.map((t, i) => ask(i % 2 ? 'name' : 'find', t)), B = twice.map((t, i) => ask(i % 2 ? 'find' : 'name', t)), k = Math.floor(B.length / 2); return [...A, ...B.slice(k), ...B.slice(0, k)].filter((q, i, L) => !i || q.t !== L[i - 1].t || q.k !== L[i - 1].k).slice(0, 12);
}
const ward = (c, seed) => { const r = rng(seed), o = r.shuffle([c.a, ...c.o]); return { k: 'case', t: c.a.a[0], c, o, a: o.indexOf(c.a) }; };
const motion = (m, seed) => { const r = rng(seed), o = r.shuffle([m.a, ...m.o]); return { k: 'move', t: m.a, m, o, a: o.indexOf(m.a) }; };
export function questions(mode, l, seed) { if (mode === 'hunt') return hunt(l, seed); if (mode === 'call') return l.q.map((c, i) => ward(c, seed + i)); return l.q.map((m, i) => motion(m, seed + i)); }
// today's ten: easy parts, two muscles and two patients, the same for everybody on the same day
export function todaysTen(seed) {
  const r = rng(seed), easy = D.games.hunt.filter(l => /1$/.test(l.id) && D.sets[l.set]?.v && !/^(kidney|nephron|eye|female|skin|deep)/.test(l.id)), L = r.shuffle(easy).slice(0, 6), one = (l, k) => { const buried = D.hide[l.set] || [], t = r.pick(l.m.filter(x => !buried.includes(x))), view = l.v || D.sets[l.set].v; return k === 'find' ? { k, t, view } : { k, t, view, ...pickName(r, t, l.m) }; };
  const moves = r.shuffle(D.games.move.flatMap(l => l.q)), ill = r.shuffle(D.games.call.flatMap(l => l.q)); return [one(L[0], 'find'), one(L[1], 'name'), motion(moves[0], seed + 'a'), one(L[2], 'find'), ward(ill[0], seed + 'b'), one(L[3], 'name'), one(L[4], 'find'), motion(moves[1], seed + 'c'), one(L[5], 'name'), ward(ill[1], seed + 'd')];
}
export const deckQuiz = (c, seed) => makeQuestions({ seed, topic: c.topic, custom: c.custom, only: c.only, kinds: ['find', 'name'], n: c.n || 10 });
export function reviewDeck(st) { let only = due().filter(n => st.find(n).length).slice(0, 12); if (only.length < 4) only = known().filter(n => st.find(n).length).slice(0, 12); return only; }

// ---------- the round ----------
export function quiz(A, root, c, L) {
  const st = A.stage, Q = c.qs.filter(q => q.k === 'case' || q.k === 'move' || targetsOf(st, q.t).length); if (!Q.length) { toast('That deck has nothing to play yet.'); A.go('play'); return; } const G = new Frame(A, root, c, L, { title: c.title, n: Q.length }); let K = null, cur = '', ans = null; const g = () => L.g, live = !L.solo;
  function sync() { const s = g(), k = s.ph + s.i; if (G.dead || G.over || k === cur) return heads(); cur = k; G.calm(); if (s.ph === 'look') look(); else if (s.ph === 'count') count(); else if (s.ph === 'ask') ask(s.i); else if (s.ph === 'show') show(s.i); else if (s.ph === 'end') end(); heads(); }
  function heads() { if (!live || !L.host || g().ph !== 'ask') return; const i = g().i; if (L.players().filter(p => !p.away).every(p => (p.s.a?.[0] ?? -1) >= i)) G.later(() => g().ph === 'ask' && g().i === i && L.set({ ph: 'show' }), 500); }      // everybody has answered
  // before a hunt: the parts, coloured and named, for as long as you like. The names on the body are the buttons
  function look() {
    const l = c.lv, v = l.v || D.sets[l.set].v, P = l.m.map((n, k) => ({ n, t: bare(n), ids: targetsOf(st, n), c: PAL[k] })).filter(p => p.ids.length), all = P.flatMap(p => p.ids), flesh = st.parts[all[0]].sys === 'muscular' && st.parts[all[0]].space === 'body', mine = new Set(all), half = (a, s) => { const f = a.filter(i => st.parts[i].side === s); return f.length ? f : a; };
    clearPoses(st); applyView(A, { ...v, s: flesh ? ['sys:skeletal', ...all] : v.s, h: undefined }, { quiet: true }); const seen = new Set(st.visible(true)); for (const p of P) { p.on = p.ids.filter(i => seen.has(i)); if (!p.on.length) p.on = p.ids; p.one = half(p.on, 'L'); st.tint(p.ids, rgb(p.c, .72)); }
    // one arm or one leg fills the picture better than two. Where both sides stay, the names take turns: one points left, the next points right
    const both = P.flatMap(p => p.on), one = P.flatMap(p => p.one), big = ids => { const { h } = st.box(ids); return Math.max(h[0], h[1], h[2] * .6); }, F = big(both) > big(one) * 1.35 ? one : both; if (F === both) [...P].sort((x, y) => st.box(y.on).c[1] - st.box(x.on).c[1]).forEach((p, k) => { p.tag = half(p.on, k % 2 ? 'R' : 'L'); });
    const text = h('p.txt'), head = h('h2.grow'), title = `Look at these ${['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'][P.length]}`, all_ = h('button.btn.sm', { hidden: true, onclick: () => { sfx('tap'); far(); } }, 'Show all'), tags = on => st.setLabels(P.map(p => ({ ids: on === p ? p.one : p.tag || p.one, text: p.t, col: p.c, near: !!on, cls: 'tag' + (on === p ? ' big' : ''), tap: () => near(p) })));
    const far = () => { all_.hidden = true; clear(head, title); text.textContent = live ? 'Look well, and tap a name to come closer. The round starts soon.' : 'Tap a name to come closer. Take your time, nothing is counted yet.'; if (st.peeled) { st.peeled = 0; st.view({ show: [...seen], hi: [] }); } tags(); const B = st.box(F); st.frame(F, { az: v.az ?? 14, el: v.el ?? 6, pad: 1.2, box: { c: B.c, h: [B.h[0] * 1.42, B.h[1], B.h[2]] } }); A.layout(); };
    const near = p => { sfx('tap'); const T = p.one, others = st.visible().filter(i => !mine.has(i)); let best = null; for (const az of [st.goal.az, v.az ?? 14, 60, -40, 165, 110, -100]) { const n = st.seen(T, { az, el: v.el ?? 6, pad: 3 }); if (!best || n > best.n * 1.35) best = { az, n }; } if (best.n < 14 && others.length) { st.peeled = 1; st.view({ show: all, ghost: others, gv: .8 }); } st.frame(T, { az: best.az, el: v.el ?? 6, pad: Math.max(1.9, st.room(T) * 1.5) }); tags(p); clear(head, h('span.withsay', p.t, speak(G, p.t))); text.textContent = about(st, p.n); all_.hidden = false; A.layout(); };
    const off = st.on('tap', e => { const p = e.part != null && P.find(p => p.ids.includes(e.part)); if (p) near(p); }); undo = () => { off(); st.peeled = 0; P.forEach(p => st.tint(p.ids, null)); st.setLabels([]); }; const go = () => { undo?.(); undo = null; G.t0 = performance.now(); L.set({ ph: 'ask', i: 0 }); };
    G.say(h('div.row.lookh', head, all_), text, L.host ? h('button.btn.red.wide', { onclick: go }, live ? 'Start for everybody' : 'I am ready') : null); far(); if (live && L.host) G.later(go, 40000);
  }
  let undo = null;
  function count() { const q = Q[0]; applyView(A, q.k === 'find' || q.k === 'name' ? viewFor(A, { ...q, k: 'find' }) : { s: ['sys:skeletal'], az: 14, el: 4 }, { quiet: true, fast: true }); let n = 3; const el = h('div.count', '3'); G.say(h('div.row', h('div.grow', h('h2', c.title), h('p.sub', `${plural(Q.length, 'question')}. Everybody gets the same ones.`)), el)); sfx('tick'); const t = setInterval(() => { if (G.dead) return clearInterval(t); n--; if (n > 0) { el.textContent = n; sfx('tick'); } else { clearInterval(t); sfx('go'); if (L.host) L.set({ ph: 'ask', i: 0 }); } }, 850); }
  function ask(i) {
    undo?.(); undo = null; K?.end?.(); clearPoses(st); st.hurt(null); st.setLabels([]); st.spin = 0; ans = null; const q = G.now = Q[i]; G.i = i; G.open(SECS[q.k]); K = KIND[q.k](G, q, r => { if (ans) return; ans = r; if (!r.ok) G.miss.push(q.t); r.p = G.close(r.ok, r.x, r.y); if (r.ok) { sfx('good'); buzz(20); } if (q.k !== 'case') mark(bare(q.t), r.ok); L.put({ a: [i, r.ok ? 1 : 0], p: Math.round(G.total), i: G.i }); G.pts.textContent = Math.round(G.total); if (live) after(i, true); else L.set({ ph: 'show' }); });
    if (live) { G.later(() => { if (!ans) K.late(); if (L.host) G.later(() => g().ph === 'ask' && g().i === i && L.set({ ph: 'show' }), 1200); }, LIMIT[q.k] * 1000); }
  }
  function after(i, waiting) {
    const q = Q[i], n = K.after(ans), last = i === Q.length - 1, quick = ans.ok && !live && (q.k === 'find' || q.k === 'name'), btn = L.host ? h('button.btn.red.wide', { onclick: next }, last ? 'See the result' : 'Next') : null;
    G.say(h('div.verdict', { class: ans.ok ? 'ok' : 'no' }, n.face ? h('div.face', n.face) : icon(ans.ok ? 'check' : 'x'), h('div.grow', h('b', ans.ok ? `Right, +${ans.p}` : ans.late ? 'Time is up' : 'Not this time'), h('h3', n.t), n.x && rich(n.x))), n.more || null, live && waiting && !L.host ? h('p.sub', 'Waiting for the others') : btn); btn?.focus({ preventScroll: true });
    if (quick) { btn.classList.add('soon'); G.later(next, 3200); }
  }
  function show(i) { if (!ans) { ans = { ok: false, late: 1 }; G.miss.push(Q[i].t); K ? K.late?.() : 0; if (G.i <= i) G.close(false); } after(i); if (live && L.host) G.later(next, { case: 12000, move: 9000 }[Q[i].k] || 5200); }
  function next() { if (!L.host) return; const i = g().i; if (g().ph === 'ask' && live) return L.set({ ph: 'show' }); L.set(i >= Q.length - 1 ? { ph: 'end' } : { ph: 'ask', i: i + 1 }); }
  function end() { K?.end?.(); K = null; G.now = null; clearPoses(st); st.hurt(null); st.setLabels([]); st.slice(null); applyView(A, { s: ['sys:skeletal'], az: 14, el: 4, z: 1.05 }, { quiet: true }); if (!st.reduced) st.spin = 10; G.finish({ facts: [`${G.right} of ${Q.length} right`] }); }
  const un = L.on(sync), key = e => { if (e.target.matches('input,textarea')) return; if (/^[1-4]$/.test(e.key)) K?.key?.(+e.key - 1); if (e.key === 'Enter' && g().ph === 'show' && L.host && !e.target.matches('button')) next(); }; addEventListener('keydown', key);
  if (L.host && !g().ph) L.set(c.lv && c.mode === 'hunt' ? { ph: 'look', i: -1 } : live ? { ph: 'count', i: -1 } : { ph: 'ask', i: 0 }); else sync();
  return () => { G.end(); undo?.(); K?.end?.(); un(); removeEventListener('keydown', key); st.fx.delete('mover'); clearPoses(st); st.hurt(null); st.setLabels([]); st.slice(null); st.spin = 0; A.motion.stop(); };
}
