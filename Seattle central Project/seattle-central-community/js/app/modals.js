// modals.js: Write/edit pop-ups: new post, edit post, transfer story, professor review, My Page pop-up.
// Part of the app script. All files in js/app/ share one scope, so they can use each other's
// functions and variables. Load order matters: see the <script> tags at the bottom of index.html.

const BOARD_HINTS = {
  free: { t: 'What’s on your mind?', b: 'Share details…', chips: ['Quick question:', 'Does anyone else…', 'Looking for…'] },
  transfer: { t: 'Ask your transfer question in one line', b: 'Which school and major? When are you applying? What have you done so far?', chips: ['I’m applying to…', 'My major is…', 'My GPA is around…'] },
  courseplan: { t: 'Ask your question in one line', b: 'Which classes? Which quarter? What’s your major?', chips: ['My major is…', 'I’m planning to take…', 'Is this too much?'] },
  info: { t: 'What do you want to share? (deadline, event, tip)', b: 'What is it, when, and where? Add a link if you have one.', chips: ['When:', 'Where:', 'Link:'] },
  dreams: { t: 'What’s your dream?', b: 'Where do you want to be in a few years, and what are you doing to get there?', chips: ['My dream is…', 'Right now I’m…', 'My next step is…'] },
  events: { t: 'What class do you need help with, or what can you tutor?', b: 'Class, times that work for you, online or on campus…', chips: ['I need help with…', 'I can tutor…', 'Times that work:'] },
  confess: { t: 'What are you sharing? (e.g. MATH 151 study guide)', b: 'Describe your notes, study guide, or practice test. You can paste a link to the file.', chips: ['Class:', 'What it covers:', 'Link:'] }
};
function syncBoardHint() {
  const h = BOARD_HINTS[document.getElementById('modalBoard').value];
  document.getElementById('modalTitleInput').placeholder = h ? h.t : 'What’s on your mind?';
  document.getElementById('modalBody').placeholder = h ? h.b : 'Share details…';
  const box = document.getElementById('modalStarters');
  const chips = (h && h.chips) || [];
  box.hidden = !chips.length;
  box.innerHTML = chips.length ? '<span class="st-lbl">Tap to add to your post</span>' + chips.map(function (c) {
    return '<button type="button" class="st-chip" data-starter="' + escapeHtml(c) + '">' + escapeHtml(c) + '</button>';
  }).join('') : '';
}
document.getElementById('modalStarters').addEventListener('click', function (e) {
  const chip = e.target.closest('[data-starter]');
  if (!chip) return;
  const body = document.getElementById('modalBody');
  const add = chip.dataset.starter.replace(/…$/, '') + ' ';
  const cur = body.value;
  body.value = cur + (cur && !/\n$/.test(cur) ? '\n' : '') + add;
  body.focus();
  try { body.setSelectionRange(body.value.length, body.value.length); } catch (err) {}
});
document.getElementById('modalBoard').addEventListener('change', syncBoardHint);
function openModal(boardPreset) {
  editingPostId = null;
  document.getElementById('modalTitle').textContent = 'New post';
  document.getElementById('modalPost').textContent = 'Post anonymously';
  document.getElementById('modalBoard').value = (boardPreset && boardNames[boardPreset]) ? boardPreset : 'free';
  document.getElementById('modalTitleInput').value = '';
  document.getElementById('modalBody').value = '';
  syncBoardHint();
  document.getElementById('modalOverlay').classList.add('show');
}

function openEditPost(id) {
  const p = posts.find(function (x) { return x.id === id; });
  if (!p) return;
  editingPostId = id;
  document.getElementById('modalTitle').textContent = 'Edit post';
  document.getElementById('modalPost').textContent = 'Save changes';
  document.getElementById('modalBoard').value = p.board;
  document.getElementById('modalTitleInput').value = p.title;
  document.getElementById('modalBody').value = p.body;
  document.getElementById('modalOverlay').classList.add('show');
}

