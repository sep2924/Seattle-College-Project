// pages.js: My Page, Timer and Schedule pages, page navigation (#home, #board, ...), the side panel, notifications and search.
// Part of the app script. All files in js/app/ share one scope, so they can use each other's
// functions and variables. Load order matters: see the <script> tags at the bottom of index.html.

function renderMyPage() {
  const user = Store.currentUser();
  const minePosts = posts.filter(function (p) { return user && p.authorId === user.userId; });
  let commentCount = 0;
  posts.forEach(function (p) {
    (p.comments || []).forEach(function (c) {
      if (user && c.authorId === user.userId) commentCount++;
    });
  });
  reviewComments.forEach(function (c) { if (user && c.authorId === user.userId) commentCount++; });
  const mineReviews = profReviews.filter(function (r) { return isMineReview(r); });
  const newOnMine = mineReviews.reduce(function (s, r) { return s + newCount(r); }, 0);
  const initials = (user.nickname || 'AB').split(/\s+/).map(function (w) { return w[0]; }).join('').slice(0, 2).toUpperCase();
  document.getElementById('page-my').innerHTML = `
      <div class="profile-head">
        <div class="avatar">${escapeHtml(initials)}</div>
        <div>
          <h3>${escapeHtml(user.nickname)}</h3>
          <p>${escapeHtml(user.email)} · Seattle Central College</p>
        </div>
      </div>
      <div class="menu-list" id="myMenuList">
        <button class="menu-item" type="button" data-my="posts">My posts <span class="right">${minePosts.length} ›</span></button>
        <button class="menu-item" type="button" data-my="comments">My comments <span class="right">${commentCount} ›</span></button>
        <button class="menu-item" type="button" data-my="reviews">My reviews <span class="right">${newOnMine ? '<span class="rv-new">' + newOnMine + ' new</span> ' : ''}${mineReviews.length} ›</span></button>
        <button class="menu-item" type="button" data-my="saved">Saved stories <span class="right">${account().savedStoryIds.length} ›</span></button>
        <button class="menu-item" type="button" data-page="timer">Study timer <span class="right">Private ›</span></button>
        <button class="menu-item" type="button" data-page="schedule">Class schedule <span class="right">Private ›</span></button>
        ${iphoneInfo() ? '<button class="menu-item" type="button" data-install="open">Install the app <span class="right">iPhone ›</span></button>' : ''}
        <button class="menu-item" type="button" data-my="notif">Notification settings <span class="right">›</span></button>
        <button class="menu-item" type="button" data-my="verify">Email <span class="right">Verified ✓</span></button>
        <a class="menu-item" href="guidelines.html">Community guidelines <span class="right">›</span></a>
        <a class="menu-item" href="privacy.html">Privacy <span class="right">›</span></a>
        <button class="menu-item" type="button" data-my="about">About this app <span class="right">›</span></button>
        <button class="menu-item" type="button" data-my="signout">Sign out <span class="right">›</span></button>
        <button class="menu-item menu-danger" type="button" data-my="delete">Delete account <span class="right">›</span></button>
      </div>`;
}

function renderTimerPage() {
  document.getElementById('page-timer').innerHTML = `
      <div class="section-head" style="padding-top:16px;"><h2>Study Timer</h2><span class="save-hint">Private to you</span></div>
      <div class="timer-card">
        <div class="timer-label">Current session</div>
        <div class="timer-clock" id="timerClock">00:00:00</div>
        <div class="goal-bar"><div class="goal-fill" id="goalFill"></div></div>
        <div class="goal-meta">
          <span id="goalPct">0% of daily goal</span>
          <span class="goal-edit">Goal <input type="number" id="goalInput" min="1" max="24" aria-label="Daily goal in hours"> h/day</span>
        </div>
        <div class="timer-controls">
          <button class="btn btn-primary" id="timerStartBtn" type="button">Start</button>
          <button class="btn btn-ghost" id="timerSaveBtn" type="button">Save session</button>
          <button class="btn btn-ghost" id="timerResetBtn" type="button">Reset</button>
        </div>
      </div>
      <div class="tstats" id="timerStats"></div>
      <div class="section-head"><h2>Last 7 days</h2></div>
      <div class="tchart" id="timerChart"></div>`;
  restoreLive();
  bindTimer();
  renderTimerStats();
  renderTimerClock();
  if (tInterval) {
    document.getElementById('timerStartBtn').textContent = 'Pause';
    document.getElementById('timerClock').classList.add('running');
  }
}

