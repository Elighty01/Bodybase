// What every game shares: the frame round the screen, points that melt while you think, coloured choices on the body, stars and the result.
import { h, ib, icon, clear, sfx, buzz, modal, sheetHead, plural, wide as sideways, side } from './ui.js';
import { D, note } from './data.js';
import { S, addXp, record, stars, save, today } from './store.js';
import { boardLine } from './board.js';
import { challenge, outcome } from './duel.js';

export const bare = s => String(s).replace(/^.*\|/, '').replace(/:[LR]$/, '').replace(/^.*\//, ''), low = s => /^[A-Z][A-Z]|^(Achilles|Eustachian|Bowman|Henle)/.test(s) ? s : s.replace(/^\w/, x => x.toLowerCase());
export const PAL = ['#f5cc4b', '#6fa4ff', '#ff8368', '#c79bf0', '#6bf0d8', '#b6e36a', '#ff9fd0', '#e8e2d2'], rgb = (c, k = .8) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255).concat(k);

// ---------- the games, in the words a newcomer reads first ----------
export const GAMES = {
  hunt: { t: 'Body hunt', s: 'See a few parts, then find them again.', ic: 'pin', how: ['Look at the parts and their names. Take your time.', 'Tap "I am ready".', 'Now tap each part on the body, or pick its name.'], unit: 'level' },
  move: { t: 'Move it', s: 'Pick the muscle that does the job, and watch it work.', ic: 'arm', how: ['Watch what the skeleton does.', 'Four muscles are coloured. Which one can do that?', 'Pick one. The body shows you what it really does.'], unit: 'round' },
  build: { t: 'Put it back', s: 'The body fell apart. Drag every piece home.', ic: 'puzzle', how: ['The loose pieces lie at the bottom.', 'Put a finger on one and drag it to its gap. The glass shape shows where it belongs.', 'Let go. If it fits, it stays.'], unit: 'puzzle' },
  call: { t: 'On call', s: 'A patient needs you. Check, then decide.', ic: 'steth', how: ['Read what happened to the patient.', 'Tap the two checks and see what you find.', 'Four parts are coloured on the body. Decide which one is the trouble.'], unit: 'shift', foot: 'The patients are invented, and this is for learning only. If somebody is really ill or hurt, call your local emergency number.' },
  trail: { t: 'The journey', s: 'You are a drop of blood. Find your way.', ic: 'route', how: ['You are the glowing dot.', 'Read where you are and where you have to go.', 'Tap the part that comes next. Blood cannot go backwards.'], unit: 'journey' },
  sort: { t: 'Sort it', s: 'Two baskets. Where does this part go?', ic: 'basket', how: ['One part comes at a time.', 'Swipe it left or right, or tap a basket.', 'The ones you get wrong come back.'], unit: 'round' },
  dig: { t: 'Surgeon', s: 'Reach the organ. Move as little aside as you can.', ic: 'scalpel', how: ['The organ you need glows for a moment.', 'Turn the body and choose the best way in. Tap a part to move it aside.', 'You are done when half of the organ is in view. Fewer parts, more points.'], unit: 'operation' },
};
export const levelId = (g, l) => g + '/' + l.id, bestOf = id => S.lv[id] || [0, 0], starsIn = g => (D.games?.[g] || []).reduce((n, l) => n + bestOf(levelId(g, l))[1], 0);
export const levelName = (g, l) => g === 'hunt' ? `${l.g}: ${low(l.t)}` : l.t;
export const nextLevel = (g, id) => { const L = D.games[g], i = L.findIndex(l => l.id === id); return L.slice(i + 1).find(l => bestOf(levelId(g, l))[1] < 3) || L[i + 1] || L.find(l => l.id !== id && bestOf(levelId(g, l))[1] < 3) || null; };
export const starRow = (n, cls = '') => h('span.stars', { class: cls, role: 'img', 'aria-label': `${n} of 3 stars` }, [1, 2, 3].map(k => icon('star', k <= n ? 'full' : '')));
export function howTo(g) { const G = GAMES[g]; if (!G) return; return modal(close => h('div.body', sheetHead(G.t, close, G.s), h('ol.how3', G.how.map(x => h('li', x))), h('p.sub', 'A level gives up to 1,000 points. You lose a few when you are slow, and more for a mistake or a hint.'), G.foot ? h('p.sub', G.foot) : null, h('button.btn.red', { onclick: close }, 'Got it'))); }

