// classes.js: Course names and search, the class picker in the review form, and the Professors page search.
// Part of the app script. All files in js/app/ share one scope, so they can use each other's
// functions and variables. Load order matters: see the <script> tags at the bottom of index.html.

// ================= Course names + professor / class search =================
function normCode(raw) {
  const s = String(raw || '').trim().toUpperCase().replace(/\s+/g, ' ');
  const m = s.match(/^([A-Z]{2,6})\s*(&)?\s*(\d{2,3}[A-Z]?)$/);
  return m ? m[1] + (m[2] || '') + ' ' + m[3] : s;
}
function codeKey(c) { return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
function parseCourse(c) {
  const s = String(c || '');
  const i = s.indexOf(' · ');
  return i < 0 ? { code: s.trim(), name: '' } : { code: s.slice(0, i).trim(), name: s.slice(i + 3).trim() };
}
function topKey(obj, pref) {
  let best = null, bn = -1;
  Object.keys(obj).forEach(function (k) {
    const n = typeof obj[k] === 'number' ? obj[k] : obj[k].n;
    if (n > bn || (n === bn && pref && pref(k) && !pref(best))) { best = k; bn = n; }
  });
  return best;
}
// Every course seen in reviews, grouped by code (MATH 151 and MATH& 151 are the same class).
function courseIndex() {
  const m = {};
  profReviews.forEach(function (r) {
    const pc = parseCourse(r.course);
    const k = codeKey(pc.code);
    if (!k || k === 'COURSE') return;
    const e = m[k] = m[k] || { key: k, codes: {}, names: {}, reviews: [] };
    e.codes[pc.code] = (e.codes[pc.code] || 0) + 1;
    if (pc.name) {
      const nk = pc.name.toLowerCase();
      (e.names[nk] = e.names[nk] || { name: pc.name, n: 0 }).n++;
    }
    e.reviews.push(r);
  });
  // Classes students added as requirements, or listed in their Course work plans.
  function addSeen(code, name) {
    code = normCode(code);
    const k = codeKey(code);
    if (!k || !/\d/.test(k) || k.length > 14) return;
    const e = m[k] = m[k] || { key: k, codes: {}, names: {}, reviews: [] };
    e.codes[code] = (e.codes[code] || 0) + 0.5;
    name = String(name || '').trim().replace(/\s+/g, ' ');
    if (name) { const nk = name.toLowerCase(); (e.names[nk] = e.names[nk] || { name: name, n: 0 }).n += 0.5; }
  }
  (courseLinks || []).forEach(function (l) { addSeen(l.fromCode); addSeen(l.toCode); });
  (plans || []).forEach(function (p) {
    (p.quarters || []).forEach(function (q) { (q.classes || []).forEach(function (c) { addSeen(c.code, c.name); }); });
  });
  Object.keys(m).forEach(function (k) {
    const e = m[k];
    e.code = topKey(e.codes, function (c) { return c && c.indexOf('&') >= 0; });
    const nk = topKey(e.names);
    e.name = nk ? e.names[nk].name : '';
  });
  // Official class list (js/courses.js): its code and name win, and classes with no reviews yet are listed too.
  const cat = window.SCC_COURSES || {};
  Object.keys(cat).forEach(function (sj) {
    (cat[sj] || []).forEach(function (c) {
      const k = codeKey(c[0]);
      if (!k) return;
      const e = m[k] = m[k] || { key: k, codes: {}, names: {}, reviews: [] };
      e.code = c[0]; e.name = c[1] || e.name || '';
    });
  });
  return m;
}
function fillCourseList() {
  const idx = courseIndex();
  document.getElementById('courseCodeList').innerHTML = Object.keys(idx).sort().map(function (k) {
    const e = idx[k];
    return '<option value="' + escapeHtml(e.code) + '" label="' + escapeHtml(e.name) + '"></option>';
  }).join('');
}
function syncCourseName() {
  const codeEl = document.getElementById('profRevCourse');
  const nameEl = document.getElementById('profRevCourseName');
  const hint = document.getElementById('profCourseHint');
  const e = courseIndex()[codeKey(codeEl.value)];
  if (e && e.name) {
    nameEl.value = e.name; nameEl.readOnly = true;
    hint.textContent = 'Everyone uses this name, so reviews stay together.';
  } else {
    if (nameEl.readOnly) nameEl.value = '';
    nameEl.readOnly = false;
    hint.textContent = '';
  }
}
document.getElementById('profRevCourse').addEventListener('input', syncCourseName);
document.getElementById('profRevCourse').addEventListener('change', syncCourseName);

// ---- Class picker in the review form (type to search, or browse by subject) ----
let pkQ = '', pkSubj = null, pkPicked = false;
const pkMore = { matches: false, subjects: false, classes: false };
function pkEntries() { const idx = courseIndex(); return Object.keys(idx).map(function (k) { return idx[k]; }); }
function pkClassLabel(e) { return '<b>' + escapeHtml(e.code) + '</b>' + escapeHtml(e.name || ''); }
function pkList(items, kind, limit) {
  const shown = pkMore[kind] ? items : items.slice(0, limit);
  return '<div class="pk-list">' + shown.map(function (e) {
    return '<div role="button" tabindex="0" data-pkpick="' + escapeHtml(e.key) + '">' + pkClassLabel(e) + '</div>';
  }).join('') + (items.length > shown.length ? '<div class="more" role="button" tabindex="0" data-pkmore="' + kind + '">Show more ' + (kind === 'matches' ? 'matches' : 'classes') + ' (' + (items.length - shown.length) + ')</div>' : '') + '</div>';
}
function renderClassPicker() {
  const picked = document.getElementById('profClassPicked');
  const find = document.getElementById('profClassFind');
  if (!picked || !find) return;
  checkDupReview();
  const adding = !document.getElementById('profClassManual').hidden;
  picked.hidden = !pkPicked; find.hidden = pkPicked || adding;
  if (pkPicked) {
    const code = document.getElementById('profRevCourse').value, name = document.getElementById('profRevCourseName').value;
    document.getElementById('profClassPickedText').textContent = code + (name ? ' · ' + name : '');
    return;
  }
  const q = pkQ.trim().toLowerCase(), qk = codeKey(pkQ);
  const entries = pkEntries();
  // matches from typing
  let html = '';
  if (q) {
    const hits = entries.filter(function (e) {
      return (qk && e.key.indexOf(qk) >= 0) || (e.name && e.name.toLowerCase().indexOf(q) >= 0) || subjName(subjOf(e.code)).toLowerCase().indexOf(q) >= 0;
    }).sort(function (a, b) { return (b.reviews.length - a.reviews.length) || a.key.localeCompare(b.key); });
    const typed = normCode(pkQ);
    html = hits.length ? pkList(hits, 'matches', 3)
      : '<div class="pk-none">No class found for "' + escapeHtml(pkQ.trim()) + '".</div><button type="button" class="pk-add" data-pkadd="' + escapeHtml(/\d/.test(typed) ? typed : '') + '">+ Add ' + (/\d/.test(typed) ? '"' + escapeHtml(typed) + '" as ' : '') + 'a new class</button>';
  }
  document.getElementById('profClassMatches').innerHTML = html;
  // browse by subject
  const box = document.getElementById('profClassSubj');
  if (q) { box.innerHTML = ''; document.getElementById('profClassBrowse').hidden = true; return; }
  document.getElementById('profClassBrowse').hidden = false;
  if (pkSubj) {
    const items = entries.filter(function (e) { return subjOf(e.code) === pkSubj; }).sort(function (a, b) { return a.key.localeCompare(b.key); });
    box.innerHTML = '<div class="pk-chips"><span class="pk-chip on">' + escapeHtml(pkSubj) + (subjName(pkSubj) ? ' ' + escapeHtml(subjName(pkSubj)) : '') + '</span>' +
      '<button type="button" class="pk-chip" data-pksubj="">Change</button></div>' +
      (items.length ? pkList(items, 'classes', 4) : '<div class="pk-none">No classes listed here yet. Use "Add a new class" below.</div>');
    return;
  }
  const subs = {};
  Object.keys(window.SCC_SUBJECTS || {}).forEach(function (sj) { subs[sj] = 0; });
  entries.forEach(function (e) { const sj = subjOf(e.code); subs[sj] = (subs[sj] || 0) + 1; });
  const names = Object.keys(subs).sort(function (a, b) { return (subs[b] - subs[a]) || a.localeCompare(b); });
  const shown = pkMore.subjects ? names : names.slice(0, 6);
  box.innerHTML = '<div class="pk-chips">' + shown.map(function (n) {
    return '<button type="button" class="pk-chip" data-pksubj="' + escapeHtml(n) + '"><b>' + escapeHtml(n) + '</b>' + (subjName(n) && subjName(n) !== n ? ' ' + escapeHtml(subjName(n)) : '') + '</button>';
  }).join('') + (names.length > shown.length ? '<button type="button" class="pk-chip more" data-pkmore="subjects">Show more (' + (names.length - shown.length) + ')</button>' : '') + '</div>';
}
function pkPick(key) {
  const e = courseIndex()[key];
  if (!e) return;
  if (!e.name) { openAddClass(e.code, true); return; }
  const codeEl = document.getElementById('profRevCourse'), nameEl = document.getElementById('profRevCourseName');
  codeEl.value = e.code; nameEl.value = e.name || '';
  nameEl.readOnly = !!e.name;
  document.getElementById('profCourseHint').textContent = e.name ? 'Everyone uses this name, so reviews stay together.' : '';
  pkPicked = true;
  showClassErr('');
  renderClassPicker();
}
function showClassErr(msg) {
  const el = document.getElementById('profClassErr');
  el.textContent = msg; el.hidden = !msg;
}
function openAddClass(code, lockCode) {
  const codeEl = document.getElementById('profRevCourse'), nameEl = document.getElementById('profRevCourseName');
  codeEl.value = normCode(code || ''); codeEl.readOnly = !!lockCode;
  nameEl.value = ''; nameEl.readOnly = false;
  document.getElementById('profCourseHint').textContent = '';
  document.getElementById('profAddTitle').textContent = lockCode ? 'Add the class name' : 'Add a new class';
  showClassErr('');
  document.getElementById('profClassManual').hidden = false;
  renderClassPicker();
  (lockCode || codeEl.value ? nameEl : codeEl).focus();
}
function saveAddClass() {
  const codeEl = document.getElementById('profRevCourse'), nameEl = document.getElementById('profRevCourseName');
  const hint = document.getElementById('profCourseHint');
  let code = normCode(codeEl.value);
  let name = nameEl.value.trim().replace(/\s+/g, ' ');
  if (!code || !/\d/.test(code)) { hint.textContent = 'Please write the course code, like ART 100.'; codeEl.focus(); return; }
  if (!name) { hint.textContent = 'Please write the class name.'; nameEl.focus(); return; }
  const known = courseIndex()[codeKey(code)];
  if (known && known.name) { code = known.code; name = known.name; }
  codeEl.value = code; nameEl.value = name; codeEl.readOnly = false; nameEl.readOnly = !!(known && known.name);
  hint.textContent = '';
  document.getElementById('profClassManual').hidden = true;
  pkPicked = true; showClassErr('');
  renderClassPicker();
}
function resetClassPicker() {
  pkQ = ''; pkSubj = null; pkPicked = false; pkMore.matches = pkMore.subjects = pkMore.classes = false;
  document.getElementById('profClassSearch').value = '';
  document.getElementById('profClassManual').hidden = true;
  document.getElementById('profRevCourse').readOnly = false;
  showClassErr('');
  renderClassPicker();
}
(function bindClassPicker() {
  const ov = document.getElementById('profModalOverlay');
  ov.addEventListener('input', function (e) {
    if (e.target.id !== 'profClassSearch') return;
    pkQ = e.target.value; pkMore.matches = false; renderClassPicker();
  });
  ov.addEventListener('click', function (e) {
    const pick = e.target.closest('[data-pkpick]');
    if (pick) { pkPick(pick.dataset.pkpick); return; }
    const sj = e.target.closest('[data-pksubj]');
    if (sj) { pkSubj = sj.dataset.pksubj || null; pkMore.classes = false; renderClassPicker(); return; }
    const more = e.target.closest('[data-pkmore]');
    if (more) { pkMore[more.dataset.pkmore] = true; renderClassPicker(); return; }
    if (e.target.closest('#profClassChange')) {
      document.getElementById('profRevCourse').value = ''; document.getElementById('profRevCourseName').value = '';
      document.getElementById('profRevCourse').readOnly = false;
      document.getElementById('profRevCourseName').readOnly = false; document.getElementById('profCourseHint').textContent = '';
      pkPicked = false; document.getElementById('profClassManual').hidden = true; renderClassPicker(); return;
    }
    const add = e.target.closest('[data-pkadd]');
    if (add) { openAddClass(add.dataset.pkadd, false); return; }
    if (e.target.closest('#profClassAddBtn')) { openAddClass(pkQ.trim() && /\d/.test(normCode(pkQ)) ? pkQ : '', false); return; }
    if (e.target.closest('#profClassAddCancel')) {
      document.getElementById('profClassManual').hidden = true;
      document.getElementById('profRevCourse').value = ''; document.getElementById('profRevCourseName').value = '';
      document.getElementById('profRevCourse').readOnly = false; document.getElementById('profRevCourseName').readOnly = false;
      pkPicked = false; renderClassPicker(); return;
    }
    if (e.target.closest('#profClassAddSave')) saveAddClass();
  });
})();

let psMode = 'prof', psQ = '', psSel = null, psSubj = null, psAllSubj = false;
function subjName(sj) { return (window.SCC_SUBJECTS || {})[sj] || ''; }
function subjOf(code) { const m = String(code || '').toUpperCase().match(/^[A-Z]+/); return m ? m[0] : '#'; }
const psExp = {};
function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
function avgOf(list) { return list.reduce(function (s, r) { return s + Number(r.rating || 0); }, 0) / (list.length || 1); }
function recent(list) {
  return list.slice().sort(function (a, b) { return (termKey(b.quarter) - termKey(a.quarter)) || (b.ts - a.ts); });
}
function psProfs() {
  const m = {};
  profReviews.forEach(function (r) {
    const n = canonicalProfName(r.prof);
    const k = n.toLowerCase();
    (m[k] = m[k] || { key: k, name: n, reviews: [] }).reviews.push(r);
  });
  return m;
}
function psReviewRow(r, showCourse) {
  const pc = parseCourse(r.course);
  const ck = courseOpenAttr(r);
  const title = escapeHtml(showCourse ? (pc.code + (pc.name ? ' · ' + pc.name : '')) : r.quarter);
  return '<div class="ps-row" data-review-id="' + escapeHtml(r.id) + '"><div class="t"><div><h4>' +
    (showCourse && ck ? '<button type="button" class="ps-class-link" data-class-open="' + escapeHtml(ck) + '">' + title + ' <span aria-hidden="true">›</span></button>' : title) + '</h4>' +
    '<div class="m">' + escapeHtml(showCourse ? r.quarter : '') + (showCourse ? ' · ' : '') + escapeHtml(timeAgo(r.ts)) + (r.edited ? ' · edited' : '') + '</div></div>' +
    '<span class="ps-sc">' + Number(r.rating).toFixed(1) + '</span></div>' + tagsHTML(r) + '<p class="ut">' + escapeHtml(r.text) + '</p>' +
    reviewActionsHTML(r) + rvWrapHTML(r) + '</div>';
}
function psSuggestions() {
  const q = psQ.trim().toLowerCase(), qk = codeKey(psQ);
  if (psMode === 'prof') {
    const profs = psProfs();
    return Object.keys(profs).map(function (k) { return profs[k]; })
      .filter(function (p) { return p.name.toLowerCase().indexOf(q) >= 0; })
      .sort(function (a, b) { return b.reviews.length - a.reviews.length; }).slice(0, 6)
      .map(function (p) { return { key: p.key, label: p.name + ' · ' + plural(p.reviews.length, 'review') }; });
  }
  const idx = courseIndex();
  if (psSubj && !q) {
    return Object.keys(idx).map(function (k) { return idx[k]; })
      .filter(function (e) { return subjOf(e.code) === psSubj; })
      .sort(function (a, b) { return a.key.localeCompare(b.key); })
      .map(function (e) { return { key: e.key, label: e.code + (e.name ? ' · ' + e.name : '') + ' · ' + (e.reviews.length ? plural(e.reviews.length, 'review') : 'no reviews yet') }; });
  }
  return Object.keys(idx).map(function (k) { return idx[k]; })
    .filter(function (e) { return (qk && e.key.indexOf(qk) >= 0) || (e.name && e.name.toLowerCase().indexOf(q) >= 0) || subjName(subjOf(e.code)).toLowerCase().indexOf(q) >= 0; })
    .sort(function (a, b) { return b.reviews.length - a.reviews.length; }).slice(0, 6)
    .map(function (e) { return { key: e.key, label: e.code + (e.name ? ' · ' + e.name : '') + ' · ' + (e.reviews.length ? plural(e.reviews.length, 'review') : 'no reviews yet') }; });
}
function psResultsHTML() {
  if (psMode === 'prof') {
    const p = psProfs()[psSel];
    if (!p) return '';
    const classes = {};
    p.reviews.forEach(function (r) { classes[codeKey(parseCourse(r.course).code)] = 1; });
    const avg = avgOf(p.reviews);
    return '<div class="ps-head"><b>' + escapeHtml(p.name) + '</b><span>All reviews for this professor</span></div>' +
      '<div class="ps-sum"><div><div class="ps-big">' + avg.toFixed(1) + '</div><div class="ps-st">' + '★'.repeat(Math.round(avg)) + '</div></div>' +
      '<div style="text-align:right"><div class="ps-sm">' + plural(p.reviews.length, 'review') + '</div><div class="ps-sm">' + (Object.keys(classes).length === 1 ? '1 class' : Object.keys(classes).length + ' classes') + '</div></div></div>' +
      recent(p.reviews).map(function (r) { return psReviewRow(r, true); }).join('');
  }
  const e = courseIndex()[psSel];
  if (!e) return '';
  const byProf = {};
  e.reviews.forEach(function (r) {
    const n = canonicalProfName(r.prof), k = n.toLowerCase();
    (byProf[k] = byProf[k] || { key: k, name: n, reviews: [] }).reviews.push(r);
  });
  const rows = Object.keys(byProf).map(function (k) { return byProf[k]; })
    .sort(function (a, b) { return avgOf(b.reviews) - avgOf(a.reviews) || b.reviews.length - a.reviews.length; });
  if (!rows.length) {
    return '<div class="ps-head"><b>' + escapeHtml(e.code + (e.name ? ' · ' + e.name : '')) + '</b><span>No reviews for this class yet.</span></div>' +
      '<div class="ps-wrap"><button type="button" class="btn btn-ghost cls-open-btn" data-class-open="' + escapeHtml(e.key) + '">Open class page ›</button></div>' +
      '<div class="ps-wrap"><button type="button" class="btn btn-primary" style="width:100%" data-empty-action="review">Write the first review</button></div>';
  }
  return '<div class="ps-head"><b>' + escapeHtml(e.code + (e.name ? ' · ' + e.name : '')) + '</b><span>Professors who taught this class</span></div>' +
    '<div class="ps-wrap"><button type="button" class="btn btn-ghost cls-open-btn" data-class-open="' + escapeHtml(e.key) + '">Open class page: requirements, path, and comments ›</button></div>' +
    '<div class="ps-lbl">Best rated first</div>' + rows.map(function (p) {
      const rs = recent(p.reviews), open = psExp[p.key + '|' + psSel], avg = avgOf(p.reviews);
      return '<div class="ps-row"><div class="t"><div><h4>' + escapeHtml(p.name) + '</h4><div class="m">' + avg.toFixed(1) + ' avg · ' + plural(p.reviews.length, 'review') + ' · last taught ' + escapeHtml(rs[0].quarter) + '</div></div>' +
        '<span class="ps-sc">' + avg.toFixed(1) + '</span></div>' +
        (open ? rs.map(function (r) { return '<p class="ut">' + escapeHtml(r.text) + '<span class="ps-sm"> · ' + escapeHtml(r.quarter) + ' · ' + Number(r.rating).toFixed(1) + '</span></p>'; }).join('')
              : '<p>' + escapeHtml(rs[0].text.length > 160 ? rs[0].text.slice(0, 157) + '…' : rs[0].text) + '</p>') +
        (p.reviews.length > 1 ? '<button type="button" class="ps-link" data-pexp="' + escapeHtml(p.key) + '">' + (open ? 'Show less' : 'See all ' + p.reviews.length + ' reviews') + '</button>' : '') + '</div>';
    }).join('');
}
function renderProfSearch() {
  const out = document.getElementById('profSearchOut');
  const list = document.getElementById('profList');
  if (!out || !list) return;
  document.querySelectorAll('#profSearchTabs .ps-tab').forEach(function (b) { b.classList.toggle('on', b.dataset.pmode === psMode); });
  document.getElementById('profSearchIn').placeholder = psMode === 'prof' ? 'Search a professor name' : 'Search a class code or name';
  const comp = document.getElementById('profComposer');
  const browsing = psMode === 'class' && !psQ.trim();
  if (browsing && !psSubj) {
    const idx = courseIndex(), subs = {};
    Object.keys(window.SCC_SUBJECTS || {}).forEach(function (sj) { subs[sj] = 0; });
    Object.keys(idx).forEach(function (k) { const sj = subjOf(idx[k].code); subs[sj] = (subs[sj] || 0) + 1; });
    const names = Object.keys(subs).sort(function (a, b) { return (subs[b] - subs[a]) || a.localeCompare(b); });
    const shownNames = psAllSubj ? names : names.slice(0, 12);
    out.innerHTML = names.length ? '<div class="ps-lbl" style="margin-top:2px">Browse by subject</div><div class="ps-chips">' + shownNames.map(function (n) {
      return '<button type="button" class="ps-chip' + (subs[n] ? '' : ' empty') + '" data-psubj="' + escapeHtml(n) + '"><b>' + escapeHtml(n) + '</b>' + (subjName(n) && subjName(n) !== n ? ' ' + escapeHtml(subjName(n)) : '') + (subs[n] ? ' <span>' + subs[n] + '</span>' : '') + '</button>';
    }).join('') + (names.length > shownNames.length ? '<button type="button" class="ps-chip" data-psall="1">Show all subjects (' + (names.length - shownNames.length) + ' more)</button>' : (psAllSubj && names.length > 12 ? '<button type="button" class="ps-chip" data-psall="0">Show fewer</button>' : '')) + '</div>' : '';
    list.hidden = false; if (comp) comp.hidden = false; return;
  }
  if (!psQ.trim() && !browsing) { out.innerHTML = ''; list.hidden = false; if (comp) comp.hidden = false; return; }
  list.hidden = true; if (comp) comp.hidden = true;
  const sug = psSuggestions();
  if (!sug.length && browsing) {
    out.innerHTML = '<div class="ps-lbl" style="margin-top:2px"><button type="button" class="ps-link" data-psubj="" style="margin:0">← All subjects</button> · ' + escapeHtml(psSubj) + (subjName(psSubj) ? ' · ' + escapeHtml(subjName(psSubj)) : '') + '</div>' +
      (REVIEWS_LOCKED ? emptyHTML('No classes listed yet', 'Professor reviews are coming soon.') : emptyHTML('No classes listed yet', 'Be the first to review a class in this subject.', 'Write a review', 'review'));
    return;
  }
  if (!sug.length) {
    out.innerHTML = emptyHTML('No reviews found', psMode === 'prof' ? 'Nobody has reviewed this professor yet.' : 'Nobody has reviewed this class yet.', REVIEWS_LOCKED ? '' : 'Write a review', 'review');
    return;
  }
  if (psSel && !sug.some(function (s) { return s.key === psSel; })) psSel = null;
  if (!psSel && sug.length === 1) psSel = sug[0].key;
  out.innerHTML = (browsing ? '<div class="ps-lbl" style="margin-top:2px"><button type="button" class="ps-link" data-psubj="" style="margin:0">← All subjects</button> · ' + escapeHtml(psSubj) + (subjName(psSubj) ? ' · ' + escapeHtml(subjName(psSubj)) : '') + '</div>' : '') + '<div class="ps-sug">' + sug.map(function (s) {
    return '<div role="button" tabindex="0" data-psel="' + escapeHtml(s.key) + '" class="' + (s.key === psSel ? 'on' : '') + '">' + escapeHtml(s.label) + '</div>';
  }).join('') + '</div>' + (psSel ? psResultsHTML() : '');
}
(function bindProfSearch() {
  const page = document.getElementById('page-professors');
  page.addEventListener('input', function (e) {
    if (e.target.id !== 'profSearchIn') return;
    psQ = e.target.value; psSel = null; psSubj = null; renderProfSearch();
  });
  page.addEventListener('click', function (e) {
    const mode = e.target.closest('[data-pmode]');
    if (mode) { psMode = mode.dataset.pmode; psSel = null; psSubj = null; renderProfSearch(); return; }
    const all = e.target.closest('[data-psall]');
    if (all) { psAllSubj = all.dataset.psall === '1'; renderProfSearch(); return; }
    const subj = e.target.closest('[data-psubj]');
    if (subj) { psSubj = subj.dataset.psubj || null; psSel = null; renderProfSearch(); return; }
    const sel = e.target.closest('[data-psel]');
    if (sel) { psSel = sel.dataset.psel; renderProfSearch(); return; }
    const exp = e.target.closest('[data-pexp]');
    if (exp) { const k = exp.dataset.pexp + '|' + psSel; psExp[k] = !psExp[k]; renderProfSearch(); }
  });
})();

function renderProfessors() {
  document.getElementById('page-professors').innerHTML = `
      <div class="section-head" style="padding-top:16px;"><h2>Professor Reviews</h2></div>
      <div class="ps-wrap"><div class="ps-in"><span aria-hidden="true">🔍</span><input type="search" id="profSearchIn" autocomplete="off" value="${escapeHtml(psQ)}" aria-label="Search reviews"></div>
        <div class="ps-tabs" id="profSearchTabs"><button type="button" class="ps-tab" data-pmode="prof">Professor</button><button type="button" class="ps-tab" data-pmode="class">Class</button></div></div>
      <div id="profSearchOut"></div>
      ${REVIEWS_LOCKED ? reviewsSoonHTML() : `<button class="composer-box" id="profComposer" type="button">
        <div class="composer-row"><div class="composer-text">Review a professor or class…</div></div>
        <div class="composer-prompts"><span>Professor name</span><span>Course code</span><span>Quarter taken</span><span>Rating (1–5)</span></div>
        <span class="composer-btn">Write a review</span>
      </button>`}
      <div class="prof-list" id="profList">
        ${profReviews.map(function (r) { return profFullHTML(r); }).join('') || (REVIEWS_LOCKED ? emptyHTML('No reviews yet', 'Professor reviews are coming soon.') : emptyHTML('No reviews yet', 'Be the first to review a professor.', 'Write a review', 'review'))}
      </div>${guestFoot()}`;
  renderProfSearch();
}
