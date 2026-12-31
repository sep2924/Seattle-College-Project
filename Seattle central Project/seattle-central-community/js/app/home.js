// home.js: Home page: announcement, iPhone install banner, unanswered posts, Class paths finder, Tools page, Home and Boards.
// Part of the app script. All files in js/app/ share one scope, so they can use each other's
// functions and variables. Load order matters: see the <script> tags at the bottom of index.html.

// ---- Announcement on Home (posted in Supabase Table Editor > announcements) ----
let announcement = null;
const ANN_KEY = 'scc-ann-dismissed';
function announcementHTML() {
  const a = announcement;
  if (!a || !a.title) return '';
  try { if (localStorage.getItem(ANN_KEY) === a.id) return ''; } catch (e) {}
  const url = a.linkUrl;
  const ext = /^https?:\/\//i.test(url);
  const link = url && (ext || url.charAt(0) === '#')
    ? '<a class="ann-link" href="' + escapeHtml(url) + '"' + (ext ? ' target="_blank" rel="noopener"' : '') + '>' + escapeHtml(a.linkText || 'Learn more') + ' ›</a>' : '';
  return '<div class="ann-card" id="annCard" role="status">' +
    '<div class="ann-top"><span class="ann-label">📣 Announcement</span><button type="button" class="ann-x" data-ann-x aria-label="Dismiss announcement">✕</button></div>' +
    '<b class="ann-title">' + escapeHtml(a.title) + '</b>' +
    (a.message ? '<p class="ann-msg">' + escapeHtml(a.message) + '</p>' : '') + link + '</div>';
}
document.addEventListener('click', function (e) {
  if (!e.target.closest('[data-ann-x]') || !announcement) return;
  try { localStorage.setItem(ANN_KEY, announcement.id); } catch (err) {}
  const c = document.getElementById('annCard'); if (c) c.remove();
});

// ---- "Install the app" (iPhone only, not shown once opened from the home screen) ----
const INSTALL_KEY = 'scc-install-dismissed';
const INSTALL_SNOOZE = 14 * 24 * 60 * 60 * 1000;
function iphoneInfo() {
  const ua = navigator.userAgent || '';
  if (!/iPhone|iPod/.test(ua)) return null;
  if (window.navigator.standalone === true) return null;
  try { if (window.matchMedia('(display-mode: standalone)').matches) return null; } catch (e) {}
  const m = ua.match(/OS (\d+)_/);
  return {
    ios: m ? parseInt(m[1], 10) : 0,
    safari: !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\/|Instagram|FBAN|FBAV|LinkedInApp|Line\//.test(ua)
  };
}
function installSnoozed() {
  try { const t = parseInt(localStorage.getItem(INSTALL_KEY) || '0', 10); return t && Date.now() - t < INSTALL_SNOOZE; } catch (e) { return false; }
}
function installBannerHTML() {
  if (!iphoneInfo() || installSnoozed()) return '';
  return `<div class="ins-banner" id="insBanner">
        <div class="ins-top"><div class="ins-icon" aria-hidden="true"><img src="icons/tiger.svg" alt=""></div>
          <div class="ins-txt"><b>Get the app on your iPhone</b><span>Opens full screen from your home screen. Free, no App Store needed.</span></div>
          <button type="button" class="ins-x" data-install="later" aria-label="Not now">✕</button></div>
        <div class="ins-acts"><button type="button" class="btn btn-primary" data-install="open">Install app</button>
          <button type="button" class="btn btn-ghost" data-install="later">Not now</button></div>
      </div>`;
}
function openInstall() {
  const info = iphoneInfo();
  if (!info) return;
  const step = function (n, html) { return '<div class="ins-step"><span class="ins-n">' + n + '</span><p>' + html + '</p></div>'; };
  let html = '';
  if (!info.safari) {
    html = '<p class="ins-note">This works in <b>Safari</b>. Copy the link below, open Safari, and paste it there. Then tap "Install app" again.</p>' +
      '<button type="button" class="btn btn-ghost ins-copy" data-install="copy">Copy link</button>';
  } else {
    html = step(1, 'Tap the <b>three dots (•••)</b> at the bottom right of Safari') +
           step(2, 'Tap <b>Share</b>') +
           step(3, 'Scroll down and tap <b>Add to Home Screen</b>') +
           step(4, 'Tap <b>Add</b>') +
           '<p class="ins-hint">No three dots? Tap the Share button (square with an arrow) at the bottom instead.</p>';
  }
  document.getElementById('insBody').innerHTML = html;
  const arrow = document.getElementById('insArrow');
  arrow.hidden = !info.safari;
  document.getElementById('installOverlay').classList.add('show');
}
document.addEventListener('click', function (e) {
  const b = e.target.closest('[data-install]');
  if (!b) return;
  const a = b.dataset.install;
  if (a === 'open') openInstall();
  else if (a === 'later') {
    try { localStorage.setItem(INSTALL_KEY, String(Date.now())); } catch (err) {}
    const ban = document.getElementById('insBanner'); if (ban) ban.remove();
  } else if (a === 'copy') {
    const url = location.origin + '/';
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { showToast('Link copied. Paste it in Safari.'); }, function () { showToast(url); });
  }
});
document.getElementById('insDone').onclick = function () { document.getElementById('installOverlay').classList.remove('show'); };
document.getElementById('installOverlay').addEventListener('click', function (e) { if (e.target === e.currentTarget) e.currentTarget.classList.remove('show'); });