function renderSchedulePage() {
  document.getElementById('page-schedule').innerHTML = `
      <div class="section-head" style="padding-top:16px;"><h2>Class Schedule</h2><span class="save-hint">Private to you</span></div>
      <div class="qtr-nav">
        <button class="qtr-btn" id="qtrPrevBtn" type="button">Previous</button>
        <input id="schedSemester" class="sched-sem-input qtr-name" placeholder="e.g. Fall Quarter 2026" title="Quarter name">
        <button class="qtr-btn" id="qtrNextBtn" type="button">Next</button>
      </div>
      <div class="sched-toolbar">
        <span class="sched-credits" id="schedCredits">0 credits</span>
        <span class="qtr-pos" id="qtrPos"></span>
        <button class="btn btn-ghost sched-add-btn" id="schedShotBtn" type="button">Screenshot</button>
        <button class="btn btn-primary sched-add-btn" id="schedAddBtn" type="button">Add class</button>
      </div>
      <div class="sched-online" id="schedOnline" hidden></div>
      <div class="sched-grid-wrap"><div class="sched-grid" id="schedGrid"></div></div>
      <div class="empty" id="schedEmpty" hidden>
        <h4>No classes yet</h4>
        <p>Add your first class to build your weekly schedule.</p>
      </div>`;
  bindSchedule();
  renderSchedule();
}

function showPulse() {
  const track = document.getElementById('pulseTrack');
  if (!track) return;
  track.innerHTML = pulseFeed.map(function (t, i) {
    return `<div class="pulse-item" data-i="${i}">${escapeHtml(t)}</div>`;
  }).join('');
  rotatePulse();
}

function rotatePulse() {
  const items = document.querySelectorAll('#pulseTrack .pulse-item');
  if (!items.length) return;
  items.forEach(function (el) { el.classList.remove('show'); });
  items[pulseIndex % items.length].classList.add('show');
  pulseIndex = (pulseIndex + 1) % items.length;
}

function introductionAvailable() {
  // A deployed site may fall back to browser storage when Supabase is unavailable.
  return Store.mode === 'local' && Store.isLocalDev();
}

