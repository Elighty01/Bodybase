// More for the person who leads a room: questions of their own, questions from the lessons, a link to Zoom or Meet, a podium, and the list of the class.
import { h, ib, icon, clear, sfx, toast, modal, sheetHead, plural, rng, saveFile, buzz } from './ui.js';
import { D, course } from './data.js';
import { S, save, today } from './store.js';

const line = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, ' ').trim().slice(0, n);
// the same question, its answers in another order
const poll = (R, q) => { const r = rng(Date.now()), i = r.shuffle(q.o.map((_, k) => k)); R.host({ poll: { id: Date.now(), k: 'own', q: line(q.q, 200), o: i.map(k => line(q.o[k], 60)), a: q.a < 0 ? -1 : i.indexOf(q.a), rv: 0 } }); };

// ---------- ask anything: write it, take one you wrote before, or let a course ask ----------
export function askOwn(R) {
  modal(close => { const box = h('div.body'), go = q => { close(); poll(R, q); };
    const main = () => { const q = h('input', { type: 'text', id: 'oq', maxlength: 200, placeholder: 'Your question' }), o = [0, 1, 2, 3].map(i => h('input', { type: 'text', id: 'oa' + i, maxlength: 60, placeholder: ['The right answer', 'A wrong answer', 'Another one', 'And another'][i] })); let none = false; const opinion = h('button.sys', { role: 'switch', 'aria-checked': 'false', onclick: () => { none = !none; opinion.setAttribute('aria-checked', String(none)); o.forEach((x, i) => { x.placeholder = none ? `Answer ${i + 1}` : ['The right answer', 'A wrong answer', 'Another one', 'And another'][i]; }); } }, h('i'), 'No right answer: I want to know what they think');
      const read = () => { const t = line(q.value, 200), L = o.map(x => line(x.value, 60)).filter(Boolean); if (!t || L.length < 2 || (!none && !o[0].value.trim())) { toast('Write the question and at least two answers.'); return null; } if (new Set(L).size < L.length) { toast('Two answers are the same.'); return null; } return { q: t, o: L, a: none ? -1 : 0 }; };
      clear(box, sheetHead('Ask the class', close, 'Everybody answers on their own phone.'), q, o, opinion, h('div.row', h('button.btn.red.grow', { onclick: () => { const x = read(); if (x) go(x); } }, 'Ask it now'), h('button.btn.line', { onclick: () => { const x = read(); if (!x) return; S.own = [x, ...S.own.filter(y => y.q !== x.q)].slice(0, 60); save(); toast('Kept for later', 'good'); main(); } }, 'Keep it')),
        S.own.length ? [h('h3', 'Your own questions'), S.own.map(x => h('div.row', h('button.hit.grow', { onclick: () => go(x) }, h('b', x.q), h('span', x.a < 0 ? 'No right answer' : x.o[x.a])), ib('x', 'Remove this question', () => { S.own = S.own.filter(y => y !== x); save(); main(); }, 'flat')))] : null, h('h3', 'Or let a course ask'), h('div.row.wrap', D.courses.map(c => h('button.chip', { onclick: () => bank(c) }, c.t)))); };
    const bank = async c => { clear(box, sheetHead(c.t, close), h('p.sub', 'Getting the questions')); let C; try { C = await course(c.id); } catch { return clear(box, sheetHead(c.t, close), h('p.sub', 'They did not load. Check your connection.')); } const Q = C.lessons.flatMap(l => l.s.filter(s => s.k === 'pick').map(s => ({ q: s.q, o: s.o, a: s.a, t: l.t }))); clear(box, h('div.row', ib('back', 'Back', main, 'flat'), h('h2.grow', c.t), ib('x', 'Close', close, 'flat')), Q.map(x => h('button.hit', { onclick: () => go(x) }, h('b', x.q), h('span', x.t)))); };
    main(); return box; });
}

