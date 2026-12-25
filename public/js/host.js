// Only in copies that run on a web host. Keeps the app on the device, brings new versions in, and wakes the room server early.
import { wake } from './net.js';

setTimeout(wake, 3500);
const sw = isSecureContext && navigator.serviceWorker, HOUR = 36e5;
if (sw) {
  const first = !sw.controller; let checked = Date.now(), gone = false;
  const swap = w => { if (gone || !w) return; gone = true; sw.addEventListener('controllerchange', () => location.reload(), { once: true }); w.postMessage('go'); }, untouched = () => navigator.userActivation?.hasBeenActive === false && performance.now() < 2e4;
  // A newer version that arrived during the last visit takes over now, before anything has been opened. One that arrives in the first seconds does too, unless the reader has started.
  if (!first) sw.getRegistration().then(r => swap(r?.waiting)).catch(() => {});
  const shown = () => new Promise(f => { let n = 0; const t = setInterval(() => { if (!document.getElementById('boot') || ++n > 100) { clearInterval(t); setTimeout(f, 600); } }, 400); });   // on a first visit the body itself comes first
  addEventListener('load', () => (first ? shown() : Promise.resolve()).then(() => sw.register('sw.js')).then(r => {
    r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed' && !first && untouched()) swap(w); }); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - checked > HOUR) { checked = Date.now(); r.update().catch(() => {}); } }); if (!first) r.update().catch(() => {});
    if (!first) return;
    // On a first visit the 3D models load before the worker is in place. Hand their names over, so they are kept too and not fetched twice.
    let n = 0; const done = new Set(), t = setInterval(() => { if (++n > 40) clearInterval(t); if (!sw.controller) return; const L = performance.getEntriesByType('resource').map(e => e.name).filter(u => /\.(bin|webp|png)(\?|$)/.test(u) && !done.has(u)); if (!L.length) return; L.forEach(u => done.add(u)); sw.controller.postMessage({ keep: L }); }, 3000);
  }).catch(() => {}));
}