const introductionPlaceholders = [
  ['Rainy Raven', 'Computer Science', ['Coding', 'Gaming'], 'blue-rounded', '', { status: "First-year student", pinned: "2026-11-09",
    about: "I’m learning JavaScript by making small games, including one where a crow collects bus tickets.\n\nI’d love to find someone to trade beginner coding projects with between classes." }],
  ['Mossy Otter', 'Nursing', ['Music', 'Study groups'], 'navy-scalloped', 'yellow-star-tape', { status: "Second-year student", pinned: "2026-11-10",
    about: "I’m working through nursing prerequisites and make playlists for almost everything, including anatomy review. I learn best by talking ideas through, so I’m always up for a study group." }],
  ['Ferry Fox', 'Visual Media', ['Film', 'Photography'], 'peach-rounded', '', { status: "First-year student", pinned: "2026-11-11",
    about: "I usually take the ferry with a camera in my bag. Lately I’ve been filming one-minute portraits of ordinary places, like bus stops and laundromats." }],
  ['Juniper Finch', 'Business', ['Finance', 'Transfer'], 'orange-square', '', { status: "Preparing to transfer", pinned: "2026-11-12",
    about: "I’m hoping to transfer into a business program. I started tracking spending in a spreadsheet for class and somehow ended up making a budget template for my entire game night group." }],
  ['Cloudy Cat', 'Biology', ['Plants', 'Hiking'], 'navy-scalloped', '', { status: "Second-year student", pinned: "2026-11-13",
    about: "I got into biology by trying to keep one fern alive in a dark apartment. Now I take pictures of plants on weekend hikes and look them up on the way home." }],
  ['Maple Moth', 'Psychology', ['Reading', 'Coffee'], 'blue-rounded', '', { status: "Part-time student", pinned: "2026-11-14",
    about: "I’m curious about how people build habits. My own study routine currently depends on a library book and an oat latte. If you have a favorite short novel, I’d love a recommendation." }],
  ['Cedar Seal', 'Engineering', ['Robotics', 'Biking'], 'pale-blue-notebook', 'star-paperclip', { status: "First-year student", pinned: "2026-11-15",
    about: "I’m building a tiny robot that’s supposed to follow a line. At the moment it mostly follows its own instincts.\n\nI bike to campus when the weather cooperates and am looking for a good route with fewer hills." }],
  ['Quiet Quokka', 'Social Work', ['Volunteering', 'Art'], 'orange-square', '', { status: "Returning student", pinned: "2026-11-16",
    about: "I volunteer at a neighborhood food pantry and sketch after shifts. I came back to school to learn how people build support systems that last beyond a single project." }],
  ['Pike Penguin', 'Culinary Arts', ['Baking', 'Food'], 'pale-blue-notebook', '', { status: "First-year student", pinned: "2026-11-17",
    about: "I’m happiest when there’s dough rising on the counter. My latest project is figuring out how to make good bread on a student budget without waking up at sunrise." }],
  ['Seaside Sparrow', 'English', ['Poetry', 'Zines'], 'peach-rounded', 'crossed-pink-tape', { status: "Second-year student", pinned: "2026-11-18",
    about: "I write short poems on the bus and trade little handmade zines with friends.\n\nRight now I’m putting together a one-page zine about things people leave in library books." }],
  ['Fern Frog', 'Environmental Science', ['Gardening', 'Climate'], 'orange-square', '', { status: "Preparing to transfer", pinned: "2026-11-19",
    about: "I’m interested in how cities can stay cooler during heat waves. I help out in a community garden, where my main job this spring was convincing the tomatoes to survive." }],
  ['Sunset Swift', 'Design', ['Drawing', 'Color'], 'orange-square', '', { status: "First-year student", pinned: "2026-11-20",
    about: "I carry a sketchbook for bus rides and try out color combinations based on whatever I see outside. My current favorite palette came from a wet crosswalk and a bright yellow raincoat." }],
  ['Harbor Hare', 'Accounting', ['Puzzles', 'Coffee'], 'orange-square', '', { status: "Part-time student", pinned: "2026-11-21",
    about: "I like the moment a set of numbers finally balances almost as much as finishing a crossword. I’m usually on campus in the afternoons and like swapping puzzle recommendations." }],
  ['Orchard Owl', 'Education', ['Tutoring', 'Books'], 'blue-rounded', 'pink-pushpin', { status: "Second-year student", pinned: "2026-11-22",
    about: "I started tutoring because I remember how much it helped when someone explained fractions with a pizza box. I’d like to teach someday, and I’m collecting good examples of how people make difficult ideas click." }],
  ['Lagoon Lynx', 'Chemistry', ['Lab work', 'Chess'], 'navy-scalloped', '', { status: "Second-year student", pinned: "2026-11-23",
    about: "I like the careful work of setting up a chemistry lab, even when it takes longer than the experiment. I also play very casual chess and am happy to lose a game between classes." }],
  ['Park Pika', 'Mathematics', ['Data', 'Puzzles'], 'orange-square', '', { status: "First-year student", pinned: "2026-11-24",
    about: "I’m interested in using data to answer ordinary questions, like which bus connection actually saves time. I work through logic puzzles when I want a break from homework." }],
  ['Lake Lark', 'Communication', ['Podcasts', 'Music', 'Film'], 'pale-blue-notebook', '', { status: "Second-year student", pinned: "2026-11-25",
    about: "I’d like to make a short audio series about the sounds of Seattle. I’ve started recording rain under different awnings. So far the metal one outside a grocery store is winning." }],
  ['Summit Squirrel', 'Undecided', ['Hiking', 'Games'], 'peach-rounded', 'purple-star-tape', { status: "Exploring majors", pinned: "2026-11-26",
    about: "I’m taking a little of everything to see what sticks. Outside class I’m usually playing co-op games or looking for hikes I can reach by bus." }]
];

