// Drawing on the body. A line is kept as points on the surface, so it stays where it was drawn when the body turns, on every phone in the room.
import { h, ib, icon, clear, sfx, toast } from './ui.js';

const COL = ['#ffd84a', '#6bf0d8', '#ff7a66'], MAX = 1500;      // MAX: letters. The drawing travels in the state of the person who draws, and that is small
const A64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', NUM = new Map([...A64].map((c, i) => [c, i])), fix = x => +x.toFixed(4);
// a line as it travels: [colour, unit, first point x, y, z, steps]. Every step is four letters: how far to go in x, y and z, in units that suit the distance of the camera
export function pack(c, P, unit) {
  const at = P[0].map(fix), last = [...at]; let s = ''; for (const p of P.slice(1)) { const d = p.map((x, i) => (x - last[i]) / unit), n = Math.max(1, Math.ceil(Math.max(...d.map(Math.abs)) / 127)); for (let k = 0; k < n; k++) { let v = 0; d.forEach((x, i) => { const q = Math.round((p[i] - last[i]) / unit / (n - k)); last[i] += q * unit; v = v * 256 + Math.max(0, Math.min(255, q + 128)); }); s += A64[v >> 18] + A64[v >> 12 & 63] + A64[v >> 6 & 63] + A64[v & 63]; } } return [c, unit, ...at, s];
}
export function unpack(l) {
  if (!Array.isArray(l) || l.length !== 6 || typeof l[5] !== 'string' || !l.slice(0, 5).every(Number.isFinite)) return null; const [c, unit, x, y, z, s] = l, at = [x, y, z], P = [[...at]]; for (let i = 0; i + 3 < s.length && P.length < 600; i += 4) { const v = [...s.slice(i, i + 4)].reduce((a, k) => a * 64 + (NUM.get(k) ?? 0), 0); at[0] += ((v >> 16 & 255) - 128) * unit; at[1] += ((v >> 8 & 255) - 128) * unit; at[2] += ((v & 255) - 128) * unit; P.push([...at]); } return { c: COL[c] || COL[0], P };
}
// fewer points that look the same: whatever lies within a pixel and a half of a straight line goes
function thin(L) {
  if (L.length < 3) return L; const [a, b] = [L[0].s, L[L.length - 1].s], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1; let far = 0, k = 0; L.forEach((q, i) => { const d = len < 3 ? Math.hypot(q.s[0] - a[0], q.s[1] - a[1]) : Math.abs((q.s[0] - a[0]) * dy - (q.s[1] - a[1]) * dx) / len; if (d > far) { far = d; k = i; } }); return far < 1.5 ? [L[0], L[L.length - 1]] : [...thin(L.slice(0, k + 1)), ...thin(L.slice(k)).slice(1)];
}

// ---------- what everybody sees: lines over the 3D view, drawn again with every picture of it ----------
export class Ink {
  constructor(stage) { this.st = stage; this.L = []; this.sp = ''; this.cv = h('canvas.ink', { 'aria-hidden': 'true' }); this.off = stage.on('frame', () => this.draw()); }
  show(ik) { const k = JSON.stringify(ik ?? null); if (k === this.k) return; this.k = k; this.L = (Array.isArray(ik?.s) ? ik.s : []).slice(0, 60).map(unpack).filter(Boolean); this.sp = typeof ik?.sp === 'string' ? ik.sp : ''; if (this.L.length) this.st.overlay.prepend(this.cv); this.st.wake(2); if (!this.L.length) this.draw(); }
  draw() {
    const cv = this.cv, st = this.st, d = Math.min(2, devicePixelRatio || 1), on = [...this.L, ...(this.now ? [this.now] : [])]; if (!cv.isConnected) { if (!on.length) return; st.overlay.prepend(cv); } if (cv.width !== Math.round(st.w * d) || cv.height !== Math.round(st.h * d)) { cv.width = Math.round(st.w * d); cv.height = Math.round(st.h * d); } const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, st.w, st.h); if (!on.length || (this.space && this.sp && this.space() !== this.sp)) { if (!on.length) cv.remove(); return; }
    g.lineCap = g.lineJoin = 'round'; for (const { c, P } of on) { const Q = P.map(p => st.project(p)).filter(q => q[2] < 1); if (!Q.length) continue; const path = () => { g.beginPath(); g.moveTo(Q[0][0], Q[0][1]); if (Q.length < 2) g.lineTo(Q[0][0] + .1, Q[0][1]); for (let i = 1; i < Q.length; i++) { const e = i === Q.length - 1 ? Q[i] : [(Q[i][0] + Q[i + 1][0]) / 2, (Q[i][1] + Q[i + 1][1]) / 2]; g.quadraticCurveTo(Q[i][0], Q[i][1], e[0], e[1]); } g.stroke(); }; g.strokeStyle = 'rgba(3,24,22,.55)'; g.lineWidth = 8; path(); g.strokeStyle = c; g.lineWidth = 4.5; path(); }
  }
  end() { this.off(); this.cv.remove(); }
}

