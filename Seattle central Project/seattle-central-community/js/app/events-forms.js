// events-forms.js: My Page actions, the post page buttons, saving posts/stories/reviews, reports, notifications page, search box, class pop-up.
// Part of the app script. All files in js/app/ share one scope, so they can use each other's
// functions and variables. Load order matters: see the <script> tags at the bottom of index.html.

function handleMy(key) {
  const user = Store.currentUser();
  if (key === 'signout') {
    Store.signOut().then(function () {
      try { sessionStorage.removeItem('scc_browsing'); history.replaceState(null, '', location.pathname); } catch (e) {}
      posts = []; stories = []; profReviews = []; plans = []; reviewComments = []; courseLinks = []; rvOpen.clear(); cacheReady = false;
      showLanding();
    });
    return;
  }
  if (key === 'delete') { openDeleteAccount(); return; }
  if (key === 'posts') {
    const mine = posts.filter(function (p) { return p.authorId === user.userId; });
    const html = mine.length ? mine.map(function (p) {
      return `<button class="menu-item" type="button" data-post-id="${escapeHtml(p.id)}">
          <div><div style="font-weight:700;font-size:13.5px;">${escapeHtml(p.title)}</div>
          <div style="font-size:11.5px;color:var(--ink-soft);margin-top:2px;">${escapeHtml(boardNames[p.board] || p.board || 'Post')} · ${escapeHtml(timeAgo(p.ts))}</div></div>
          <span class="right">›</span></button>`;
    }).join('') : emptyHTML('No posts yet', 'Anything you post will show up here.');
    openMyModal('My posts (' + mine.length + ')', html);
  } else if (key === 'comments') {
    const all = [];
    posts.forEach(function (p) {
      (p.comments || []).forEach(function (c) {
        if (c.authorId === user.userId) all.push(Object.assign({}, c, { postId: p.id, postTitle: p.title }));
      });
    });
    reviewComments.forEach(function (c) {
      if (c.authorId !== user.userId) return;
      const r = profReviews.find(function (x) { return x.id === c.reviewId; });
      if (r) all.push(Object.assign({}, c, { reviewId: r.id, postTitle: 'review of ' + r.prof + ' (' + parseCourse(r.course).code + ')' }));
    });
    all.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
    const html = all.length ? all.map(function (c) {
      const target = c.reviewId ? `data-rv-goto="${escapeHtml(c.reviewId)}"` : `data-post-id="${escapeHtml(c.postId)}"`;
      return `<button class="menu-item" type="button" ${target}>
          <div><div style="font-size:13px;">${escapeHtml(c.text)}</div>
          <div style="font-size:11.5px;color:var(--ink-soft);margin-top:4px;">on ${c.reviewId ? escapeHtml(c.postTitle) : '“' + escapeHtml(c.postTitle) + '”'}</div></div>
          <span class="right">›</span></button>`;
    }).join('') : emptyHTML('No comments yet', 'Comments you leave will show up here.');
    openMyModal('My comments (' + all.length + ')', html);
  } else if (key === 'reviews') {
    const mine = profReviews.filter(function (r) { return isMineReview(r); });
    const html = mine.length ? mine.map(function (r) {
      const n = (r.comments || []).length, nw = newCount(r);
      const pc = parseCourse(r.course);
      return `<div class="myrv">
          <div class="myrv-h"><div><b>${escapeHtml(r.prof)}</b><div class="myrv-m">${escapeHtml(pc.code + (pc.name ? ' · ' + pc.name : ''))} · ${escapeHtml(r.quarter)}</div></div><span class="ps-sc">${Number(r.rating).toFixed(1)}</span></div>
          ${tagsHTML(r)}
          <p>${escapeHtml(r.text.length > 140 ? r.text.slice(0, 137) + '…' : r.text)}</p>
          <div class="myrv-f"><span class="myrv-c">${n ? plural(n, 'comment') : 'No comments yet'}${nw ? ' · <b>' + nw + ' new</b>' : ''}</span>
          <span class="myrv-a"><button class="text-action" type="button" data-myrv="view" data-id="${escapeHtml(r.id)}">View</button>
          <button class="text-action" type="button" data-myrv="edit" data-id="${escapeHtml(r.id)}">Edit</button>
          <button class="text-action danger" type="button" data-myrv="del" data-id="${escapeHtml(r.id)}">Delete</button></span></div>
        </div>`;
    }).join('') : emptyHTML('No reviews yet', 'Reviews you write will show up here. Only you can see this list.', REVIEWS_LOCKED ? '' : 'Write a review', 'review');
    openMyModal('My reviews (' + mine.length + ')', html);
  } else if (key === 'saved') {
    const saved = stories.filter(function (s) { return account().savedStoryIds.indexOf(s.id) >= 0; });
    const html = saved.length ? saved.map(function (s) {
      return `<button class="menu-item" type="button" data-goto-story="1">
          <div><div style="font-weight:700;font-size:13.5px;">${escapeHtml(s.major)}</div>
          <div style="font-size:11.5px;color:var(--ink-soft);margin-top:2px;">${escapeHtml(s.from)} → ${escapeHtml(s.to)}</div></div>
          <span class="right">›</span></button>`;
    }).join('') : emptyHTML('No saved stories', 'Tap Save on a transfer story to bookmark it.');
    openMyModal('Saved stories (' + saved.length + ')', html);
  } else if (key === 'notif') {
    const s = account().settings;
    openMyModal('Notification settings', `
        <button class="menu-item" type="button" data-notif="notifyComments">Comments on my posts <span class="right">${s.notifyComments ? 'On ✓' : 'Off'}</span></button>
        <button class="menu-item" type="button" data-notif="notifyReplies">Replies to my comments <span class="right">${s.notifyReplies ? 'On ✓' : 'Off'}</span></button>`);
  } else if (key === 'verify') {
    openMyModal('Email', `<p class="aside-copy">Signed in as ${escapeHtml(user.email)}. Your email and nickname are never shown to other students.</p>`);
  } else if (key === 'about') {
    openMyModal('About this app', `<p class="aside-copy">Seattle Central Community is an unofficial, student-run space for anonymous posts, transfer stories, and professor reviews. It is not affiliated with Seattle Central College administration.</p>`);
  }
}

