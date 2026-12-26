// Everything that is words: the model index, structure notes, topic sets and courses.
import { rng } from './ui.js';
export const D = { atlas: null, info: {}, sets: {}, courses: [], cases: [], routes: [], paths: {}, hide: {}, peel: [] };
const V = 'data/'; const get = async f => { const r = await fetch(f); if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); };
export async function boot() { const [atlas, core] = await Promise.all([get('models/atlas.json'), get(V + 'core.json')]); D.atlas = atlas; Object.assign(D, core); return D; }
const C = new Map(); export function course(id) { if (!C.has(id)) C.set(id, get(`${V}course-${id}.json`).catch(e => { C.delete(id); throw e; })); return C.get(id); }
let words; export const loadWords = () => words ||= get(V + 'words.json').catch(() => { words = null; return []; });
let info; export const loadInfo = () => info ||= get(V + 'info.json').then(x => { D.info = x; return x; }).catch(e => { info = null; throw e; });
export const SYS = { skeletal: 'Skeleton', muscular: 'Muscles', connective: 'Ligaments and fascia', arterial: 'Arteries', venous: 'Veins', cardiac: 'Heart', respiratory: 'Airways and lungs', digestive: 'Digestive', urinary: 'Urinary', endocrine: 'Glands', lymphatic: 'Lymphatic', nervous: 'Brain and nerves', sensory: 'Eye and ear', reproductive: 'Reproductive', integumentary: 'Skin and hair', micro: 'Under the microscope', medical: 'Medical object', analogy: 'Everyday object' };
export const REGION = (p) => { const [x, y] = [Math.abs(p.c[0]), p.c[1]]; if (y > 1.49) return 'head'; if (y > 1.4 && x < .09) return 'neck'; if (x > .155 && y > .62) return 'arm'; if (y > 1.17) return 'chest'; if (y > .98) return 'abdomen'; if (y > .84 && x < .16) return 'pelvis'; return 'leg'; };
// a note for any structure, even ones without a hand-written entry
export function note(name, sys, space) { const i = (space && space !== 'body' && D.info[space + '|' + name]) || D.info[name]; if (i) return i; const w = { skeletal: 'Part of the skeleton.', muscular: 'A skeletal muscle.', arterial: 'An artery: it carries blood away from the heart.', venous: 'A vein: it returns blood towards the heart.', nervous: 'Part of the nervous system.', connective: 'Connective tissue that ties structures together.', digestive: 'Part of the digestive system.', respiratory: 'Part of the airways.', sensory: 'Part of a sense organ.', cardiac: 'Part of the heart.', urinary: 'Part of the urinary system.', reproductive: 'Part of the reproductive system.', endocrine: 'A gland that releases hormones into the blood.', lymphatic: 'Part of the lymphatic and immune system.', integumentary: 'Part of the body covering.' }; return { d: w[sys] || '', auto: true }; }
export const lessonsWith = name => { const o = []; for (const c of D.courses) c.lessons.forEach((l, i) => { if (l.k?.includes(name)) o.push({ c, i, l }); }); return o; };

// ---------- question maker: same seed, same questions, on every phone in the room ----------
export const topics = () => Object.entries(D.sets).filter(([, s]) => s.t).map(([k, s]) => ({ k, ...s }));
const uniq = a => [...new Set(a)]; let SO; const sysOf = n => { SO ||= new Map(D.atlas.structs.map(([k, s]) => [k.toLowerCase(), s])); return SO.get(n.replace(/^.*\|/, '').replace(/:[LR]$/, '').split(/[/+]/)[0].toLowerCase()); };
export function members(k) { if (Array.isArray(k)) return k; const s = D.sets[k]; return s ? s.m : []; }
export function makeQuestions({ seed, topic, kinds = ['find', 'name'], n = 10, custom, only }) {
  const r = rng(seed), pool = uniq(only || custom || members(topic)), T = D.sets[topic] || {}, view = custom || only ? null : T.v, out = []; let bag = []; const next = () => { if (!bag.length) bag = r.shuffle(pool); return bag.pop(); };
  const odd = (T.odd || []).length ? T.odd : Object.keys(D.sets).filter(k => D.sets[k].g), cs = r.shuffle(D.cases.map((c, i) => i).filter(i => !topic || topic === 'mixed' || !T.cases || T.cases.includes(i)));
  const buried = new Set((D.hide[custom || only ? '*' : topic] || []).flatMap(x => [x, x.replace(/^.*\|/, '')]));   // cannot be tapped from any side, so ask for the name instead
  let deal = [], last; const kind = () => { if (!deal.length) { deal = r.shuffle(kinds); if (deal[deal.length - 1] === last) deal.reverse(); } return last = deal.pop(); };   // every kind of question comes round before one repeats
  for (let i = 0; i < n; i++) {
    let k = kind(); if (k === 'case' && !cs.length) k = 'name'; if (k === 'odd' && !odd.length) k = 'name';
    if (k === 'case') { const c = cs.pop(); out.push({ k, id: c, ...D.cases[c], dur: 40 }); continue; }
    if (k === 'odd') { const g = D.sets[r.pick(odd)], good = r.shuffle(g.m).slice(0, 3), bad = r.pick(g.x?.length ? g.x : D.sets[r.pick(odd.filter(o => D.sets[o] !== g))]?.m || pool), o = r.shuffle([...good, bad]); if (good.length < 3 || good.includes(bad)) { i--; deal.push('odd'); if (out.tries = (out.tries || 0) + 1, out.tries > 40) break; continue; } out.push({ k, g: g.n, o, a: o.indexOf(bad), t: bad, dur: 22 }); continue; }
    const t = next(); if (k === 'find' && !buried.has(t)) { out.push({ k, t, view, dur: 20 }); continue; }
    const sy = sysOf(t), kin = r.shuffle(pool.filter(x => x !== t)), near = [...kin.filter(x => sysOf(x) === sy), ...kin.filter(x => sysOf(x) !== sy)].slice(0, 3); while (near.length < 3) { const x = r.pick(Object.keys(D.info)); if (x !== t && !near.includes(x)) near.push(x); } const o = r.shuffle([t, ...near]); out.push({ k: 'name', t, o, a: o.indexOf(t), view, dur: 16 });
  } return out;
}
