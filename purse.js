// A monthly allowance: how much may still be sent before it costs something.
// A free server forgets everything when it sleeps. So the phones in a room keep the last count, signed by this server, and bring it back.
import { board } from './board.js';
const month = () => new Date().toISOString().slice(0, 7), all = [];
/** name: what is counted. gb: the limit as it was set, or nothing. usual: the limit when nothing was set. */
export function purse(name, gb, usual) {
  const limit = (gb === undefined || gb === '' ? usual : Math.max(0, Number(gb) || 0)) * 1e9; let now = month(), used = 0;
  const p = { name, limit, get used() { if (now !== month()) { now = month(); used = 0; } return used; }, get left() { return limit - p.used; }, use(bytes) { used = p.used + bytes; }, slip() { const mb = Math.ceil(p.used / 1e6); return `${now}.${mb}.${board.sign([name, now, mb])}`; }, take(s) { const [m, mb, sig] = String(s || '').split('.'); if (m === month() && +mb >= 0 && board.honest([name, m, +mb], sig || '')) used = Math.max(p.used, +mb * 1e6); } }; all.push(p); return p;
}
/** All counts in one line of text, for the phones to keep. */
export const slips = () => all.map(p => p.slip()).join('~');
export const takeBack = s => String(s || '').split('~').slice(0, 4).forEach(q => all.forEach(p => p.take(q)));