function commentIdAt(i) {
  const p = posts.find(function (x) { return String(x.id) === String(openPostId); });
  return p && p.comments && p.comments[i] ? p.comments[i].id : null;
}
document.getElementById('postDetailContent').addEventListener('click', async function (e) {
  if (openPostId == null) return;
  if (e.target.closest('[data-edit-post]')) { openEditPost(openPostId); return; }
  if (e.target.closest('[data-delete-post]')) {
    if (!confirm('Delete this post? This cannot be undone.')) return;
    await Store.deletePost(openPostId);
    navTo(lastPage || 'board');
    return;
  }
  const replyBtn = e.target.closest('[data-reply-comment]');
  if (replyBtn) {
    const rp = posts.find(function (x) { return String(x.id) === String(openPostId); });
    const rcm = rp && rp.comments ? rp.comments[Number(replyBtn.dataset.replyComment)] : null;
    // Replies are one level deep: answering a reply joins the thread of the comment above it.
    const rc = rcm ? (rcm.parentId || rcm.id) : null;
    if (!rc) return;
    // Update the reply line in place so anything already typed stays.
    replyTo = { postId: openPostId, id: rc, label: replyBtn.dataset.label };
    document.getElementById('ciReplyName').textContent = replyTo.label;
    document.getElementById('ciReply').hidden = false;
    document.getElementById('commentInput').focus();
    return;
  }
  if (e.target.closest('[data-cancel-reply]')) { replyTo = null; document.getElementById('ciReply').hidden = true; return; }
  const editBtn = e.target.closest('[data-edit-comment]');
  if (editBtn) { editingCommentIndex = Number(editBtn.dataset.editComment); openPost(openPostId, true, true); return; }
  const delBtn = e.target.closest('[data-delete-comment]');
  if (delBtn) {
    if (!confirm('Delete this comment?')) return;
    const di = Number(delBtn.dataset.deleteComment);
    await Store.deleteComment(openPostId, di, commentIdAt(di));
    await refreshCache();
    openPost(openPostId, true, true);
    return;
  }
  const saveBtn = e.target.closest('[data-save-comment]');
  if (saveBtn) {
    const input = document.getElementById('commentEditInput');
    const si = Number(saveBtn.dataset.saveComment);
    if (!input.value.trim()) { input.focus(); return; }
    await Store.updateComment(openPostId, si, keepIndent(input.value), commentIdAt(si));
    editingCommentIndex = null;
    await refreshCache();
    openPost(openPostId, true, true);
    return;
  }
  if (e.target.closest('[data-cancel-comment]')) { editingCommentIndex = null; openPost(openPostId, true, true); }
});