function openStoryModal() {
  document.getElementById('storyFrom').value = 'Seattle Central';
  document.getElementById('storyTo').value = '';
  document.getElementById('storyMajor').value = '';
  document.getElementById('storyGpa').value = '';
  document.getElementById('storyText').value = '';
  document.getElementById('storyModalOverlay').classList.add('show');
}

let profQuarter = 'Fall';
function markProfQuarter() {
  document.querySelectorAll('#profQuarterPills .q-pill').forEach(function (b) {
    b.classList.toggle('on', b.dataset.q === profQuarter);
    b.setAttribute('aria-pressed', b.dataset.q === profQuarter ? 'true' : 'false');
  });
}
document.getElementById('profQuarterPills').addEventListener('click', function (e) {
  const b = e.target.closest('.q-pill');
  if (!b) return;
  profQuarter = b.dataset.q;
  markProfQuarter();
});

function knownProfNames() {
  const seen = {};
  const out = [];
  (window.SCC_INSTRUCTORS || []).concat((profReviews || []).map(function (r) { return r.prof; })).forEach(function (n) {
    n = String(n || '').trim();
    const k = n.toLowerCase();
    if (n && !seen[k]) { seen[k] = n; out.push(n); }
  });
  out.sort(function (a, b) { return a.localeCompare(b); });
  return out;
}
function canonicalProfName(typed) {
  const k = String(typed || '').trim().toLowerCase();
  const hit = knownProfNames().find(function (n) { return n.toLowerCase() === k; });
  return hit || String(typed || '').trim();
}
function fillProfNameList() {
  document.getElementById('profNameList').innerHTML = knownProfNames().map(function (n) {
    return '<option value="' + escapeHtml(n) + '"></option>';
  }).join('');
}

// ---- Tags in the review form ----
let profTags = [];
function renderTagPick(msg) {
  document.getElementById('profTagPick').innerHTML = REVIEW_TAGS.map(function (t) {
    const on = profTags.indexOf(t) >= 0;
    return '<button type="button" class="tag-chip' + (on ? ' on' : '') + '" data-tag="' + escapeHtml(t) + '" aria-pressed="' + on + '">' + escapeHtml(t) + '</button>';
  }).join('') + (msg ? '<div class="tag-msg">' + escapeHtml(msg) + '</div>' : '');
}
document.getElementById('profTagPick').addEventListener('click', function (e) {
  const b = e.target.closest('[data-tag]'); if (!b) return;
  const t = b.dataset.tag, i = profTags.indexOf(t);
  if (i >= 0) { profTags.splice(i, 1); renderTagPick(); return; }
  const opp = TAG_OPPOSITE[t];
  if (opp && profTags.indexOf(opp) >= 0) profTags.splice(profTags.indexOf(opp), 1);
  if (profTags.length >= MAX_TAGS) { renderTagPick('You can pick up to ' + MAX_TAGS + ' tags.'); return; }
  profTags.push(t);
  renderTagPick();
});

// ---- One review per professor + class ----
function currentReviewCourseKey() {
  if (!pkPicked) return '';
  return codeKey(document.getElementById('profRevCourse').value);
}
function findMyDupReview() {
  const me = myId(); if (!me) return null;
  const pn = canonicalProfName(document.getElementById('profRevName').value).toLowerCase();
  const k = currentReviewCourseKey();
  if (!pn || !k) return null;
  return profReviews.find(function (r) {
    return r.authorId === me && String(r.id) !== String(editingReviewId) && reviewKey(r) === k && canonicalProfName(r.prof).toLowerCase() === pn;
  }) || null;
}
function checkDupReview() {
  const box = document.getElementById('profDupNote');
  if (!box) return null;
  const d = findMyDupReview();
  if (!d) { box.hidden = true; box.innerHTML = ''; return null; }
  box.innerHTML = 'You already reviewed ' + escapeHtml(canonicalProfName(d.prof)) + ' for ' + escapeHtml(parseCourse(d.course).code) + '. ' +
    '<button type="button" class="dup-edit" data-dup-edit="' + escapeHtml(d.id) + '">Edit your review</button> instead.';
  box.hidden = false;
  return d;
}
document.getElementById('profRevName').addEventListener('input', checkDupReview);
document.getElementById('profRevName').addEventListener('change', checkDupReview);
document.getElementById('profDupNote').addEventListener('click', function (e) {
  const b = e.target.closest('[data-dup-edit]'); if (!b) return;
  const r = findReview(b.dataset.dupEdit);
  if (r) openProfModal({ edit: r });
});