// Questions nobody has answered yet (not yours), newest first.
function unansweredHTML() {
  const user = Store.currentUser();
  if (Store.guest || !user) return '';
  const since = Date.now() - 30 * 86400000;
  const ASK = { free: 1, transfer: 1, courseplan: 1, info: 1, events: 1 };
  const list = posts.filter(function (p) {
    return ASK[p.board] && !p.isSample && p.authorId !== user.userId && p.ts >= since && !(p.comments || []).length;
  }).sort(function (a, b) { return b.ts - a.ts; }).slice(0, 2);
  if (!list.length) return '';
  return '<div class="section-head"><h2>Be the first to answer</h2></div><div class="ua-list">' + list.map(function (p) {
    return '<article class="ua-card post" data-post-id="' + escapeHtml(p.id) + '">' +
      '<h3 class="ua-title">' + escapeHtml(p.title) + '</h3>' +
      '<div class="ua-meta">' + escapeHtml(boardNames[p.board] || p.board) + ' · 0 answers · ' + escapeHtml(timeAgo(p.ts)) + '</div>' +
      '<button type="button" class="ua-btn" data-answer-post="' + escapeHtml(p.id) + '">Answer</button></article>';
  }).join('') + '</div>';
}
function feedWithMarkersHTML(feed, rowFn) {
  rowFn = rowFn || feedItemHTML;
  const user = Store.currentUser();
  const me = user && user.userId;
  const fresh = function (it) { return prevVisit && it.ts > prevVisit; };
  const anyNew = !Store.guest && feed.some(function (it) { return fresh(it) && it.data.authorId !== me; });
  const anyOld = feed.some(function (it) { return !fresh(it); });
  if (!anyNew) return feed.map(rowFn).join('');
  let h = '<div class="feed-mark new"><span>New since your last visit</span></div>', split = false;
  feed.forEach(function (it) {
    if (!split && !fresh(it) && anyOld) { h += '<div class="feed-mark"><span>Earlier</span></div>'; split = true; }
    h += rowFn(it);
  });
  return h;
}
// ---- Class paths: find any class and open its page (before / after / taken together) ----
let pathsQuery = '';
function pathsClassList() {
  const idx = courseIndex();
  const score = {};
  (courseLinks || []).forEach(function (l) { score[l.fromKey] = (score[l.fromKey] || 0) + 2; score[l.toKey] = (score[l.toKey] || 0) + 2; });
  return Object.keys(idx).filter(function (k) { return /\d/.test(k) && k !== 'COURSE'; }).map(function (k) {
    const e = idx[k];
    return { key: k, code: normCode(e.code || k), name: e.name || '', score: (score[k] || 0) + Object.keys(e.codes || {}).reduce(function (t, c) { return t + e.codes[c]; }, 0) };
  });
}
function pathsLinkCount(key) {
  return (courseLinks || []).filter(function (l) { return l.fromKey === key || l.toKey === key; }).length;
}
function pathRowHTML(c) {
  const n = pathsLinkCount(c.key);
  return '<button type="button" class="pa-row" data-class-open="' + escapeHtml(c.key) + '"><b>' + escapeHtml(c.code) + '</b>' +
    (c.name ? '<span class="pa-name">' + escapeHtml(c.name) + '</span>' : '<span class="pa-name"></span>') +
    '<span class="pa-n">' + (n ? n + (n === 1 ? ' link' : ' links') : 'No links yet') + ' ›</span></button>';
}
function renderPathsResults() {
  const out = document.getElementById('paResults');
  if (!out) return;
  const q = pathsQuery.trim();
  const all = pathsClassList();
  if (!q) {
    const top = all.sort(function (a, b) { return b.score - a.score || a.code.localeCompare(b.code); }).slice(0, 12);
    out.innerHTML = top.length
      ? '<p class="pa-lbl">Popular classes</p>' + top.map(pathRowHTML).join('')
      : '<p class="pa-empty">No classes yet. Search any class code, like MATH 151, to open its page and add what comes before and after.</p>';
    return;
  }
  const qk = codeKey(q), ql = q.toLowerCase();
  const hits = all.filter(function (c) { return (qk && c.key.indexOf(qk) === 0) || c.name.toLowerCase().indexOf(ql) >= 0; })
    .sort(function (a, b) { return a.code.localeCompare(b.code); }).slice(0, 40);
  let h = hits.map(pathRowHTML).join('');
  // A class nobody has mentioned yet can still be opened, so students can start its path.
  const looksLikeCode = /^[A-Za-z&]{2,6}\s*\d{2,3}[A-Za-z]?$/.test(q.replace(/&/g, '&'));
  if (looksLikeCode && qk && !hits.some(function (c) { return c.key === qk; })) {
    h += '<button type="button" class="pa-row pa-new" data-class-open="' + escapeHtml(qk) + '"><b>' + escapeHtml(normCode(q)) + '</b><span class="pa-name">Open this class and add its path</span><span class="pa-n">›</span></button>';
  }
  out.innerHTML = h || '<p class="pa-empty">No matching classes. Try a class code like MATH 151.</p>';
}
function renderPaths() {
  document.getElementById('page-paths').innerHTML =
    '<div class="section-head" style="padding-top:16px;"><h2>Class paths</h2></div>' +
    '<p class="pa-intro">What should you take before and after a class? Students add these and vote to confirm them.</p>' +
    '<div class="pa-search"><label class="sr-only" for="paSearch">Search a class</label>' +
    '<input id="paSearch" type="search" autocomplete="off" placeholder="Search a class, like MATH 151" value="' + escapeHtml(pathsQuery) + '"></div>' +
    '<div id="paResults" class="pa-list"></div>';
  renderPathsResults();
  document.getElementById('paSearch').addEventListener('input', function (e) { pathsQuery = e.target.value; renderPathsResults(); });
}