document.getElementById('modalCancel').onclick = function () {
  editingPostId = null;
  document.getElementById('modalOverlay').classList.remove('show');
};
document.getElementById('modalOverlay').addEventListener('click', function (e) {
  if (e.target === e.currentTarget) { editingPostId = null; e.currentTarget.classList.remove('show'); }
});
document.getElementById('modalPost').onclick = function () { busy(this, submitPost); };
async function submitPost() {
  const board = document.getElementById('modalBoard').value;
  const title = document.getElementById('modalTitleInput').value.trim();
  const body = keepIndent(document.getElementById('modalBody').value);
  if (!board) {
    const sel = document.getElementById('modalBoard');
    sel.classList.add('need'); sel.focus();
    setTimeout(function () { sel.classList.remove('need'); }, 1600);
    return;
  }
  if (!title) { document.getElementById('modalTitleInput').focus(); return; }
  if (editingPostId != null) {
    const ur = await Store.updatePost(editingPostId, { board: board, title: title, body: body || '(no description)' });
    if (ur && ur.ok === false) { alert('Could not save: ' + ur.error); return; }
    const editedId = editingPostId;
    editingPostId = null;
    document.getElementById('modalOverlay').classList.remove('show');
    await refreshCache();
    openPost(editedId, true);
    return;
  }
  const cr = await Store.createPost({ board: board, title: title, body: body || '(no description)' });
  if (cr && cr.ok === false) { alert('Could not post: ' + cr.error); return; }
  document.getElementById('modalOverlay').classList.remove('show');
  activeBoard = board;
  navTo('board', board);
}

document.getElementById('storyModalCancel').onclick = function () { document.getElementById('storyModalOverlay').classList.remove('show'); };
document.getElementById('storyModalOverlay').addEventListener('click', function (e) { if (e.target === e.currentTarget) e.currentTarget.classList.remove('show'); });
document.getElementById('storyModalPost').onclick = function () { busy(this, submitStory); };
async function submitStory() {
  const to = document.getElementById('storyTo').value.trim();
  if (!to) { document.getElementById('storyTo').focus(); return; }
  const sr = await Store.createStory({
    from: document.getElementById('storyFrom').value.trim() || 'Seattle Central',
    to: to,
    major: document.getElementById('storyMajor').value.trim() || 'Undeclared',
    gpa: document.getElementById('storyGpa').value.trim() || '—',
    text: keepIndent(document.getElementById('storyText').value) || '(no story shared)'
  });
  if (sr && sr.ok === false) { alert('Could not post: ' + sr.error); return; }
  document.getElementById('storyModalOverlay').classList.remove('show');
  navTo('stories');
}

document.getElementById('profModalCancel').onclick = function () { editingReviewId = null; document.getElementById('profModalOverlay').classList.remove('show'); };
document.getElementById('profModalOverlay').addEventListener('click', function (e) { if (e.target === e.currentTarget) e.currentTarget.classList.remove('show'); });
document.getElementById('profModalPost').onclick = function () { busy(this, submitReview); };
async function submitReview() {
  const prof = canonicalProfName(document.getElementById('profRevName').value);
  if (!prof) { document.getElementById('profRevName').focus(); return; }
  if (!pkPicked) {
    showClassErr(document.getElementById('profClassManual').hidden ? 'Please pick a class, or add a new one.' : 'Please finish adding the class first (tap "Add class").');
    document.getElementById('profClassErr').scrollIntoView({ block: 'center' });
    return;
  }
  if (checkDupReview()) { document.getElementById('profDupNote').scrollIntoView({ block: 'center' }); return; }
  const prevRaw = document.getElementById('profRevPrev').value.trim();
  const prevCode = prevRaw ? normCode(prevRaw) : '';
  if (prevRaw && !/\d/.test(prevCode)) {
    alert('For "What did you take before this class?", please write a course code like MATH 142, or leave it empty.');
    document.getElementById('profRevPrev').focus();
    return;
  }
  const typedCode = document.getElementById('profRevCourse').value;
  const typedName = document.getElementById('profRevCourseName').value.trim().replace(/\s+/g, ' ');
  const known = courseIndex()[codeKey(typedCode)];
  const code = known ? known.code : (normCode(typedCode) || 'Course');
  const name = known && known.name ? known.name : typedName;
  const payload = {
    prof: prof,
    course: code + (name ? ' · ' + name : ''),
    quarter: profQuarter + ' ' + document.getElementById('profRevYear').value,
    rating: parseInt(document.getElementById('profRevRating').value, 10),
    text: keepIndent(document.getElementById('profRevText').value) || '(no experience shared)',
    tags: profTags.slice()
  };
  const wasEdit = editingReviewId;
  const rr = wasEdit ? await Store.updateReview(wasEdit, payload) : await Store.createReview(payload);
  if (rr && rr.ok === false) {
    if (rr.duplicate) {
      const box = document.getElementById('profDupNote');
      box.textContent = rr.error; box.hidden = false; box.scrollIntoView({ block: 'center' });
      return;
    }
    alert('Could not ' + (wasEdit ? 'save' : 'post') + ': ' + rr.error);
    return;
  }
  // "What did you take before this class?" becomes a suggestion (or a Correct vote if it already exists).
  if (prevCode && codeKey(prevCode) !== codeKey(code)) {
    const pk = courseIndex()[codeKey(prevCode)];
    const lr = await Store.addCourseLink({ fromCode: pk && pk.code ? pk.code : prevCode, toCode: code });
    if (lr && lr.duplicate && lr.link && !lr.reverse && !lr.link.mine && lr.link.myVote !== 1) {
      await Store.voteCourseLink(lr.link.id, 1);
    }
  }
  editingReviewId = null;
  document.getElementById('profModalOverlay').classList.remove('show');
  const h = hashPage();
  if (wasEdit || h.name === 'class') {
    await refreshCache();
    if (h.name === 'post') navTo('professors'); else renderPage(h.name);
    showToast(wasEdit ? 'Review updated.' : 'Review posted.');
  } else {
    navTo('professors');
  }
}

