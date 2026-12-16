// start.js: Starts everything: reacts to address changes (#home ...), registers the offline service worker, calls boot(). Keep this file last.
// Part of the app script. All files in js/app/ share one scope, so they can use each other's
// functions and variables. Load order matters: see the <script> tags at the bottom of index.html.

let skipHashFor = null;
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
