// events-feed.js: Clicks and keys on the main area: likes, posts, review comments; toast messages; delete account.
// Part of the app script. All files in js/app/ share one scope, so they can use each other's
// functions and variables. Load order matters: see the <script> tags at the bottom of index.html.

document.getElementById('main').addEventListener('click', function (e) {
  // Let links inside post cards use native navigation without opening the surrounding card.
  if (e.target.closest('a.user-link')) return;
  const likeBtn = e.target.closest('[data-like]');
  if (likeBtn) { e.stopPropagation(); toggleLike(likeBtn.dataset.like); return; }
  if (e.target.closest('[data-rv-toggle],[data-rv-send],[data-rc-edit],[data-rc-del],[data-rc-save],[data-rc-cancel],[data-rc-help],[data-rv-edit],[data-rv-del],[data-lvote],[data-ladd],[data-ldel],[data-guest-auth]')) return;
  const classOpen = e.target.closest('[data-class-open]');
  if (classOpen) { navTo('class', classOpen.dataset.classOpen); return; }
  const ans = e.target.closest('[data-answer-post]');
  if (ans) {
    editingCommentIndex = null; openPost(ans.dataset.answerPost);
    const ci = document.getElementById('commentInput'); if (ci) ci.focus();
    return;
  }
  const toolCw = e.target.closest('[data-tool-cw]');
  if (toolCw) { activeBoard = 'coursework'; navTo('board', 'coursework'); return; }
  const toolPg = e.target.closest('.tool-card[data-page]');
  if (toolPg) { navTo(toolPg.dataset.page); return; }
  const cat = e.target.closest('.board-cat[data-board], .hchip[data-board], .htool[data-board], .section-head a[data-board]');
  if (cat) { e.preventDefault(); activeBoard = cat.dataset.board; navTo('board', cat.dataset.board); return; }
  const go = e.target.closest('[data-go]');
  if (go) { navTo(go.dataset.go); return; }
  const empty = e.target.closest('[data-empty-action]');
  if (empty) {
    const a = empty.dataset.emptyAction;
    if (a === 'compose') openModal(hashPage().name === 'board' ? activeBoard : 'free');
    if (a === 'story') openStoryModal();
    if (a === 'review') openProfModal();
    if (a === 'review-class') openProfModal({ classKey: classKey });
    return;
  }
  const pill = e.target.closest('[data-board-filter]');
  if (pill) {
    activeBoard = pill.dataset.boardFilter; openPlanId = null;
    try { history.replaceState(null, '', activeBoard === 'all' ? '#board' : '#board/' + activeBoard); } catch (err) {}
    renderBoard(); return;
  }
  const save = e.target.closest('.story-save-btn');
  if (save) { Store.toggleSaveStory(save.dataset.storyId); renderStories(); return; }
  const storyC = e.target.closest('#storyComposer');
  if (storyC) { openStoryModal(); return; }
  const profC = e.target.closest('#profComposer');
  if (profC) { openProfModal(); return; }
  const post = e.target.closest('.post[data-post-id], .hot-item[data-post-id]');
  if (post) { editingCommentIndex = null; openPost(post.dataset.postId); return; }
  const myItem = e.target.closest('#myMenuList [data-my]');
  if (myItem) { handleMy(myItem.dataset.my); return; }
  const myPage = e.target.closest('#myMenuList [data-page]');
  if (myPage) { navTo(myPage.dataset.page); return; }
  const report = e.target.closest('[data-report]');
  if (report) {
    reportTarget = { kind: report.dataset.report, id: report.dataset.id };
    document.getElementById('reportModalOverlay').classList.add('show');
    return;
  }
  const block = e.target.closest('[data-block]');
  if (block) {
    if (confirm('Hide everything from this person on your account?')) {
      const k = block.dataset.block, bid = block.dataset.id;
      const list = k === 'post' ? posts : k === 'story' ? stories : k === 'review_comment' ? reviewComments : k === 'course_link' ? courseLinks : profReviews;
      const item = list.find(function (x) { return String(x.id) === String(bid); });
      Store.blockAuthorOf(k, bid, item && item.authorId);
      const h = hashPage();
      if (h.name === 'post') navTo('home'); else goPage(h.name, h.extra);
    }
  }
});