function introductionCard([name, major, interests, paper, decoration], id) {
  // Only board notes get an interactive trigger. The editor preview remains static.
  const trigger = id === undefined ? '' :
    '<button type="button" class="introduction-note-open" data-intro-id="' + escapeHtml(id) +
    '" aria-label="Read introduction by ' + escapeHtml(name) + '" aria-haspopup="dialog"></button>';
  // Keep the paper, decoration, and readable text separate so artwork can be adjusted independently.
  const assetPath = 'assets/introduction/';
  const tags = interests.slice(0, 3).map(tag => '<li>' + escapeHtml(tag) + '</li>').join('');
  const accent = decoration
    ? '<img class="introduction-decoration" data-decoration="' + escapeHtml(decoration) + '" src="' +
      assetPath + 'decor-' + escapeHtml(decoration) + '.png" alt="" draggable="false">'
    : '';
  return '<li class="introduction-note" data-paper="' + escapeHtml(paper) + '">' +
    '<div class="introduction-paper"><img src="' + assetPath + 'note-' + escapeHtml(paper) +
    '.png" alt="" draggable="false"></div>' + accent +
    '<div class="introduction-note-text"><strong>' + escapeHtml(name) + '</strong>' +
    (major ? '<span>' + escapeHtml(major) + '</span>' : '') +
    (tags ? '<ul class="introduction-tags" aria-label="Interests">' + tags + '</ul>' : '') +
    '</div>' + trigger + '</li>';
}

