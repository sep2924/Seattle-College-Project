// core.js: Shared basics: settings, app state, small helpers, likes, post/story/review cards, review comments, feed helpers.
// Part of the app script. All files in js/app/ share one scope, so they can use each other's
// functions and variables. Load order matters: see the <script> tags at the bottom of index.html.

const Store = window.SCCStore;
const CONFIG = window.SCC_CONFIG;

function escapeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function linkify(text) {
  // Match raw text so query separators remain intact. Escape every piece when rendering.
  const source = String(text ?? '');
  const candidates = /(^|[\s([{"'<])(https?:\/\/[^\s<>"'\u0000-\u001f\u007f]+)/gi;
  const opening = { ')': '(', ']': '[', '}': '{' };
  let html = '';
  let cursor = 0;
  for (const match of source.matchAll(candidates)) {
    const [, boundary, candidate] = match;
    // Preserve balanced URL delimiters, including parentheses in paths and IPv6 brackets.
    let url = candidate;
    while (url) {
      url = url.replace(/[.,!?;:]+$/, '');
      const end = url.slice(-1);
      if (!opening[end] || url.split(end).length <= url.split(opening[end]).length) break;
      url = url.slice(0, -1);
    }

    const start = match.index + boundary.length;
    html += escapeHtml(source.slice(cursor, start));
    cursor = start + candidate.length;
    let parsed;
    if (/^https?:\/\/[^/\\?#]/i.test(url) && !url.includes('\\')) {
      try { parsed = new URL(url); } catch (error) { /* Keep malformed URLs as text. */ }
    }
    // Validate the protocol, then escape the normalized destination and visible label independently.
    html += parsed && (parsed.protocol === 'http:' || parsed.protocol === 'https:')
      ? '<a class="user-link" href="' + escapeHtml(parsed.href) +
        '" target="_blank" rel="noopener noreferrer nofollow ugc">' + escapeHtml(url) +
        '</a>' + escapeHtml(candidate.slice(url.length))
      : escapeHtml(candidate);
  }
  return html + escapeHtml(source.slice(cursor));
}

const boardNames = Store.boardNames;
// Professor reviews are read-only for now. Set to false to open writing, comments and class requirements again.
const REVIEWS_LOCKED = true;
// Class paths (what to take before/after a class) work on their own, whatever REVIEWS_LOCKED is.
const CLASS_PATHS_LOCKED = false;
const REVIEWS_SOON_MSG = 'New reviews, comments and class requirements are paused while we improve professor reviews. You can still read everything here.';
if (REVIEWS_LOCKED) {
  document.querySelectorAll('.dn-item[data-page="professors"], .navbtn[data-page="professors"]').forEach(function (btn) {
    const t = 
    document.createElement('span'); 
    t.className = 'soon-tag'; 
    t.textContent = 'Soon'; 
    btn.appendChild(t);
  });
}
function reviewsSoonHTML() {
  return '<div class="rv-soon" role="status"><div class="rv-soon-l">🔒 Coming soon</div><b>New reviews are paused for now</b>' +
    '<p>We\'re improving professor reviews. You can still read the reviews below. Writing and commenting will open again soon.</p></div>';
}
let posts = [];
let stories = [];
let profReviews = [];
let activeBoard = 'all';
let lastPage = 'home';
let lastHash = '#home';
let openPostId = null;
let editingCommentIndex = null;
let replyTo = null; // { postId, id, label } while replying to a comment
// "New since your last visit": the time this browser last had the site open (kept for the whole tab session).
let prevVisit = 0;
try {
  const sv = sessionStorage.getItem('scc-prev-visit');
  if (sv !== null) prevVisit = Number(sv) || 0;
  else { 
    prevVisit = Number(localStorage.getItem('scc-last-visit')) || 0; 
    sessionStorage.setItem('scc-prev-visit', 
      String(prevVisit)); 
    }
  localStorage.setItem(
    'scc-last-visit', 
    String(Date.now())
  );
} catch (e) {}

window.addEventListener('pagehide', function () { 
  try { 
    localStorage.setItem(
      'scc-last-visit', 
      String(Date.now())
    ); 
  } catch (e) {} 
}
);
let editingPostId = null;
let reportTarget = null;
let tSession = 0;
let tInterval = null;
let pulseIndex = 0;
let onboardStep = 0;
let cache = { posts: [], stories: [], reviews: [] };
let reviewComments = [];
let courseLinks = [];
let classKey = null;
let pendingReview = null;
let rcEditing = null;
let editingReviewId = null;
const rvOpen = new Set();

const pulseFeed = [
  'Welcome to Seattle Central Community',
  'Posts are anonymous — be kind',
  'Sample cards are labeled until classmates start posting'
];

function account() { 
  return Store.getPrivate(); 
}

// Close every open popup (used when the page changes or Escape is pressed).
function closeOverlays() {
  document.querySelectorAll('.modal-overlay.show').forEach(function (o) {
    if (o.classList.contains('cw-overlay')) o.remove(); 
    else o.classList.remove('show');
  });
  editingPostId = null;
}
// Stop double taps from sending the same thing twice.
async function busy(btn, fn) {
  if (!btn || btn.dataset.busy === '1') 
    return;
  btn.dataset.busy = '1'; 
  btn.disabled = true;
  try { 
    await fn(); 
  } finally { 
    btn.dataset.busy = ''; 
    btn.disabled = false; 
  }
}
document.addEventListener('keydown', function (e) {
  if (e.key !== 'Escape') 
    return;
  const open = document.querySelectorAll('.modal-overlay.show');
  if (!open.length) 
    return;
  const top = open[open.length - 1];
  if (top.classList.contains('cw-overlay')) top.remove(); 
  else top.classList.remove('show');
});
function saveAccount() { Store.savePrivate(); }
// Drop empty lines at the start and end, but keep the first line's indent.
function keepIndent(v) { 
  return String(v || '').replace(/^(\s*\n)+/, '').replace(/\s+$/, ''); 
}

function timeAgo(ts) {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) 
    return 'now';
  if (s < 3600) 
    return Math.floor(s / 60) + 'm';
  if (s < 86400) 
    return Math.floor(s / 3600) + 'h';
  return Math.floor(s / 86400) + 'd';
}

function sampleBadge(item) {
  return item && item.isSample ? '<span class="sample-badge">Sample</span>' : '';
}

function likeBtnHTML(p) {
  return '<button type="button" class="like-btn' + (p.liked ? ' on' : '') + '" data-like="' + escapeHtml(p.id) + '" aria-pressed="' + (p.liked ? 'true' : 'false') + '" aria-label="Like">' + (p.liked ? '♥ ' : '♡ ') + (p.likes || 0) + '</button>';
}
function setLikeUI(id, liked, n) {
  document.querySelectorAll('[data-like]').forEach(function (b) {
    if (String(b.dataset.like) !== String(id)) 
      return;
    b.classList.toggle('on', liked);
    b.setAttribute('aria-pressed', liked ? 'true' : 'false');
    b.textContent = (liked ? '♥ ' : '♡ ') + n;
  });
}
async function toggleLike(id) {
  if (Store.guest) { showGuestPrompt(); 
    return; 
  }
  const p = posts.find(function (x) { 
    return String(x.id) === String(id); 
  });
  if (!p) 
    return;
  const was = !!p.liked, before = p.likes || 0;
  p.liked = !was; 
  p.likes = Math.max(0, before + (was ? -1 : 1));
  setLikeUI(id, p.liked, p.likes);
  const r = await Store.toggleLike(id, was);
  if (r && r.ok === false) {
    p.liked = was; 
    p.likes = before; 
    setLikeUI(id, was, before);
    alert('Could not save your like: ' + r.error);
  }
}
// Hot posts: most likes in the last 7 days (at least 1 like).
function hotPosts() {
  const since = Date.now() - 7 * 86400000;
  return posts.filter(function (p) { 
    return p.ts >= since && (p.likes || 0) >= 1; 
  })
    .sort(function (a, b) { 
      return (b.likes - a.likes) || (b.ts - a.ts); 
    }).slice(0, 3);
}
function hotHTML() {
  const list = hotPosts();
  if (!list.length) 
    return '';
  const top = list[0];
  return '<div class="hot-wrap"><div class="hot-head"><h2>Hot posts</h2><span class="hot-flame">THIS WEEK</span></div>' +
    '<div class="hot-main hot-item" data-post-id="' + escapeHtml(top.id) + '" role="button" tabindex="0"><div class="tag">' + escapeHtml(boardNames[top.board] || top.board) + '</div>' +
    '<h3>' + escapeHtml(top.title) + '</h3><p>' + escapeHtml((top.body || '').slice(0, 110)) + ((top.body || '').length > 110 ? '…' : '') + '</p>' +
    '<div class="f">' + likeBtnHTML(top) + '<span>' + commentsLabel(top) + '</span></div></div>' +
    list.slice(1).map(function (p, i) {
      return '<div class="hot-row hot-item" data-post-id="' + escapeHtml(p.id) + '" role="button" tabindex="0"><span class="n">' + (i + 2) + '</span><span class="t">' + escapeHtml(p.title) + '</span><span class="l">♥ ' + (p.likes || 0) + '</span></div>';
    }).join('') + '</div>';
}

function commentsLabel(p) {
  const n = p.commentCount != null ? p.commentCount : (p.comments || []).length;
  return n === 1 ? '1 comment' : n + ' comments';
}
function postHTML(p) {
  return `<article class="post" data-post-id="${escapeHtml(p.id)}">
      <div class="post-meta"><span class="post-tag">${escapeHtml(boardNames[p.board] || p.board)}</span><span>·</span><span>Seattle Central</span><span>·</span><span>${escapeHtml(timeAgo(p.ts))}</span>${sampleBadge(p)}</div>
      <h3 class="post-title">${escapeHtml(p.title)}</h3>
      <p class="post-body">${linkify(p.body)}</p>
      <div class="post-foot">${likeBtnHTML(p)}<span>${commentsLabel(p)}</span></div>
    </article>`;
}

function storyCardHTML(s) {
  return `<article class="story-card">
      <div class="story-route">${escapeHtml(s.from)}<span class="arrow">→</span>${escapeHtml(s.to)}</div>
      <h3>${escapeHtml(s.major)}</h3>
      <div class="story-stat">GPA ${escapeHtml(s.gpa)}</div>
      ${sampleBadge(s)}
      <p>${escapeHtml((s.text || '').slice(0, 80))}${(s.text || '').length > 80 ? '…' : ''}</p>
    </article>`;
}

function storyFullHTML(s) {
  const saved = account().savedStoryIds.indexOf(s.id) >= 0;
  const mine = Store.currentUser() && s.authorId === Store.currentUser().userId;
  return `<article class="story-full">
      <div class="story-route">${escapeHtml(s.from)}<span class="arrow">→</span>${escapeHtml(s.to)}</div>
      <h3>${escapeHtml(s.major)}</h3>
      <div class="stats-row"><div class="story-stat">GPA ${escapeHtml(s.gpa)}</div><span class="story-time">${escapeHtml(timeAgo(s.ts))}</span>${sampleBadge(s)}</div>
      <p class="ut">${escapeHtml(s.text)}</p>
      ${Store.guest ? '' : `<div class="safety-row">
        <button class="story-save-btn ${saved ? 'saved' : ''}" type="button" data-story-id="${escapeHtml(s.id)}">${saved ? '★ Saved' : '☆ Save'}</button>
        ${mine ? '' : `<button class="text-action" type="button" data-report="story" data-id="${escapeHtml(s.id)}">Report</button>
        <button class="text-action danger" type="button" data-block="story" data-id="${escapeHtml(s.id)}">Block</button>`}
      </div>`}
    </article>`;
}

function starString(rating) {
  const full = Math.round(rating);
  return '★'.repeat(full) + '☆'.repeat(5 - full);
}

// ================= Review tags + comments on reviews =================
const REVIEW_TAGS = [
  'Would take again', 
  'Wouldn’t take again', 
  'Easy grader',
   'Tough grader', 
   'Textbook needed',
  'Heavy workload', 
  'Light workload', 
  'Online-friendly', 
  'Attendance matters'];
const TAG_OPPOSITE = {
  'Would take again': 'Wouldn’t take again', 
  'Wouldn’t take again': 'Would take again',
  'Easy grader': 'Tough grader', 
  'Tough grader': 'Easy grader',
  'Heavy workload': 'Light workload', 
  'Light workload': 'Heavy workload'
};
const MAX_TAGS = 5;
function tagsHTML(r) {
  const tags = (r.tags || []).filter(function (t) { 
    return REVIEW_TAGS.indexOf(t) >= 0; 
  });
  if (!tags.length) return '';
  return '<div class="rv-tags">' + tags.map(function (t) {
    const neg = t === 'Wouldn’t take again' || t === 'Tough grader' || t === 'Heavy workload';
    return '<span class="rv-tag' + (neg ? ' warn' : '') + '">' + escapeHtml(t) + '</span>';
  }).join('') + '</div>';
}
function myId() { const u = Store.currentUser(); 
  return u && !Store.guest ? u.userId : null; 
}
function isMineReview(r) { 
  return !!(myId() && r && r.authorId === myId()); 
}
function reviewKey(r) { 
  return codeKey(parseCourse(r.course).code); 
}
function courseOpenAttr(r) {
  const k = reviewKey(r);
  return k && k !== 'COURSE' && /\d/.test(k) ? k : '';
}
function attachComments() {
  const by = {};
  reviewComments.forEach(function (c) { 
    (by[c.reviewId] = by[c.reviewId] || []).push(c); 
  });
  // Copies, so comments never get saved inside the review itself.
  cache.reviews = profReviews = profReviews.map(function (r) { 
    return Object.assign({}, r, { 
      comments: by[r.id] || [] 
    }); 
  });
}
async function loadReviewComments() {
  try { 
    reviewComments = await Store.listReviewComments(); 
  } catch (e) { 
    reviewComments = []; 
  }
  attachComments();
}
function seenMap() { 
  const a = account();
  a.seenRc = a.seenRc || {}; 
  return a.seenRc; 
}
function newCount(r) { 
  return Math.max(0, (r.comments || []).length - (seenMap()[r.id] || 0)); 
}
function markSeen(r) {
  if (!isMineReview(r)) 
    return;
  const n = (r.comments || []).length;
  if (seenMap()[r.id] !== n) { 
    seenMap()[r.id] = n; 
    saveAccount(); 
  }
}
function rcLabeler(r) {
  const map = {}; 
  let n = 0;
  return function (c) {
    if (c.who) 
      return c.who;
    if (c.authorId && c.authorId === r.authorId) 
      return 'Author';
    if (!map[c.authorId]) map[c.authorId] = ++n;
    return 'Anonymous ' + map[c.authorId];
  };
}
function rvInnerHTML(r) {
  const id = String(r.id);
  const list = r.comments || [];
  const open = rvOpen.has(id);
  const n = list.length;
  let h = '<div class="rv-foot"><button type="button" class="rv-toggle" data-rv-toggle="' + escapeHtml(id) + '" aria-expanded="' + (open ? 'true' : 'false') + '">' +
    (n ? plural(n, 'comment') : 'Comment') + ' <span aria-hidden="true">' + (open ? '▴' : '▾') + '</span></button>' +
    (isMineReview(r) && newCount(r) && !open ? '<span class="rv-new">' + newCount(r) + ' new</span>' : '') + '</div>';
  if (!open) return h;
  const me = myId();
  const label = rcLabeler(r);
  const iWrote = isMineReview(r);
  h += '<div class="rv-thread">';
  if (!n && !REVIEWS_LOCKED) h += '<p class="rv-none">No comments yet. Ask the reviewer a question.</p>';
  list.forEach(function (c) {
    const who = label(c);
    const own = !!(me && c.authorId === me);
    const av = who === 'Author' ? 'A' : (who.split(' ')[1] || '?');
    h += '<div class="comment rc' + (c.helpful ? ' rc-helpful' : '') + '" data-rc="' + escapeHtml(c.id) + '"><div class="c-avatar">' + escapeHtml(av) + '</div><div class="c-body">' +
      '<div class="c-name">' + escapeHtml(who) + (own ? ' (you)' : '') + (c.helpful ? ' <span class="rc-badge">✓ Helpful answer</span>' : '') + '</div>';
    if (rcEditing === c.id && own) {
      h += '<input type="text" class="c-edit-input" maxlength="1000" data-rc-input="' + escapeHtml(c.id) + '" value="' + escapeHtml(c.text) + '" aria-label="Edit your comment">' +
        '<div class="comment-edit-actions"><button class="text-action" type="button" data-rc-save="' + escapeHtml(c.id) + '">Save</button>' +
        '<button class="text-action" type="button" data-rc-cancel="' + escapeHtml(id) + '">Cancel</button></div>';
    } else {
      h += '<div class="c-text">' + linkify(c.text) + '</div>' +
        '<div class="c-time">' + escapeHtml(c.ts ? timeAgo(c.ts) : '') + (c.edited ? ' · edited' : '') + '</div>';
      const acts = [];
      if (own) {
        acts.push('<button class="text-action" type="button" data-rc-edit="' + escapeHtml(c.id) + '">Edit</button>');
        acts.push('<button class="text-action danger" type="button" data-rc-del="' + escapeHtml(c.id) + '">Delete</button>');
      } else if (me) {
        if (iWrote) acts.push('<button class="text-action rc-help-btn" type="button" data-rc-help="' + escapeHtml(c.id) + '">' + (c.helpful ? 'Unmark helpful' : '✓ Mark helpful') + '</button>');
        acts.push('<button class="text-action" type="button" data-report="review_comment" data-id="' + escapeHtml(c.id) + '">Report</button>');
        acts.push('<button class="text-action danger" type="button" data-block="review_comment" data-id="' + escapeHtml(c.id) + '">Block</button>');
      }
      if (acts.length) h += '<div class="comment-actions">' + acts.join('') + '</div>';
    }
    h += '</div></div>';
  });
  h += REVIEWS_LOCKED
    ? '<p class="rv-paused">Comments are paused for now. Coming soon.</p>'
    : Store.guest
    ? '<button class="btn btn-ghost rv-login" type="button" data-guest-auth="login">Log in to comment</button>'
    : '<div class="rv-input"><input type="text" maxlength="1000" placeholder="Add a comment…" data-rv-input="' + escapeHtml(id) + '" aria-label="Add a comment"><button type="button" data-rv-send="' + escapeHtml(id) + '">Post</button></div>';
  return h + '</div>';
}
function rvWrapHTML(r) {
  return '<div class="rv-wrap" data-rv="' + escapeHtml(String(r.id)) + '">' + rvInnerHTML(r) + '</div>';
}
function refreshThread(reviewId) {
  const r = profReviews.find(function (x) { return String(x.id) === String(reviewId); });
  if (!r) return;
  const sel = '[data-rv="' + (window.CSS && CSS.escape ? CSS.escape(String(reviewId)) : String(reviewId)) + '"]';
  document.querySelectorAll(sel).forEach(function (el) { 
    el.innerHTML = rvInnerHTML(r); 
  });
}
function reviewActionsHTML(r) {
  if (Store.guest) return '';
  if (isMineReview(r)) {
    return '<div class="safety-row"><button class="text-action" type="button" data-rv-edit="' + escapeHtml(r.id) + '">Edit</button>' +
      '<button class="text-action danger" type="button" data-rv-del="' + escapeHtml(r.id) + '">Delete</button></div>';
  }
  return '<div class="safety-row"><button class="text-action" type="button" data-report="review" data-id="' + escapeHtml(r.id) + '">Report</button>' +
    '<button class="text-action danger" type="button" data-block="review" data-id="' + escapeHtml(r.id) + '">Block</button></div>';
}

function profCardHTML(r) {
  return `<article class="prof-card">
      <div class="rating-row"><span class="rating-score">${Number(r.rating).toFixed(1)}</span><span class="rating-stars">${starString(r.rating)}</span></div>
      <h3>${escapeHtml(r.prof)}</h3>
      <div class="dept">${escapeHtml(r.course)} · ${escapeHtml(r.quarter)}</div>
      ${sampleBadge(r)}
      <p>${escapeHtml((r.text || '').slice(0, 70))}${(r.text || '').length > 70 ? '…' : ''}</p>
    </article>`;
}

function profFullHTML(r, hideCourse) {
  const ck = courseOpenAttr(r);
  const course = hideCourse ? '' : (ck
    ? `<button type="button" class="dept dept-link" data-class-open="${escapeHtml(ck)}">${escapeHtml(r.course)} <span aria-hidden="true">›</span></button>`
    : `<div class="dept">${escapeHtml(r.course)}</div>`);
  return `<article class="prof-full" data-review-id="${escapeHtml(r.id)}">
      <div class="head-row">
        <div>
          <h3>${escapeHtml(r.prof)}</h3>
          ${course}
        </div>
        <div class="rating-row"><span class="rating-score">${Number(r.rating).toFixed(1)}</span></div>
      </div>
      <div class="review-meta"><span>${escapeHtml(r.quarter)}</span><span>·</span><span>${escapeHtml(timeAgo(r.ts))}${r.edited ? ' · edited' : ''}</span>${isMineReview(r) ? '<span class="cw-mine">Your review</span>' : ''}${sampleBadge(r)}</div>
      ${tagsHTML(r)}
      <p class="ut">${escapeHtml(r.text)}</p>
      ${reviewActionsHTML(r)}
      ${rvWrapHTML(r)}
    </article>`;
}

function emptyHTML(title, body, actionLabel, actionPage) {
  return `<div class="empty">
      <h4>${escapeHtml(title)}</h4>
      <p>${escapeHtml(body)}</p>
      ${actionLabel ? `<button class="btn btn-primary empty-action" type="button" data-empty-action="${escapeHtml(actionPage || '')}">${escapeHtml(actionLabel)}</button>` : ''}
    </div>`;
}

function feedItemHTML(item) {
  if (item.kind === 'post') return postHTML(item.data);
  if (item.kind === 'story') {
    return `<article class="feed-card" data-go="stories">${storyCardHTML(item.data)}</article>`;
  }
  const ck = courseOpenAttr(item.data);
  return ck
    ? `<article class="feed-card" data-class-open="${escapeHtml(ck)}" role="button" tabindex="0">${profCardHTML(item.data)}</article>`
    : `<article class="feed-card" data-go="professors">${profCardHTML(item.data)}</article>`;
}

async function refreshCache() {
  cache.posts = posts = await Store.listPosts();
  cache.stories = stories = await Store.listStories();
  cache.reviews = profReviews = await Store.listReviews();
  try { 
    plans = await Store.listPlans(); 
  } catch (e) {
    plans = []; 
  }
  await loadReviewComments();
  try { 
    courseLinks = await Store.listCourseLinks(); 
  } catch (e) { 
    courseLinks = []; 
  }
  try { 
    announcement = await Store.latestAnnouncement(); 
  } catch (e) { 
    announcement = null; 
  }
}

function mixedFeed() {
  const items = [];
  posts.forEach(function (p) { 
    items.push({ 
      kind: 'post', ts: 
      p.ts, 
      data: p }); 
  }
);
  stories.forEach(function (s) { 
    items.push({ 
      kind: 'story', 
      ts: s.ts, 
      data: s }); 
  }
);
  profReviews.forEach(function (r) { 
    items.push({ 
      kind: 'review', 
      ts: r.ts, 
      data: r }); 
  }
);
  items.sort(function (a, b) { 
    return b.ts - a.ts; 
  });
  return items;
}