// ---------- a meeting somewhere else, for a big class or a network that blocks calls ----------
const PLACES = [['zoom.us', 'Zoom'], ['meet.google.com', 'Google Meet'], ['teams.microsoft.com', 'Teams'], ['teams.live.com', 'Teams'], ['whatsapp.com', 'WhatsApp'], ['meet.jit.si', 'Jitsi']];
export function meeting(x) { x = String(x || '').trim(); try { const u = new URL(/^[a-z]+:/i.test(x) ? x : 'https://' + x); if (u.protocol !== 'https:' || !/\.[a-z]{2,}$/i.test(u.hostname) || u.username || u.href.length > 400) return null; return { href: u.href, name: PLACES.find(([d]) => u.hostname === d || u.hostname.endsWith('.' + d))?.[1] || u.hostname }; } catch { return null; } }
export const meetBtn = x => { const m = meeting(x); return m && h('a.btn.red.sm.meet', { href: m.href, target: '_blank', rel: 'noopener noreferrer' }, icon('cam'), m.name); };
export function askLink(R) {
  modal(close => { const i = h('input', { type: 'text', id: 'mt', inputmode: 'url', placeholder: 'https://meet.google.com/...', value: R.hs.mt || '' }); return h('div.body', sheetHead('Zoom or Google Meet', close, 'For a very large class, or when the network blocks calls. Everybody in the room gets a button for it.'), i, h('button.btn.red', { onclick: () => { const m = meeting(i.value); if (!m) return toast('That is not a link to a meeting.'); R.host({ mt: m.href }); close(); toast(`Everybody can open ${m.name} now`, 'good'); } }, 'Show it to everybody'), R.hs.mt ? h('button.btn.line', { onclick: () => { R.host({ mt: null }); close(); } }, 'Take it away') : null); });
}

// ---------- the end of a class: the best three, on every phone at once ----------
export const podium = R => R.host({ pod: (R.hs.pod || 0) + 1 });
export function showPodium(R) {
  const L = R.people().map(p => ({ n: p.me ? 'You' : p.name, c: p.color, t: Math.max(0, +p.s.tt || 0), me: p.me })).filter(p => p.t).sort((a, b) => b.t - a.t); if (!L.length) { if (R.isHost) toast('Nobody has points yet. Play a game together first.'); return; }
  const top = L.slice(0, 3), my = L.findIndex(p => p.me); sfx('win'); buzz([30, 40, 30, 40, 60]); let close; const rain = R.A.stage.reduced ? null : h('div.conf', Array.from({ length: 40 }, (_, i) => h('i', { style: { left: (i * 37 % 100) + '%', background: ['#f5cc4b', '#6fa4ff', '#ff8368', '#c79bf0', '#6bf0d8'][i % 5], animationDelay: (i * 53 % 160) / 100 + 's', '--r': (i * 97 % 360) + 'deg' } }))); if (rain) document.getElementById('app').append(rain), setTimeout(() => rain.remove(), 5200);
  modal(c => { close = c; return h('div.body.fin', h('h2', 'The podium'), h('div.podium', [1, 0, 2].map(i => top[i] ? h('div', { class: 'p' + (i + 1) }, h('i', { style: { background: top[i].c } }, top[i].n[0].toUpperCase()), h('b', top[i].n), h('span', top[i].t.toLocaleString('en-GB')), h('em', String(i + 1))) : h('div'))), my > 2 ? h('p.txt', `You are number ${my + 1} of ${L.length}, with ${L[my].t.toLocaleString('en-GB')} points.`) : null, h('p.sub', 'Well played, everybody.'), R.isHost ? h('button.btn', { onclick: () => classList(R) }, icon('save'), 'Save the list') : null, h('button.btn.red', { onclick: () => c() }, 'Close')); });
}

// ---------- who was there, as a table for a spreadsheet ----------
const cell = x => { x = String(x ?? ''); if (/^[=+\-@\t]/.test(x)) x = "'" + x; return /[",\n;]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; };
export function classList(R) {
  const t = h => h ? new Date(h).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '', P = [...R.met.values()].sort((a, b) => b.t - a.t || a.n.localeCompare(b.n)), rows = [['Name', 'Points', 'Came at', 'Right answers', 'Questions answered'], ...P.map(p => [p.n, p.t, t(p.at), p.ok, p.an])];
  saveFile(`Bodybase ${line(R.hs.t, 30).replace(/[^\p{L}\d ]/gu, '') || 'class'} ${today()}.csv`, '\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n'), 'text/csv'); toast(`${plural(P.length, 'person').replace('persons', 'people')} on the list`);
}
