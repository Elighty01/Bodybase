// The Play tab: today's ten, the leaderboard, seven games with their levels, and a duel on one phone.
import { h, ib, icon, clear, sfx, buzz, rich, toast, plural, rng } from './ui.js';
import { D, topics, loadGames, loadInfo } from './data.js';
import { S, addXp, due, today, points } from './store.js';
import { targetsOf } from './quiz.js';
import { applyView } from './learn.js';
import { GAMES, levelId, levelName, bestOf, starsIn, starRow, howTo, bare, low, clearPoses } from './gkit.js';
import { quiz, questions, todaysTen, deckQuiz, reviewDeck, viewFor, aim } from './quizgame.js';
import { build } from './g_build.js';
import { trail } from './g_trail.js';
import { sort } from './g_sort.js';
import { dig } from './g_dig.js';
import { boardCard } from './board.js';

const picture = g => h('img', { src: `img/game-${g}.webp`, alt: '', loading: 'lazy', width: 360, height: 270, onerror: e => { e.target.style.visibility = 'hidden'; } }), plain = s => s.replace(/\*\*|\[\[|\]\]/g, '');
const loading = (root, f, again) => { if (D.games) return f(); const box = h('div.page', h('div.in', h('p.lead', 'Opening the games'))); root.append(box); let gone = false; loadGames().then(() => { if (!gone && box.isConnected) { box.remove(); f(); } }).catch(() => { if (!gone) clear(box.firstChild, h('h1', 'The games did not load'), h('p.lead', 'Check your connection.'), h('div.gapt', h('button.btn.red', { onclick: again }, 'Try again'))); }); return () => { gone = true; }; };

// ---------- the front page ----------
export function play(A, root) {
  return loading(root, () => {
    const d = due().length, ten = S.ten[0] === today(), sets = S.sets.filter(s => s.m.length > 3), max = g => D.games[g].length * 3, fresh = !Object.keys(GAMES).some(starsIn);
    root.append(h('div.page', h('div.in', h('div.row', h('h1.grow', 'Play'), A.streakChip()),
      h('div.duo', h('button.bigc.redb', { onclick: () => A.play({ mode: 'ten' }) }, icon('clock'), h('b', "Today's ten"), h('span', ten ? `Done: ${S.ten[1]} points. New ones tomorrow.` : 'The same ten questions for everybody. One try counts.')), h('button.bigc.boneb', { onclick: () => A.go('class') }, icon('people'), h('b', 'Play together'), h('span', 'Every game also works live, with friends or a class'))), boardCard(A),
      h('h2', 'Games'), h('div.gcards', Object.entries(GAMES).map(([g, x]) => h('button.gcard', { onclick: () => A.go('game-' + g) }, picture(g), h('div.gt', g === 'hunt' && fresh ? h('em', 'Start here') : null, h('b', x.t), h('span', x.s), h('small', icon('star', 'full'), `${starsIn(g)} of ${max(g)}`))))),
      h('h2', 'More'), h('div.games', h('button.gamec', { onclick: () => A.play({ mode: 'face' }) }, h('span.gi', icon('swap')), h('span.grow', h('b', 'Face-off'), h('small', 'Two people, one phone. The first right tap wins.'))), d > 3 ? h('button.gamec', { onclick: () => A.play({ mode: 'review' }) }, h('span.gi', icon('reset')), h('span.grow', h('b', `Review ${d}`), h('small', 'Parts you are about to forget'))) : null, sets.map(s => h('button.gamec', { onclick: () => A.play({ mode: 'quiz', custom: s.m, title: s.t }) }, h('span.gi', icon('star')), h('span.grow', h('b', s.t), h('small', `Your own set, ${plural(s.m.length, 'part')}`))))))));
  }, () => A.refresh());
}

