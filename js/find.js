// Search the whole course and answer from it: the lessons, the words, and the 3D parts. The tutor uses this too where Claude is not there.
import { h, ib, icon, clear, sfx, plural } from './ui.js';
import { D, SYS, course, loadWords, loadInfo, note } from './data.js';
import { search as parts } from './explore.js';

// American spellings and everyday typing find the same words
const US = [[/\bhem(?=[aoe])/g, 'haem'], [/\b(an|hypox|isch|leuk|ur)emi/g, '$1aemi'], [/\besoph/g, 'oesoph'], [/\bedem/g, 'oedem'], [/\bestr(?=[oa])/g, 'oestr'], [/\bfiber/g, 'fibre'], [/\bcenter/g, 'centre'], [/\bcolor/g, 'colour'], [/\bceliac/g, 'coeliac'], [/\borthoped/g, 'orthopaed'], [/\bfeces/g, 'faeces']];
const bare = s => String(s || '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/\*\*|_/g, ''), flat = s => { s = bare(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'"); for (const [a, b] of US) s = s.replace(a, b); return s; };
const cut = s => flat(s).match(/[a-z0-9]+(?:['.-][a-z0-9]+)*/g) || [], ENDS = [/(ations?|ates?|ated|ating)$/, /(ions?|ings?)$/, /(?<!e)ed$/, /(es|ly)$/, /(?<![sui])s$/, /e$/];
const stem = w => { w = w.replace(/'s?$/, ''); if (w.length > 4) for (const r of ENDS) if (r.test(w) && w.replace(r, '').length > 3) return w.replace(r, ''); return w; };
const STOP = new Set('a an the and or but so if then than that this these those there here what why how when where which who whom whose is are was were be been being am do does did done have has had will would can could should may might must of in on at to for from by with without about into onto up down out over under as it its me my mine i you your yours we us our they them their he she his her not no yes more most much many very just also too please tell explain describe define give show mean means call called happen happens work works working use used using get gets make makes made like need needs want know understand lesson course simple simply short example word thing people person between difference different compare one two first next other another some any all each every body part'.split(' '));

// ---------- every card of every lesson, with the words on it ----------
const KIND = { clinic: 'In the clinic', memo: 'Remember it', eg: 'For example', try: 'Try it yourself', fig: 'Picture it', case: 'Real case', sum: 'In short', like: 'Everyday object' };
let made; const cards = () => made ||= Promise.all(D.courses.map(c => course(c.id).then(x => [c, x]))).then(all => {
  const list = [], seen = new Map(); for (const [c, C] of all) C.lessons.forEach((L, i) => {
    const about = new Map(), lesson = { c, i, t: L.t, about }, put = (n, k, head, text) => { const w = new Map(); for (const x of cut(text)) w.set(stem(x), (w.get(stem(x)) || 0) + 1); const top = new Set(cut(head).map(stem)); for (const x of new Set([...w.keys(), ...top])) seen.set(x, (seen.get(x) || 0) + 1); for (const [x, m] of w) about.set(x, (about.get(x) || 0) + m); list.push({ lesson, n, k, head, text, w, top, H: ' ' + flat(head), X: ' ' + flat(head + ' ' + text) }); };
    put(-1, '', L.t, [c.t, ...(L.k || []).map(x => x.replace(/^.*\|/, ''))].join(' ')); for (const x of cut(L.t + ' ' + c.t).map(stem)) about.set(x, (about.get(x) || 0) + 6);
    L.s.forEach((s, n) => { if ('pick tap order match'.includes(s.k)) return; put(n, s.k, s.t || KIND[s.k] || L.t, [s.w && s.k === 'case' ? s.w : '', s.x, ...(s.k === 'sum' ? s.p : []), ...(s.r || []).map(r => r.join(': ')), s.k === 'case' ? s.y : '', s.e].filter(Boolean).join(' ').replace(/ \/\/ /g, ' ')); });
  }); return { list, seen, n: list.length };
}).catch(e => { made = null; throw e; });
// a word nobody wrote, one or two letters away from one that is there
function near(w, seen) {
  if (seen.has(w) || w.length < 5) return w; const max = w.length > 8 ? 2 : 1; let best = w, d = max + 1;
  for (const [x, n] of seen) { if (Math.abs(x.length - w.length) > max || x[0] !== w[0]) continue; let p = Array.from({ length: x.length + 1 }, (_, i) => i); for (let i = 1; i <= w.length && p; i++) { const c = [i]; for (let j = 1; j <= x.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (w[i - 1] !== x[j - 1])); p = Math.min(...c) > d ? null : c; } const e = p ? p[x.length] : 9; if (e < d || (e === d && d <= max && n > seen.get(best))) { best = x; d = e; } } return d <= max ? best : w;
}

// ---------- what the course says about a question: a word, and up to two cards. here: the lesson that is open, [course, number] ----------
export async function answer(q, here) {
  const [C, W] = await Promise.all([cards(), loadWords()]), s = ` ${cut(q).join(' ')} `, ws = [...new Set(cut(q).filter(w => !STOP.has(w) && (w.length > 1 || /\d/.test(w))))].map(w => near(stem(w), C.seen)); let word = null, len = 0;
  for (const [forms, d] of W) for (const f of forms) if (f.length > len && s.includes(` ${cut(f).join(' ')} `)) { word = [forms[0], d]; len = f.length; }
  const typed = new Set(cut(q).map(stem)), sure = w => typed.has(w) ? 1 : .6, gain = w => Math.log(1 + C.n / (C.seen.get(w) || 3)), all = ws.reduce((a, w) => a + gain(w), 0), fit = L => ws.reduce((a, w) => a + gain(w) * sure(w) * Math.sqrt(L.about.get(w) || 0), 0), most = Math.max(.01, ...C.list.filter(p => p.n < 0).map(p => fit(p.lesson)));
  const from = !ws.length ? [] : C.list.filter(p => p.n >= 0).map(p => { let v = 0, got = 0; for (const w of ws) { const top = p.top.has(w), n = p.w.get(w) || 0; if (!top && !n) continue; got += gain(w) * sure(w); v += gain(w) * sure(w) * (Math.min(1.8, Math.sqrt(n)) + (top ? 1.2 : 0)); } return { p, got: got / all, v: v * (got / all) / (1 + p.text.length / 2600) * ({ say: 1.15, sum: .6, case: .8, try: .8, fig: .7 }[p.k] || 1) * (.35 + fit(p.lesson) / most) * (here && p.lesson.c.id === here[0] && p.lesson.i + 1 === +here[1] ? 1.35 : 1) }; }).filter(x => x.got > .42).sort((a, b) => b.v - a.v).slice(0, 2).filter((x, i, l) => !i || x.v > l[0].v * .62).map(x => x.p);
  return { word, from };
}
// the lessons that match what has been typed so far
async function lessons(q) {
  const C = await cards(), ws = cut(q), by = new Map(), use = ws.filter(w => !STOP.has(w)); if (!ws.length) return [];
  const hit = (x, w) => x.includes(' ' + w) || (w.length > 3 && x.includes(w)), pts = (x, w, v) => x.includes(` ${w} `) ? v : x.includes(' ' + w) ? v * .8 : w.length > 3 && x.includes(w) ? v * .4 : 0, look = ws => { for (const p of C.list) { if (!ws.every(w => hit(p.X, w))) continue; const v = ws.reduce((a, w) => a + pts(p.H + ' ', w, p.n < 0 ? 7 : 3) + pts(p.X + ' ', w, 1), 0), was = by.get(p.lesson); if (!was || v > was.v) by.set(p.lesson, { v, p }); } };
  look(ws); if (!by.size && use.length) look(use.map(w => near(stem(w), C.seen))); if (!by.size) for (const p of (await answer(q)).from) if (!by.has(p.lesson)) by.set(p.lesson, { v: 1, p });
  return [...by.values()].sort((a, b) => b.v - a.v).map(({ p }) => { const t = bare(p.text), f = flat(t), at = Math.min(...use.map(w => f.indexOf(w)).filter(i => i >= 0), 1e6), from = at > 1e5 || at < 50 ? 0 : t.lastIndexOf(' ', at - 40) + 1; return { ...p, line: (from ? '… ' : '') + t.slice(from, from + 120).replace(/\s\S*$/, '') + ' …' }; });
}
export const openCard = (A, p) => { A.resume = { k: p.lesson.c.id + (p.lesson.i + 1), i: Math.max(0, p.n) }; A.go(`lesson-${p.lesson.c.id}-${p.lesson.i + 1}`); };

// ---------- the page ----------
let last = '';
export function find(A, root) {
  const out = h('div.col'), msg = h('p.lead', { 'aria-live': 'polite' }), inp = h('input', { type: 'search', id: 'findall', placeholder: 'A lesson, a word, a muscle, a question', value: last, autocomplete: 'off', autocapitalize: 'off', spellcheck: false, enterkeyhint: 'search', oninput: () => { clearTimeout(t); t = setTimeout(go, 130); } }); let t, n = 0;
  root.append(h('div.page', h('div.in.slim', h('div.row', ib('back', 'Back to Learn', () => A.go('learn')), h('h1.grow', 'Search')), h('div.gapt', inp), msg, out))); loadInfo().catch(() => {});
  const line = (ic, t, d, sub, fn) => h('button.hitl', { type: 'button', onclick: () => { sfx('tap'); fn(); } }, h('span.gi.sm', icon(ic)), h('span.grow', h('b', t), d ? h('span', d) : null, sub ? h('small', sub) : null));
  async function go() {
    const q = (last = inp.value).trim(), my = ++n; if (q.length < 2) { msg.textContent = 'Type two letters or more. Or try one of these.'; return clear(out, h('div.row.wrap', ['rotator cuff', 'carpal tunnel', 'how the heart is fed', 'ACL', 'spinal disc', 'facial nerve', 'why does the knee lock', 'portal vein'].map(x => h('button.chip', { type: 'button', onclick: () => { inp.value = x; go(); } }, x)))); }
    let L = [], W = []; try { [L, W] = await Promise.all([lessons(q), loadWords()]); } catch { if (my === n) { msg.textContent = 'The lessons did not load. Check your connection and type again.'; clear(out); } return; } if (my !== n || !out.isConnected) return;
    const ws = cut(q), words = W.filter(([f]) => f.some(x => ws.every(w => (' ' + flat(x)).includes(' ' + w)))).slice(0, 3), P = parts(A.stage, q, 6); msg.textContent = L.length || words.length || P.length ? '' : 'Nothing found. Check the spelling, or try one shorter word.';
    clear(out, words.length ? [h('h2', 'Words'), words.map(x => h('div.fact.dark', says(x)))] : null,
      P.length ? [h('h2', 'On the 3D body'), P.map(s => line('body', s.name, first(note(s.name, s.sys, s.space).d), SYS[s.sys], () => { A.seek = s.parts; A.go('home'); }))] : null,
      L.length ? [h('h2', 'In the lessons'), L.slice(0, 12).map(p => line({ case: 'folder', clinic: 'steth', memo: 'brainq', fig: 'pic', try: 'hand', eg: 'bulb' }[p.k] || 'book', p.lesson.t, p.line, [p.lesson.c.t, p.n >= 0 && p.head !== p.lesson.t ? p.head : ''].filter(Boolean).join(', '), () => openCard(A, p)))] : null);
  }
  go(); if (!last) inp.focus({ preventScroll: true }); return () => clearTimeout(t);
}
const says = ([f, d]) => h('p', h('b', f[0][0].toUpperCase() + f[0].slice(1)), ' ' + d);
const first = s => { s = bare(s || ''); const m = /^(.{12,}?[.!?])\s+[A-Z]/.exec(s); return m ? m[1] : s; };

// ---------- all the words on one page ----------
export function words(A, root) {
  const out = h('div.words'), n = h('p.lead', { 'aria-live': 'polite' }), inp = h('input', { type: 'search', id: 'findword', placeholder: 'Find a word', autocomplete: 'off', oninput: () => draw() }); let W = [];
  root.append(h('div.page', h('div.in.slim', h('div.row', ib('back', 'Back to Learn', () => A.go('learn')), h('h1.grow', 'Words')), h('p.lead', 'The language of anatomy in plain words. In a lesson, tap any word with a dotted line.'), h('div.gapt', inp), n, out)));
  const draw = () => { const q = flat(inp.value.trim()), L = W.filter(([f, d]) => !q || f.some(x => flat(x).includes(q)) || flat(d).includes(q)); n.textContent = W.length ? q ? plural(L.length, 'word') : '' : 'Opening the words'; clear(out, L.map(says)); };
  loadWords().then(x => { W = [...x].sort((a, b) => a[0][0].localeCompare(b[0][0])); if (!W.length) n.textContent = 'The words did not load. Check your connection.'; else draw(); });
}
