// Drawn illustrations for lesson cards: small labelled pictures and graphs, made from a line of text in the lesson.
import { h } from './ui.js';
const C = { ink: '#10211f', soft: '#4a5a55', red: '#d0392a', blue: '#3b6fb6', teal: '#0f8f7c', gold: '#c48a1c', line: '#cdbfa3', pale: '#e9dfc9', flesh: '#e2a48b', white: '#fffaf0', violet: '#7a5aa8' }, INK = { r: C.red, b: C.blue, g: C.teal, y: C.gold, v: C.violet, k: C.ink };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" text-anchor="${o.a || 'start'}" font-size="${o.s || 14}" font-weight="${o.w || 600}" fill="${o.c || C.ink}">${esc(s)}</text>`;
const L = (d, c = C.ink, w = 3, x = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
const F = (d, c, x = '') => `<path d="${d}" fill="${c}" ${x}/>`, O = (x, y, r, c, e = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${e}/>`, R = (x, y, w, hh, c, r = 6, e = '') => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="${r}" fill="${c}" ${e}/>`;
const arrow = (x1, y1, x2, y2, c = C.ink, w = 3) => { const a = Math.atan2(y2 - y1, x2 - x1), q = 8 + w, p = b => `${(x2 - q * Math.cos(a + b)).toFixed(1)} ${(y2 - q * Math.sin(a + b)).toFixed(1)}`; return L(`M${x1} ${y1}L${(x2 - q * .7 * Math.cos(a)).toFixed(1)} ${(y2 - q * .7 * Math.sin(a)).toFixed(1)}`, c, w) + F(`M${x2} ${y2}L${p(.42)}L${p(-.42)}Z`, c); };
const run = (d, sec, c = C.red, r = 6) => calm() ? '' : `<circle r="${r}" fill="${c}" stroke="${C.white}" stroke-width="2"><animateMotion dur="${sec}s" repeatCount="indefinite" path="${d}"/></circle>`;

// ---------- pictures drawn by hand; each is [height, drawing] on a 340-wide sheet ----------
const PIC = {
  ecg() {
    const one = x => `L${x + 22} 92Q${x + 32} 74 ${x + 42} 92L${x + 56} 92L${x + 61} 100L${x + 68} 26L${x + 75} 112L${x + 81} 92L${x + 98} 92Q${x + 114} 62 ${x + 130} 92`, d = 'M8 92' + one(0) + one(160) + 'L334 92'; let g = ''; for (let x = 10; x < 340; x += 20) g += `M${x} 14V122`; for (let y = 14; y < 124; y += 18) g += `M10 ${y}H330`;
    return [178, L(g, C.pale, 1) + L(d, C.red, 3.4) + run(d, 2.6, C.ink, 5) + T(32, 64, 'P', { a: 'middle', s: 16, w: 800 }) + T(84, 34, 'QRS', { s: 16, w: 800 }) + T(114, 54, 'T', { a: 'middle', s: 16, w: 800 }) + T(8, 144, 'P: the atria squeeze', { c: C.teal }) + T(8, 161, 'QRS: the ventricles squeeze', { c: C.red }) + T(210, 144, 'T: they reset', { c: C.blue })];
  },
  spike() {
    const d = 'M46 118H112L122 102C134 60 138 24 146 22C156 22 160 100 172 128C184 138 200 122 214 118H330';
    return [172, L('M46 12V136', C.line, 2) + L('M46 58H330', C.line, 1.5, 'stroke-dasharray="4 5"') + T(40, 26, '+30', { a: 'end', s: 13 }) + T(40, 62, '0', { a: 'end', s: 13 }) + T(40, 122, '−70', { a: 'end', s: 13 }) + T(8, 156, 'mV', { s: 13, c: C.soft }) + L(d, C.red, 3.6) + run(d, 2.4, C.ink, 5) + T(52, 110, 'at rest', { s: 13, c: C.soft }) + T(120, 72, 'sodium', { a: 'end', s: 13, c: C.gold }) + T(120, 86, 'rushes in', { a: 'end', s: 13, c: C.gold }) + T(172, 48, 'potassium', { s: 13, c: C.blue }) + T(172, 62, 'flows out', { s: 13, c: C.blue }) + T(222, 108, 'ready again', { s: 13, c: C.soft }) + L('M112 146H214', C.ink, 2) + T(163, 162, 'about 2 thousandths of a second', { a: 'middle', s: 13 })];
  },
  pressure() {
    const x = [40, 92, 142, 196, 246, 296], up = 'M40 24L48 62L56 24L64 62L72 24L80 62L88 23L96 62L104 26L112 62L120 30L128 64L136 40L144 68C160 74 170 92 196 104C230 114 270 120 326 123';
    return [178, L('M36 14V128H330', C.line, 2) + T(32, 28, '120', { a: 'end', s: 13 }) + T(32, 66, '80', { a: 'end', s: 13 }) + T(32, 130, '0', { a: 'end', s: 13 }) + R(140, 14, 54, 114, 'rgba(208,57,42,.12)', 4) + L(up, C.red, 3.2) + T(167, 30, 'the taps', { a: 'middle', s: 13, c: C.red }) + ['Arteries', '', 'Arterioles', 'Capillaries', '', 'Veins'].map((t, i) => t ? T([86, 0, 160, 222, 0, 296][i], [146, 0, 162, 146, 0, 146][i], t, { a: 'middle', s: 13 }) : '').join('') + T(200, 56, 'steady, gentle flow', { s: 13, c: C.soft }) + T(200, 71, 'from here on', { s: 13, c: C.soft })];
  },
  spiro() {
    const d = 'M34 92C40 80 46 80 52 92S64 104 70 92S82 80 88 92S100 104 106 92C118 40 128 20 140 20C158 20 164 118 184 126C196 126 200 104 208 92S220 80 226 92S238 104 244 92S256 80 262 92';
    return [180, R(30, 128, 300, 26, 'rgba(59,111,182,.18)', 4) + L('M30 12V156H332', C.line, 2) + L(d, C.teal, 3.4) + run(d, 7, C.red, 5) + arrow(276, 80, 276, 104, C.ink, 2) + arrow(276, 104, 276, 80, C.ink, 2) + T(284, 90, '0.5 L', { s: 13 }) + T(284, 105, 'a breath', { s: 12, c: C.soft }) + T(162, 24, 'as deep as you can:', { s: 13, c: C.teal }) + T(162, 40, 'about 5 litres', { s: 13, c: C.teal }) + T(38, 146, 'about 1 litre always stays behind', { s: 13, c: C.blue }) + T(30, 174, 'time', { s: 12, c: C.soft })];
  },
  cycle() {
    const X = d => 30 + (d - 1) * 10.7, w = (a, c) => L(a.map(([d, y], i) => { if (!i) return `M${X(d)} ${y}`; const [e, z] = a[i - 1], m = (X(d) + X(e)) / 2; return `C${m} ${z} ${m} ${y} ${X(d)} ${y}`; }).join(''), c, 3.2);
    return [200, F(`M${X(1)} 164V146L${X(5)} 160L${X(14)} 138L${X(22)} 126L${X(28)} 130V164Z`, 'rgba(208,57,42,.28)') + R(X(1), 14, X(5) - X(1), 150, 'rgba(208,57,42,.10)', 0) + L(`M${X(14)} 14V164`, C.line, 2, 'stroke-dasharray="4 5"') + w([[1, 112], [7, 104], [12.5, 50], [15, 92], [21, 72], [28, 112]], C.gold) + w([[1, 116], [14, 114], [21, 40], [28, 116]], C.teal) + w([[1, 108], [12, 106], [13.6, 24], [15.4, 108], [28, 110]], C.blue) + T(X(3), 28, 'period', { a: 'middle', s: 12.5, c: C.red }) + T(X(14) + 4, 24, 'egg released', { s: 13 }) + T(X(8), 62, 'oestrogen', { a: 'middle', s: 13, c: C.gold }) + T(X(21), 34, 'progesterone', { a: 'middle', s: 13, c: C.teal }) + T(X(12) - 4, 42, 'LH', { a: 'end', s: 13, c: C.blue }) + T(X(21), 154, 'womb lining', { a: 'middle', s: 13, c: C.red }) + [1, 7, 14, 21, 28].map(d => T(X(d), 182, d, { a: 'middle', s: 13 })).join('') + T(X(28), 197, 'day', { a: 'end', s: 12, c: C.soft })];
  },
  levers() {
    const row = (y, piv, eff, load, up, t, s) => L(`M24 ${y}H176`, C.ink, 5) + F(`M${piv} ${y + 3}l-10 17h20z`, C.gold) + arrow(eff, up ? y - 4 : y - 32, eff, up ? y - 34 : y - 5, C.red, 3.4) + R(load - 11, y - 25, 22, 22, C.blue, 4) + T(194, y - 10, t, { w: 800, s: 15 }) + T(194, y + 7, s, { s: 13, c: C.soft });
    return [212, row(42, 100, 38, 152, 0, 'Nodding', 'pivot in the middle') + row(104, 34, 166, 98, 1, 'On tiptoe', 'load in the middle') + row(166, 34, 74, 160, 1, 'Bending the elbow', 'muscle in the middle') + T(8, 207, 'red: the pull', { s: 13, c: C.red }) + T(98, 207, 'blue: the load', { s: 13, c: C.blue }) + T(198, 207, 'gold: the joint', { s: 13, c: C.gold })];
  },
  sight() {
    const eye = (y, len, foc, t, s) => { const cx = 112, r = 24, rx = r * len, fx = cx - rx + 2 * rx * foc; return `<ellipse cx="${cx}" cy="${y}" rx="${rx}" ry="${r}" fill="${C.white}" stroke="${C.ink}" stroke-width="2.6"/><ellipse cx="${cx - rx + 9}" cy="${y}" rx="5" ry="12" fill="rgba(59,111,182,.35)" stroke="${C.blue}" stroke-width="2"/>` + L(`M14 ${y - 9}H${cx - rx + 9}L${fx} ${y}M14 ${y + 9}H${cx - rx + 9}L${fx} ${y}`, C.red, 2) + (fx < cx + rx - 3 ? L(`M${fx} ${y}L${cx + rx - 3} ${y + 5}M${fx} ${y}L${cx + rx - 3} ${y - 5}`, C.red, 1.4, 'stroke-dasharray="3 3"') : '') + O(fx, y, 4, C.red) + T(176, y - 3, t, { w: 800, s: 15 }) + T(176, y + 14, s, { s: 13, c: C.soft }); };
    return [184, eye(34, 1, .97, 'Clear sight', 'light meets on the retina') + eye(92, 1.28, .70, 'Short sight', 'eye too long: far is a blur') + eye(150, .82, 1.26, 'Long sight', 'eye too short: near is a blur')];
  },
  jump() {
    const a = 'M20 44H320', seg = [0, 1, 2, 3, 4].map(i => R(26 + i * 60, 98, 48, 24, '#efd48b', 11, `stroke="${C.gold}" stroke-width="2"`)).join('');
    return [156, T(20, 24, 'Bare nerve fibre', { w: 800, s: 15 }) + T(320, 24, 'up to 2 metres a second', { a: 'end', s: 13, c: C.soft }) + L(a, C.gold, 7) + run('M20 44H320', 6, C.red, 7) + T(20, 86, 'Wrapped in myelin', { w: 800, s: 15 }) + L('M20 110H320', C.gold, 5) + seg + (calm() ? '' : `<circle r="7" cy="110" fill="${C.red}" stroke="${C.white}" stroke-width="2"><animate attributeName="cx" values="20;80;140;200;260;320" calcMode="discrete" dur="1.1s" repeatCount="indefinite"/></circle>`) + T(320, 146, 'up to 120 metres a second, gap to gap', { a: 'end', s: 13, c: C.soft })];
  },
  swap() {
    return [168, F('M0 14H150C140 60 140 104 150 150H0Z', 'rgba(59,111,182,.13)') + F('M176 14H340V150H176C166 104 166 60 176 14Z', 'rgba(208,57,42,.15)') + L('M150 14C140 60 140 104 150 150', C.flesh, 5) + L('M176 14C166 60 166 104 176 150', C.flesh, 5) + T(16, 34, 'Air sac', { w: 800, s: 16 }) + T(324, 34, 'Blood', { a: 'end', w: 800, s: 16 }) + arrow(62, 72, 262, 72, C.red, 4.5) + T(16, 77, 'oxygen', { s: 14, c: C.red }) + arrow(262, 118, 84, 118, C.blue, 4.5) + T(270, 116, 'carbon', { s: 14, c: C.blue }) + T(270, 131, 'dioxide', { s: 14, c: C.blue }) + T(163, 165, 'wall: a fiftieth of a hair thick', { a: 'middle', s: 13, c: C.soft })];
  },
  cross() {
    const half = (s, c) => `<path d="M170 14C${170 + s * 62} 8 ${170 + s * 74} 70 ${170 + s * 44} 86C${170 + s * 26} 92 170 86 170 78Z" fill="${c}" opacity=".85"/>`, d1 = 'M136 52C140 92 206 96 214 158', d2 = 'M204 52C200 92 134 96 126 158';
    return [200, half(-1, '#e7a99a') + half(1, '#a9c0e2') + L(d1, C.red, 4) + L(d2, C.blue, 4) + run(d1, 2.2, C.red, 6) + run(d2, 2.2, C.blue, 6) + T(94, 40, 'left', { a: 'end', w: 800 }) + T(94, 56, 'brain', { a: 'end', w: 800 }) + T(246, 40, 'right', { w: 800 }) + T(246, 56, 'brain', { w: 800 }) + T(170, 124, 'crossing', { a: 'middle', s: 13, c: C.soft }) + T(222, 172, 'right hand', { w: 800, c: C.red }) + T(118, 172, 'left hand', { a: 'end', w: 800, c: C.blue }) + T(170, 196, 'The wires swap sides at the bottom of the brain', { a: 'middle', s: 13, c: C.soft })];
  },
  filter() {
    return [180, F('M10 22H120C170 22 176 22 220 40H330V66H226C190 66 176 118 120 122H96V154H78V122H10Z', 'rgba(196,138,28,.30)') + T(16, 60, '180 litres', { w: 800, s: 18 }) + T(16, 78, 'filtered each day', { s: 13, c: C.soft }) + T(330, 58, '178.5 litres taken back', { a: 'end', w: 800, s: 14, c: C.teal }) + arrow(296, 78, 328, 78, C.teal, 3) + arrow(87, 134, 87, 166, C.gold, 5) + T(106, 158, '1.5 litres leave as urine', { w: 800, s: 15, c: C.gold }) + T(106, 174, 'less than 1 drop in every 100', { s: 13, c: C.soft })];
  },
  seesaw() {
    return [184, F('M170 104l-22 46h44z', C.gold) + (calm() ? L('M42 104H298', C.ink, 6) : `<g><animateTransform attributeName="transform" type="rotate" values="-6 170 104;6 170 104;-6 170 104" dur="6s" repeatCount="indefinite" calcMode="spline" keySplines=".4 0 .6 1;.4 0 .6 1"/>${L('M42 104H298', C.ink, 6)}${R(34, 72, 74, 30, C.red, 8)}${T(71, 92, 'insulin', { a: 'middle', c: C.white, w: 800 })}${R(228, 72, 84, 30, C.blue, 8)}${T(270, 92, 'glucagon', { a: 'middle', c: C.white, w: 800 })}</g>`) + T(8, 22, 'After a meal: insulin', { s: 13.5, c: C.red }) + T(8, 38, 'stores sugar away', { s: 13.5, c: C.red }) + T(332, 22, 'Between meals: glucagon', { a: 'end', s: 13.5, c: C.blue }) + T(332, 38, 'lets sugar out', { a: 'end', s: 13.5, c: C.blue }) + T(170, 174, 'steady blood sugar: 4 to 6 mmol/L before food', { a: 'middle', s: 13 })];
  },
  cochlea() {
    let k = ''; for (let i = 0; i < 26; i++) { const x = 18 + i * 11.8, t = 1 - i / 25; k += R(x, 46 - t * 0, 9.6, 30 + (1 - t) * 34, i % 7 === 1 || i % 7 === 3 || i % 7 === 5 ? C.ink : C.white, 2, `stroke="${C.ink}" stroke-width="1.4"`); }
    return [156, k + T(18, 34, 'near the door', { s: 13, c: C.soft }) + T(324, 34, 'at the tip', { a: 'end', s: 13, c: C.soft }) + T(18, 132, 'high notes', { w: 800, c: C.blue }) + T(324, 132, 'low notes', { a: 'end', w: 800, c: C.red }) + T(18, 149, 'whistle, 20,000 Hz', { s: 13, c: C.soft }) + T(324, 149, 'thunder, 20 Hz', { a: 'end', s: 13, c: C.soft })];
  },
  healing() {
    const b = (x, m) => R(x, 18, 26, 40, C.pale, 6, `stroke="${C.ink}" stroke-width="2"`) + R(x, 72, 26, 40, C.pale, 6, `stroke="${C.ink}" stroke-width="2"`) + m(x + 13), t = (x, a, z) => T(x + 13, 132, a, { a: 'middle', w: 800, s: 13.5 }) + T(x + 13, 148, z, { a: 'middle', s: 12, c: C.soft });
    return [160, b(28, x => `<ellipse cx="${x}" cy="65" rx="25" ry="15" fill="${C.red}" opacity=".8"/>`) + t(28, 'Clot', 'first days') + b(112, x => `<ellipse cx="${x}" cy="65" rx="25" ry="18" fill="#a9c9cf"/>`) + t(112, 'Soft patch', '2 to 3 weeks') + b(196, x => `<ellipse cx="${x}" cy="65" rx="25" ry="19" fill="#d9bd8a" stroke="${C.gold}" stroke-width="2"/>`) + t(196, 'Hard patch', '6 to 12 weeks') + R(280, 18, 26, 94, C.pale, 7, `stroke="${C.ink}" stroke-width="2"`) + t(280, 'Reshaped', 'months to years')];
  },
  pump() {
    const side = (x, sq) => { const n = sq ? 13 : 0; return F(`M${x} 14C${x - 34 + n} 40 ${x - 34 + n} 120 ${x} 146V14Z`, '#d98476') + F(`M${x + 44} 14C${x + 78 - n} 40 ${x + 78 - n} 120 ${x + 44} 146V14Z`, '#d98476') + F(sq ? `M${x} 14C${x + 12} 60 ${x + 12} 100 ${x} 146H${x + 44}C${x + 32} 100 ${x + 32} 60 ${x + 44} 14Z` : `M${x} 14H${x + 44}V146H${x}Z`, '#8fb0dd') + (sq ? L(`M${x + 6} 50L${x + 15} 34M${x + 38} 50L${x + 29} 34`, C.ink, 3) + L(`M${x + 7} 122L${x + 22} 114L${x + 37} 122`, C.ink, 3) + arrow(x + 22, 76, x + 22, 22, C.blue, 4) : L(`M${x + 2} 50L${x + 22} 42L${x + 42} 50`, C.ink, 3) + L(`M${x + 3} 124L${x + 13} 106M${x + 41} 124L${x + 31} 106`, C.ink, 3) + arrow(x + 22, 142, x + 22, 74, C.blue, 4)); };
    return [186, side(64, true) + side(222, false) + T(86, 164, 'Calf squeezes', { a: 'middle', w: 800 }) + T(86, 180, 'upper flap opens, lower shuts', { a: 'middle', s: 12, c: C.soft }) + T(244, 164, 'Calf relaxes', { a: 'middle', w: 800 }) + T(244, 180, 'the vein refills from below', { a: 'middle', s: 12, c: C.soft })];
  },
  clot() {
    const p = (x, m) => L(`M${x} 26H${x + 98}`, C.flesh, 7) + L(`M${x} 96H${x + 34}M${x + 62} 96H${x + 98}`, C.flesh, 7) + [[14, 46], [40, 60], [70, 44], [86, 66], [24, 76]].map(([a, b]) => `<ellipse cx="${x + a}" cy="${b}" rx="8" ry="5" fill="${C.red}"/>`).join('') + m(x);
    return [150, p(4, x => arrow(x + 48, 84, x + 48, 116, C.red, 3)) + p(121, x => [[36, 92], [44, 98], [52, 94], [60, 99], [48, 88], [56, 88]].map(([a, b]) => O(x + a, b, 5, C.gold)).join('')) + p(238, x => [[36, 92], [44, 98], [52, 94], [60, 99], [48, 88], [56, 88]].map(([a, b]) => O(x + a, b, 5, C.gold)).join('') + L(`M${x + 30} 84L${x + 66} 104M${x + 30} 104L${x + 66} 82M${x + 32} 94H${x + 65}M${x + 48} 80V106`, C.ink, 1.8)) + T(53, 136, '1 Leak', { a: 'middle', w: 800 }) + T(170, 136, '2 Platelet plug', { a: 'middle', w: 800 }) + T(287, 136, '3 Fibrin net', { a: 'middle', w: 800 })];
  },
  airways() {
    const seg = []; const grow = (x, y, a, l, w, n) => { const x2 = x + l * Math.sin(a), y2 = y + l * Math.cos(a); seg.push(L(`M${x.toFixed(1)} ${y.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`, n > 3 ? C.flesh : '#c77f68', w)); if (n < 6) { grow(x2, y2, a - .52 + n * .03, l * .74, w * .68, n + 1); grow(x2, y2, a + .52 - n * .03, l * .74, w * .68, n + 1); } else seg.push(O(x2.toFixed(1), y2.toFixed(1), 3, '#e59a8c')); }; grow(112, 4, 0, 40, 13, 0);
    return [176, seg.join('') + T(222, 28, '1 windpipe', { w: 800 }) + T(222, 60, '2 main bronchi', { w: 800 }) + T(222, 92, 'about 23 forks', { w: 800 }) + T(222, 132, '480 million', { w: 800, s: 17, c: C.red }) + T(222, 149, 'air sacs', { w: 800, c: C.red })];
  },
};

// ---------- pictures made from a list in the lesson ----------
const kid = (s, d = 'k') => { const m = /^([rbgyvk])\/(.*)$/.exec(s.trim()); return m ? [m[2], INK[m[1]]] : [s.trim(), INK[d]]; };
const wrap = (s, n) => { const o = ['']; for (const w of s.split(' ')) (o[o.length - 1] + ' ' + w).trim().length > n && o[o.length - 1] ? o.push(w) : o[o.length - 1] = (o[o.length - 1] + ' ' + w).trim(); return o; };
const MADE = {
  // steps in a line, read from top to bottom:  steps:r/Title|small text>Title|small text
  steps: a => h('ol.fsteps', a.split('>').map(x => { const [t, s] = x.split('|'), [n, c] = kid(t, 'g'); return h('li', { style: { '--c': c } }, h('div', h('b', n), s ? h('span', s.trim()) : null)); })),
  // things that go round and round:  loop:centre words:b/Body>b/Right heart>Lungs>r/Left heart
  loop: a => {
    const i = a.indexOf(':'), mid = a.slice(0, i), N = a.slice(i + 1).split('>').map(x => kid(x)), n = N.length, cx = 170, cy = 100, rx = 112, ry = 70; let s = '';
    const at = (k, r = 1) => { const t = -Math.PI / 2 + k / n * Math.PI * 2; return [cx + rx * r * Math.cos(t), cy + ry * r * Math.sin(t)]; };
    for (let k = 0; k < n; k++) { const g = .5 / n * 1.55, p = []; for (let j = 0; j <= 10; j++) p.push(at(k + g * n * .5 + (1 - g * n) * j / 10).map(v => +v.toFixed(1))); const [x1, y1] = p[9], [x2, y2] = p[10]; s += L('M' + p.slice(0, 10).map(q => q.join(' ')).join('L'), N[k][1], 3.4) + arrow(x1, y1, x2, y2, N[k][1], 3.4); }
    N.forEach(([t, c], k) => { const [x, y] = at(k), l = wrap(t, 13), w = Math.max(...l.map(q => q.length)) * 7.6 + 20, hh = l.length * 16 + 12; s += R(x - w / 2, y - hh / 2, w, hh, c, 11) + l.map((q, j) => T(x, y - hh / 2 + 21 + j * 16, q, { a: 'middle', c: C.white, w: 700, s: 14 })).join(''); }); const m = wrap(mid, 15); s += m.map((q, j) => T(cx, cy + 5 - (m.length - 1) * 8 + j * 17, q, { a: 'middle', s: 14, c: C.soft, w: 700 })).join(''); return svg([200, s]);
  },
  // amounts side by side:  bars:mm:r/Left ventricle=10|note,b/Right ventricle=4
  bars: a => { const i = a.indexOf(':'), unit = a.slice(0, i), L_ = a.slice(i + 1).split(',').map(x => { const [q, note] = x.split('|'), [t, v] = q.split('='); return [...kid(t, 'g'), +v, note]; }), top = Math.max(...L_.map(x => x[2])); return h('div.fbars', L_.map(([t, c, v, note]) => h('div', h('span', h('b', t), note ? ' ' + note.trim() : ''), h('i', { style: { width: Math.max(1.2, v / top * 100) * .72 + '%', background: c } }), h('em', `${v.toLocaleString('en-GB')}${unit ? ' ' + unit : ''}`)))); },
  // layers in a tube:  stack:y/Plasma=55|water, salts and proteins,k/White cells=1|...
  stack: a => { const L_ = a.split(/,(?=[rbgyvk]\/)/).map(x => { const [q, note] = x.split('|'), [t, v] = q.split('='); return [...kid(t), +v, note]; }), sum = L_.reduce((s, x) => s + x[2], 0); return h('div.fstack', L_.map(([t, c, v, note]) => h('div', { style: { flexGrow: Math.max(v / sum * 10, .9), '--c': c } }, h('div', h('b', `${t}${v ? ', ' + v + '%' : ''}`), note ? h('span', note.trim()) : null)))); },
  // two things compared:  versus:Artery|Vein:Wall=thick=thin;Pressure=high=low
  versus: a => { const [hd, body] = [a.slice(0, a.indexOf(':')), a.slice(a.indexOf(':') + 1)], [l, r] = hd.split('|').map(x => kid(x)); return h('table.fvs', h('thead', h('tr', h('td'), h('th', { scope: 'col', style: { '--c': l[1] } }, l[0]), h('th', { scope: 'col', style: { '--c': r[1] } }, r[0]))), h('tbody', body.split(';').map(x => { const [k, p, q] = x.split('='); return h('tr', h('th', { scope: 'row' }, k.trim()), h('td', p.trim()), h('td', q.trim())); }))); },
  // when things happen:  time:First hour=text;Day 3=text
  time: a => h('dl.ftime', a.split(';').map(x => { const [k, v] = x.split('='); return [h('dt', k.trim()), h('dd', v.trim())]; })),
  // so many people out of ten:  dots:3/10:words
  dots: a => { const [f, w] = a.split(':'), [n, m] = f.split('/').map(Number); let s = ''; for (let i = 0; i < m; i++) { const x = 170 + (i - (m - 1) / 2) * Math.min(32, 320 / m), c = i < n ? C.red : C.line; s += O(x, 20, 8, c) + F(`M${x - 11} 58C${x - 11} 26 ${x + 11} 26 ${x + 11} 58Z`, c); } return svg([w ? 84 : 66, s + (w ? T(170, 79, w, { a: 'middle', s: 14 }) : '')]); },
};
function svg([hh, s]) { const d = document.createElement('div'); d.className = 'fsvg'; d.innerHTML = `<svg viewBox="0 0 340 ${hh}" aria-hidden="true">${s}</svg>`; return d; }
export const figures = () => [...Object.keys(PIC), ...Object.keys(MADE)];
export function figure(spec, words) { const i = spec.indexOf(':'), k = i < 0 ? spec : spec.slice(0, i), a = i < 0 ? '' : spec.slice(i + 1), el = PIC[k] ? svg(PIC[k](a)) : MADE[k] ? MADE[k](a) : null; if (!el) return null; const f = h('figure.fig', el); if (PIC[k] || k === 'loop' || k === 'dots') { f.setAttribute('role', 'img'); f.setAttribute('aria-label', words || k); } return f; }