// Comments on reviews, review edit/delete, and class requirement votes.
function findReview(id) { return profReviews.find(function (x) { return String(x.id) === String(id); }); }
function reviewOfComment(cid) {
  const c = reviewComments.find(function (x) { return String(x.id) === String(cid); });
  return c ? { c: c, r: findReview(c.reviewId) } : null;
}
function rerenderHere() {
  const h = hashPage();
  if (h.name === 'post') return;
  renderPage(h.name);
}
document.getElementById('main').addEventListener('click', async function (e) {
  const t = e.target.closest('[data-rv-toggle],[data-rv-send],[data-rc-edit],[data-rc-del],[data-rc-save],[data-rc-cancel],[data-rc-help],[data-rv-edit],[data-rv-del],[data-lvote],[data-ladd],[data-ldel]');
  if (!t) return;
  const d = t.dataset;
  if (d.rvToggle) {
    const id = String(d.rvToggle);
    if (rvOpen.has(id)) rvOpen.delete(id); else { rvOpen.add(id); markSeen(findReview(id)); }
    rcEditing = null;
    refreshThread(id);
    if (rvOpen.has(id)) {
      const inp = Array.prototype.find.call(document.querySelectorAll('[data-rv-input]'), function (x) { return x.dataset.rvInput === id; });
      if (inp && window.innerWidth >= 900 && !(findReview(id).comments || []).length) inp.focus();
    }
    return;
  }
  if (Store.guest) { showGuestPrompt(); return; }
  if (d.rvSend) {
    const id = String(d.rvSend);
    const inp = Array.prototype.find.call(document.querySelectorAll('[data-rv-input]'), function (x) { return x.dataset.rvInput === id; });
    const text = inp ? inp.value.trim() : '';
    if (!text) { if (inp) inp.focus(); return; }
    busy(t, async function () {
      const r = await Store.addReviewComment(id, text);
      if (r && r.ok === false) { alert('Could not post comment: ' + (r.error || 'try again')); return; }
      await loadReviewComments();
      markSeen(findReview(id));
      refreshThread(id);
    });
    return;
  }
  if (d.rcEdit) { const x = reviewOfComment(d.rcEdit); if (!x) return; rcEditing = x.c.id; refreshThread(x.c.reviewId); return; }
  if (d.rcCancel) { rcEditing = null; refreshThread(d.rcCancel); return; }
  if (d.rcSave) {
    const x = reviewOfComment(d.rcSave); if (!x) return;
    const inp = Array.prototype.find.call(document.querySelectorAll('[data-rc-input]'), function (y) { return y.dataset.rcInput === String(x.c.id); });
    const text = inp ? inp.value.trim() : '';
    if (!text) { if (inp) inp.focus(); return; }
    busy(t, async function () {
      const r = await Store.updateReviewComment(x.c.id, text);
      if (r && r.ok === false) { alert('Could not save: ' + r.error); return; }
      rcEditing = null;
      await loadReviewComments();
      refreshThread(x.c.reviewId);
    });
    return;
  }
  if (d.rcDel) {
    const x = reviewOfComment(d.rcDel); if (!x) return;
    if (!confirm('Delete this comment?')) return;
    const r = await Store.deleteReviewComment(x.c.id);
    if (r && r.ok === false) { alert('Could not delete: ' + r.error); return; }
    await loadReviewComments();
    markSeen(findReview(x.c.reviewId));
    refreshThread(x.c.reviewId);
    return;
  }
  if (d.rcHelp) {
    const x = reviewOfComment(d.rcHelp); if (!x) return;
    busy(t, async function () {
      const r = await Store.markReviewCommentHelpful(x.c.id, !x.c.helpful);
      if (r && r.ok === false) { alert('Could not save: ' + r.error); return; }
      await loadReviewComments();
      refreshThread(x.c.reviewId);
    });
    return;
  }
  if (d.rvEdit) { const r = findReview(d.rvEdit); if (r) openProfModal({ edit: r }); return; }
  if (d.rvDel) {
    const r = findReview(d.rvDel); if (!r) return;
    if (!confirm('Delete this review? Its comments will be deleted too. This cannot be undone.')) return;
    const res = await Store.deleteReview(r.id);
    if (res && res.ok === false) { alert('Could not delete: ' + res.error); return; }
    await refreshCache();
    rerenderHere();
    showToast('Review deleted.');
    return;
  }
  if (d.ladd) { openLinkModal(d.ladd); return; }
  if (d.lvote) {
    const l = courseLinks.find(function (x) { return String(x.id) === String(d.id); });
    if (!l) return;
    const want = Number(d.lvote);
    busy(t, async function () {
      const r = await Store.voteCourseLink(l.id, l.myVote === want ? 0 : want);
      if (r && r.ok === false) { alert('Could not vote: ' + r.error); return; }
      try { courseLinks = await Store.listCourseLinks(); } catch (e2) {}
      renderClassPage();
    });
    return;
  }
  if (d.ldel) {
    if (!confirm('Delete your suggestion?')) return;
    const r = await Store.deleteCourseLink(d.ldel);
    if (r && r.ok === false) { alert('Could not delete: ' + r.error); return; }
    try { courseLinks = await Store.listCourseLinks(); } catch (e2) {}
    renderClassPage();
  }
});
document.getElementById('main').addEventListener('keydown', function (e) {
  if (e.key !== 'Enter' || e.isComposing) return;
  const t = e.target;
  if (t.dataset && t.dataset.rvInput) {
    const b = Array.prototype.find.call(document.querySelectorAll('[data-rv-send]'), function (x) { return x.dataset.rvSend === t.dataset.rvInput; });
    if (b) b.click();
  } else if (t.dataset && t.dataset.rcInput) {
    const b = Array.prototype.find.call(document.querySelectorAll('[data-rc-save]'), function (x) { return x.dataset.rcSave === t.dataset.rcInput; });
    if (b) b.click();
  }
});