document.getElementById('reportCancel').onclick = function () { document.getElementById('reportModalOverlay').classList.remove('show'); };
document.getElementById('reportSubmit').onclick = function () {
  busy(this, async function () {
    if (reportTarget) await Store.report(reportTarget.kind, reportTarget.id, document.getElementById('reportReason').value);
    document.getElementById('reportModalOverlay').classList.remove('show');
    const h = hashPage();
    if (h.name === 'post') navTo('board'); else goPage(h.name, h.extra);
    showToast('Thanks. Your report was sent.');
  });
};
document.getElementById('reportModalOverlay').addEventListener('click', function (e) { if (e.target === e.currentTarget) e.currentTarget.classList.remove('show'); });
document.getElementById('guestPromptOverlay').addEventListener('click', function (e) { if (e.target === e.currentTarget) e.currentTarget.classList.remove('show'); });

document.getElementById('myModalClose').onclick = function () { document.getElementById('myModalOverlay').classList.remove('show'); };
document.getElementById('myModalOverlay').addEventListener('click', function (e) { if (e.target === e.currentTarget) e.currentTarget.classList.remove('show'); });
document.getElementById('myModalBody').addEventListener('click', async function (e) {
  const closeMy = function () { document.getElementById('myModalOverlay').classList.remove('show'); };
  const go = e.target.closest('[data-rv-goto]');
  if (go) {
    closeMy();
    openReviewOnClass(profReviews.find(function (x) { return String(x.id) === String(go.dataset.rvGoto); }));
    return;
  }
  const mr = e.target.closest('[data-myrv]');
  if (mr) {
    const r = profReviews.find(function (x) { return String(x.id) === String(mr.dataset.id); });
    if (!r) return;
    if (mr.dataset.myrv === 'view') { closeMy(); openReviewOnClass(r); return; }
    if (mr.dataset.myrv === 'edit') { closeMy(); openProfModal({ edit: r }); return; }
    if (mr.dataset.myrv === 'del') {
      if (!confirm('Delete this review? Its comments will be deleted too. This cannot be undone.')) return;
      const res = await Store.deleteReview(r.id);
      if (res && res.ok === false) { alert('Could not delete: ' + res.error); return; }
      await refreshCache();
      handleMy('reviews');
      if (hashPage().name === 'my') renderMyPage();
      showToast('Review deleted.');
    }
    return;
  }
  if (e.target.closest('[data-empty-action="review"]')) { closeMy(); openProfModal(); return; }
  const postRow = e.target.closest('[data-post-id]');
  if (postRow) {
    document.getElementById('myModalOverlay').classList.remove('show');
    openPost(postRow.dataset.postId);
    return;
  }
  if (e.target.closest('[data-goto-story]')) {
    document.getElementById('myModalOverlay').classList.remove('show');
    navTo('stories');
    return;
  }
  const notifRow = e.target.closest('[data-notif]');
  if (notifRow) {
    const key = notifRow.dataset.notif;
    account().settings[key] = !account().settings[key];
    saveAccount();
    handleMy('notif');
  }
});