function openProfModal(opts) {
  opts = opts || {};
  const edit = opts.edit || null;
  if (REVIEWS_LOCKED && !edit) { showToast('Professor reviews are coming soon.'); return; }
  editingReviewId = edit ? edit.id : null;
  fillProfNameList();
  document.getElementById('profModalHeading').textContent = edit ? 'Edit your review' : 'New professor review';
  document.getElementById('profModalPost').textContent = edit ? 'Save changes' : 'Post anonymously';
  document.getElementById('profRevName').value = edit ? canonicalProfName(edit.prof) : '';
  document.getElementById('profRevCourse').value = '';
  document.getElementById('profRevCourseName').value = '';
  document.getElementById('profRevCourseName').readOnly = false;
  document.getElementById('profCourseHint').textContent = '';
  fillCourseList();
  resetClassPicker();
  const nowD = new Date();
  const curYear = nowD.getFullYear();
  const mo = nowD.getMonth();
  profQuarter = mo <= 2 ? 'Winter' : mo <= 5 ? 'Spring' : mo <= 7 ? 'Summer' : 'Fall';
  let year = curYear;
  if (edit) {
    const m = String(edit.quarter || '').match(/(Winter|Spring|Summer|Fall)\s+(\d{4})/);
    if (m) { profQuarter = m[1]; year = parseInt(m[2], 10); }
  }
  const ySel = document.getElementById('profRevYear');
  ySel.innerHTML = '';
  for (let y = Math.max(curYear, year); y >= Math.min(2020, year); y--) ySel.innerHTML += '<option value="' + y + '">' + y + '</option>';
  ySel.value = String(year);
  markProfQuarter();
  document.getElementById('profRevRating').value = edit ? String(Math.min(5, Math.max(1, Math.round(edit.rating) || 5))) : '5';
  document.getElementById('profRevText').value = edit && edit.text !== '(no experience shared)' ? edit.text : '';
  document.getElementById('profRevPrev').value = '';
  profTags = edit ? (edit.tags || []).filter(function (t) { return REVIEW_TAGS.indexOf(t) >= 0; }).slice(0, MAX_TAGS) : [];
  renderTagPick();
  if (edit) {
    const pc = parseCourse(edit.course);
    if (pc.code) {
      document.getElementById('profRevCourse').value = pc.code;
      document.getElementById('profRevCourseName').value = pc.name;
      document.getElementById('profRevCourseName').readOnly = !!pc.name;
      pkPicked = true;
    } else {
      pkPicked = false;
    }
    renderClassPicker();
  } else if (opts.classKey) {
    const e = courseIndex()[opts.classKey];
    if (e && e.name) pkPick(opts.classKey);
    else openAddClass(e ? e.code : classInfo(opts.classKey).code, true);
  }
  checkDupReview();
  document.getElementById('profModalOverlay').classList.add('show');
  const modal = document.querySelector('#profModalOverlay .modal');
  if (modal) modal.scrollTop = 0;
}

function openMyModal(title, bodyHTML) {
  document.getElementById('myModalTitle').textContent = title;
  document.getElementById('myModalBody').innerHTML = bodyHTML;
  document.getElementById('myModalOverlay').classList.add('show');
}
