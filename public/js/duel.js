// Challenge a friend: a link that holds a level, the same round of it, and a score to beat. Nothing is stored anywhere, it is all in the link.
import { h, ib, icon, clear, sfx } from './ui.js';
import { D, loadGames } from './data.js';
import { S, save } from './store.js';
import { GAMES, levelName } from './gkit.js';
import { send, address } from './me.js';
import { hosted, WEB } from './net.js';

const pack = x => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(x)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), open = t => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
const plain = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').slice(0, n);
export const duelLink = (c, p) => `${hosted ? address() : WEB}#duel-${pack([c.mode, c.lv.id, c.seed, p, S.name || ''])}`;
export const challenge = (c, p) => send(`I scored ${p} in "${GAMES[c.mode].t}: ${levelName(c.mode, c.lv)}" on Bodybase. You get the very same round. Can you beat me?`, duelLink(c, p));
export function read(t) { try { const [mode, lv, seed, p, n] = open(t); return GAMES[mode] && /^[\w .:-]{1,40}$/.test(String(seed)) && typeof lv === 'string' ? { mode, lv, seed: String(seed), p: Math.min(1000, Math.max(0, Math.round(+p) || 0)), n: plain(n, 20) || 'A friend' } : null; } catch { return null; } }

export function duelPage(A, root, t) {
  const d = read(t), box = h('div.in.slim'); root.append(h('div.page', box)); const no = () => clear(box, h('h1', 'This challenge does not open'), h('p.lead', 'The link may have been cut off on its way. Ask for it again.'), h('div.gapt', h('button.btn.red', { onclick: () => A.go('play') }, 'All games'))); if (!d) return no();
  clear(box, h('p.lead', 'Opening the challenge')); loadGames().then(() => { if (!box.isConnected) return; const lv = D.games[d.mode].find(l => l.id === d.lv); if (!lv) return no(); const G = GAMES[d.mode];
    clear(box, h('div.row', ib('back', 'All games', () => A.go('play')), h('div.grow')), h('div.duelh', h('span.duelp', String(d.p)), h('h1', `${d.n} scored ${d.p}`), h('p.lead', `${G.t}: ${levelName(d.mode, lv)}. You get the very same round. Can you beat it?`)), h('ol.how3.dark', G.how.map(x => h('li', x))), h('button.btn.red.wide.gapt', { onclick: () => { sfx('go'); A.play({ mode: d.mode, lv, seed: d.seed, vs: { n: d.n, p: d.p } }); } }, icon('play'), 'Take the challenge'));
  }).catch(() => box.isConnected && clear(box, h('h1', 'The games did not load'), h('p.lead', 'Check your connection.'), h('div.gapt', h('button.btn.red', { onclick: () => A.refresh() }, 'Try again'))));
}
// what the result screen says about a challenge
export function outcome(c, p) {
  const v = c.vs, by = Math.abs(p - v.p); if (p > v.p) { S.duels++; save(); } return h('div.vs', { class: p > v.p ? 'won' : '' }, h('b', p > v.p ? `You beat ${v.n} by ${by}` : p === v.p ? `Level with ${v.n}` : `${v.n} stays ahead by ${by}`), h('div.vsb', [['You', p], [v.n, v.p]].map(([n, x]) => [h('span', n), h('div.bar', h('i', { style: { width: x / 10 + '%' } })), h('b', String(x))])));
}