// ---------- one game: what you do, and its levels ----------
const SUB = { move: l => l.s, build: l => `${plural(l.p.length, 'piece')}. ${l.s}`, call: l => `${plural(l.q.length, 'patient')}. ${l.s}`, trail: l => `${plural(l.o.length, 'stop')}. ${l.who}`, sort: l => `${l.l} or ${low(l.r)}`, dig: l => plain(l.s) };
export function gamePage(A, root, g) {
  const X = GAMES[g]; if (!X) return A.go('play');
  return loading(root, () => {
    const L = D.games[g], next = L.find(l => !bestOf(levelId(g, l))[1]) || L.find(l => bestOf(levelId(g, l))[1] < 3) || L[0], go = l => { sfx('tap'); A.play({ mode: g, lv: l }); }, n = L.filter(l => bestOf(levelId(g, l))[1]).length; let list;
    if (g === 'hunt') { const by = new Map(); L.forEach(l => { if (!by.has(l.g)) by.set(l.g, []); by.get(l.g).push(l); }); list = h('div.topics', [...by].map(([t, M]) => h('div.tp', h('b', t), h('div.lvs', M.map((l, i) => { const [p, s] = bestOf(levelId(g, l)); return h('button', { class: (s ? 'done' : '') + (l === next ? ' now' : ''), 'aria-label': `${t}, level ${i + 1}: ${l.t}. ${s} of 3 stars`, onclick: () => go(l) }, h('b', String(i + 1)), h('span', l.t), starRow(s)); }))))); }
    else list = h('ol.path', L.map((l, i) => { const [p, s] = bestOf(levelId(g, l)); return h('li', { class: l === next ? 'now' : s ? 'done' : '' }, h('button', { onclick: () => go(l) }, h('span.dot', String(i + 1)), h('span.grow', h('b', l.t), h('small', SUB[g](l))), h('span.lvb', starRow(s), p ? h('em', String(p)) : null))); }));
    root.append(h('div.page', h('div.in', h('div.row', ib('back', 'All games', () => A.go('play')), h('div.grow'), h('button.btn.sm', { onclick: () => A.go('class') }, icon('people'), 'Play it live')), h('div.ghero', picture(g), h('div', h('h1', X.t), h('p.lead', X.s))), h('ol.how3.dark', X.how.map(x => h('li', x))), X.foot ? h('p.lead.sm', X.foot) : null, h('button.btn.red.wide.gapt', { onclick: () => go(next) }, icon('play'), (n ? 'Go on: ' : 'Start: ') + levelName(g, next)), h('h2', n ? `${n} of ${plural(L.length, X.unit)} done` : plural(L.length, X.unit)), list)));
  }, () => A.refresh());
}

// ---------- one player on one phone: the same engine as a live room, with nobody else in it ----------
function alone() { const subs = new Set(); let g = {}; return { host: true, solo: true, get g() { return g; }, set(p) { g = { ...g, ...p }; [...subs].forEach(f => f()); }, players: () => [], put() {}, on: f => { subs.add(f); return () => subs.delete(f); } }; }
export function match(A, root) { const c = A.cfg; if (!c) return A.go('play'); let end = null, gone = false; const wait = h('section.sheet.game', h('p.sub', 'Getting ready')); root.append(wait); Promise.all([loadGames(), Promise.race([loadInfo().catch(() => {}), new Promise(f => setTimeout(f, 6000))])]).then(() => { if (gone || !root.isConnected) return; wait.remove(); end = start(A, root, { ...c }, alone()); }).catch(e => { console.error(e); if (gone) return; clear(root, clear(wait, h('h2', 'The game did not start'), h('p.sub', 'Check your connection and try again.'), h('div.row', h('button.btn.red.grow', { onclick: () => A.play(c) }, 'Try again'), h('button.btn.line.grow', { onclick: () => A.go('play') }, 'All games')))); A.layout(); }); return () => { gone = true; end?.(); }; }
export function start(A, root, c, L) {
  const m = c.mode, seed = c.seed || 's' + Math.random().toString(36).slice(2); /* a game of an older version: */ if (!GAMES[m] && !['ten', 'review', 'quiz', 'face'].includes(m)) return A.go('play'); if (typeof c.lv === 'string') c.lv = D.games[m]?.find(l => l.id === c.lv) || D.games[m]?.[0]; if (GAMES[m]) { if (!c.lv) return A.go('game-' + m); c.id = levelId(m, c.lv); c.title = m === 'hunt' ? c.lv.g : c.lv.t; }
  if (m === 'face') return face(A, root, c); if (m === 'build') return build(A, root, { ...c, seed }, L); if (m === 'trail') return trail(A, root, { ...c, seed }, L); if (m === 'sort') return sort(A, root, { ...c, seed }, L); if (m === 'dig') return dig(A, root, { ...c, seed }, L);
  if (m === 'ten') c.day = today(); const qs = m === 'ten' ? todaysTen('ten ' + c.day) : m === 'review' ? deckQuiz({ only: reviewDeck(A.stage), n: 10 }, seed) : m === 'quiz' ? deckQuiz(c, seed) : questions(m, c.lv, seed); return quiz(A, root, { ...c, synced: !L.solo, back: c.back || (GAMES[m] ? null : 'play'), title: c.title || (m === 'ten' ? "Today's ten" : m === 'review' ? 'Review' : 'Quiz'), qs }, L);
}

