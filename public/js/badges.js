// Badges: one line for each, and the moment they are earned.
import { D } from './data.js';
import { S, onStore, save, streak, today, known, mastery } from './store.js';
import { toast, sfx } from './ui.js';

const done = () => Object.keys(S.done).length, whole = () => D.courses.filter(c => c.lessons.every((_, i) => S.done[c.id + '/' + (i + 1)])).length, star = () => Object.values(S.lv).reduce((n, v) => n + (v[1] || 0), 0), tests = Object.values;
export const BADGES = [
  ['first', 'First cut', 'Finish your first lesson', 'scalpel', () => done() > 0],
  ['five', 'Steady hand', 'Finish 5 lessons', 'hand', () => done() >= 5],
  ['course', 'Whole chapter', 'Finish every lesson of a course', 'book', () => whole() > 0],
  ['all', 'Anatomist', 'Finish all the lessons', 'crown', () => D.courses.length > 0 && whole() === D.courses.length],
  ['days3', 'Three in a row', 'Learn on 3 days running', 'flame', () => streak() >= 3],
  ['days7', 'A full week', 'Learn on 7 days running', 'flame', () => streak() >= 7],
  ['days30', 'A month at the table', 'Learn on 30 days running', 'flame', () => streak() >= 30],
  ['map', 'A hundred parts', 'Put 100 structures on your body map', 'body', () => known().length >= 100],
  ['firm', 'Firm ground', 'Make 50 structures strong', 'check', () => known().filter(n => mastery(n) >= .75).length >= 50],
  ['test', 'Passed', 'Pass the test of a course', 'medal', () => tests(S.test).some(t => t[0] >= 70)],
  ['clean', 'Not a scratch', 'Get every question of a test right', 'star', () => tests(S.test).some(t => t[0] >= 100)],
  ['tests', 'Board certified', 'Pass the tests of 7 courses', 'trophy', () => tests(S.test).filter(t => t[0] >= 70).length >= 7],
  ['stars', 'Star pupil', 'Collect 50 stars in the games', 'star', () => star() >= 50],
  ['round', 'All-rounder', 'Win a star in each of the seven games', 'game', () => new Set(Object.entries(S.lv).filter(([, v]) => v[1] > 0).map(([k]) => k.split('/')[0]).filter(k => k !== 'quiz')).size >= 7],
  ['ten', 'Sharp eyes', "Score 850 points in today's ten", 'clock', () => S.ten[1] >= 850],
  ['duel', 'Challenger', 'Beat the score of a friend', 'swap', () => S.duels > 0],
  ['notes', 'In your own words', 'Write notes on 3 lessons', 'note', () => Object.values(S.notes).filter(x => x.trim()).length >= 3],
];
let busy = false;
export function check(quiet) {
  if (busy) return; const got = BADGES.filter(([id, , , , ok]) => { try { return !S.bd[id] && ok(); } catch { return false; } }); if (!got.length) return;
  busy = true; for (const [id] of got) S.bd[id] = today(); save(); busy = false; if (!quiet) got.forEach(([, t], i) => setTimeout(() => { toast(`Badge earned: ${t}`, 'good', 3600); sfx('win'); }, 900 + i * 1500));
}
// What somebody had already earned before there were badges is simply there. After that each new one is announced.
export function watchBadges() { check(true); onStore(() => check(false)); }