function hashPage() {
  const raw = (location.hash || '#home').replace(/^#/, '');
  const parts = raw.split('/');
  return { name: parts[0] || 'home', extra: parts[1] };
}

function navTo(name, extra) {
  if (name === 'home' || name === 'board' || name === 'introduction' || name === 'stories' || name === 'professors' || name === 'my' || name === 'timer' || name === 'schedule' || name === 'search' || name === 'alerts' || name === 'post' || name === 'class' || name === 'tools' || name === 'paths') {
    const next = extra ? '#' + name + '/' + extra : '#' + name;
    if (location.hash !== next) location.hash = next;
    else goPage(name, extra);
  }
}

let navSeq = 0, cacheReady = false;
function dataSig() {
  try { return JSON.stringify([posts, stories, profReviews, plans, courseLinks]); } catch (e) { return String(Math.random()); }
}
function renderPage(name) {
  if (name === 'home') renderHome();
  if (name === 'board') renderBoard();
  if (name === 'introduction') renderIntroduction();
  if (name === 'stories') renderStories();
  if (name === 'professors') renderProfessors();
  if (name === 'class') renderClassPage();
  if (name === 'my') renderMyPage();
  if (name === 'timer') renderTimerPage();
  if (name === 'schedule') renderSchedulePage();
  if (name === 'tools') renderTools();
  if (name === 'paths') renderPaths();
  if (name === 'search') {
    const inp = document.getElementById('searchInput');
    renderSearch(inp.value);
    if (window.innerWidth >= 900) inp.focus();
  }
}

async function goPage(name, extra) {
  const seq = ++navSeq;
  const showIntroduction = introductionAvailable();
  document.querySelectorAll('[data-page="introduction"]').forEach(function (button) {
    button.hidden = !showIntroduction;
  });
  if (name === 'introduction' && !showIntroduction) {
    // Guard pasted links as well as the navigation controls.
    history.replaceState(history.state, '', '#home');
    name = 'home';
  }
  if (name !== 'introduction') {
    document.getElementById('introDialog').close();
    document.getElementById('introDeleteDialog').close();
    document.getElementById('introDetail').close();
  }
  if (name !== 'home') clearSignupConfirmation();
  if (Store.guest && ['home', 'board', 'introduction', 'stories', 'professors', 'class', 'tools', 'paths'].indexOf(name) < 0) {
    try { history.replaceState(null, '', '#home'); } catch (e) {}
    await goPage('home');
    showGuestPrompt();
    return;
  }
  closeOverlays();
  document.getElementById('shotMode').hidden = true;
  if (name === 'post' && extra) {
    const known = posts.some(function (p) { return String(p.id) === String(extra); });
    if (known) openPost(extra, true);
    await refreshCache();
    if (seq !== navSeq) return;
    cacheReady = true;
    if (!posts.some(function (p) { return String(p.id) === String(extra); })) { navTo('home'); return; }
    openPost(extra, true, known);
    return;
  }
  if (!document.getElementById('page-' + name)) name = 'home';
  document.querySelectorAll('.page').forEach(function (p) { p.classList.remove('active'); });
  document.getElementById('page-' + name).classList.add('active');
  if (name === 'class') classKey = extra ? String(extra).toUpperCase().replace(/[^A-Z0-9]/g, '') || null : null;
  const tab = name === 'class' || name === 'paths' ? 'tools' : (name === 'timer' || name === 'schedule' || name === 'search' || name === 'alerts' || name === 'post') ? (name === 'timer' || name === 'schedule' ? 'tools' : 'home') : name;
  // The phone menu has no Transfer Stories tab: it lives under Boards there.
  const mtab = tab === 'stories' ? 'board' : tab;
  document.querySelectorAll('.navbtn').forEach(function (b) { b.classList.toggle('active', b.dataset.page === mtab); });
  document.querySelectorAll('.dn-item').forEach(function (b) { b.classList.toggle('active', b.dataset.page === tab); });

  const fab = document.getElementById('fab');
  const fabLabel = document.getElementById('fabLabel');
  if (name === 'home' || name === 'board') {
    fab.hidden = false;
    fabLabel.textContent = 'Write a post';
  } else if (name === 'stories') {
    fab.hidden = false;
    fabLabel.textContent = 'Write a story';
  } else if (name === 'professors' || name === 'class') {
    fab.hidden = REVIEWS_LOCKED;
    fabLabel.textContent = 'Write a review';
  } else {
    fab.hidden = true;
  }
  if (name === 'board') activeBoard = extra || 'all';
  window.scrollTo(0, 0);

  // Show what we already have right away, then refresh from the server.
  const before = dataSig();
  if (cacheReady) renderPage(name);
  await refreshCache();
  if (seq !== navSeq) return;
  const changed = !cacheReady || dataSig() !== before;
  cacheReady = true;
  const page = document.getElementById('page-' + name);
  const typing = document.activeElement && page.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
  if (changed && !typing) renderPage(name);
  if (name === 'class' && pendingReview) {
    const want = pendingReview;
    pendingReview = null;
    const card = Array.prototype.find.call(document.querySelectorAll('#page-class [data-review-id]'), function (x) { return x.dataset.reviewId === want; });
    if (card) { card.scrollIntoView({ block: 'start' }); card.classList.add('rv-flash'); setTimeout(function () { card.classList.remove('rv-flash'); }, 1600); }
  }
  if (name === 'alerts') await renderAlerts();
  renderAside();
  await updateAlertDot();
}

// Computer sidebar: a short "How it works" for newcomers.
function renderAside() {
  const aside = document.getElementById('asideStories');
  if (!aside) return;
  const step = function (n, b, t) { return '<div class="how-step"><span class="how-n">' + n + '</span><p><b>' + b + '</b> ' + t + '</p></div>'; };
  aside.innerHTML = step(1, 'You’re anonymous.', 'Posts show “Anonymous”, never your name.') +
    step(2, 'Ask or answer', 'about classes, transfers, and campus life.') +
    step(3, 'Plan ahead', 'with schedules and class paths.');
}

async function updateAlertDot() {
  const list = await Store.notifications();
  // Count the way the list shows them: all likes on one post are one notification.
  const n = alertItems(list).filter(function (it) { return it.unread; }).length;
  const dot = document.getElementById('alertDot');
  dot.hidden = !n;
  dot.textContent = n > 9 ? '9+' : String(n || '');
  document.getElementById('alertsBtn').setAttribute('aria-label', n ? 'Notifications, ' + n + ' unread' : 'Notifications');
}

// The same "Author / Anonymous N" label people see on the post itself.
function commentLabel(p, cid) {
  const map = {}; let n = 0, out = null;
  (p.comments || []).some(function (c) {
    let lab;
    if (c.authorId === p.authorId) lab = 'Author';
    else { if (!map[c.authorId]) map[c.authorId] = ++n; lab = 'Anonymous ' + map[c.authorId]; }
    if (String(c.id) === String(cid)) { out = { label: lab, text: c.text }; return true; }
    return false;
  });
  return out;
}
function alertItems(list) {
  const items = [], likeAt = {};
  list.forEach(function (n) {
    const kind = n.kind || (n.reviewId ? 'review_comment' : /replied/i.test(n.text || '') ? 'reply' : /liked/i.test(n.text || '') ? 'like' : 'comment');
    if (kind === 'like' && n.postId) {
      // All likes on one post become one line: "3 people liked your post".
      const k = String(n.postId);
      if (likeAt[k] != null) { const it = items[likeAt[k]]; it.count++; it.unread = it.unread || !n.read; it.ids.push(n.id); return; }
      likeAt[k] = items.length;
      items.push({ kind: kind, postId: n.postId, ts: n.ts, unread: !n.read, count: 1, ids: [n.id] });
      return;
    }
    items.push({ kind: kind, postId: n.postId, reviewId: n.reviewId, commentId: n.commentId, ts: n.ts, unread: !n.read, text: n.text, ids: [n.id] });
  });
  return items;
}
function alertHTML(it) {
  const p = it.postId ? posts.find(function (x) { return String(x.id) === String(it.postId); }) : null;
  let av, avCls = 'na-av', who, where = '', quote = '', board = '';
  if (it.kind === 'like') {
    av = '♥'; avCls += ' like';
    who = '<b>' + (it.count > 1 ? it.count + ' people' : 'Someone') + '</b> liked your post';
  } else if (it.kind === 'review_comment') {
    const r = profReviews.find(function (x) { return String(x.id) === String(it.reviewId); });
    av = '✎'; avCls += ' rev';
    who = '<b>Someone</b> commented on your review';
    if (r) { where = escapeHtml(r.prof) + (r.course ? ' · ' + escapeHtml(String(r.course).split(' · ')[0]) : ''); board = 'Professor review'; }
  } else {
    const c = p && it.commentId ? commentLabel(p, it.commentId) : null;
    const label = c ? c.label : 'Someone';
    av = label === 'Author' ? 'OP' : label === 'Someone' ? '💬' : label.split(' ')[1];
    if (label === 'Author') avCls += ' op';
    who = '<b>' + escapeHtml(label) + '</b> ' + (it.kind === 'reply' ? 'replied to your comment' : 'commented on your post');
    if (c && c.text) {
      const t = c.text.replace(/\s+/g, ' ').trim();
      quote = '“' + escapeHtml(t.length > 110 ? t.slice(0, 110) + '…' : t) + '”';
    }
  }
  if (p) { where = escapeHtml(p.title); board = escapeHtml(boardNames[p.board] || p.board); }
  if (!where && it.kind !== 'review_comment') where = '<span class="na-gone">Post no longer available</span>';
  return '<button type="button" class="na-item' + (it.unread ? ' unread' : '') + '" data-post-id="' + escapeHtml(it.postId || '') + '" data-review-id="' + escapeHtml(it.reviewId || '') + '" data-comment-id="' + escapeHtml(it.commentId || '') + '" data-nids="' + escapeHtml(it.ids.join(',')) + '">' +
    '<span class="' + avCls + '" aria-hidden="true">' + av + '</span>' +
    '<span class="na-body"><span class="na-who">' + who + '</span>' +
    (where ? '<span class="na-post">' + where + '</span>' : '') +
    (quote ? '<span class="na-quote">' + quote + '</span>' : '') +
    '<span class="na-time">' + escapeHtml(timeAgo(it.ts)) + (board ? ' · ' + board : '') + '</span></span>' +
    (it.unread ? '<span class="na-dot" aria-label="Unread"></span>' : '') + '</button>';
}
async function renderAlerts() {
  const list = await Store.notifications();
  const items = alertItems(list);
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const today = items.filter(function (it) { return it.ts >= start.getTime(); });
  const earlier = items.filter(function (it) { return it.ts < start.getTime(); });
  const anyUnread = items.some(function (it) { return it.unread; });
  const head = document.querySelector('#page-alerts .section-head');
  if (head) head.innerHTML = '<h2>Notifications</h2>' + (anyUnread ? '<button type="button" class="na-markall" data-mark-all>Mark all read</button>' : '');
  document.getElementById('alertsList').innerHTML = items.length
    ? (today.length ? '<p class="na-grp">Today</p>' + today.map(alertHTML).join('') : '') +
      (earlier.length ? '<p class="na-grp">Earlier</p>' + earlier.map(alertHTML).join('') : '')
    : emptyHTML('No notifications yet', 'Comments, replies and likes on your posts will show up here.');
}

async function renderSearch(q) {
  const res = await Store.search(q);
  const box = document.getElementById('searchResults');
  if (!q) {
    box.innerHTML = emptyHTML('Search the campus', 'Try a course code, professor, or transfer school.');
    return;
  }
  const chunks = [];
  if (res.posts.length) chunks.push('<h3 class="search-h">Posts</h3>' + res.posts.map(postHTML).join(''));
  if (res.stories.length) chunks.push('<h3 class="search-h">Stories</h3>' + res.stories.map(storyFullHTML).join(''));
  if (res.reviews.length) chunks.push('<h3 class="search-h">Reviews</h3>' + res.reviews.map(function (r) { return profFullHTML(r); }).join(''));
  box.innerHTML = chunks.join('') || emptyHTML('No matches', 'Try a different word.');
}