// ---------- two players, one phone ----------
function face(A, root) {
  const st = A.stage, W = 5, r = rng(Math.random() * 1e9), easy = D.games.hunt.filter(l => /^(bones[123]|skull[12]|organ[12]|(hand|foot|arm|thigh|leg|trunk|gut|brain|heart|lung)1)$/.test(l.id)), Q = r.shuffle(easy).flatMap(l => { const t = r.pick(l.m), o = r.shuffle([t, ...r.shuffle(l.m.filter(x => x !== t)).slice(0, 3)]); return targetsOf(st, t).length ? [{ k: 'name', t, o, a: o.indexOf(t), view: l.v || D.sets[l.set].v }] : []; });
  let i = -1, sc = [0, 0], lock = [0, 0], open = false, dead = false, t, on = [0, 0]; const H = [h('section.half.up.cover'), h('section.half.down.cover')], mid = h('div.facebar', ib('x', 'Leave the game', () => A.go('play'))); root.append(H[0], H[1], mid);
  function ready() { H.forEach((el, p) => clear(el, h('div.fin.col', h('h2', 'Face-off'), h('p', 'One of you sits here, the other across. A part glows. Tap its name before the other does.'), h('button.btn', { class: on[p] ? 'line' : 'red', onclick: () => { on[p] = 1; sfx('tap'); if (on[0] && on[1]) next(); else ready(); } }, on[p] ? 'Waiting for the other side' : 'I am ready')))); A.layout(); }
  function next() { if (dead) return; i = (i + 1) % Q.length; lock = [0, 0]; open = true; const q = Q[i], v = viewFor(A, q); draw(); A.layout(); applyView(A, v, { quiet: true, fast: true, fly: 1 }).then(() => !dead && Q[i] === q && aim(A, targetsOf(st, q.t), v, v.z)).catch(() => {}); if (!st.reduced) st.spin = 14; }
  function draw(res) { const q = Q[i]; H.forEach((el, p) => { el.classList.toggle('lock', !!(open && lock[p])); clear(el, h('div.row', h('b.fs', String(sc[p])), h('span.grow', open && lock[p] ? 'Wrong. Wait for the next one.' : res == null ? 'What is glowing?' : res === p ? 'Your point!' : res === -1 ? 'Nobody. It is green.' : 'Too slow'), h('span.sub', `first to ${W}`)), h('div.opts.two', q.o.map((o, k) => h('button.opt', { disabled: !open || lock[p], class: res != null && k === q.a ? 'right' : '', onpointerdown: e => { e.preventDefault(); tap(p, k); } }, h('span', bare(o)))))); }); }
  function tap(p, k) { if (!open || lock[p]) return; const q = Q[i]; if (k === q.a) { open = false; sc[p]++; sfx('good'); buzz(25); draw(p); if (sc[p] >= W) { t = setTimeout(() => win(p), 1100); return; } t = setTimeout(next, 1700); } else { lock[p] = 1; sfx('bad'); buzz([30, 30, 30]); if (lock[0] && lock[1]) { open = false; draw(-1); t = setTimeout(next, 2400); } else draw(); } }
  function win(p) { if (dead) return; sfx('win'); addXp(15); on = [0, 0]; H.forEach((el, k) => clear(el, h('div.fin.col', h('h2', k === p ? 'You win' : 'So close'), h('p', `${sc[k]} to ${sc[1 - k]}`), k ? h('div.row', h('button.btn.red', { onclick: () => A.play({ mode: 'face' }) }, 'Rematch'), h('button.btn.line', { onclick: () => A.go('play') }, 'Stop')) : null))); }
  applyView(A, { s: ['sys:skeletal'], az: 14, el: 4, z: 1.1 }, { quiet: true }); ready(); return () => { dead = true; clearTimeout(t); st.spin = 0; st.setLabels([]); clearPoses(st); };
}
