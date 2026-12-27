// post.js: Opening one post: the post page with its comments and replies.
// Part of the app script. All files in js/app/ share one scope, so they can use each other's
// functions and variables. Load order matters: see the <script> tags at the bottom of index.html.

function openPost(id, skipNav, keepScroll) {
  const p = posts.find(function (x) { return String(x.id) === String(id); });
  if (!p) return;
  if (!skipNav && location.hash !== '#post/' + p.id) {
    // Direct card clicks precede the hash router and may interrupt a feed refresh.
    ++navSeq;
    rememberFeedReturn(p.id);
  }
  // Post cards can open directly without going through the page router.
  clearSignupConfirmation();
  openPostId = p.id;
  const comments = p.comments = p.comments || [];
  const user = Store.currentUser();
  const mine = user && p.authorId === user.userId;
  const anonMap = {};
  let anonCount = 0;
  function anonName(c) {
    if (c.authorId === p.authorId) return 'Author';
    if (!anonMap[c.authorId]) anonMap[c.authorId] = ++anonCount;
    return 'Anonymous ' + anonMap[c.authorId];
  }
  // Number people in the order they first commented, then group replies under the comment they answer.
  const labels = comments.map(anonName);
  const myLabel = !user ? 'Anonymous' : user.userId === p.authorId ? 'Author'
    : anonMap[user.userId] ? 'Anonymous ' + anonMap[user.userId] : 'Anonymous ' + (anonCount + 1);
  const byId = {};
  comments.forEach(function (c) { if (c.id) byId[c.id] = c; });
  const tops = [], kids = {};
  comments.forEach(function (c, idx) {
    const par = c.parentId && byId[c.parentId] && !byId[c.parentId].parentId ? c.parentId : null;
    if (par) (kids[par] = kids[par] || []).push(idx); else tops.push(idx);
  });
  if (replyTo && (replyTo.postId !== p.id || !byId[replyTo.id])) replyTo = null;
  function commentOne(idx, isReply, repliesHTML) {
    const c = comments[idx];
    const canEdit = user && c.authorId === user.userId;
    const label = labels[idx];
    const initials = label === 'Author' ? 'OP' : label.split(' ')[1];
    const cls = 'comment' + (isReply ? ' reply' : '');
    if (idx === editingCommentIndex) {
      return `<div class="${cls}">
          <div class="c-avatar">${escapeHtml(initials)}</div>
          <div class="c-body">
            <textarea class="c-edit-input" id="commentEditInput" rows="2" maxlength="2000">${escapeHtml(c.text)}</textarea>
            <div class="comment-edit-actions">
              <button class="text-action" type="button" data-save-comment="${idx}">Save</button>
              <button class="text-action" type="button" data-cancel-comment>Cancel</button>
            </div>${repliesHTML}
          </div>
        </div>`;
    }
    return `<div class="${cls}" data-cid="${escapeHtml(c.id || '')}">
        <div class="c-avatar">${escapeHtml(initials)}</div>
        <div class="c-body">
          <div class="c-name">${escapeHtml(label)}${canEdit ? ' (you)' : ''}</div>
          <div class="c-text">${escapeHtml(c.text)}</div>
          <div class="c-time">${escapeHtml(c.ts ? timeAgo(c.ts) : '')}${c.edited ? ' · edited' : ''}</div>
          <div class="comment-actions">
            ${c.id ? `<button class="text-action c-reply" type="button" data-reply-comment="${idx}" data-label="${escapeHtml(label)}">Reply</button>` : ''}
            ${canEdit ? `<button class="text-action" type="button" data-edit-comment="${idx}">Edit</button>
            <button class="text-action danger" type="button" data-delete-comment="${idx}">Delete</button>` : ''}
          </div>${repliesHTML}
        </div>
      </div>`;
  }
  document.getElementById('postDetailContent').innerHTML = `
      <div class="post-detail">
        <div class="post-meta"><span class="post-tag">${escapeHtml(boardNames[p.board] || p.board || 'Post')}</span><span>·</span><span>Seattle Central</span><span>·</span><span>${escapeHtml(timeAgo(p.ts))}${p.edited ? ' · edited' : ''}</span>${sampleBadge(p)}</div>
        <h2 class="post-title">${escapeHtml(p.title)}</h2>
        <p class="post-body">${escapeHtml(p.body)}</p>
        <div class="post-foot">${likeBtnHTML(p)}<span>${commentsLabel(p)}</span></div>
        <div class="post-actions">
          ${mine ? `<button class="text-action" type="button" data-edit-post>Edit</button>
          <button class="text-action danger" type="button" data-delete-post>Delete</button>` : `<button class="text-action" type="button" data-report="post" data-id="${escapeHtml(p.id)}">Report</button>
          <button class="text-action danger" type="button" data-block="post" data-id="${escapeHtml(p.id)}">Block author</button>`}
        </div>
      </div>
      <div class="comments-section">
        <h4>Comments (${comments.length})</h4>
        ${comments.length === 0 ? '<div class="empty" style="padding:18px 0;"><p>No comments yet. Start the conversation.</p></div>' : ''}
        ${tops.map(function (i) {
          const ks = kids[comments[i].id] || [];
          return commentOne(i, false, ks.length ? '<div class="replies">' + ks.map(function (k) { return commentOne(k, true, ''); }).join('') + '</div>' : '');
        }).join('')}
      </div>
      <div class="comment-input-wrap">
        <div class="ci-meta">
          <span class="ci-as">🔒 Posting as ${escapeHtml(myLabel)}</span>
          <span class="ci-reply" id="ciReply" ${replyTo ? '' : 'hidden'}>Replying to <b id="ciReplyName">${escapeHtml(replyTo ? replyTo.label : '')}</b>
            <button type="button" data-cancel-reply aria-label="Cancel reply">✕</button></span>
        </div>
        <div class="comment-input-row">
          <label class="sr-only" for="commentInput">Add a comment</label>
          <textarea id="commentInput" rows="1" maxlength="2000" placeholder="Add a comment…"></textarea>
          <button type="button" id="commentSendBtn">Post</button>
        </div>
      </div>`;

  document.querySelectorAll('.page').forEach(function (pg) {
    if (pg.classList.contains('active') && pg.id !== 'page-post') {
      lastPage = pg.id.replace('page-', '');
      if (location.hash.indexOf('#post/') !== 0) lastHash = location.hash || '#home';
    }
  });
  document.querySelectorAll('.page').forEach(function (p) { p.classList.remove('active'); });
  document.getElementById('page-post').classList.add('active');
  document.getElementById('fab').hidden = true;
  updateBackToTop();
  document.querySelectorAll('.navbtn').forEach(function (b) { b.classList.toggle('active', b.dataset.page === 'home'); });
  document.querySelectorAll('.dn-item').forEach(function (b) { b.classList.toggle('active', b.dataset.page === lastPage); });
  if (!keepScroll) window.scrollTo(0, 0);
  if (!skipNav && location.hash !== '#post/' + p.id) { skipHashFor = '#post/' + p.id; location.hash = 'post/' + p.id; }

  const sendBtn = document.getElementById('commentSendBtn');
  sendBtn.onclick = function () {
    busy(sendBtn, async function () {
      const input = document.getElementById('commentInput');
      const text = keepIndent(input.value);
      if (!text) return;
      const cr = await Store.addComment(p.id, text, replyTo ? replyTo.id : null);
      if (cr && cr.ok === false) { alert('Could not post comment: ' + (cr.error || 'try again')); return; }
      editingCommentIndex = null;
      replyTo = null;
      await refreshCache();
      openPost(id, true, true);
    });
  };
  const ci = document.getElementById('commentInput');
  const grow = function () { ci.style.height = 'auto'; ci.style.height = Math.min(ci.scrollHeight, 140) + 'px'; };
  ci.oninput = grow;
  // On a computer, Enter posts and Shift+Enter makes a new line. On phones, Enter always makes a new line.
  ci.onkeydown = function (e) {
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
    let desk = false;
    try { desk = window.matchMedia('(hover: hover) and (pointer: fine)').matches; } catch (err) {}
    if (desk) { e.preventDefault(); sendBtn.click(); }
  };
  const ce = document.getElementById('commentEditInput');
  if (ce) { ce.style.height = Math.min(ce.scrollHeight + 2, 200) + 'px'; }
}