function renderTools() {
  const card = function (attr, ic, title, desc, tag) {
    return '<button type="button" class="tool-card" ' + attr + '><span class="tool-ic" aria-hidden="true">' + ic + '</span>' +
      '<span class="tool-txt"><b>' + title + '</b><span>' + desc + '</span></span><span class="tool-tag">' + tag + ' ›</span></button>';
  };
  document.getElementById('page-tools').innerHTML =
    '<div class="section-head" style="padding-top:16px;"><h2>Tools</h2></div><div class="tool-list">' +
    card('data-page="schedule"', '▦', 'Class schedule', 'Build your weekly class table and save it as a screenshot.', 'Private') +
    card('data-page="timer"', '◷', 'Study timer', 'Track your study time and set a daily goal.', 'Private') +
    card('data-tool-cw', '☰', 'Course work plans', 'Plan your quarters and see how other students plan theirs.', 'Shared') +
    card('data-page="paths"', '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="4.5" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="19.5" cy="12" r="2.2"/><path d="M6.7 12h3.1M14.2 12h3.1"/></svg>', 'Class paths', 'See what to take before and after a class, added and checked by students.', 'Shared') +
    '</div>';
}

// ---- Home: welcome box with an ask box, board chips, hot posts, slim tools row, feed ----
const HERO_KEY = 'scc-hero-hidden';
const ASK_KEY = 'scc-pending-ask';
let homeBoard = 'all';
function heroHTML() {
  try { if (localStorage.getItem(HERO_KEY) === '1') return ''; } catch (e) {}
  return '<section class="hero-ask" aria-labelledby="heroTitle">' +
    '<button type="button" class="hero-x" data-hero-x aria-label="Hide this box">✕</button>' +
    '<h2 id="heroTitle">Ask anything about Seattle Central.</h2>' +
    '<p>Anonymous, free, and run by students. Your name is never shown.</p>' +
    '<form class="hero-form" id="heroAskForm" autocomplete="off">' +
    '<label class="sr-only" for="heroAskInput">Your question</label>' +
    '<input id="heroAskInput" type="text" maxlength="400" placeholder="What do you want to ask?">' +
    '<button type="submit" class="hero-btn">Ask</button></form></section>';
}
function homeChipsHTML() {
  const chip = function (key, label, on) {
    return '<button type="button" class="hchip' + (on ? ' on' : '') + '" data-home-board="' + key + '">' + escapeHtml(label) + '</button>';
  };
  const main = ['free', 'transfer', 'courseplan', 'info', 'events'].filter(function (k) { return boardNames[k]; });
  // A board picked from "More" stays visible as a chip while it is selected.
  if (homeBoard !== 'all' && main.indexOf(homeBoard) < 0 && boardNames[homeBoard]) main.push(homeBoard);
  return '<div class="hchips" role="group" aria-label="Boards">' + chip('all', 'All', homeBoard === 'all') +
    main.map(function (k) { return chip(k, SHORT_BOARD[k] || boardNames[k], homeBoard === k); }).join('') +
    '<button type="button" class="hchip more" data-go="board">More ›</button></div>';
}
const homeTools = document.getElementById('homeTools');
const homeToolsAside = homeTools.parentElement;
const homeToolsDesktop = window.matchMedia('(min-width: 1200px)');

