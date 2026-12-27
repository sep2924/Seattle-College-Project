// start.js: Starts everything: reacts to address changes (#home ...), registers the offline service worker, calls boot(). Keep this file last.
// Part of the app script. All files in js/app/ share one scope, so they can use each other's
// functions and variables. Load order matters: see the <script> tags at the bottom of index.html.

let skipHashFor = null;
// The router restores scroll after rendering, so native history restoration must not race it.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.addEventListener('pagehide', function () { feedReturn = null; });
window.addEventListener('scroll', updateBackToTop, { passive: true });
document.getElementById('backToTop').addEventListener('click', function (e) {
  if (e.detail === 0) document.getElementById('main').focus({ preventScroll: true });
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: 0, behavior: reducedMotion ? 'instant' : 'smooth' });
});

window.addEventListener('hashchange', function () {
  if (document.getElementById('appRoot').hidden) 
    return;
  if (skipHashFor && location.hash === skipHashFor) { 
    skipHashFor = null; 
    return; 
  }
  skipHashFor = null;
  const h = hashPage();
  goPage(h.name, h.extra);
});

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(function () {
    
  });
}

boot();
