// Put it back: loose pieces on a shelf. Drag each one to its gap in the body.
import * as THREE from 'three';
import { h, icon, clear, sfx, buzz, rng } from './ui.js';
import { mark, S, save } from './store.js';
import { applyView } from './learn.js';
import { Frame, about, first, low, clearPoses } from './gkit.js';

const M4 = () => new THREE.Matrix4();
export function build(A, root, c, L) {
  const st = A.stage, l = c.lv, P = l.p.map((x, i) => ({ i, n: x.n, ids: st.find(x.a) })).filter(p => p.ids.length), all = P.flatMap(p => p.ids), in_ = new Set(all), rest = st.find(l.v.s || []).filter(i => !in_.has(i)), glass = st.find(l.v.g || []).filter(i => !in_.has(i)), order = rng(c.seed || Math.random() * 1e9).shuffle(P), N = P.length, G = new Frame(A, root, c, L, { title: l.t, n: N });
  const shelf = h('div.shelf', [0, 1, 2].map(() => h('div.slot', h('b')))); root.append(shelf); const slots = [null, null, null], done = new Set(); let held = null, hint = null, moved = 0; P.forEach(p => { p.box = st.box(p.ids, true); p.r = Math.hypot(...p.box.h); });
  clearPoses(st); A.motion.stop(); st.slice(null); st.hurt(null); st.setLabels([]); st.spin = 0; for (const i of all) st.home[i] = 1; st.view({ show: rest, ghost: [...glass, ...all], gv: 1 }); for (const i of glass) st.ghT[i] = .42; const frameIds = l.v.f ? st.find(l.v.f) : all; const place = () => st.frame(frameIds, { az: l.v.az ?? 14, el: l.v.el ?? 5, pad: l.v.z || 1.16 });
  G.say(h('div.row.qh', h('div.grow', h('h2', 'Drag each piece home'), h('p.sub', l.s)), G.ring), h('div.row', h('button.btn.sm.grow', { onclick: help }, icon('bulb'), 'Show me where')));

  // ---- where a piece is drawn: at a point on the screen, at its true size times k, in front of everything
  const V = new THREE.Vector3(), tmp = new THREE.Vector3(), fwd = new THREE.Vector3(); const rect = k => { const b = shelf.children[k].getBoundingClientRect(), s = st.canvas.getBoundingClientRect(); return { x: b.left - s.left + b.width / 2, y: b.top - s.top + b.height * .42, r: Math.min(b.width, b.height * .84) / 2 - 3 }; };
  const px = p => { const cam = st.camera; cam.getWorldDirection(fwd); const d = tmp.set(...p.box.c).sub(cam.position).dot(fwd); return st.h / 2 / Math.tan(cam.fov * Math.PI / 360) / d; };      // pixels per metre at the depth where this piece belongs
  function draw(p, x, y, k) { const cam = st.camera, C = p.box.c; cam.getWorldDirection(fwd); const d = tmp.set(...C).sub(cam.position).dot(fwd); V.set(x / st.w * 2 - 1, 1 - y / st.h * 2, .5).unproject(cam).sub(cam.position); V.multiplyScalar(d / V.dot(fwd)).add(cam.position); const e = p.home ? 1 : .42, o = cam.position, m = M4().makeTranslation(o.x, o.y, o.z).multiply(M4().makeScale(e, e, e)).multiply(M4().makeTranslation(-o.x, -o.y, -o.z)).multiply(M4().makeTranslation(V.x, V.y, V.z)).multiply(M4().makeScale(k, k, k)).multiply(M4().makeTranslation(-C[0], -C[1], -C[2])); for (const i of p.ids) { st.pose.set(i, m); st.write(i); } }
  const spot = p => { const q = st.project(p.box.c); return { x: q[0], y: q[1] }; };
  function tick(t, dt) {
    for (const p of P) { if (p.slot == null || done.has(p.i)) continue; const s = rect(p.slot), k0 = Math.min(1.15, s.r / (p.r * px(p))); let to = { x: s.x, y: s.y, k: k0 }; if (p === held) to = { x: held.x, y: held.y, k: 1 }; else if (p.home) { const q = spot(p); to = { ...q, k: 1 }; }
      const f = 1 - Math.pow(p === held ? .55 : .74, dt * 60); p.x ??= s.x; p.y ??= s.y + 90; p.k ??= k0 * .5; p.x += (to.x - p.x) * (p === held ? Math.max(f, .6) : f); p.y += (to.y - p.y) * (p === held ? Math.max(f, .6) : f); p.k += (to.k - p.k) * f; if (p.home && Math.hypot(to.x - p.x, to.y - p.y) < 1.2) { settle(p); continue; } draw(p, p.x, p.y, p.k); }
  }
  function settle(p) { done.add(p.i); p.home = false; for (const i of p.ids) { st.pose.delete(i); st.opT[i] = st.op[i] = 1; st.ghT[i] = st.gh[i] = 0; st.write(i); } st.markAll(); glow(); for (const i of p.ids) st.hiT[i] = 1; G.later(() => { if (!G.over) glow(); }, 700); sfx('good'); buzz(25); fill(); if (done.size === N) G.later(end, 900); else if (!P.some(q => q.home)) G.open(16); }
  function fill() { for (let k = 0; k < 3; k++) { const was = slots[k]; if (was && !done.has(was.i) && !was.home) continue; const nx = order.find(p => p.slot == null); slots[k] = nx || null; const b = shelf.children[k]; clear(b, h('b', { class: nx && Math.max(...nx.n.split(' ').map(x => x.length)) > 13 ? 'long' : '' }, nx ? nx.n : '')); b.classList.toggle('empty', !nx); if (nx) { nx.slot = k; for (const i of nx.ids) { st.opT[i] = st.op[i] = 1; st.write(i); } } } st.markAll(); st.need3(all); st.wake(); A.layout(); }
  // ---- the finger
  st.grab = (x, y) => {
    if (G.over) return null; let p = null, best = 1e9; for (const q of slots) { if (!q || done.has(q.i) || q.home) continue; const s = rect(q.slot), d = Math.hypot(x - s.x, y - s.y); if (d < s.r + 16 && d < best) { best = d; p = q; } } if (!p) return null; stopHand(); sfx('tap'); held = p; p.x = x; p.y = y; const up = 44; held.x = x; held.y = y - up; shelf.children[p.slot].classList.add('out'); moved = 0;
    return { move: (a, b) => { held.x = a; held.y = b - up; moved++; near(p, a, b - up); st.wake(); }, end: (a, b, ok) => { shelf.children[p.slot].classList.remove('out'); held = null; glow(); if (ok && moved > 2) drop(p, a, b - up); st.wake(); } };
  };
  const reach = p => Math.max(40, Math.min(110, p.r * px(p) * .42));
  function nearest(x, y) { return P.filter(q => !done.has(q.i) && !q.home).map(q => { const s = spot(q); return [Math.hypot(x - s.x, y - s.y), q]; }).sort((a, b) => a[0] - b[0]); }
  // every gap shimmers a little, and the one under your finger lights up
  const glow = w => { st.hiT.fill(0); for (const q of P) if (!done.has(q.i) && !q.home) for (const i of q.ids) if (st.ghT[i] > 0) st.hiT[i] = q === w ? 1 : .4; st.anim = true; st.wake(); };
  let warm = null; function near(p, x, y) { const [d, q] = nearest(x, y)[0], w = d < reach(q) ? q : null; if (w === warm) return; warm = w; glow(w); }
  function drop(p, x, y) {
    const L_ = nearest(x, y), mine = L_.find(a => a[1] === p)[0], [d, q] = L_[0]; warm = null; if (mine <= reach(p) && (q === p || mine < d + 10)) { p.home = true; mark(st.parts[p.ids[0]].name, true); const s = spot(p); G.close(true, s.x, s.y); if (l.v.s) tell(p); return; }
    if (y > rect(0).y - 46) return; G.cost(.22); sfx('bad'); buzz(30); say(q !== p && d < reach(q) ? `That gap is for the ${low(q.n)}.` : 'Not there. Compare its shape with the glass shapes.', true); }
  const info = root.querySelector('.game .sub'); const say = (t, bad) => { info.textContent = t; info.className = bad ? 'sub miss' : 'sub'; A.layout(); }, tell = p => { const t = first(about(st, p.ids[0] != null ? st.parts[p.ids[0]].name : '')); say(P.find(x => x === p).ids.length <= 2 && t ? `${p.n}. ${t}` : `${p.n} is back in its place.`); };
  function help() { const p = slots.find(q => q && !done.has(q.i) && !q.home); if (!p || !G.q) return; G.cost(.3); glow(p); say(`The ${low(p.n)} belongs where it glows.`); hint = p; hand(p); G.later(() => { if (!held) glow(); }, 1900); }
  // ---- a hand shows the first move
  let finger = null; function hand(p) { stopHand(); const s = rect(p.slot), q = spot(p); finger = h('div.finger', icon('hand')); root.append(finger); const go = finger.animate([{ transform: `translate(${s.x - 14}px,${s.y - 6}px)`, opacity: 0 }, { transform: `translate(${s.x - 14}px,${s.y - 6}px)`, opacity: 1, offset: .15 }, { transform: `translate(${q.x - 14}px,${q.y + 10}px)`, opacity: 1, offset: .75 }, { transform: `translate(${q.x - 14}px,${q.y + 10}px)`, opacity: 0 }], { duration: 1900, iterations: 2, easing: 'ease-in-out' }); go.onfinish = stopHand; } const stopHand = () => { finger?.remove(); finger = null; };
  function end() { st.grab = null; st.fx.delete('shelf'); shelf.remove(); if (l.id === 'body1' || l.v.s?.includes('sys:skeletal')) st.view({ show: [...(l.v.s ? st.find(l.v.s) : []), ...all], ghost: glass }); if (!st.reduced) st.spin = 22; G.finish({ facts: [`${N} pieces`] }); }
  st.fx.set('shelf', tick); fill(); st.need3([...all, ...rest, ...glass]).then(() => { if (G.dead) return; place(); glow(); G.t0 = performance.now(); G.open(18); if (!S.seen.build) { S.seen.build = 1; save(); G.later(() => slots[0] && !held && hand(slots[0]), 1100); } }); requestAnimationFrame(place);
  return () => { G.end(); st.grab = null; st.fx.delete('shelf'); stopHand(); for (const i of all) { st.home[i] = 0; st.write(i); } clearPoses(st); st.highlight([]); st.setLabels([]); st.spin = 0; };
}