function placeHomeTools() {
  // Move one card at the same breakpoint as the sidebar, including after Home is rerendered.
  const inlineSlot = document.getElementById('homeToolsSlot');
  const inSidebar = homeToolsDesktop.matches || !inlineSlot;
  const target = inSidebar ? homeToolsAside : inlineSlot;
  if (homeTools.parentElement === target) return;
  const focused = homeTools.contains(document.activeElement) ? document.activeElement : null;
  homeTools.classList.toggle('aside-card', inSidebar);
  target.prepend(homeTools);
  if (focused) focused.focus({ preventScroll: true });
}

homeToolsDesktop.addEventListener('change', placeHomeTools);
homeTools.addEventListener('click', function (e) {
  const shortcut = e.target.closest('[data-home-tool]');
  if (!shortcut) return;
  // Keep the existing route names and guest-guard attributes in both placements.
  const tool = shortcut.dataset.homeTool;
  if (tool === 'coursework') navTo('board', 'coursework');
  else navTo(tool);
});
const SHORT_BOARD = { courseplan: 'Course Plan' };
function homeFeedHTML() {
  if (homeBoard === 'all') {
    const feed = mixedFeed().slice(0, 20);
    return feed.length ? feedWithMarkersHTML(feed) : emptyHTML('Nothing in the feed yet', 'Write the first post for your classmates.', 'Write a post', 'compose');
  }
  const list = posts.filter(function (p) { return p.board === homeBoard; }).sort(function (a, b) { return b.ts - a.ts; }).slice(0, 20);
  return list.length ? list.map(postHTML).join('')
    : emptyHTML('Nothing here yet', 'Be the first to write in ' + (boardNames[homeBoard] || 'this board') + '.', 'Write a post', 'compose');
}
// Start a post from the welcome box: the question becomes the title, and the person picks a board.
function openAskComposer(q) {
  q = String(q || '').trim().replace(/\s+/g, ' ');
  openModal();
  const sel = document.getElementById('modalBoard');
  if (q) {
    sel.value = '';
    let title = q, rest = '';
    if (q.length > 120) {
      const cut = q.lastIndexOf(' ', 117);
      title = q.slice(0, cut > 60 ? cut : 117) + '…';
      rest = '…' + q.slice(cut > 60 ? cut + 1 : 117);
    }
    document.getElementById('modalTitleInput').value = title;
    document.getElementById('modalBody').value = rest;
    syncBoardHint();
    sel.focus();
  }
}