// ---------- the frame ----------
export class Frame {
  constructor(A, root, c, L, { title, n }) {
    Object.assign(this, { A, st: A.stage, root, c, L, n, i: 0, total: 0, right: 0, run: 0, miss: [], t0: performance.now(), over: false, offs: [], timers: new Set(), q: null }); this.pts = h('b.pts', '0'); this.pips = h('div.prog', Array.from({ length: n }, () => h('i')));
    this.bar = h('div.top.gtop', ib('x', 'Leave the game', () => c.leave ? c.leave() : c.back ? A.go(c.back) : A.go(D.games && GAMES[c.mode] ? 'game-' + c.mode : 'play')), h('div.grow.gbar', h('div.row', h('span.grow.gname', title), this.pts), this.pips), GAMES[c.mode] ? ib('help', 'How to play', () => howTo(c.mode)) : null);
    this.strip = h('div.strip'); this.box = h('section.sheet.game', { 'aria-live': 'polite' }); this.ring = h('div.worth', { title: 'What this question gives you now' }, h('b')); root.append(this.bar, this.strip, this.box); this.st.u.uHalf.value = 0; this.melter = setInterval(() => this.melt(), 120); if (!L.solo) { this.offs.push(L.on(() => this.rivals())); this.push(); }
  }
  later(f, ms) { const t = setTimeout(() => { this.timers.delete(t); if (!this.dead) f(); }, ms); this.timers.add(t); return t; }
  calm() { this.timers.forEach(clearTimeout); this.timers.clear(); }
  say(...k) { clear(this.box, h('div.body', k)); this.box.scrollTop = 0; this.A.layout(); }
  head(kicker, title, cls = '') { return h('div.row.qh', h('div.grow', kicker ? h('p.sub', kicker) : null, h('h2', { class: cls }, title)), this.ring); }
  pip(cls) { const b = this.pips.children[this.i]; if (b) b.className = cls; }
  // ---- every question is worth the same. Up to 30% melts away while you think, mistakes and hints cost more
  open(secs = 12) { this.q = { at: performance.now(), secs, cost: 0 }; this.pip('is'); this.melt(); }
  cost(k) { if (this.q) { this.q.cost += k; this.ring.classList.remove('hit'); void this.ring.offsetWidth; this.ring.classList.add('hit'); this.melt(); } }
  worth() { const q = this.q; if (!q) return 0; const left = Math.max(0, 1 - (performance.now() - q.at) / 1000 / q.secs); return Math.max(.1, .7 + .3 * left - q.cost) * 1000 / this.n; }
  melt() { if (!this.q || document.hidden) return; const w = this.worth(); this.ring.firstChild.textContent = '+' + Math.round(w); this.ring.style.setProperty('--k', (w * this.n / 1000).toFixed(3)); }
  close(ok, x, y) { const w = ok ? this.worth() : 0; if (ok) { this.right++; this.run++; } else this.run = 0; this.pip(ok ? this.q?.cost ? 'okay' : 'was' : 'bad'); this.i++; this.q = null; this.total += w; this.pts.textContent = Math.round(this.total); if (ok) this.fly(Math.round(w), x, y); this.push(); return Math.round(w); }
  fly(w, x, y) { const r = this.root.getBoundingClientRect(), el = h('div.fly', '+' + w, this.run > 2 ? h('small', `${this.run} in a row`) : null); el.style.left = (x ?? r.width / 2) + 'px'; el.style.top = (y ?? r.height * .4) + 'px'; this.root.append(el); setTimeout(() => el.remove(), 1300); }
  // ---- others in the room
  push(more) { if (!this.L.solo) this.L.put({ p: Math.round(this.total), i: this.i, ...more }); }
  rivals() { if (this.L.solo || this.over) return; const P = this.L.players().map(p => ({ ...p, sc: p.me ? Math.round(this.total) : p.s.p || 0, k: p.me ? this.i : p.s.i || 0 })).sort((a, b) => b.sc - a.sc); if (P.length < 2) return clear(this.strip); clear(this.strip, P.slice(0, 10).map((p, i) => h('div.pl', { class: p.me ? 'me' : '' }, h('i', { style: { background: p.color } }, p.s.d ? icon('check') : String(i + 1)), h('span', p.me ? 'You' : p.name), h('b', String(p.sc))))); }
  // ---- the end of a level
  finish({ facts = [], text } = {}) {
    if (this.over) return; this.over = true; this.calm(); clearInterval(this.melter); this.q = null; const { A, c, L } = this, p = Math.min(1000, Math.round(this.total)), secs = Math.round((performance.now() - this.t0) / 1000), live = !L.solo; this.push({ d: 1, p }); clear(this.strip); this.bar.querySelector('.gbar').hidden = true; [...this.bar.children].slice(2).forEach(b => b.remove());
    let r = { p, was: 0, best: false, stars: stars(p) }; if (c.mode === 'ten') { const d = c.day || today(); if (S.ten[0] !== d && S.ten[0] !== today()) { S.ten = [d, p]; r.first = true; r.late = d !== today(); } else r.was = S.ten[1]; S.games++; save(); } else if (c.id) r = record(c.id, p); else { S.games++; save(); } addXp(Math.max(4, Math.round(p / 25))); sfx(r.stars ? 'win' : 'go'); if (r.stars === 3) buzz([30, 40, 30]);
    const nx = c.lv && nextLevel(c.mode, c.lv.id), miss = [...new Set(this.miss.map(bare))].slice(0, 4), num = h('b', '0'), up = performance.now(), run = () => { const k = Math.min(1, (performance.now() - up) / 900); num.textContent = Math.round(p * (1 - (1 - k) ** 3)).toLocaleString('en-GB'); if (k < 1 && num.isConnected) requestAnimationFrame(run); }; if (this.st.reduced) num.textContent = p.toLocaleString('en-GB'); else requestAnimationFrame(run);
    const word = r.stars === 3 ? 'Excellent' : r.stars === 2 ? 'Well done' : r.stars === 1 ? 'Good start' : 'Have another go', sub = c.mode === 'ten' ? r.late ? 'You finished after midnight, so this is your score for yesterday. Ten new questions are ready.' : r.first ? 'This is your score for today. Only the first try counts.' : `Practice. Your score for today stays ${r.was}.` : r.best && r.was ? `A new best. It was ${r.was}.` : r.was ? `Your best here is ${r.was}.` : '';
    this.box.classList.add('res'); clear(this.box, h('div.body.fin', h('div.star3', [1, 2, 3].map(k => h('span', { class: k <= r.stars ? 'on' : '', style: { animationDelay: k * .18 + 's' } }, icon('star')))), h('h2', live ? 'Finished' : word), h('p.big', num, h('span', 'of 1,000 points')), c.vs && !live ? outcome(c, p) : null, sub ? h('p.sub', sub) : null, !live && (facts.length || secs) ? h('div.row.wrap.mid.facts', [...facts, c.synced ? null : `${secs >= 60 ? Math.floor(secs / 60) + ' min ' : ''}${secs % 60} s`].filter(Boolean).map(x => h('span', x))) : null, text || null, live ? c.live.ranks(this) : boardLine(A), !live && c.lv && GAMES[c.mode] ? h('button.more.mid2', { type: 'button', onclick: () => challenge(c, p) }, icon('send'), h('span', c.vs ? `Send it back to ${c.vs.n}` : 'Challenge a friend with this round')) : null, miss.length && !live ? h('div.col.lk', h('p.sub', 'Look at these again'), h('div.row.wrap.mid', miss.map(n => h('button.chip', { onclick: () => this.peek(n) }, n)))) : null),
      live ? c.live.after(h) : h('div.row.endb', nx && r.stars ? h('button.btn.line', { 'aria-label': 'Again', onclick: () => A.play(c) }, icon('reset')) : null, h('button.btn.line', { 'aria-label': 'All levels', onclick: () => A.go(c.back || (GAMES[c.mode] ? 'game-' + c.mode : 'play')) }, icon('list')), nx && r.stars ? h('button.btn.red.grow', { onclick: () => A.play({ mode: c.mode, lv: nx }) }, 'Next: ' + nx.t) : h('button.btn.red.grow', { onclick: () => A.play(c) }, c.mode === 'ten' ? r.late ? "Play today's ten" : 'Practise again' : 'Try again'))); A.layout(); if (r.stars === 3 && !this.st.reduced) this.confetti();
  }
  confetti() { const el = h('div.conf', Array.from({ length: 26 }, (_, i) => h('i', { style: { left: (i * 37 % 100) + '%', background: PAL[i % 7], animationDelay: (i * 53 % 90) / 100 + 's', '--r': (i * 97 % 360) + 'deg' } }))); this.root.append(el); setTimeout(() => el.remove(), 3600); }
  peek(n) { const st = this.st, T = st.find(n).length ? st.find(n) : st.parts.filter(p => p.name === n).map(p => p.id); if (!T.length) return; const p = st.parts[T[0]], one = T.filter(i => st.parts[i].side !== 'R'); this.A.motion.stop(); for (const i of [...st.pose.keys()]) { st.pose.delete(i); st.write(i); } st.view({ show: p.sys === 'muscular' && p.space === 'body' ? [...T, 'sys:skeletal'] : T, ghost: p.space === 'body' ? ['sys:skeletal'] : ['space:' + p.space], hi: T, dim: .5 }); st.setLabels([{ ids: one.length ? one : T, text: n, cls: 'on' }]); st.frame(one.length ? one : T, { pad: 2.6 }); sfx('tap'); }
  end() { this.dead = true; this.calm(); clearInterval(this.melter); this.offs.forEach(f => f()); }
}

