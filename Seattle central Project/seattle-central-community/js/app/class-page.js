// class-page.js: Class page: before/after class path, requirements added by students, classes taken together.
// Part of the app script. All files in js/app/ share one scope, so they can use each other's
// functions and variables. Load order matters: see the <script> tags at the bottom of index.html.

// ================= Class page: path, requirements (added by students), taken together =================
const CONFIRM_VOTES = 3;
function linkStatus(l) {
  if (l.up >= CONFIRM_VOTES && l.up > l.down)
    return 'ok';
  if (l.down >= CONFIRM_VOTES && l.down > l.up) 
    return 'hidden';
  return 'sug';
}
function classInfo(key) {
  const e = courseIndex()[key];
  let code = e && e.code;
  if (!code) {
    const l = courseLinks.find(function (x) { 
      return x.fromKey === key || x.toKey === key; 
    }
  );
    if (l) code = l.fromKey === key ? l.fromCode : l.toCode;
  }
  if (!code) code = key.replace(/^([A-Z]+)(\d)/, '$1 $2');
  return { 
    key: key, 
    code: normCode(code), 
    name: (e && e.name) || '', 
    reviews: e ? e.reviews : [] 
  };
}
function shortName(key) {
  const i = classInfo(key);
  return { 
    code: i.code, 
    name: i.name 
  };
}
function bestLink(list, key) {
  const sj = subjOf(classInfo(key).code);
  return list.slice().sort(function (a, b) {
    return (b.up - a.up) || ((subjOf(b.fromCode) === sj) + (subjOf(b.toCode) === sj)) - ((subjOf(a.fromCode) === sj) + (subjOf(a.toCode) === sj)) || (a.ts - b.ts);
  })[0];
}
function seqPathHTML(key) {
  const ok = courseLinks.filter(function (l) { 
    return linkStatus(l) === 'ok'; 
  });
  const seen = {}; 
  seen[key] = 1;
  const back = [], 
  fwd = [];
  let cur = key;
  for (let i = 0; i < 3; i++) {
    const c = cur;
    const p = bestLink(ok.filter(function (l) { 
      return l.toKey === c && !seen[l.fromKey]; 
    }), key);
    if (!p) break;
    seen[p.fromKey] = 1; 
    back.unshift(p.fromKey); 
    cur = p.fromKey;
  }
  cur = key;
  for (let i = 0; i < 3; i++) {
    const c = cur;
    const n = bestLink(ok.filter(function (l) { 
      return l.fromKey === c && !seen[l.toKey]; }), key);
    if (!n) break;
    seen[n.toKey] = 1; 
    fwd.push(n.toKey); 
    cur = n.toKey;
  }
  if (!back.length && !fwd.length) {
    return '<div class="cls-card"><div class="cls-h"><h3>Class path</h3></div><p class="cls-empty">The path shows up once a class before or after this one is confirmed by ' + CONFIRM_VOTES + ' students.</p></div>';
  }
  function node(k, cur) {
    const s = shortName(k);
    return cur ? '<span class="seq-node cur" aria-current="true"><b>' + escapeHtml(s.code) + '</b><small>This class</small></span>'
      : '<button type="button" class="seq-node" data-class-open="' + escapeHtml(k) + '"><b>' + escapeHtml(s.code) + '</b>' + (s.name ? '<small>' + escapeHtml(s.name) + '</small>' : '') + '</button>';
  }
  const parts = back.map(function (k) { 
    return node(k);
  }).concat([node(key, true)]).concat(fwd.map(function (k) { 
    return node(k); 
  }));
  return '<div class="cls-card"><div class="cls-h"><h3>Class path</h3><span class="cls-src">Confirmed by students</span></div>' +
    '<div class="seq-path">' + parts.join('<span class="seq-arrow" aria-hidden="true">›</span>') + '</div>' +
    '<p class="cls-tip">Tap a class to open its page.</p></div>';
}
function linkRowHTML(l, side) {
  const otherKey = side === 'before' ? l.fromKey : l.toKey;
  const s = shortName(otherKey);
  const st = linkStatus(l);
  const guest = Store.guest;
  let count = l.up + ' said correct' + (l.down ? ' · ' + l.down + ' said not right' : '');
  if (st === 'sug' && l.up < CONFIRM_VOTES) count += ' · needs ' + (CONFIRM_VOTES - l.up) + ' more';
  let acts = '';
  if (CLASS_PATHS_LOCKED) {
    acts = l.mine ? '<span class="lk-mine">Your suggestion</span>' : '';
  } else if (l.mine) {
    acts = '<span class="lk-mine">Your suggestion</span><button class="text-action danger" type="button" data-ldel="' + escapeHtml(l.id) + '">Delete</button>';
  } else {
    acts = '<button type="button" class="vote-btn' + (l.myVote > 0 ? ' on' : '') + '" data-lvote="1" data-id="' + escapeHtml(l.id) + '" aria-pressed="' + (l.myVote > 0) + '">✓ Correct</button>' +
      '<button type="button" class="vote-btn no' + (l.myVote < 0 ? ' on' : '') + '" data-lvote="-1" data-id="' + escapeHtml(l.id) + '" aria-pressed="' + (l.myVote < 0) + '">✕ Not right</button>';
  }
  const src = /^https?:\/\//i.test(l.source || '') ? '<a class="lk-src" href="' + escapeHtml(l.source) + '" target="_blank" rel="noopener noreferrer nofollow">Has source ↗</a>' : '';
  return '<div class="lk-item"><div class="lk-top"><button type="button" class="lk-class" data-class-open="' + escapeHtml(otherKey) + '"><b>' + escapeHtml(s.code) + '</b>' + (s.name ? ' <span>' + escapeHtml(s.name) + '</span>' : '') + '</button>' +
    '<span class="lk-st ' + st + '">' + (st === 'ok' ? '✓ Confirmed' : 'Suggested') + '</span></div>' +
    (l.note ? '<div class="lk-note">' + escapeHtml(l.note) + '</div>' : '') +
    '<div class="lk-bot"><span class="lk-count">' + escapeHtml(count) + '</span>' + src + '</div>' +
    '<div class="lk-acts">' + acts + (l.mine || guest ? '' : '<button class="text-action" type="button" data-report="course_link" data-id="' + escapeHtml(l.id) + '">Report</button>') + '</div></div>';
}
function sortLinks(list) {
  const rank = { ok: 0, sug: 1, hidden: 2 };
  return list.slice().sort(function (a, b) { return (rank[linkStatus(a)] - rank[linkStatus(b)]) || (b.up - a.up) || (a.ts - b.ts); });
}
function tagShare(key, tag) {
  const e = courseIndex()[key];
  const tagged = (e ? e.reviews : []).filter(function (r) { 
    return (r.tags || []).length; 
  });
  if (tagged.length < 2) 
    return 0;
  return tagged.filter(function (r) { 
    return r.tags.indexOf(tag) >= 0; 
  }).length / tagged.length;
}
function togetherHTML(key) {
  if (Store.guest) 
    return '';
  const counts = {};
  let plansWith = 0;
  plans.forEach(function (p) {
    let had = false;
    const seen = {};
    (p.quarters || []).forEach(function (q) {
      const keys = (q.classes || []).map(function (c) { 
        return codeKey(c.code); 
      }).filter(Boolean);
      if (keys.indexOf(key) < 0) return;
      had = true;
      keys.forEach(function (k) { 
        if (k !== key && !seen[k]) { 
        seen[k] = 1; 
        counts[k] = (counts[k] || 0) + 1; 
      } 
      });
    });
    if (had) plansWith++;
  });
  const rows = Object.keys(counts).filter(function (k) { 
    return counts[k] >= 3; 
  })
    .sort(function (a, b) { 
      return counts[b] - counts[a] || a.localeCompare(b); 
    }).slice(0, 5);
  const heavyHere = tagShare(key, 'Heavy workload') >= 0.5;
  const body = rows.length ? rows.map(function (k) {
    const s = shortName(k);
    let chip = '';
    if (heavyHere && tagShare(k, 'Heavy workload') >= 0.5) chip = '<span class="lk-st warn">Both heavy workload</span>';
    else if (tagShare(k, 'Light workload') >= 0.5) chip = '<span class="lk-st ok">Light workload</span>';
    return '<div class="tg-row"><button type="button" class="lk-class" data-class-open="' + escapeHtml(k) + '"><b>' + escapeHtml(s.code) + '</b>' + (s.name ? ' <span>' + escapeHtml(s.name) + '</span>' : '') + '</button>' +
      '<span class="tg-n">in ' + counts[k] + ' plans ' + chip + '</span></div>';
  }).join('') + '<p class="cls-tip">From ' + plural(plansWith, 'Course work plan') + ' students shared. Names are never shown.</p>'
    : '<p class="cls-empty">Not enough shared plans yet. A class shows up here once 3 or more Course work plans take it in the same quarter as this one.</p>';
  return '<div class="cls-card"><div class="cls-h"><h3>Often taken in the same quarter</h3><span class="cls-src">From student plans</span></div>' + body + '</div>';
}
function renderClassPage() {
  const el = document.getElementById('page-class');
  if (!el) return;
  const key = classKey;
  if (!key) { el.innerHTML = emptyHTML('Class not found', 'Pick a class from Professor Reviews.'); 
    return; }
  const info = classInfo(key);
  const revs = recent(info.reviews);
  const profs = [];
  revs.forEach(function (r) { 
    const n = canonicalProfName(r.prof); 
    if (profs.indexOf(n) < 0) profs.push(n); 
  });
  const before = sortLinks(courseLinks.filter(function (l) { 
    return l.toKey === key && linkStatus(l) !== 'hidden'; 
  }));
  const after = sortLinks(courseLinks.filter(function (l) { 
    return l.fromKey === key && linkStatus(l) !== 'hidden'; 
  }));
  el.innerHTML =
    '<div class="post-detail-head"><button class="back-btn" type="button" data-go="professors">Back</button></div>' +
    '<div class="cls-head"><h2>' + escapeHtml(info.code) + (info.name ? ' · ' + escapeHtml(info.name) : '') + '</h2>' +
    '<div class="cls-meta">' + plural(revs.length, 'review') + (profs.length ? ' · ' + escapeHtml(profs.slice(0, 3).join(', ')) + (profs.length > 3 ? ' +' + (profs.length - 3) : '') : '') + '</div></div>' +
    seqPathHTML(key) +
    '<div class="cls-card"><div class="cls-h"><h3>Before this class</h3><span class="cls-src">Added by students</span></div>' +
    (before.map(function (l) { 
      return linkRowHTML(l, 'before'); }).join('') || '<p class="cls-empty">Nobody has added a class yet. Know what you need first?</p>') +
    (CLASS_PATHS_LOCKED ? '' : '<button type="button" class="lk-add" data-ladd="before">+ Add a class needed before</button>') + '</div>' +
    '<div class="cls-card"><div class="cls-h"><h3>After this class</h3><span class="cls-src">Added by students</span></div>' +
    (after.map(function (l) { 
      return linkRowHTML(l, 'after'); }).join('') || '<p class="cls-empty">Nobody has added a next class yet.</p>') +
    (CLASS_PATHS_LOCKED ? '' : '<button type="button" class="lk-add" data-ladd="after">+ Add a class that comes after</button>') + '</div>' +
    '<p class="cls-tip cls-disclaimer">Added and checked by students, not official. Always confirm with an advisor or the course catalog.</p>' +
    togetherHTML(key) +
    '<div class="section-head"><h2>Reviews (' + revs.length + ')</h2></div>' +
    (REVIEWS_LOCKED ? reviewsSoonHTML() : '') +
    '<div class="prof-list">' + (revs.map(function (r) { 
      return profFullHTML(r, true); }).join('') ||
      (REVIEWS_LOCKED ? emptyHTML('No reviews yet', 'Professor reviews are coming soon.') : emptyHTML('No reviews yet', 'Be the first to review this class.', 'Write a review', 'review-class'))) + '</div>' +
    (revs.length && !REVIEWS_LOCKED ? '<div class="cls-write"><button class="btn btn-primary" type="button" data-empty-action="review-class">Write a review for this class</button></div>' : '') +
    guestFoot();
}
function openLinkModal(side) {
  const info = classInfo(classKey);
  fillCourseList();
  let sideNow = side === 'after' ? 'after' : 'before';
  const o = cwModal(
    '<h3>Add a requirement</h3>' +
    '<p class="aside-copy" style="margin:0 0 4px">For <b>' + escapeHtml(info.code) + '</b>, this class is</p>' +
    '<div class="q-pills cw-two" id="lkSide"><button type="button" class="q-pill' + (sideNow === 'before' ? ' on' : '') + '" data-s="before">Needed before</button>' +
    '<button type="button" class="q-pill' + (sideNow === 'after' ? ' on' : '') + '" data-s="after">Comes after</button></div>' +
    '<label for="lkCode">Class</label><input type="text" id="lkCode" list="courseCodeList" maxlength="20" autocomplete="off" placeholder="e.g. MATH 142">' +
    '<label for="lkNote">Note (optional)</label><input type="text" id="lkNote" maxlength="120" placeholder="e.g. 2.0 or higher, or placement">' +
    '<label for="lkSrc">Source link (optional)</label><input type="url" id="lkSrc" maxlength="300" placeholder="Paste a catalog link">' +
    '<p class="pk-note">Other students check it. ' + CONFIRM_VOTES + ' "Correct" votes make it confirmed.</p>' +
    '<p class="form-error" id="lkErr"></p>' +
    '<div class="modal-actions"><button class="btn btn-ghost" type="button" id="lkCancel">Cancel</button><button class="btn btn-primary" type="button" id="lkSave">Add</button></div>');
  o.querySelector('#lkSide').onclick = function (e) {
    const b = e.target.closest('.q-pill'); 
    if (!b) 
      return;
    sideNow = b.dataset.s;
    o.querySelectorAll('#lkSide .q-pill').forEach(function (x) { 
      x.classList.toggle('on', x === b); 
    });
  };
  o.querySelector('#lkCancel').onclick = function () {
     o.remove(); 
    };
  const err = o.querySelector('#lkErr');
  o.querySelectorAll('input').forEach(function (i) { 
    i.addEventListener('input', function () { 
      err.textContent = ''; 
    }); 
  });
  o.querySelector('#lkSave').onclick = function () {
    busy(this, async function () {
      const raw = o.querySelector('#lkCode').value;
      const code = normCode(raw);
      if (!/\d/.test(code)) { err.textContent = 'Please write a course code, like MATH 142.'; o.querySelector('#lkCode').focus(); return; }
      const known = courseIndex()[codeKey(code)];
      const other = known && known.code ? known.code : code;
      const r = await Store.addCourseLink({
        fromCode: sideNow === 'before' ? other : info.code,
        toCode: sideNow === 'before' ? info.code : other,
        note: o.querySelector('#lkNote').value,
        source: o.querySelector('#lkSrc').value
      });
      if (!r || r.ok === false) { 
        err.textContent = (r && r.error) || 'Could not add. Please try again.'; 
        return; 
      }
      o.remove();
      try { 
        courseLinks = await Store.listCourseLinks(); 

      } catch (e2) {}
      renderClassPage();
      showToast('Added. It shows as Suggested until ' + CONFIRM_VOTES + ' students confirm it.');
    });
  };
  setTimeout(function () { 
    o.querySelector('#lkCode').focus(); 
  }, 50);
}
function openReviewOnClass(r) {
  if (!r) { showToast('That review was deleted.'); 
    return; }
  const k = courseOpenAttr(r);
  rvOpen.add(String(r.id));
  markSeen(r);
  if (!k) { 
    navTo('professors'); 
    return; 
  }
  pendingReview = String(r.id);
  if (hashPage().name === 'class' && classKey === k) { 
    goPage('class', k); 
    return; 
  }
  navTo('class', k);
}