function renderHome() {
  const el = document.getElementById('page-home');
  el.innerHTML = `
      ${announcementHTML()}
      ${installBannerHTML()}
      ${heroHTML()}
      ${homeChipsHTML()}
      ${homeBoard === 'all' ? hotHTML() : ''}
      <div id="homeToolsSlot"></div>
      <div class="section-head"><h2>${homeBoard === 'all' ? 'Campus feed' : escapeHtml(boardNames[homeBoard] || 'Campus feed')}</h2>${homeBoard === 'all' ? '' : '<a href="#board" data-board="' + homeBoard + '">Open board</a>'}</div>
      <div id="homeFeed">${homeFeedHTML()}</div>${guestFoot()}`;
  placeHomeTools();
  // A question typed before signing up opens once they're logged in.
  let pending = '';
  try { pending = sessionStorage.getItem(ASK_KEY) || ''; } catch (e) {}
  if (pending && !Store.guest) {
    try { sessionStorage.removeItem(ASK_KEY); } catch (e) {}
    setTimeout(function () { openAskComposer(pending); }, 0);
  }
}
document.getElementById('page-home').addEventListener('submit', function (e) {
  if (e.target.id !== 'heroAskForm') return;
  e.preventDefault();
  const q = document.getElementById('heroAskInput').value;
  if (Store.guest) {
    try { if (q.trim()) sessionStorage.setItem(ASK_KEY, q.trim()); } catch (err) {}
    showGuestPrompt();
    return;
  }
  openAskComposer(q);
  document.getElementById('heroAskInput').value = '';
});
document.getElementById('page-home').addEventListener('click', function (e) {
  if (e.target.closest('[data-hero-x]')) {
    try { localStorage.setItem(HERO_KEY, '1'); } catch (err) {}
    const h = document.querySelector('.hero-ask'); if (h) h.remove();
    return;
  }
  const hb = e.target.closest('[data-home-board]');
  if (hb) {
    homeBoard = hb.dataset.homeBoard;
    renderHome();
    const strip = document.querySelector('#page-home .hchips .hchip.on');
    if (strip && strip.scrollIntoView) strip.scrollIntoView({ block: 'nearest', inline: 'center' });
    return;
  }
});

function renderBoard() {
  const el = document.getElementById('page-board');
  const all = [{ key: 'all', label: 'All' }].concat(Object.keys(boardNames).map(function (key) {
    return { key: key, label: boardNames[key] };
  }));
  all.splice(1, 0, { key: 'coursework', label: 'Course work' });
  document.getElementById('fab').hidden = (activeBoard === 'coursework');
  if (activeBoard === 'coursework' && openPlanId) { renderPlans(el); return; }
  if (activeBoard !== 'coursework') openPlanId = null;
  const filtered = posts.filter(function (p) { return activeBoard === 'all' || p.board === activeBoard; });
  el.innerHTML = `
      <div class="filter-row" id="filterRow">
        ${all.map(function (b) {
          return `<button class="pill ${activeBoard === b.key ? 'active' : ''}" type="button" data-board-filter="${b.key}">${escapeHtml(b.label)}</button>`;
        }).join('')}
        <button class="pill pill-go" type="button" data-go="stories">Transfer Stories ›</button>
      </div>
      <div id="boardPosts">
        ${activeBoard === 'coursework' ? '' : (filtered.map(postHTML).join('') || emptyHTML('Nothing here yet', 'Be the first to write in this board.', 'Write a post', 'compose'))}
      </div>${activeBoard === 'coursework' ? '' : guestFoot()}`;
  if (activeBoard === 'coursework') renderPlans(document.getElementById('boardPosts'));
}