// ---------- up to four coloured choices: the same colour and letter on the body and on the button ----------
export function choices(G, list, onPick, { tint = true } = {}) {
  const st = G.st, btns = []; let live = true; if (tint) list.forEach((o, k) => st.tint(o.ids, rgb(PAL[k]))); st.setLabels(list.map((o, k) => ({ ids: o.at || o.ids, text: 'ABCD'[k], pin: PAL[k], tap: () => pick(k) })));
  const pick = k => { if (live && !btns[k].disabled) onPick(k); }, el = h('div.opts', { class: cols(list.map(o => o.n), true) }, list.map((o, k) => btns[k] = h('button.opt', { onclick: () => pick(k) }, h('span.key', { style: { background: PAL[k] } }, 'ABCD'[k]), h('span', o.n))));
  const off = st.on('tap', e => { if (e.part == null) return; const k = list.findIndex(o => o.ids.includes(e.part)); if (k >= 0) pick(k); });
  return { el, btns, key: k => btns[k] && pick(k), mark(k, cls) { btns[k].classList.add(cls); btns[k].disabled = true; }, lock() { live = false; btns.forEach(b => { b.disabled = true; }); }, end() { live = false; off(); if (tint) list.forEach(o => st.tint(o.ids, null)); st.setLabels([]); } };
}

