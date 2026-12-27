// Start-up, navigation, and the services every screen shares.
import { h, ib, icon, clear, sfx, setSound, toast, modal, sheetHead, plural, wide as sideways } from './ui.js';
import { D, boot, SYS, loadInfo } from './data.js';
import { S, save, onStore, connect, streak, due } from './store.js';
import { MeshoptDecoder } from 'meshopt';

const $ = i => document.getElementById(i), root = $('view'), bootbar = document.querySelector('#boot i');
const A = globalThis.bodybase = { S, D, E: { sp: 'body', p: 0, off: [], iso: null, hid: [], sel: null, xr: 0, ex: 0, cl: null }, first: true, live: null };
const TABS = [['home', 'Body', 'body'], ['learn', 'Learn', 'book'], ['play', 'Play', 'game'], ['class', 'Class', 'people'], ['me', 'Me', 'me']];
let end = null, view = '', token = 0;

// ---------- navigation ----------
A.go = (r, force) => { const now = location.hash.slice(1) || 'home'; if (now === r) { if (force || view !== r) show(r); return; } location.hash = r === 'home' ? '' : r; if (r === 'home' && !location.hash) show('home'); };
addEventListener('hashchange', () => { const r = location.hash.slice(1) || 'home'; if (r !== view) show(r); });
const STAGE = /^(home|lesson-|match|room|map)/, FULL = /^(lesson-|match|room|map)/;
async function show(r) {
  const k = ++token; view = r; end?.(); end = null; clear(root); $('app').classList.toggle('full', FULL.test(r)); root.className = ''; const on = STAGE.test(r); A.stage.paused = !on; $('stage').classList.toggle('off', !on); A.motion.stop(); A.stage.setLabels([]); if (on) A.stage.wake(8); A.stage.noTap = false;
  const tab = r.startsWith('lesson') || r.startsWith('course') ? 'learn' : /^(match|game-|board)/.test(r) ? 'play' : r.startsWith('join') || r === 'room' ? 'class' : r === 'map' ? 'me' : r; [...$('tabs').querySelectorAll('button')].forEach(b => b.dataset.k === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  let m, e; try {
    if (r === 'home') { m = await import('./explore.js'); if (k === token) e = m.explore(A, root); }
    else if (r === 'learn') { m = await import('./learn.js'); if (k === token) e = m.learn(A, root); }
    else if (r.startsWith('course-')) { m = await import('./learn.js'); if (k === token) e = m.coursePage(A, root, r.slice(7)); }
    else if (/^lesson-(.+)-(\d+)$/.test(r)) { const [, c, n] = /^lesson-(.+)-(\d+)$/.exec(r); m = await import('./learn.js'); if (k === token) e = await m.lesson(A, root, c, +n, null); }
    else if (r === 'play') { m = await import('./play.js'); if (k === token) e = m.play(A, root); } else if (r.startsWith('game-')) { m = await import('./play.js'); if (k === token) e = m.gamePage(A, root, r.slice(5)); } else if (r === 'board') { m = await import('./board.js'); if (k === token) e = m.boardPage(A, root); } else if (r === 'match') { m = await import('./play.js'); if (k === token) e = m.match(A, root); }
    else if (r === 'class' || r === 'room' || r.startsWith('join-')) { m = await import('./live.js'); if (k === token) e = m.live(A, root, r); }
    else if (r === 'me') { m = await import('./me.js'); if (k === token) e = m.me(A, root); } else if (r === 'map') { m = await import('./me.js'); if (k === token) e = m.map(A, root); } else return A.go('home');
  } catch (x) { console.error(x); if (k === token) clear(root, h('div.page', h('div.in.col', h('h1', 'That screen did not open'), h('p.lead', 'It may be your connection. Your progress is safe.'), h('div', h('button.btn.red', { onclick: () => { if (m && A.stumbled !== r) { A.stumbled = r; show(r); } else location.reload(); } }, 'Try again'))))); return; }   // an iPhone remembers a script that failed to arrive, so then only a fresh start helps
  if (k !== token) { typeof e === 'function' && e(); return; } end = typeof e === 'function' ? e : null; A.layout(); A.first = false;
}
A.refresh = () => show(view); A.view = () => view;

// ---------- the free part of the stage, measured from whatever is covering it ----------
A.layout = () => requestAnimationFrame(() => { if (!A.stage) return; const shelf = root.querySelector('.shelf'); if (shelf) shelf.style.setProperty('--shelf', (root.querySelector('.game')?.offsetHeight || 150) + 10 + 'px'); const s = $('stage').getBoundingClientRect(), I = { l: 0, r: 0, t: 0, b: 0 }, wide = sideways(); const rail = $('tabs').getBoundingClientRect(); if (wide) I.l = rail.right; for (const c of root.querySelectorAll('.sheet,.top,.peel,.cover,.strip,.tools,.shelf')) { if (c.classList.contains('hide')) continue; const q = c.getBoundingClientRect(); if (!q.width) continue; if (c.classList.contains('up') && !wide) I.t = Math.max(I.t, q.bottom - s.top); else if (c.classList.contains('top') || (c.classList.contains('strip') && !wide)) I.t = Math.max(I.t, q.bottom - s.top); else if (c.classList.contains('strip')) continue; else if (c.classList.contains('tools')) I.l = Math.max(I.l, q.right - s.left + 2); else if (c.classList.contains('peel')) I.r = Math.max(I.r, !wide ? 42 : innerHeight > 500 ? 0 : s.right - q.left); else if (q.width < s.width * .7 && q.left > s.width * .4) I.r = Math.max(I.r, s.right - q.left); else if (wide && q.right - s.left < s.width * .6 && q.height > s.height * .6) I.l = Math.max(I.l, q.right - s.left); else I.b = Math.max(I.b, s.bottom - q.top); } A.stage.setInset(I); });
new ResizeObserver(() => A.layout()).observe(root);

// ---------- shared bits ----------
A.streakChip = () => h('button.chip.streak', { 'aria-label': `${streak()} day streak, ${S.xp} points`, onclick: () => A.go('me') }, icon('flame'), String(streak()), icon('bolt'), String(S.xp));
A.continueCard = E => { const c = h('div.row'); import('./learn.js').then(m => { const nx = m.nextLesson(), begun = Object.keys(S.done).length, d = due().length; clear(c, h('div.grow', h('p.sub', !S.set.peeled ? 'Drag the slider to peel the body' : begun ? nx?.c.t || 'Every lesson done' : 'Start here'), h('h3', nx ? nx.l.t : 'You finished every course')), d > 4 && begun ? h('button.btn.sm', { onclick: () => A.play({ mode: 'review' }) }, `Review ${d}`) : null, nx && h('button.btn.red.sm', { onclick: () => A.go(`lesson-${nx.c.id}-${nx.i + 1}`) }, icon('play'), begun ? 'Continue' : 'Start')); A.layout(); }).catch(() => {}); return c; };
A.play = cfg => { A.cfg = cfg; A.go('match', true); };
A.choosePeek = k => { const st = A.stage, ids = st.find(k); if (!ids.length) return; const p = st.parts[ids[0]]; if (p.space !== st.space) return toast(k.replace(/^.*\|/, '')); st.show(ids); st.highlight(ids, true); st.setLabels([{ ids, text: k.replace(/^.*\|/, '').replace(/:[LR]$/, ''), cls: 'on' }]); st.frame(ids, { pad: 2.4 }); sfx('tap'); };
A.addToSet = name => modal(close => { const L = S.sets, nm = h('input', { type: 'text', id: 'setname', maxlength: 40, placeholder: 'New set, such as Friday test' }); const put = s => { if (!s.m.includes(name)) s.m.push(name); save(); sfx('good'); toast(`${name} is in "${s.t}"`, 'good'); close(); }; return h('div.body', sheetHead('Add to a set', close, 'Sets are your own question decks. Play them alone or with a class.'), L.map(s => h('button.hit', { onclick: () => put(s) }, h('b', s.t), h('span', plural(s.m.length, 'structure')))), nm, h('button.btn.red', { onclick: () => { const t = nm.value.trim(); if (!t) return nm.focus(); const s = { id: 's' + Date.now().toString(36), t, m: [] }; L.push(s); put(s); } }, 'Make a new set')); });

// ---------- voice: a Claude voice where the app offers it, the phone's own voice otherwise ----------
let tts = null, talking = false; const synth = globalThis.speechSynthesis;
A.sayBtn = text => { if (!text.trim() || (!tts && !synth)) return null; const b = ib(talking ? 'mute' : 'sound', 'Read aloud', () => { if (talking) return A.hush(); say(text, b); }, 'flat'); return b; };
A.hush = () => { talking = false; try { tts ? tts.stop().catch(() => {}) : synth?.cancel(); } catch { /* nothing playing */ } };
async function say(text, b) { talking = true; const done = () => { talking = false; if (b.isConnected) b.replaceChildren(icon('sound')); }; b.replaceChildren(icon('mute')); if (tts) { try { await tts.speak(text.slice(0, 1900), { language: 'en-GB' }); } catch (e) { if (e?.code === 'not_granted') { tts = null; b.remove(); } else if (e?.code !== 'stopped') toast('The voice is busy. Try again in a moment.'); } return done(); } const u = new SpeechSynthesisUtterance(text); u.lang = 'en-GB'; u.rate = .96; u.onend = u.onerror = done; synth.cancel(); synth.speak(u); }
A.ask = async (name, ctx) => { let m; try { m = await import('./tutor.js'); } catch { return toast('The tutor did not load. Check your connection, then open Bodybase again.', 'bad', 4500); } m.openTutor(A, name, ctx); };

// ---------- start ----------
async function start(state) {
  const tabs = $('tabs'); clear(tabs, h('div', { id: 'brand' }, icon('body')), TABS.map(([k, t, i]) => h('button', { 'data-k': k, onclick: () => { sfx('tap'); if (k === 'class' && A.live) return A.go('room'); A.go(k); } }, icon(i), t))); setSound(S.set.sound !== false); onStore(() => setSound(S.set.sound !== false));
  if (bootbar) bootbar.style.width = '12%'; let data; try { data = await Promise.all([import('./stage.js'), import('./fx.js'), boot()]); } catch (e) { console.error(e); return fail(); } if (bootbar) bootbar.style.width = '45%';
  try { A.stage = new data[0].Stage({ canvas: $('canvas'), overlay: $('overlay'), manifest: D.atlas, decoder: MeshoptDecoder }); } catch (e) { console.error(e); return fail('This device cannot draw 3D in the browser. Try another browser, or turn on hardware acceleration.'); }
  A.stage.sets = Object.fromEntries(Object.entries(D.sets).map(([k, s]) => [k, s.m])); A.motion = new data[1].Motion(A.stage, D.paths); if (S.set.still) A.stage.reduced = true; if (S.set.tone != null) A.stage.tone(S.set.tone);
  const busy = $('busy'); A.stage.on('progress', () => { const L = Object.values(A.stage.packs).filter(p => p.state === 'loading'); if (!L.length) return; const t = L.reduce((a, p) => a + p.meta.bytes, 0), g = L.reduce((a, p) => a + p.meta.bytes * p.got, 0); busy.classList.add('on'); busy.firstChild.style.width = g / t * 100 + '%'; if (bootbar) bootbar.style.width = 45 + g / t * 55 + '%'; }); A.stage.on('pack', () => { if (!Object.values(A.stage.packs).some(p => p.state === 'loading')) busy.classList.remove('on'); }); let warned = 0; A.stage.on('packerror', x => { busy.classList.remove('on'); if (Date.now() - warned > 6e3) { warned = Date.now(); toast(x.e?.message === 'version' ? 'Bodybase has a new version. Reload the page to get it.' : x.again ? 'The connection broke off. Loading the 3D model again.' : 'A 3D model did not download. Check your connection, then try again.', 'bad', 4500); } });
  if (state?.E) Object.assign(A.E, state.E); if (state?.resume) A.resume = state.resume; if (state?.cfg) A.cfg = state.cfg; let r = state?.view || location.hash.slice(1) || 'home'; if (r === 'room') r = state?.room ? 'join-' + state.room : 'class'; if (r === 'match' && !A.cfg) r = 'play'; const first = r === 'home' ? ['skin', 'eyes', 'bones'] : ['bones']; const wait = r === 'home' ? Promise.all(first.map(p => A.stage.load(p))).catch(() => {}) : Promise.resolve();
  await Promise.race([wait, new Promise(f => setTimeout(f, 25000)), new Promise(f => { const off = A.stage.on('packerror', () => { off(); f(); }); })]); if (r !== location.hash.slice(1) && r !== 'home' && !location.hash) location.hash = r; const drawn = new Promise(f => { const off = A.stage.on('frame', () => { off(); f(); }); setTimeout(f, 6000); }); await show(r); if (STAGE.test(r)) await drawn; $('boot').style.opacity = 0; setTimeout(() => $('boot').remove(), 520);
  connect().then(c => { if (c) import('./live.js').then(m => m.lobby(A)).catch(() => {}); if (view === 'learn' || view === 'me') A.refresh(); else A.redraw?.(); }); globalThis.claude?.use?.('tts').then(t => { tts = t; }).catch(() => {}); setTimeout(() => loadInfo().catch(() => {}), 3500);
}
function fail(why) { clear($('boot'), h('h1', 'Bodybase'), h('p', why || 'The app could not finish loading. Check your connection.'), h('button.btn.red', { onclick: () => location.reload() }, 'Try again'), globalThis.BODYBASE_HOSTED ? h('a.btn.line', { href: 'check.html' }, 'Check this phone') : null); }
const run = s => start(s).catch(e => { console.error(e); if ($('boot')) fail('Something went wrong at the start. Your progress is safe.'); });
const hot = globalThis.claude?.hot; hot?.snapshot?.(() => ({ view, E: { ...A.E, iso: null }, resume: A.resume, cfg: A.cfg, room: A.live?.code || null })); hot?.ready ? hot.ready(run) : run(hot?.data ?? {});