// ---------- the pen, for whoever drives the body. send(ik) puts the drawing into the room ----------
export function pen(A, ink, send, root, done) {
  const st = A.stage, pad = h('div.inkpad'), bar = h('div.inkbar', { role: 'group', 'aria-label': 'Drawing' }); let lines = ink.sp === A.E.sp && ink.k ? JSON.parse(ink.k)?.s || [] : [], c = 0, turn = false, id = null, cur = [], z = null, part = null, sent = 0, over = false;
  const out = () => { const ik = lines.length ? { sp: A.E.sp, s: lines } : null; ink.now = null; ink.show(ik); send(ik); paint(); }, size = () => JSON.stringify(lines).length, full = () => size() > MAX;
  const paint = () => { pad.classList.toggle('off', turn); root.classList.toggle('inking', !over); clear(bar, COL.map((x, i) => h('button.inkc', { 'aria-label': ['Yellow', 'Mint', 'Red'][i] + ' pen', 'aria-pressed': String(!turn && i === c), style: { background: x }, onclick: () => { c = i; turn = false; sfx('tap'); paint(); } })), ib('hand', 'Turn the body', () => { turn = !turn; sfx('tap'); paint(); }, turn ? 'on' : ''), ib('undo', 'Take back the last line', () => { lines = lines.slice(0, -1); out(); }, lines.length ? '' : 'dim'), ib('reset', 'Wipe everything', () => { lines = []; out(); }, lines.length ? '' : 'dim'), h('button.btn.red.sm', { onclick: () => end() }, 'Done')); };
  const xy = e => { const r = pad.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const point = s => { let hit = part == null ? null : st.surface(part, s[0] / st.w * 2 - 1, 1 - s[1] / st.h * 2, true); if (!hit) { const k = st.pick(s[0], s[1], true); part = k ? k.part : null; hit = k?.point; } if (hit) { z = st.project(hit)[2]; return hit; } return z == null ? null : st.unproject(s[0], s[1], z); };      // the part under the pen is asked first, because that is quick. Beside the body a line goes on at the depth where it left it
  const add = s => { const l = cur[cur.length - 1]?.s; if (l && Math.hypot(s[0] - l[0], s[1] - l[1]) < 7) return; const p = point(s); if (p) { cur.push({ s, p }); ink.now = { c: COL[c], P: cur.map(q => q.p) }; st.wake(2); } };
  const keep = () => { if (cur.length) { const P = thin(cur).map(q => q.p); lines = [...lines, pack(c, P.length > 1 || cur.length > 1 ? P : [P[0], P[0]], +(st.goal.d / 1400).toPrecision(2))]; } cur = []; z = null; };
  pad.onpointerdown = e => { if (turn || id != null) return; if (full()) return toast('The drawing is full. Take a line back, or wipe it, to go on.', '', 3600); e.preventDefault(); id = e.pointerId; pad.setPointerCapture(id); cur = []; z = part = null; add(xy(e)); };
  pad.onpointermove = e => { if (e.pointerId !== id || performance.now() - sent < 30) return; sent = performance.now(); add(xy(e)); }; pad.onpointerup = pad.onpointercancel = e => { if (e.pointerId !== id) return; add(xy(e)); id = null; keep(); out(); };
  const end = quiet => { if (over) return; over = true; pad.remove(); bar.remove(); root.classList.remove('inking'); ink.now = null; if (!quiet) done?.(); }; document.getElementById('stage').append(pad); root.append(bar); paint(); if (size() > 2) out(); return end;
}