// ---------- where to look, in the words of someone facing the screen ----------
export function toward(st, from, T) {
  const near = [...T].sort((a, b) => dist(st.parts[a].c, from) - dist(st.parts[b].c, from))[0], c = st.parts[near].c, a = st.project(from), b = st.project(c), dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy); if (st.share(T).k < .04) return 'You cannot see it from this side. Turn the body.';
  if (d < 30) return 'You are very close.'; const v = Math.abs(dy) > Math.abs(dx) * .45 ? dy < 0 ? 'higher' : 'lower' : '', w = Math.abs(dx) > Math.abs(dy) * .45 ? dx > 0 ? 'further right' : 'further left' : ''; return `Look ${d < 90 ? 'a little ' : ''}${[v, w].filter(Boolean).join(' and ')}.`;
}
const dist = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
// answers side by side as long as every word fits on a line, otherwise one below the other
let pen; const wide = (t, px) => { pen ||= document.createElement('canvas').getContext('2d'); pen.font = `600 ${px}px Gabarito, sans-serif`; return pen.measureText(t).width; };
export const cols = (L, key) => { const col = ((sideways() ? side() : Math.min(innerWidth, 640)) - 45) / 2; for (const [cls, px, pad, k, lines] of [['two', 17, 30, 39, 2], ['two tight', 15.5, 22, 37, 2], ['two tight mini', 14, 16, 28, 3]]) { const room = col - pad - (key ? k : 0) - 1; if (L.every(x => wide(x, px) < room * (lines - .15) && x.split(/[ -]/).every(w => wide(w, px) < room))) return cls; } return ''; };
export const about = (st, sel) => { const i = st.find(String(sel).split('+')[0])[0], p = st.parts[i]; return p ? note(p.name, p.sys, p.space).d || '' : ''; };
export const first = s => { const m = /^(.{12,}?[.!?])\s+[A-Z]/.exec(s); return m ? m[1] : s; };
export const clearPoses = st => { for (const i of [...st.pose.keys()]) { st.pose.delete(i); st.write(i); } };