document.getElementById('page-alerts').addEventListener('click', async function (e) {
  if (!e.target.closest('[data-mark-all]')) return;
  await Store.markNotificationsRead(); await updateAlertDot();
  document.querySelectorAll('#alertsList .na-item.unread').forEach(function (x) { x.classList.remove('unread'); const d = x.querySelector('.na-dot'); if (d) d.remove(); });
  const b = e.target.closest('[data-mark-all]'); if (b) b.remove();
});
document.getElementById('alertsList').addEventListener('click', function (e) {
  const row = e.target.closest('[data-post-id]');
  if (!row) return;
  // Tapping a notification is what marks it read (it turns white next time you look).
  if (row.classList.contains('unread')) {
    row.classList.remove('unread'); const d = row.querySelector('.na-dot'); if (d) d.remove();
    Store.markNotificationRead((row.dataset.nids || '').split(',')).then(updateAlertDot);
    if (!document.querySelector('#alertsList .na-item.unread')) { const m = document.querySelector('[data-mark-all]'); if (m) m.remove(); }
  }
  if (row.dataset.postId) {
    if (!posts.some(function (x) { return String(x.id) === String(row.dataset.postId); })) { showToast('That post was deleted.'); return; }
    openPost(row.dataset.postId);
    const cid = row.dataset.commentId;
    if (cid) {
      const el = Array.prototype.find.call(document.querySelectorAll('#postDetailContent [data-cid]'), function (x) { return x.dataset.cid === cid; });
      if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('c-flash'); setTimeout(function () { el.classList.remove('c-flash'); }, 2200); }
    }
    return;
  }
  if (row.dataset.reviewId) {
    openReviewOnClass(profReviews.find(function (x) { return String(x.id) === String(row.dataset.reviewId); }));
  }
});

let searchTimer = null;
document.getElementById('searchInput').addEventListener('input', function (e) {
  clearTimeout(searchTimer);
  const q = e.target.value;
  searchTimer = setTimeout(function () { renderSearch(q); }, 120);
});

document.getElementById('clsDays').addEventListener('click', function (e) {
  const chip = e.target.closest('.day-chip'); if (!chip) return;
  const d = Number(chip.dataset.day);
  if (clsSelectedDays.has(d)) clsSelectedDays.delete(d); else clsSelectedDays.add(d);
  chip.classList.toggle('on');
});
document.getElementById('clsColors').addEventListener('click', function (e) {
  const dot = e.target.closest('.color-dot'); if (!dot) return;
  clsSelectedColor = Number(dot.dataset.color);
  document.querySelectorAll('#clsColors .color-dot').forEach(function (x) { x.classList.toggle('on', x === dot); });
});
document.getElementById('clsCancel').onclick = function () { document.getElementById('classModalOverlay').classList.remove('show'); };
document.getElementById('classModalOverlay').addEventListener('click', function (e) { if (e.target === e.currentTarget) e.currentTarget.classList.remove('show'); });
document.getElementById('clsDelete').onclick = function () {
  activeQuarter().classes = activeQuarter().classes.filter(function (c) { return c.id !== clsEditingId; });
  saveAccount();
  document.getElementById('classModalOverlay').classList.remove('show');
  renderSchedule();
};
document.getElementById('clsSave').onclick = function () {
  const code = document.getElementById('clsCode').value.trim();
  if (!code) { document.getElementById('clsCode').focus(); return; }
  const isAsync = clsOnline && clsAsync;
  if (!isAsync && clsSelectedDays.size === 0) {
    document.getElementById('clsDays').style.outline = '2px solid var(--warn)';
    setTimeout(function () { document.getElementById('clsDays').style.outline = ''; }, 1200);
    return;
  }
  let start = parseFloat(document.getElementById('clsStart').value);
  let end = parseFloat(document.getElementById('clsEnd').value);
  if (!isAsync && (!isFinite(start) || start < SCHED_START || start >= SCHED_END)) {
    const st = document.getElementById('clsStart');
    st.style.outline = '2px solid var(--warn)'; st.focus();
    setTimeout(function () { st.style.outline = ''; }, 1200);
    return;
  }
  if (!isFinite(end) || end <= start) end = Math.min(SCHED_END, start + 1);
  const data = {
    code: code,
    name: document.getElementById('clsName').value.trim(),
    room: document.getElementById('clsRoom').value.trim(),
    prof: document.getElementById('clsProf').value.trim(),
    online: clsOnline,
    async: isAsync,
    days: isAsync ? [] : Array.from(clsSelectedDays).sort(),
    start: isAsync ? 0 : start,
    end: isAsync ? 0 : end,
    color: clsSelectedColor,
    credits: Math.max(0, parseInt(document.getElementById('clsCredits').value, 10) || 0)
  };
  if (clsEditingId != null) {
    const c = activeQuarter().classes.find(function (x) { return x.id === clsEditingId; });
    Object.assign(c, data);
  } else {
    activeQuarter().classes.push(Object.assign({ id: account().schedule.nextId++ }, data));
  }
  saveAccount();
  document.getElementById('classModalOverlay').classList.remove('show');
  renderSchedule();
};
