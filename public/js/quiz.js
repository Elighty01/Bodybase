// Every kind of question, drawn once and used by lessons, solo games and live matches.
import { h, clear, icon, sfx, buzz, rich, rng, sideName } from './ui.js';
const same = (st, id, targets) => targets.includes(id);
export const targetsOf = (st, t) => st.find(Array.isArray(t) ? t : String(t).split('+').map(x => x.trim()));

// done({ok, choice, tries}) fires once, when the answer is settled
export function askPick({ q, o, a, why, seed, letters }, done) {
  const order = seed == null ? o.map((_, i) => i) : rng(seed).shuffle(o.map((_, i) => i)); let over = false;
  const btns = order.map((i, n) => h('button.opt', { onclick: () => settle(i) }, letters ? h('span.key', 'ABCD'[n]) : null, h('span', o[i]))), el = h('div.col', q ? h('h2', q) : null, h('div.opts', { class: o.every(x => x.length < 22) ? 'two' : '' }, btns));
  function settle(i, quiet) { if (over) return; over = true; const ok = i === a; order.forEach((k, n) => { const b = btns[n]; b.disabled = true; if (k === a) b.classList.add('right'); else if (k === i) b.classList.add('wrong'); }); if (!quiet) { sfx(ok ? 'good' : 'bad'); buzz(ok ? 20 : [40, 40, 40]); done({ ok, choice: i, tries: 1 }); } }
  return { el, reveal: () => settle(-1, true), key: n => btns[n]?.click(), settle };
}
export function askTap(A, { q, t, why, tries = 3, sub }, done) {
  const st = A.stage, T = targetsOf(st, t); let n = 0, over = false; const msg = h('p.sub', sub || 'Turn the model if you need to, then tap it.'), el = h('div.col', h('h2', q), msg);
  const off = st.on('tap', e => { if (over || e.part == null) return; n++; if (same(st, e.part, T)) return fin(true); sfx('bad'); buzz(30); const p = st.parts[e.part]; msg.textContent = `That is the ${[sideName(p.side), p.name].filter(Boolean).join(' ')}. ${n < tries ? 'Try again.' : ''}`; msg.className = 'sub miss'; if (n >= tries) fin(false); });
  function fin(ok, quiet) { if (over) return; over = true; off(); st.highlight(T, true); if (!ok) st.frame(T, { pad: 2.2 }); if (ok) sfx('good'); buzz(ok ? 20 : 60); if (!quiet) done({ ok: ok && n <= 2, choice: n, tries: n }); }
  return { el, end: off, reveal: () => fin(false, true) };
}
export function askOrder({ q, o, why, seed }, done) {
  const shown = rng(seed ?? q).shuffle(o.map((_, i) => i)); if (shown.every((v, i) => v === i)) shown.reverse(); const got = []; let miss = 0; const line = h('ol.line'), pool = h('div.row.wrap'), el = h('div.col', h('h2', q), line, pool);
  const draw = () => { clear(line, got.map(i => h('li', o[i]))); clear(pool, shown.filter(i => !got.includes(i)).map(i => { const b = h('button.chip.big', { onclick: () => { if (i === got.length) { got.push(i); sfx('tap'); draw(); if (got.length === o.length) { sfx('good'); done({ ok: miss < 2, choice: miss, tries: miss + 1 }); } } else { miss++; sfx('bad'); buzz(30); b.classList.add('shake'); setTimeout(() => b.classList.remove('shake'), 350); if (miss === 3) got.length < o.length && b.parentElement.querySelectorAll('button').forEach(x => x.textContent === o[got.length] && x.classList.add('tip')); } } }, o[i]); return b; })); }; draw(); return { el, reveal: () => { got.splice(0, got.length, ...o.keys()); draw(); } };
}
export function askMatch({ q, p, seed }, done) {
  const R = rng(seed ?? q).shuffle(p.map((_, i) => i)); let sel = null, miss = 0; const won = new Set(), L = p.map((x, i) => h('button.pairb', { onclick: () => pickL(i) }, x[0])), Q = R.map(i => h('button.pairb', { onclick: () => pickR(i) }, p[i][1])), el = h('div.col', h('h2', q), h('div.pairs', h('div.col', L), h('div.col', Q)));
  const pickL = i => { if (won.has(i)) return; sel = i; L.forEach((b, k) => b.classList.toggle('on', k === i)); sfx('tap'); }, pickR = i => { if (sel == null || won.has(i)) return; const b = Q[R.indexOf(i)]; if (i === sel) { won.add(i); L[i].classList.remove('on'); L[i].classList.add('right'); b.classList.add('right'); sel = null; sfx('tap'); if (won.size === p.length) { sfx('good'); done({ ok: miss < 2, choice: miss, tries: miss + 1 }); } } else { miss++; sfx('bad'); buzz(30); b.classList.add('shake'); setTimeout(() => b.classList.remove('shake'), 350); } }; return { el, reveal: () => {} };
}
export const verdict = (ok, why, onGo) => h('div.verdict', { class: ok ? 'ok' : 'no', role: 'status' }, icon(ok ? 'check' : 'x'), h('div', h('b', ok ? 'Right' : 'Not quite'), why ? rich(why, onGo) : null));
