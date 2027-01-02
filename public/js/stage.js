// The 3D stage: loads model packs, draws tissue, picks parts, moves the camera, places labels.
import * as THREE from 'three';
import { VERT, FRAG, PICK_VERT, PICK_FRAG, BG_VERT, BG_FRAG } from './shaders.js';
import { TISSUES, TISSUE_NAMES, TONES } from './tissues.js';

THREE.ColorManagement.enabled = false;             // tissue colours are already display values
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ease = t => 1 - Math.pow(1 - t, 3);
const TW = 768, PER = 128;                       // part texture: 6 texels per part, 128 parts per row
const DEG = Math.PI / 180;

function noiseTexture(n = 48) {                  // smooth tiling 3D noise, two channels
  let s = 1234567; const rnd = () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296;
  const chan = () => {
    let a = new Float32Array(n * n * n); for (let i = 0; i < a.length; i++) a[i] = rnd();
    const K = [.06, .24, .4, .24, .06];
    for (const st of [1, n, n * n]) {
      const b = new Float32Array(a.length);
      for (let i = 0; i < a.length; i++) { const p = Math.floor(i / st) % n; let v = 0; for (let k = -2; k <= 2; k++) v += K[k + 2] * a[i + (((p + k + n) % n) - p) * st]; b[i] = v; }
      a = b;
    }
    let m = 0, q = 0; for (const v of a) m += v; m /= a.length; for (const v of a) q += (v - m) ** 2; q = Math.sqrt(q / a.length);
    return a.map(v => clamp((v - m) / q * 46 + 127.5, 0, 255));
  };
  const a = chan(), b = chan(), d = new Uint8Array(n * n * n * 2); for (let i = 0; i < a.length; i++) { d[2 * i] = a[i]; d[2 * i + 1] = b[i]; }
  const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

const calm = ms => new Promise(f => { let t = 0; const end = () => { clearTimeout(t); removeEventListener('online', end); f(); }; t = setTimeout(end, navigator.onLine === false ? 6e4 : ms); addEventListener('online', end); });      // wait a moment, or until the phone is back on the network
export class Stage {
  constructor({ canvas, overlay, manifest, base = 'models/', decoder }) {
    this.canvas = canvas; this.overlay = overlay; this.m = manifest; this.base = base; this.decoder = decoder; this.handlers = {};
    this.space = 'body'; this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const mobile = matchMedia('(pointer: coarse)').matches; this.mobile = mobile; this.budget = mobile ? 430000 : 1100000;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false, stencil: false });
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.autoClear = false; r.info.autoReset = true;
    this.dprMax = Math.min(devicePixelRatio || 1, 2); this.dpr = this.dprMax; this.scene = new THREE.Scene(); this.bg = new THREE.Scene(); this.extra = new THREE.Group(); this.scene.add(this.extra);
    this.camera = new THREE.PerspectiveCamera(26, 1, .02, 30); this.w = this.h = 1; this.inset = { l: 0, r: 0, t: 0, b: 0 };
    this.cam = { x: 0, y: .9, z: 0, az: 0, el: 4, d: 4.6 }; this.goal = { ...this.cam }; this.vel = { az: 0, el: 0 }; this.spin = 0; this.sh = [0, 0];
    this.buildParts(); this.buildMaterials(); this.bindInput();
    this.labels = []; this.lines = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); this.lines.setAttribute('class', 'leaders'); overlay.append(this.lines);
    this.ray = new THREE.Raycaster(); this.fx = new Map(); this.need = 3; this.t0 = performance.now(); this.last = this.t0; this.slow = 0;
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(canvas.parentElement); this.resize();
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.emit('lost'); });
    canvas.addEventListener('webglcontextrestored', () => { this.markAll(); this.relayout = true; this.wake(); setTimeout(() => this.wake(), 400); });      // the phone took the graphics memory while we were away
    this.loop = this.loop.bind(this); requestAnimationFrame(this.loop);
  }
  on(k, f) { (this.handlers[k] ||= new Set()).add(f); return () => this.handlers[k].delete(f); }
  emit(k, v) { this.handlers[k]?.forEach(f => f(v)); }

  // ---------- data ----------
  buildParts() {
    const { structs, subs, mats, packs } = this.m; this.parts = []; this.packs = {}; this.structs = structs.map(([name, sys, space], id) => ({ id, name, sys, space: space || 'body', parts: [] }));
    for (const [k, p] of Object.entries(packs)) {
      this.packs[k] = { name: k, meta: p, base: this.parts.length, n: p.parts.length, state: 'idle', got: 0, space: p.space || 'body' };
      for (const q of p.parts) {
        const [s, side, sub, mat, v0, vn, i0, n0, i1, n1, cx, cy, cz, hx, hy, hz, tint] = q; const st = this.structs[s];
        const o = { id: this.parts.length, s, name: st.name, sys: st.sys, side: ['', 'L', 'R'][side], sub: subs[sub], mat: mats[mat], pack: k, space: p.space || 'body', v0, vn, i0, n0, i1, n1, c: [cx, cy, cz], h: [hx, hy, hz], tint };
        this.parts.push(o); st.parts.push(o.id); st.pack ||= k;
      }
    }
    const n = this.parts.length; this.rows = Math.ceil(n / PER) + 1; this.tex = new Float32Array(TW * this.rows * 4);
    this.op = new Float32Array(n); this.opT = new Float32Array(n); this.gh = new Float32Array(n); this.ghT = new Float32Array(n); this.hi = new Float32Array(n); this.hiT = new Float32Array(n);
    this.off = new Float32Array(n * 3); this.offT = new Float32Array(n * 3); this.inf = new Float32Array(n); this.pose = new Map(); this.brk = new Uint8Array(n); this.wnd = new Uint8Array(n); this.home = new Uint8Array(n); this.sick = new Set();
    this.byName = new Map(); this.structs.forEach(s => { const k = s.name.toLowerCase(); if (!this.byName.has(k)) this.byName.set(k, []); this.byName.get(k).push(s); });
    this.pt = new THREE.DataTexture(this.tex, TW, this.rows, THREE.RGBAFormat, THREE.FloatType); this.pt.needsUpdate = true;
    this.parts.forEach(p => this.write(p.id));
  }
  write(i) {                                     // one part's state into the texture
    const o = (Math.floor(i / PER) * TW + (i % PER) * 6) * 4, t = this.tex, p = this.parts[i], M = this.pose.get(i), x = this.off[i * 3], y = this.off[i * 3 + 1], z = this.off[i * 3 + 2];
    if (M) { const e = M.elements; t[o] = e[0]; t[o + 1] = e[4]; t[o + 2] = e[8]; t[o + 3] = e[12] + x; t[o + 4] = e[1]; t[o + 5] = e[5]; t[o + 6] = e[9]; t[o + 7] = e[13] + y; t[o + 8] = e[2]; t[o + 9] = e[6]; t[o + 10] = e[10]; t[o + 11] = e[14] + z; }
    else { t[o] = 1; t[o + 1] = 0; t[o + 2] = 0; t[o + 3] = x; t[o + 4] = 0; t[o + 5] = 1; t[o + 6] = 0; t[o + 7] = y; t[o + 8] = 0; t[o + 9] = 0; t[o + 10] = 1; t[o + 11] = z; }
    t[o + 12] = this.op[i]; t[o + 13] = this.hi[i]; t[o + 14] = p.mi ??= Math.max(0, TISSUE_NAMES.indexOf(p.mat)); t[o + 15] = this.inf[i];
    const c = p.ovr || p.tint; if (c) { t[o + 16] = c[0]; t[o + 17] = c[1]; t[o + 18] = c[2]; t[o + 19] = c[3] ?? 1; } else t[o + 19] = 0;
    t[o + 20] = this.gh[i]; t[o + 21] = this.brk[i]; t[o + 22] = this.wnd[i]; t[o + 23] = this.home[i]; this.texDirty = true;
  }
  buildMaterials() {
    const mt = this.mt = new Float32Array(3 * 96 * 4); TISSUE_NAMES.forEach((k, i) => { const m = TISSUES[k]; mt.set([...m.a, m.rough, ...m.b, m.wet, m.pat, m.scale, m.sss, m.bump], i * 12); });
    const tm = new THREE.DataTexture(mt, 3, 96, THREE.RGBAFormat, THREE.FloatType); tm.needsUpdate = true;
    this.u = { tPart: { value: this.pt }, tMat: { value: tm }, tNoise: { value: noiseTexture() }, uClip: { value: new THREE.Vector4(0, 0, 0, -1) }, uClipOn: { value: 0 }, uHalf: { value: 1 }, uSkin: { value: 0 }, uTime: { value: 0 }, uDim: { value: 0 }, uPx: { value: .001 }, uHi: { value: new THREE.Vector3(.42, .98, .86) }, uCam: { value: new THREE.Vector3() }, uOnly: { value: 0 }, uW: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 1)) }, uWk: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uWs: { value: 1 }, uBr: { value: new THREE.Vector4(0, 1, 0, 9) }, uBm: { value: new THREE.Matrix4() } };
    this.dimT = 0; const raw = o => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, ...o });
    this.mk = pk => {
      const u = { ...this.u, uLo: { value: new THREE.Vector3(...pk.meta.lo) }, uScale: { value: pk.meta.size / pk.meta.q }, uBase: { value: pk.base } };
      return { solid: raw({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, side: THREE.DoubleSide }), ghost: raw({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, defines: { GHOST: 1 }, transparent: true, depthWrite: false, side: THREE.FrontSide }), pick: raw({ vertexShader: PICK_VERT, fragmentShader: PICK_FRAG, uniforms: u, side: THREE.DoubleSide, blending: THREE.NoBlending }), pickG: raw({ vertexShader: PICK_VERT, fragmentShader: PICK_FRAG, uniforms: u, defines: { GHOST: 1 }, side: THREE.DoubleSide, blending: THREE.NoBlending }) };
    };
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.bgu = { c0: { value: new THREE.Vector3(.016, .125, .118) }, c1: { value: new THREE.Vector3(.085, .345, .325) }, uC: { value: new THREE.Vector2(0, .12) }, uAsp: { value: 1 } };
    const q = new THREE.Mesh(g, raw({ vertexShader: BG_VERT, fragmentShader: BG_FRAG, uniforms: this.bgu, depthTest: false, depthWrite: false })); q.frustumCulled = false; this.bg.add(q);
    this.idRT = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.lowRT = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  }
  load(name) {                                   // fetch and unpack one pack; repeat calls share the work
    const pk = this.packs[name]; if (!pk) return Promise.reject(new Error('no pack ' + name)); if (pk.promise) return pk.promise;
    pk.state = 'loading'; return pk.promise = (async () => {
      const m = pk.meta, L = m.len; let buf = null; for (let n = 0; !buf; n++) try { buf = await this.fetchPack(pk); } catch (e) { if (n > 3 || /^HTTP 4/.test(e.message)) throw e; pk.got = 0; this.emit('packerror', { name, e, again: true }); await calm(1500 * 2 ** n); }
      if (buf.length !== m.bytes) throw new Error('version'); await this.decoder.ready; let o = 0; const cut = n => buf.subarray(o, o += n), D = this.decoder;
      const vb = (n, st) => { const t = new Uint8Array(m.v * st); D.decodeVertexBuffer(t, m.v, st, cut(n)); return t.buffer; };
      const A = new Uint16Array(vb(L[0], 8)), B = new Int16Array(vb(L[1], 4)), C = new Uint8Array(vb(L[2], 4)), F = L[3] ? new Int16Array(vb(L[3], 4)) : null;
      const ib = (n, c) => { const t = new Uint8Array(c * 4); D.decodeIndexBuffer(t, c, 4, cut(n)); return new Uint32Array(t.buffer); }; pk.I0 = ib(L[4], m.i[0]); pk.I1 = ib(L[5], m.i[1]); pk.A = A;
      const mats = pk.mats = this.mk(pk), at = { aPos: new THREE.BufferAttribute(A, 4), aNor: new THREE.BufferAttribute(B, 2, true), aMisc: new THREE.BufferAttribute(C, 4, true) }; if (F) at.aFib = new THREE.BufferAttribute(F, 2, true);
      const geo = () => { const g = new THREE.BufferGeometry(); for (const k in at) g.setAttribute(k, at[k]); g.setIndex(new THREE.BufferAttribute(new Uint32Array(0), 1)); return g; };
      pk.solid = new THREE.Mesh(geo(), mats.solid); pk.ghost = new THREE.Mesh(geo(), mats.ghost); pk.solid.frustumCulled = pk.ghost.frustumCulled = false; pk.ghost.renderOrder = 5; pk.solid.visible = pk.ghost.visible = false; this.scene.add(pk.solid, pk.ghost);
      pk.state = 'ready'; pk.dirty = true; if (!this.reduced) for (let i = pk.base; i < pk.base + pk.n; i++) { if (this.opT[i] > 0) this.op[i] = 0; if (this.ghT[i] > 0) this.gh[i] = 0; } this.anim = true; this.relayout = true; this.wake(); this.emit('pack', name); return pk;
    })().catch(e => { pk.state = 'error'; pk.promise = null; this.emit('packerror', { name, e }); throw e; });
  }
  async fetchPack(pk) {
    const m = pk.meta, z = m.z && globalThis.DecompressionStream ? m.z : null, line = new AbortController(); let t = 0; const alive = () => { clearTimeout(t); t = setTimeout(() => line.abort(), 25000); }; alive(); try { return await this.read(await fetch(this.base + (z ? z.file + '?v=' + z.h : m.file + (m.h ? '?v=' + m.h : '')), { signal: line.signal }), pk, z, alive); } finally { clearTimeout(t); }   // 25 seconds without a single byte: that line is dead
  }
  async read(r, pk, z, alive) {
    const m = pk.meta; if (!r.ok) throw new Error('HTTP ' + r.status);
    if (m.file.endsWith('.json')) { const t = await this.progress(r, pk, m.wire || m.bytes, alive); const b = JSON.parse(new TextDecoder().decode(t)).b64; if (Uint8Array.fromBase64) return Uint8Array.fromBase64(b); const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
    const b = await this.progress(r, pk, z ? z.bytes : m.bytes, alive); return z && b[0] === 31 && b[1] === 139 ? new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : b;   // a host that only hands out files gets ready-squeezed copies
  }
  async progress(r, pk, total, alive) {
    if (!r.body?.getReader) { const b = new Uint8Array(await r.arrayBuffer()); pk.got = 1; this.emit('progress', pk); return b; }
    const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; alive(); parts.push(value); n += value.length; pk.got = Math.min(1, n / total); this.emit('progress', pk); }
    const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
  }

  // ---------- finding things ----------
  // selectors: "Femur", "kidney|Ureter" (inside one model), "Femur:L", "Biceps brachii/Long head", "sys:muscular", "pack:heart", "mat:artery", "@carpals" (from sets), arrays, "-X" to subtract
  find(q) {
    if (q == null) return []; if (typeof q === 'number') return [q]; if (Array.isArray(q)) { const s = new Set(); for (const x of q) { if (typeof x === 'string' && x[0] === '-') this.find(x.slice(1)).forEach(i => s.delete(i)); else this.find(x).forEach(i => s.add(i)); } return [...s]; }
    this.cache ||= new Map(); const c = this.cache.get(q); if (c) return c; let out = [];
    if (q[0] === '@') { const d = this.sets?.[q.slice(1)]; if (d) out = this.find(d); }
    else {
      const m = /^(sys|pack|mat|space):(.+)$/.exec(q);
      if (m) out = this.parts.filter(p => p[m[1]] === m[2] && (p.space === 'body' || (m[1] !== 'sys' && m[1] !== 'mat'))).map(p => p.id);
      else { let side = '', s = q, sub = '', sp = ''; const bar = s.indexOf('|'); if (bar > 0) { sp = s.slice(0, bar); s = s.slice(bar + 1); } const a = /^(.*):([LR])$/.exec(s); if (a) { s = a[1]; side = a[2]; } const b = /^(.*)\/(.+)$/.exec(s); if (b) { s = b[1]; sub = b[2].toLowerCase(); } let L = this.byName.get(s.toLowerCase()) || []; if (sp) L = L.filter(x => x.space === sp); else if (L.some(x => x.space === 'body')) L = L.filter(x => x.space === 'body'); for (const st of L) for (const i of st.parts) { const p = this.parts[i]; if ((!side || p.side === side || !p.side) && (!sub || p.sub.toLowerCase().includes(sub))) out.push(i); } }
    }
    if (!out.length) (this.missing ||= new Set()).add(q); this.cache.set(q, out); return out;
  }
  packsFor(ids) { return [...new Set(ids.map(i => this.parts[i].pack))]; }
  need3(ids) { return Promise.all(this.packsFor(ids).map(k => this.load(k))); }
  box(ids, rest = false) {
    let a = [9, 9, 9], b = [-9, -9, -9]; for (const i of ids) { const p = this.parts[i]; for (let k = 0; k < 3; k++) { const o = rest ? 0 : this.offT[i * 3 + k]; a[k] = Math.min(a[k], p.c[k] - p.h[k] + o); b[k] = Math.max(b[k], p.c[k] + p.h[k] + o); } } return { a, b, c: a.map((v, k) => (v + b[k]) / 2), h: a.map((v, k) => (b[k] - v) / 2) };
  }

  isGlass(i) { const m = this.parts[i].mat; return m === 'glass' || m === 'cornea' || (this.parts[i].name === 'Skin' && this.parts[i].space === 'female'); }

  // ---------- what is on show ----------
  // v: {show, ghost, hi, dim, explode, from, fast}
  view(v) {
    if (this.sick.size) this.hurt(null); const S = new Set(this.find(v.show)), G = new Set(this.find(v.ghost)), H = new Set(this.find(v.hi)); this.cur = v; this.out = v.soft ? 1 : 2.3; const all = [...S, ...G]; if (all.length) this.space = this.parts[all[0]].space;
    H.forEach(i => { if (!S.has(i) && !G.has(i)) S.add(i); });
    for (let i = 0; i < this.parts.length; i++) { const s = S.has(i), gl = s && this.isGlass(i), g = gl || (G.has(i) && !s); this.opT[i] = s && !gl ? 1 : 0; this.ghT[i] = g ? gl ? 1 : v.gv || 1 : 0; this.hiT[i] = H.has(i) ? 1 : 0; }
    this.dimT = v.dim ? (v.dim === true ? 1 : v.dim) : 0; this.explode(v.explode || 0, v.from); if (v.fast || this.reduced) this.snap(); this.markAll(); this.wake(); return this.need3([...S, ...G]);
  }
  show(ids, on = 1) { for (const i of ids) { if (this.isGlass(i)) { this.ghT[i] = on; continue; } this.opT[i] = on; this.ghT[i] = 0; } this.markAll(); this.wake(); return on ? this.need3(ids) : Promise.resolve(); }
  ghost(ids, on = 1) { for (const i of ids) { this.ghT[i] = on; if (on) this.opT[i] = 0; } this.markAll(); this.wake(); return on ? this.need3(ids) : Promise.resolve(); }
  highlight(ids, dim) { this.hiT.fill(0); for (const i of ids) this.hiT[i] = 1; if (dim !== undefined) this.dimT = dim ? 1 : 0; this.anim = true; this.wake(); }
  visible(ghosts) { const o = []; for (let i = 0; i < this.parts.length; i++) if (this.opT[i] > 0 || (ghosts && this.ghT[i] > 0)) o.push(i); return o; }
  snap() { this.op.set(this.opT); this.gh.set(this.ghT); this.hi.set(this.hiT); this.off.set(this.offT); this.u.uDim.value = this.dimT; for (let i = 0; i < this.parts.length; i++) this.write(i); }
  explode(k, from) {
    this.ex = k; const vis = []; for (let i = 0; i < this.parts.length; i++) if (this.opT[i] > 0 || this.ghT[i] > 0) vis.push(i); if (!vis.length) return; const c = from || this.box(vis, true).c;
    for (const i of vis) { const p = this.parts[i]; for (let a = 0; a < 3; a++) this.offT[i * 3 + a] = (p.c[a] - c[a]) * k * (a === 1 && this.space === 'body' && vis.length > 400 ? .35 : 1); } this.anim = true; this.wake();
  }
  tone(k) {                                              // the skin colour chosen in Settings
    const t = TONES[k] || TONES[2], C = t.map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255)); [['skin', 0], ['lip', 2]].forEach(([n, i]) => { const o = TISSUE_NAMES.indexOf(n) * 12; this.mt.set(C[i], o); this.mt.set(C[i + 1], o + 4); }); this.u.tMat.value.needsUpdate = true; this.wake();
  }
  // Injuries, illnesses and medical objects a lesson puts on the body, on top of a view. They grow in over a second.
  // w [[kind, parts, [x,y,z], radius, swelling, strength]], b [parts, point, normal, shift, turn], m [[parts, place, size, turn]], t [[parts, [r,g,b], how much]]
  hurt(o, fast) {
    const U = this.u, seen = this.sick; for (const i of seen) { this.brk[i] = this.wnd[i] = 0; this.pose.delete(i); this.parts[i].ovr = null; this.write(i); } seen.clear(); this.fx.delete('hurt'); if (!o || !(o.w || o.b || o.m || o.t)) return;
    const flag = (q, f) => { for (const i of this.find(q)) { f(i); seen.add(i); } }, rot = (r = [0, 0, 0]) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(r[0] * DEG, r[1] * DEG, r[2] * DEG)), KIND = { dead: 1, red: 2, pale: 3, blood: 4, yellow: 5, black: 6, swell: 7, hole: 9 };
    (o.w || []).slice(0, 4).forEach(([k, q, c, r, sw = 0, st = 1], j) => { U.uW.value[j].set(...c, r); U.uWk.value[j].set(KIND[k] || 7, st, sw / 1000, 0); flag(q, i => { this.wnd[i] |= 1 << j; }); });
    for (const [q, p, z = 1, r] of o.m || []) { const M = new THREE.Matrix4().makeTranslation(...p).multiply(rot(r)).multiply(new THREE.Matrix4().makeScale(z, z, z)); flag(q, i => { const c = this.parts[i].space === 'props' ? M : new THREE.Matrix4().makeTranslation(...p).multiply(new THREE.Matrix4().makeTranslation(...this.parts[i].c)).multiply(rot(r)).multiply(new THREE.Matrix4().makeScale(z, z, z)).multiply(new THREE.Matrix4().makeTranslation(...this.parts[i].c.map(v => -v))); this.pose.set(i, c); }); }
    for (const [q, c, k = 1] of o.t || []) flag(q, i => { this.parts[i].ovr = [...c, k]; });
    let grow = () => {}; if (o.b) { const [q, p, n, sh = [0, 0, 0], tr = [0, 0, 0]] = o.b, N = new THREE.Vector3(...n).normalize(); U.uBr.value.set(N.x, N.y, N.z, N.dot(new THREE.Vector3(...p))); flag(q, i => { this.brk[i] = 1; }); grow = k => U.uBm.value.makeTranslation(p[0] + sh[0] * k / 1000, p[1] + sh[1] * k / 1000, p[2] + sh[2] * k / 1000).multiply(rot(tr.map(v => v * k))).multiply(new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2])); }
    for (const i of seen) this.write(i); this.markAll(); const set = k => { U.uWs.value = k; grow(k); }; if (fast || this.reduced) set(1); else { set(0); const t0 = performance.now() + 450; this.fx.set('hurt', () => { const k = clamp((performance.now() - t0) / 900, 0, 1); set(ease(k)); if (k >= 1) this.fx.delete('hurt'); }); } this.wake();
  }
  tint(ids, rgb) { for (const i of ids) { this.parts[i].ovr = rgb; this.write(i); } this.wake(); }
  markAll() { this.anim = true; for (const k in this.packs) this.packs[k].dirty = true; }
  slice(axis, at, flip) {                        // axis 'x'|'y'|'z' or null
    if (!axis) { this.u.uClipOn.value = 0; this.u.uClip.value.set(0, 0, 0, -1); } else { const s = flip ? -1 : 1, n = [axis === 'x' ? s : 0, axis === 'y' ? s : 0, axis === 'z' ? s : 0]; this.u.uClip.value.set(...n, -at * s); this.u.uClipOn.value = 1; } this.clip = axis ? { axis, at, flip } : null; this.wake(); this.relayout = true;
  }
  reindex(pk) {                                  // copy only what is visible, at the detail the phone can afford
    const m = pk.meta, end = pk.base + pk.n; pk.dirty = false; let ns = 0, ng = 0; const lod = this.lod;
    for (let i = pk.base; i < end; i++) { const p = this.parts[i], full = !lod || this.hiT[i] > 0 || this.brk[i] > 0 || this.wnd[i] > 0, c = full ? p.n0 : p.n1; if (this.op[i] > 0 || this.opT[i] > 0) ns += c; if (this.gh[i] > 0 || this.ghT[i] > 0) ng += p.n1; }
    const put = (mesh, n, test, ghost) => {
      mesh.visible = n > 0; if (!n) return; let ix = mesh.geometry.index; if (ix.array.length < n) { mesh.geometry.setIndex(ix = new THREE.BufferAttribute(new Uint32Array(Math.ceil(n * 1.15)), 1)); ix.setUsage(THREE.DynamicDrawUsage); }
      const a = ix.array; let o = 0; for (let i = pk.base; i < end; i++) if (test(i)) { const p = this.parts[i], full = !ghost && (!lod || this.hiT[i] > 0 || this.brk[i] > 0 || this.wnd[i] > 0), s = full ? p.i0 : p.i1, c = full ? p.n0 : p.n1; a.set((full ? pk.I0 : pk.I1).subarray(s, s + c), o); o += c; }
      ix.clearUpdateRanges(); ix.addUpdateRange(0, o); ix.needsUpdate = true; mesh.geometry.setDrawRange(0, o);
    };
    put(pk.solid, ns, i => this.op[i] > 0 || this.opT[i] > 0); put(pk.ghost, ng, i => this.gh[i] > 0 || this.ghT[i] > 0, true);
  }

  // ---------- camera ----------
  resize() {                                     // changing the size wipes the canvas, so draw again at once or the screen flickers
    const r = this.canvas.parentElement.getBoundingClientRect(), w = Math.max(1, r.width), h = Math.max(1, r.height); if (this.drawn && w === this.w && h === this.h) return; this.w = w; this.h = h; this.setDpr(this.dpr); if (this.drawn && !this.paused) this.draw(); this.lines.setAttribute('viewBox', `0 0 ${this.w} ${this.h}`); this.relayout = true; this.wake(); this.emit('resize');
  }
  setInset(o) { const a = this.insetT || this.inset; if (['l', 'r', 't', 'b'].every(k => Math.abs(a[k] - o[k]) < 2)) return; this.insetT = { ...o }; const g = this.last_ids; if (!this.shown) { this.inset = { ...o }; this.shown = true; } if (g && !this.touched) this.frame(g.ids, { ...g.o, dur: 500 }); this.wake(); }
  setDpr(d) { this.dpr = d; this.renderer.setPixelRatio(d); this.renderer.setSize(this.w, this.h, false); }
  frame(ids, o = {}) {                           // point the camera at parts, inside the free area of the screen
    if (typeof ids === 'string' || (ids && typeof ids[0] === 'string')) ids = this.find(ids); if (!ids?.length) return; this.last_ids = { ids, o: { ...o, fast: false } }; this.touched = false; const b = o.box || this.box(ids), az = (o.az ?? this.goal.az) * DEG, el = (o.el ?? this.goal.el) * DEG, I = this.insetT || this.inset, fw = Math.max(60, this.w - I.l - I.r), fh = Math.max(60, this.h - I.t - I.b);
    const f = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)], r = [Math.cos(az), 0, -Math.sin(az)], u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]]; let mx = 0, my = 0, mz = 0;
    for (let k = 0; k < 8; k++) { const q = [(k & 1 ? 1 : -1) * b.h[0], (k & 2 ? 1 : -1) * b.h[1], (k & 4 ? 1 : -1) * b.h[2]], d = v => q[0] * v[0] + q[1] * v[1] + q[2] * v[2]; mx = Math.max(mx, Math.abs(d(r))); my = Math.max(my, Math.abs(d(u))); mz = Math.max(mz, d(f)); }
    const th = Math.tan(this.camera.fov * DEG / 2), pad = o.pad ?? 1.16, d = Math.max(my * pad / (th * fh / this.h), mx * pad / (th * fw / this.h)) + mz * .55, dy = (o.up || 0) * b.h[1];
    this.fly({ x: b.c[0], y: b.c[1] + dy, z: b.c[2], az: o.az ?? this.goal.az, el: o.el ?? this.goal.el, d: Math.max(d / (o.zoom || 1), .012) }, o);
  }
  fly(g, o = {}) { let a = g.az ?? this.goal.az; const c = this.cam.az; if (!o.long) { while (a - c > 180) a -= 360; while (a - c < -180) a += 360; } Object.assign(this.goal, g, { az: a }); this.vel.az = this.vel.el = 0; if (o.fast || this.reduced) Object.assign(this.cam, this.goal); else { this.from = { ...this.cam }; this.flyT = 0; this.flyD = o.dur || 900; } this.wake(); }
  place() {
    const c = this.cam, az = c.az * DEG, el = clamp(c.el, -89, 89) * DEG, cam = this.camera; cam.position.set(c.x + c.d * Math.sin(az) * Math.cos(el), c.y + c.d * Math.sin(el), c.z + c.d * Math.cos(az) * Math.cos(el)); cam.up.set(0, 1, 0); cam.lookAt(c.x, c.y, c.z); cam.aspect = this.w / this.h; cam.near = Math.max(.002, c.d * .04); cam.far = c.d * 3 + 4; cam.updateProjectionMatrix();
    const I = this.inset; this.sh[0] = (I.l - I.r) / this.w; this.sh[1] = (I.b - I.t) / this.h; cam.projectionMatrix.elements[8] -= this.sh[0]; cam.projectionMatrix.elements[9] -= this.sh[1]; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld();
    this.u.uCam.value.copy(cam.position); this.u.uPx.value = c.d * 2 * Math.tan(cam.fov * DEG / 2) / (this.h * this.dpr); this.bgu.uAsp.value = this.w / this.h; this.bgu.uC.value.set(this.sh[0], this.sh[1] + .06);
  }
  bindInput() {
    const c = this.canvas, P = new Map(); let mode = null, moved = 0, t0 = 0, pinch = 0, mid = null, longT = 0; c.style.touchAction = 'none';
    const xy = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    c.addEventListener('pointerdown', e => { c.setPointerCapture?.(e.pointerId); P.set(e.pointerId, xy(e)); this.vel.az = this.vel.el = 0; this.flyT = undefined; Object.assign(this.goal, this.cam); this.spin = 0; if (P.size === 1) { moved = 0; t0 = performance.now(); mode = e.button === 2 || e.shiftKey ? 'pan' : 'turn'; const p = xy(e); if (this.grab && (this.held = this.grab(p[0], p[1], e))) { mode = 'grab'; this.dragging = false; this.wake(); return; } clearTimeout(longT); longT = setTimeout(() => { if (P.size === 1 && moved < 8) { mode = 'held'; this.emit('hold', { x: p[0], y: p[1] }); } }, 480); } else if (mode === 'grab') { /* one hand is full */ } else { mode = 'two'; const [a, b] = [...P.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; moved = 99; } this.dragging = true; this.wake(); });
    c.addEventListener('pointermove', e => {
      if (!P.has(e.pointerId)) { if (e.pointerType === 'mouse') this.emit('hover', xy(e)); return; } const o = P.get(e.pointerId), n = xy(e), dx = n[0] - o[0], dy = n[1] - o[1]; P.set(e.pointerId, n); moved += Math.abs(dx) + Math.abs(dy); if (this.locked) return;
      if (mode === 'grab') this.held?.move?.(n[0], n[1]);
      else if (mode === 'turn' && moved > 5) { this.goal.az -= dx * .42; this.goal.el = clamp(this.goal.el + dy * .32, -80, 85); this.vel.az = -dx * .42; this.vel.el = dy * .32; this.vt = performance.now(); this.user(); }
      else if (mode === 'pan') this.pan(dx, dy);
      else if (mode === 'two' && P.size >= 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (pinch > 0) this.zoom(pinch / Math.max(d, 1)); this.pan(m[0] - mid[0], m[1] - mid[1]); pinch = d; mid = m; }
      this.wake();
    });
    const up = e => { clearTimeout(longT); if (!P.has(e.pointerId)) return; const p = P.get(e.pointerId); P.delete(e.pointerId); if (mode === 'grab') { mode = P.size ? 'none' : null; const g = this.held; this.held = null; g?.end?.(p[0], p[1], e.type === 'pointerup'); return this.wake(); } if (P.size === 0) { this.dragging = false; if (mode === 'turn' && moved < 9 && performance.now() - t0 < 600 && e.type === 'pointerup') this.tap(p[0], p[1]); else if (performance.now() - (this.vt || 0) > 60) this.vel.az = this.vel.el = 0; mode = null; this.relayout = true; } else { mode = 'none'; } this.wake(); };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('contextmenu', e => e.preventDefault());
    c.addEventListener('wheel', e => { e.preventDefault(); if (this.locked) return; this.flyT = undefined; this.zoom(Math.exp(clamp(e.deltaY, -90, 90) * .0022)); this.user(); this.wake(); }, { passive: false });
    c.addEventListener('dblclick', e => { const p = xy(e); this.emit('dbl', { x: p[0], y: p[1] }); });
  }
  user() { this.touched = true; this.emit('user'); }
  zoom(k) { this.goal.d = clamp(this.goal.d * k, .015, 9); this.user(); this.wake(); }
  pan(dx, dy) { const k = this.goal.d * 2 * Math.tan(this.camera.fov * DEG / 2) / this.h, e = this.camera.matrixWorld.elements; for (const [a, i] of [['x', 0], ['y', 1], ['z', 2]]) this.goal[a] += (-dx * e[i] + dy * e[4 + i]) * k; this.user(); }

  // ---------- picking ----------
  idPass(rt, cam) {
    const list = []; for (const k in this.packs) { const p = this.packs[k]; if (p.state === 'ready') { list.push(p); p.gv = p.ghost.visible; if (this.pickGhosts) { p.sv = p.solid.visible; p.solid.visible = false; p.ghost.material = p.mats.pickG; } else p.ghost.visible = false; p.solid.material = p.mats.pick; } } const ev = this.extra.visible; this.extra.visible = false; const r = this.renderer;
    r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.render(this.scene, cam); r.setRenderTarget(null); for (const p of list) { p.ghost.visible = p.gv; p.ghost.material = p.mats.ghost; if (this.pickGhosts) p.solid.visible = p.sv; p.solid.material = p.mats.solid; } this.extra.visible = ev;
  }
  pick(x, y, once) {                             // part under a point, and where on its surface. once: only this very pixel, not the ones around it
    this.flush(); const cam = this.camera.clone(), d = new Uint8Array(4), nx = x / this.w * 2 - 1, ny = 1 - y / this.h * 2; let best = null;
    for (const s of once ? [0] : this.mobile ? [0, 7, 14] : [0, 4]) for (const [ox, oy] of s ? [[s, 0], [-s, 0], [0, s], [0, -s]] : [[0, 0]]) {
      const cx = nx + ox / this.w * 2, cy = ny + oy / this.h * 2, M = new THREE.Matrix4().set(this.w / 2, 0, 0, -cx * this.w / 2, 0, this.h / 2, 0, -cy * this.h / 2, 0, 0, 1, 0, 0, 0, 0, 1); cam.projectionMatrix.copy(M.multiply(this.camera.projectionMatrix)); cam.matrixWorldInverse.copy(this.camera.matrixWorldInverse);
      this.idPass(this.idRT, cam); this.renderer.readRenderTargetPixels(this.idRT, 0, 0, 1, 1, d); const id = d[0] + d[1] * 256 + d[2] * 65536 - 1; if (id >= 0) { best = { part: id, point: this.surface(id, cx, cy) }; break; }
      if (best) break;
    } if (best) return best; return null;
  }
  surface(i, nx, ny, sure) {                     // exact point on part i along the ray through (nx,ny). sure: nothing, rather than the middle of the part, when the ray misses it
    const p = this.parts[i], pk = this.packs[p.pack], A = pk.A, I = pk.I0, m = pk.meta, k = m.size / m.q; this.ray.setFromCamera({ x: nx, y: ny }, this.camera); const R = this.ray.ray.clone(), o = new THREE.Vector3(this.off[i * 3], this.off[i * 3 + 1], this.off[i * 3 + 2]); R.origin.sub(o); const inv = this.pose.get(i)?.clone().invert(); if (inv) R.applyMatrix4(inv);
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), h = new THREE.Vector3(), g = (v, j) => v.set(m.lo[0] + A[j * 4] * k, m.lo[1] + A[j * 4 + 1] * k, m.lo[2] + A[j * 4 + 2] * k), cl = this.u.uClip.value; let bd = 1e9, bp = null;
    for (let t = p.i0; t < p.i0 + p.n0; t += 3) { g(a, I[t]); g(b, I[t + 1]); g(c, I[t + 2]); if (R.intersectTriangle(a, b, c, false, h)) { if (this.clip && h.x * cl.x + h.y * cl.y + h.z * cl.z + cl.w > 0) continue; const d = h.distanceToSquared(R.origin); if (d < bd) { bd = d; bp = h.clone(); } } }
    if (!bp && sure) return null; if (!bp) bp = new THREE.Vector3(...p.c); if (inv) bp.applyMatrix4(this.pose.get(i)); return bp.add(o).toArray();
  }
  tap(x, y) { if (this.noTap) return; const h = this.pick(x, y); this.emit('tap', h ? { ...h, x, y } : { x, y }); }
  unproject(x, y, z) { return new THREE.Vector3(x / this.w * 2 - 1, 1 - y / this.h * 2, z).unproject(this.camera).toArray(); }
  project(v) { const q = new THREE.Vector3(...v).project(this.camera); return [(q.x + 1) / 2 * this.w, (1 - q.y) / 2 * this.h, q.z]; }

  // how much room to leave round a part: small things get context, long things fill the screen
  room(ids) { const p = this.parts[ids[0]], b = this.box(ids).h, big = Math.max(...b); if (p.space !== 'body') { const w = Math.max(...this.box(this.find('space:' + p.space)).h); return Math.min(2.4, Math.max(1.15, w / big)); } const t = Math.min(1, Math.max(0, (big - .04) / .26)); return 3.1 - 1.9 * t * t * (3 - 2 * t); }
  ready(ids) { return this.packsFor(ids).every(k => this.packs[k].state === 'ready'); }
  // how much of these parts can be seen when framed from an angle: a tiny off-screen picture, counted
  seen(ids, o, alone) {                          // alone: as if nothing but the glowing parts were there
    const cam = { ...this.cam }, was = this.last_ids; this.frame(ids, { ...o, fast: true }); this.place(); this.flush(); const W = 110, H = Math.max(8, Math.round(W * this.h / this.w)); this.seenRT ||= new THREE.WebGLRenderTarget(W, H, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); if (this.seenRT.height !== H) this.seenRT.setSize(W, H);
    this.u.uOnly.value = alone ? 1 : 0; this.idPass(this.seenRT, this.camera); this.u.uOnly.value = 0; const d = new Uint8Array(W * H * 4); this.renderer.readRenderTargetPixels(this.seenRT, 0, 0, W, H, d); const S = new Set(ids); let n = 0; for (let k = 0; k < d.length; k += 4) if (S.has(d[k] + d[k + 1] * 256 + d[k + 2] * 65536 - 1)) n++; Object.assign(this.cam, cam); this.last_ids = was; return n;
  }
  share(ids) {                                   // parts that are still fading in or out count as if they had finished
    const moving = []; for (let i = 0; i < this.parts.length; i++) if (this.op[i] !== this.opT[i]) { moving.push([i, this.op[i]]); this.op[i] = this.opT[i]; this.write(i); }
    this.place(); this.flush(); const W = 150, H = Math.max(8, Math.round(W * this.h / this.w)); this.shareRT ||= new THREE.WebGLRenderTarget(W, H, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); if (this.shareRT.height !== H) this.shareRT.setSize(W, H); const S = new Set(ids), d = new Uint8Array(W * H * 4);
    const count = only => { this.u.uOnly.value = only; this.idPass(this.shareRT, this.camera); this.renderer.readRenderTargetPixels(this.shareRT, 0, 0, W, H, d); let n = 0; const who = new Map(); for (let k = 0; k < d.length; k += 4) { const i = d[k] + d[k + 1] * 256 + d[k + 2] * 65536 - 1; if (S.has(i)) { n++; if (only) this.mask.add(k); } else if (!only && i >= 0 && this.mask.has(k)) who.set(i, (who.get(i) || 0) + 1); } return [n, who]; };
    this.mask = new Set(); const hi = ids.map(i => this.hi[i]); for (const i of ids) { this.hi[i] = 1; this.write(i); } this.flush(); const [all] = count(1); this.u.uOnly.value = 0; const [n, over] = count(0); ids.forEach((i, k) => { this.hi[i] = hi[k]; this.write(i); }); for (const [i, v] of moving) { this.op[i] = v; this.write(i); } return { all, n, k: all ? Math.min(1, n / all) : 0, over: [...over].sort((a, b) => b[1] - a[1]) };
  }
  // turn about the vertical through c, scale by s, and put it down at (x, y, z)
  mat4(x, y, z, a, s, c) { return new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(a)).multiply(new THREE.Matrix4().makeScale(s, s, s)).multiply(new THREE.Matrix4().makeTranslation(-c[0], -c[1], -c[2])); }

  // ---------- labels, atlas style ----------
  // list: [{ids, text, sub, key, cls, point}]
  setLabels(list) {
    this.labels.forEach(l => { l.el.remove(); l.ln.remove(); l.dot.remove(); }); this.labels = (list || []).map((d, i) => {
      const el = document.createElement(d.tap ? 'button' : 'div'); el.className = (d.pin ? 'pinb ' : 'lab ') + (d.cls || ''); el.textContent = d.text; if (d.pin) el.style.background = d.pin; if (d.col) el.style.setProperty('--c', d.col); if (d.sub) { const s = document.createElement('small'); s.textContent = d.sub; el.append(s); } if (d.tap) el.onclick = () => d.tap(d);
      const ns = 'http://www.w3.org/2000/svg', ln = document.createElementNS(ns, 'polyline'), dot = document.createElementNS(ns, 'circle'); dot.setAttribute('r', 2.6); if (d.col || d.pin) { ln.style.stroke = d.col || d.pin; dot.style.fill = d.col || d.pin; } if (d.cls) { ln.setAttribute('class', d.cls); dot.setAttribute('class', d.cls); } this.lines.append(ln, dot); el.style.opacity = 0; this.overlay.append(el);
      return { ...d, set: new Set(d.ids || []), el, ln, dot, p3: d.point || null, seen: !!d.point };
    }); this.relayout = true; this.wake();
  }
  anchors() {                                    // find a spot on each labelled part that can really be seen
    if (!this.labels.length) return; const W = 150, H = Math.max(8, Math.round(W * this.h / this.w)); if (this.lowRT.width !== W || this.lowRT.height !== H) this.lowRT.setSize(W, H); this.idPass(this.lowRT, this.camera); const d = new Uint8Array(W * H * 4); this.renderer.readRenderTargetPixels(this.lowRT, 0, 0, W, H, d);
    const pix = new Map(); for (let k = 0; k < W * H; k++) { const id = d[k * 4] + d[k * 4 + 1] * 256 + d[k * 4 + 2] * 65536 - 1; if (id >= 0) for (const l of this.labels) if (l.set.has(id)) { if (!pix.has(l)) pix.set(l, []); pix.get(l).push(k); } }
    for (const l of this.labels) { if (l.point) continue; const P = pix.get(l); if (!P) { l.seen = !!l.ids?.length && l.ids.every(i => this.isGlass(i)); if (!l.p3 && l.ids?.length) l.p3 = this.box(l.ids).c; continue; } let sx = 0, sy = 0; for (const k of P) { sx += k % W; sy += (k / W) | 0; } sx /= P.length; sy /= P.length; let b = P[0], bd = 1e9; for (const k of P) { const q = (k % W - sx) ** 2 + (((k / W) | 0) - sy) ** 2; if (q < bd) { bd = q; b = k; } }
      const x = b % W, y = (b / W) | 0, id = d[b * 4] + d[b * 4 + 1] * 256 + d[b * 4 + 2] * 65536 - 1; l.p3 = this.surface(id, (x + .5) / W * 2 - 1, (y + .5) / H * 2 - 1); l.seen = true; const M = l.pin && this.pose.get(id); l.on = l.pin ? id : null; l.r3 = M ? new THREE.Vector3(...l.p3).applyMatrix4(M.clone().invert()).toArray() : l.p3; }
  }
  drawPins() {                                   // letters that sit on the parts themselves, pushed apart where they would overlap
    const P = this.labels.filter(l => l.pin && l.p3); if (!P.length) return; for (const l of P) { const M = l.on != null && this.pose.get(l.on); if (l.on != null) l.p3 = M ? new THREE.Vector3(...l.r3).applyMatrix4(M).toArray() : l.r3; const p = this.project(l.p3);      // a letter rides along when its part moves
      l.sx = l.px = p[0]; l.sy = l.py = p[1]; }
    for (let k = 0; k < 6; k++) for (let a = 0; a < P.length; a++) for (let b = a + 1; b < P.length; b++) { const p = P[a], q = P[b]; let dx = q.px - p.px, dy = q.py - p.py; const d = Math.hypot(dx, dy); if (d >= 36) continue; if (d < .5) { dx = 1; dy = .3; } const m = (36 - d) / 2 / Math.max(1, Math.hypot(dx, dy)); p.px -= dx * m; p.py -= dy * m; q.px += dx * m; q.py += dy * m; }
    const I = this.inset; for (const l of P) { const x = Math.max(I.l + 20, Math.min(this.w - I.r - 20, l.px)), y = Math.max(I.t + 20, Math.min(this.h - I.b - 20, l.py)), far = Math.hypot(x - l.sx, y - l.sy) > 9; l.el.style.transform = `translate(${(x - 15).toFixed(1)}px,${(y - 15).toFixed(1)}px)`; l.el.style.opacity = l.seen ? 1 : .6; l.ln.setAttribute('points', `${x.toFixed(1)},${y.toFixed(1)} ${l.sx.toFixed(1)},${l.sy.toFixed(1)}`); l.ln.style.opacity = far ? 1 : 0; l.dot.setAttribute('cx', l.sx); l.dot.setAttribute('cy', l.sy); l.dot.style.opacity = far ? 1 : 0; }
  }
  drawLabels() {
    this.drawPins();
    const I = this.inset, L = I.l + 8, R = this.w - I.r - 8, T = I.t + 6, B = this.h - I.b - 8, cx = (L + R) / 2, side = { l: [], r: [] };
    for (const l of this.labels) { if (!l.p3 || l.pin) continue; const p = this.project(l.p3); l.sx = p[0]; l.sy = p[1]; if (l.near) { const out = p[0] < I.l || p[0] > this.w - I.r || p[1] < I.t || p[1] > this.h - I.b; l.el.style.visibility = l.ln.style.visibility = l.dot.style.visibility = out ? 'hidden' : ''; if (out) { l.lock = undefined; continue; } } l.w ||= l.el.offsetWidth; l.hh ||= l.el.offsetHeight || 22; if (l.lock === undefined || this.relaid) l.lock = p[0] < cx ? 'l' : 'r'; side[l.lock].push(l); }
    if (this.relaid) { const d = side.l.length - side.r.length; if (Math.abs(d) > 1) { const [a, b, s] = d > 0 ? [side.l, side.r, 'r'] : [side.r, side.l, 'l']; a.sort((p, q) => Math.abs(p.sx - cx) - Math.abs(q.sx - cx)); for (let k = 0; k < Math.floor(Math.abs(d) / 2); k++) { const m = a.shift(); m.lock = s; b.push(m); } } }
    for (const s of ['l', 'r']) {
      const A = side[s].sort((a, b) => a.sy - b.sy); let y = T; for (const l of A) { l.y = Math.max(y, l.sy - l.hh / 2); y = l.y + l.hh + 5; } const over = y - 5 - B; if (over > 0) { let lim = B; for (let k = A.length - 1; k >= 0; k--) { A[k].y = Math.min(A[k].y, lim - A[k].hh); lim = A[k].y - 5; } }
      for (const l of A) { const x = s === 'l' ? L : R - l.w, e = s === 'l' ? x + l.w + 3 : x - 3, m = l.y + l.hh / 2, k = s === 'l' ? Math.min(e + 12, l.sx) : Math.max(e - 12, l.sx); l.el.style.transform = `translate(${x.toFixed(1)}px,${l.y.toFixed(1)}px)`; l.el.style.opacity = l.seen ? 1 : .5; l.ln.setAttribute('points', `${e.toFixed(1)},${m.toFixed(1)} ${k.toFixed(1)},${m.toFixed(1)} ${l.sx.toFixed(1)},${l.sy.toFixed(1)}`); l.ln.style.opacity = l.seen ? .9 : .3; l.dot.setAttribute('cx', l.sx); l.dot.setAttribute('cy', l.sy); l.dot.style.opacity = l.seen ? 1 : 0; }
    } this.relaid = false;
  }

  // ---------- loop ----------
  wake(n = 3) { this.need = Math.max(this.need, n); }
  flush() {
    let n = 0; for (const k in this.packs) { const p = this.packs[k]; if (p.state !== 'ready') continue; for (let i = p.base; i < p.base + p.n; i++) if (this.opT[i] > 0) n += this.parts[i].n0 / 3; } const lod = n > this.budget; if (lod !== !!this.lod) { this.lod = lod; for (const k in this.packs) this.packs[k].dirty = true; } this.tris = n;
    for (const k in this.packs) { const p = this.packs[k]; if (p.dirty && p.state === 'ready') this.reindex(p); } if (this.texDirty) { this.pt.needsUpdate = true; this.texDirty = false; }
  }
  tick(dt, now) {
    let busy = false; const g = this.goal, c = this.cam;
    if (this.insetT) { let m = 0; const f = 1 - Math.pow(.78, dt / 16); for (const k in this.insetT) { const d = this.insetT[k] - this.inset[k]; this.inset[k] += d * f; m = Math.max(m, Math.abs(d)); } if (m < .6) { this.inset = this.insetT; this.insetT = null; this.relayout = true; } busy = true; }
    if (this.spin && !this.dragging) { g.az += this.spin * dt * .001; busy = true; }
    if (this.flyT !== undefined) { this.flyT += dt / this.flyD; const t = ease(clamp(this.flyT, 0, 1)); for (const k in c) c[k] = k === 'd' ? Math.exp(Math.log(this.from.d) * (1 - t) + Math.log(g.d) * t) : this.from[k] + (g[k] - this.from[k]) * t; if (this.flyT >= 1) { this.flyT = undefined; this.relayout = true; } busy = true; }
    else {
      if (!this.dragging && (Math.abs(this.vel.az) > .02 || Math.abs(this.vel.el) > .02)) { const f = Math.pow(.9, dt / 16); this.vel.az *= f; this.vel.el *= f; g.az += this.vel.az * dt / 16; g.el = clamp(g.el + this.vel.el * dt / 16, -80, 85); busy = true; if (Math.abs(this.vel.az) <= .02 && Math.abs(this.vel.el) <= .02) this.relayout = true; }
      const k = 1 - Math.pow(.62, dt / 16); let m = 0; for (const a in c) { const d = g[a] - c[a]; c[a] += d * k; m = Math.max(m, Math.abs(d) / (a === 'az' || a === 'el' ? 30 : a === 'd' ? c.d : c.d * .5)); } if (m > .0004) { busy = true; this.wasMoving = true; } else { Object.assign(c, g); if (this.wasMoving) { this.wasMoving = false; this.relayout = true; } }
    }
    if (this.anim) {
      let live = false, drop = false; const s = dt / 420, e = 1 - Math.pow(.8, dt / 16), N = this.parts.length;
      for (let i = 0; i < N; i++) {
        let ch = false; const st = (A, T, v) => { const d = T[i] - A[i]; if (d < 0) v *= this.out || 1; if (d) { A[i] = Math.abs(d) <= v ? T[i] : A[i] + Math.sign(d) * v; ch = true; if (A[i] === 0) drop = true; } }; st(this.op, this.opT, s); st(this.gh, this.ghT, s * 1.4); st(this.hi, this.hiT, s * 2);
        for (let a = i * 3; a < i * 3 + 3; a++) { const d = this.offT[a] - this.off[a]; if (d) { this.off[a] = Math.abs(d) < 1e-5 ? this.offT[a] : this.off[a] + d * e; ch = true; } } if (ch) { live = true; this.write(i); }
      }
      if (drop) for (const k in this.packs) this.packs[k].dirty = true; if (!live) { this.anim = false; this.relayout = true; } busy = true;
    }
    const D = this.u.uDim, dd = this.dimT - D.value; if (dd) { D.value = Math.abs(dd) < .02 ? this.dimT : D.value + dd * .16; busy = true; }
    if (this.fx.size) { this.fx.forEach(f => f((now - this.t0) / 1000, dt / 1000, this)); busy = true; }
    return busy;
  }
  loop(now) {
    if (this.dead) return; requestAnimationFrame(this.loop); if (this.paused || document.hidden) { this.last = now; return; } const dt = Math.min(60, now - this.last); this.last = now; const busy = this.tick(dt, now); if (busy) this.wake(); if (this.need <= 0) return; this.need--;
    if (busy && this.crisp) { this.crisp = false; this.setDpr(this.dpr); }                  // sharpness changes before the frame is drawn, never after
    if (busy && dt > 0) { this.slow = this.slow * .9 + dt * .1; if (this.slow > 34 && this.dpr > .9 && now - (this.dprT || 0) > 700) { this.dprT = now; this.setDpr(Math.max(.9, this.dpr * .82)); } }
    this.draw(now); this.drawn = true; this.emit('frame', dt);
    if (!busy && this.dpr < this.dprMax && this.need === 0 && !this.fx.size) { const d = this.dpr; this.setDpr(this.dprMax); this.place(); this.draw(now); this.dpr = d; this.crisp = true; }
  }
  draw(now = performance.now()) {
    this.place(); this.flush(); this.skinId ??= this.find('Skin')[0] ?? -1; this.u.uSkin.value = this.skinId >= 0 && this.op[this.skinId] > .998 && !this.clip ? 1 : 0; this.u.uTime.value = (now - this.t0) / 1000; const r = this.renderer; if (this.relayout && !this.anim && this.flyT === undefined && !this.dragging) { this.relayout = false; if (this.labels.length) { this.anchors(); this.relaid = true; } this.emit('settle'); }
    r.clear(); r.render(this.bg, this.camera); r.clearDepth(); r.render(this.scene, this.camera); if (this.labels.length) this.drawLabels();
  }
}