function showToast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(function () { t.classList.add('out'); }, 3200);
  setTimeout(function () { t.remove(); }, 3700);
}
function openDeleteAccount() {
  const o = cwModal(
    '<h3>Delete your account?</h3>' +
    '<p class="aside-copy" style="margin-bottom:6px">This deletes everything, forever. It cannot be undone:</p>' +
    '<ul class="del-list"><li>Your account, email, and nickname</li><li>Your posts, comments, likes, stories, reviews, and comments on reviews</li><li>Class requirements you added and your votes</li>' +
    '<li>Your Course work plan and its comments</li><li>Your timer, schedule, and saved stories</li></ul>' +
    '<label for="delConfirm">Type DELETE to confirm</label>' +
    '<input type="text" id="delConfirm" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="DELETE">' +
    '<p class="form-error" id="delErr"></p>' +
    '<div class="modal-actions" style="margin-top:8px"><button class="btn btn-ghost" type="button" id="delCancel">Cancel</button>' +
    '<button class="btn btn-danger-solid" type="button" id="delGo" disabled>Delete forever</button></div>');
  const inp = o.querySelector('#delConfirm'), go = o.querySelector('#delGo');
  inp.addEventListener('input', function () { go.disabled = inp.value.trim().toUpperCase() !== 'DELETE'; });
  o.querySelector('#delCancel').onclick = function () { o.remove(); };
  go.onclick = function () {
    if (inp.value.trim().toUpperCase() !== 'DELETE') return;
    busy(go, async function () {
      go.textContent = 'Deleting…';
      const r = await Store.deleteAccount();
      if (!r || r.ok === false) {
        go.textContent = 'Delete forever';
        o.querySelector('#delErr').textContent = 'Could not delete your account: ' + ((r && r.error) || 'please try again.');
        return;
      }
      o.remove();
      if (tInterval) { clearInterval(tInterval); tInterval = null; }
      tSession = 0;
      posts = []; stories = []; profReviews = []; plans = []; reviewComments = []; courseLinks = []; rvOpen.clear(); cacheReady = false;
      try { sessionStorage.removeItem('scc_browsing'); history.replaceState(null, '', location.pathname); } catch (e) {}
      showLanding();
      showToast('Your account was deleted.');
    });
  };
  setTimeout(function () { inp.focus(); }, 50);
}
