const DEMO_INTRODUCTIONS_KEY = 'scc-demo-introductions-v1';
const introductionPapers = ['blue-rounded', 'pale-blue-notebook', 'navy-scalloped',
  'peach-rounded', 'orange-square'];
const introductionDecorations = ['yellow-star-tape', 'purple-star-tape', 'crossed-pink-tape',
  'pink-pushpin', 'star-paperclip'];
let demoIntroductions = new Map();
let savedIntroductionSnapshot;

function validSavedIntroduction(record) {
  if (!record || typeof record.id !== 'string' || !record.id.startsWith('demo-') ||
      typeof record.accountId !== 'string' || !record.accountId || !Array.isArray(record.card)) return false;
  const [name, major, interests, paper, decoration, detail] = record.card;
  const validDate = value => typeof value === 'string' && Number.isFinite(Date.parse(value));
  return typeof name === 'string' && !!name.trim() && typeof major === 'string' &&
    Array.isArray(interests) && interests.length <= 3 && interests.every(tag => typeof tag === 'string') &&
    introductionPapers.includes(paper) && (decoration === '' || introductionDecorations.includes(decoration)) &&
    typeof detail?.status === 'string' && typeof detail.about === 'string' && !!detail.about.trim() &&
    validDate(detail.createdAt) && (detail.updatedAt == null || validDate(detail.updatedAt));
}

function loadDemoIntroductions() {
  try {
    const raw = localStorage.getItem(DEMO_INTRODUCTIONS_KEY);
    const records = raw === null ? [] : JSON.parse(raw);
    if (!Array.isArray(records) || !records.every(validSavedIntroduction) ||
        new Set(records.map(note => note.id)).size !== records.length ||
        new Set(records.map(note => note.accountId)).size !== records.length) return;
    demoIntroductions = new Map(records.map(note => [note.id, note]));
    savedIntroductionSnapshot = raw;
  } catch {
    // A failed read leaves the fixtures usable and keeps the stored value untouched.
  }
}

function saveDemoIntroduction(id, note) {
  if (!introductionAvailable() || savedIntroductionSnapshot === undefined) return false;
  const next = new Map(demoIntroductions);
  if (note) next.set(id, note);
  else next.delete(id);
  try {
    // Avoid overwriting a board changed since this tab loaded. Commit storage
    // first so a failed write cannot affect the board, ownership or claims.
    if (localStorage.getItem(DEMO_INTRODUCTIONS_KEY) !== savedIntroductionSnapshot) return false;
    const raw = JSON.stringify(Array.from(next.values()));
    localStorage.setItem(DEMO_INTRODUCTIONS_KEY, raw);
    savedIntroductionSnapshot = raw;
    demoIntroductions = next;
    return true;
  } catch {
    return false;
  }
}

function introductionAccount() {
  if (introductionAvailable() && !Store.guest) return Store.currentUser()?.userId;
}

function introductionCardButton(id) {
  return document.querySelector('#introductionNotes [data-intro-id="' + CSS.escape(id) + '"]');
}

function ownDemoIntroduction(accountId) {
  if (!accountId) return;
  return Array.from(demoIntroductions.values()).find(note => note.accountId === accountId);
}

function updateIntroductionAction() {
  const button = document.getElementById('introOpen');
  const ownNote = ownDemoIntroduction(introductionAccount());
  button.querySelector('.intro-open-icon').hidden = !!ownNote;
  button.querySelector('.intro-open-label').textContent = ownNote ? 'Edit my note' : 'Introduce yourself';
}

function renderIntroduction() {
  if (!introductionAvailable()) return;
  const notes = document.getElementById('introductionNotes');
  if (!notes.childElementCount) {
    loadDemoIntroductions();
    const savedNotes = Array.from(demoIntroductions.values()).reverse().map(note =>
      introductionCard(note.card, note.id));
    const samples = introductionPlaceholders.map((record, index) =>
      introductionCard(record, 'sample-' + index));
    notes.innerHTML = savedNotes.concat(samples).join('');
  }
  updateIntroductionAction();
}

// Demo-only editor. Drafts live only in the open dialog.
const openIntroductionEditor = (function () {
  const dialog = document.getElementById('introDialog');
  const form = document.getElementById('introForm');
  const fields = form.elements;
  const preview = document.getElementById('introPreview');
  const interest = document.getElementById('introInterest');
  const count = document.getElementById('introCount');
  const result = document.getElementById('introResult');
  const tags = [];
  let draftAccountId;
  let editId;

  const boardInfo = document.getElementById('introBoardInfo');
  const boardTooltip = document.getElementById('introBoardTooltip');
  const infoArea = boardInfo.parentElement;
  function positionBoardTooltip() {
    if (boardTooltip.hidden) return;
    // Flip below the icon when the editor has been scrolled near its top edge.
    const roomAbove = infoArea.getBoundingClientRect().top + 8 - dialog.getBoundingClientRect().top;
    boardTooltip.classList.toggle('below', roomAbove < boardTooltip.offsetHeight);
  }
  function showBoardTooltip() {
    boardTooltip.hidden = false;
    positionBoardTooltip();
  }
  dialog.addEventListener('scroll', positionBoardTooltip);
  window.addEventListener('resize', positionBoardTooltip);
  const hideBoardTooltip = () => { boardTooltip.hidden = true; };
  boardInfo.addEventListener('focus', showBoardTooltip);
  boardInfo.addEventListener('blur', hideBoardTooltip);
  boardInfo.addEventListener('click', showBoardTooltip);
  boardInfo.addEventListener('pointerenter', function (event) {
    if (event.pointerType === 'mouse') showBoardTooltip();
  });
  infoArea.addEventListener('pointerleave', function (event) {
    if (event.pointerType === 'mouse' && !boardInfo.matches(':focus-visible')) hideBoardTooltip();
  });
  document.addEventListener('pointerdown', function (event) {
    if (!boardTooltip.hidden && !infoArea.contains(event.target)) hideBoardTooltip();
  });
  dialog.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape' || boardTooltip.hidden) return;
    // Dismiss the tooltip first so Escape does not discard the draft.
    event.preventDefault();
    event.stopPropagation();
    hideBoardTooltip();
  });

  const nicknameCategories = [
    // Cute animals
    [
      'Cozy Otter', 'Boba Bunny', 'Pixel Panda', 'Boba Bear', 'Mochi Mouse',
      'Wiggly Worm', 'Dizzy Duck', 'Fluffy Frog', 'Tiny Tiger', 'Silly Goose',
      'Bubble Bear', 'Bubble Bunny', 'Honey Bunny', 'Jelly Cat', 'Matcha Mouse',
      'Cookie Cat', 'Mango Monkey', 'Turbo Turtle', 'Library Lizard'
    ],
    // Sweet & foodie
    [
      'Sleepy Mochi', 'Toasty Bean', 'Peachy Boo', 'Peachy Puff', 'Blueberry Boo',
      'Cherry Chip', 'Buttery Toast', 'Cinnamon Roll', 'Strawberry Milk', 'Crispy Tofu',
      'Miso Soup', 'Strawberry Puff', 'Happy Pancake', 'Lemon Puff', 'Cocoa Cloud',
      'Marshmallow', 'Vanilla Bean', 'Matcha Mochi', 'Choco Puff', 'Honey Dew',
      'Moon Muffin', 'Cotton Candy', 'Cloud Cookie', 'Jellybean', 'Mystery Mochi'
    ],
    // Cozy & whimsical
    [
      'Pookie Puff', 'Milky Way', 'Rainy Peach', 'Stardust', 'Lavender Sky',
      'Floating Leaf', 'Little Daisy', 'Dancing Moss', 'Peach Blossom', 'Pocket Cloud',
      'Little Comet', 'Starry Bean', 'Misty Meadow', 'Tiny Planet', 'Sunny Sprout',
      'Lil Mushroom', 'Happy Pebble'
    ],
    // Silly & quirky
    [
      'Noodle Ninja', 'Mochi Monster', 'Chubby Dumpling', 'Tiny Tater', 'Cosmic Potato',
      'Smol Potato', 'Midnight Toast', 'Crispy Cloud', 'Toast Malone', 'Bubble Wizard',
      'Pocket Potato', 'Noodle Doodle', 'Goofy Waffle', 'Sneaky Sushi', 'Dumpling Baby',
      'Potato Patrol', 'Secret Pickle', 'Crispy Nugget'
    ],
    // Gaming, campus & internet humor
    [
      'sleepy.exe', 'Waffle Bot', 'Mini Menace', 'Quiz Goblin', 'Brain AFK',
      'Just Vibing', 'Campus Ghost', 'Study Potato', 'No Thoughts', 'Math Mochi',
      '404 Not Found', 'Loading...', 'Nap Champion', 'Side Quest', 'Ctrl Alt Nap',
      'AFK Potato', 'Emotional Support', 'Main NPC', 'Cozy NPC', 'Level One', 'Tiny Chaos'
    ]
  ];

  const nicknameKey = name => name.trim().toLowerCase();
  const approvedKeys = new Set(nicknameCategories.flat().map(nicknameKey));

  // Only notes already on the board claim an approved nickname. Drafts never do.
  function claimedNicknames() {
    const claimed = new Set();
    const records = introductionPlaceholders.concat(Array.from(demoIntroductions.values())
      .filter(note => note.id !== editId).map(note => note.card));
    for (const [name] of records) {
      const key = nicknameKey(name);
      if (approvedKeys.has(key)) claimed.add(key);
    }
    return claimed;
  }

  const hint = document.getElementById('nicknameHint');
  const generate = document.getElementById('generateNickname');
  function showConflict(taken) {
    fields.nickname.classList.toggle('nickname-taken', taken);
    hint.classList.toggle('taken', taken);
    hint.firstElementChild.textContent = taken ? 'This nickname is taken.' : 'Not sure what to put?';
    generate.querySelector('span').textContent = taken ? 'Generate again' : 'Generate a nickname';
    if (taken) fields.nickname.setAttribute('aria-invalid', 'true');
    else fields.nickname.removeAttribute('aria-invalid');
  }
  fields.nickname.addEventListener('input', function () {
    if (hint.classList.contains('taken')) showConflict(false);
  });

  // Rotate after each suggestion. Skip fully claimed categories and reshuffle
  // only when all currently available names in this category have been drawn.
  const pools = nicknameCategories.map(() => []);
  let category = 0;
  function suggestNickname() {
    const claimed = claimedNicknames();
    const available = name => !claimed.has(nicknameKey(name));
    for (let attempt = 0; attempt < pools.length; attempt++) {
      const names = nicknameCategories[category];
      const pool = pools[category];
      category = (category + 1) % pools.length;
      if (!names.some(available)) continue;
      if (!pool.some(available)) {
        pool.length = 0;
        pool.push(...names);
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [pool[i], pool[j]] = [pool[j], pool[i]];
        }
      }
      return pool.splice(pool.findIndex(available), 1)[0];
    }
  }

  generate.addEventListener('click', function () {
    const suggestion = suggestNickname();
    if (!suggestion) {
      result.textContent = 'All suggested nicknames are taken. Try a nickname of your own.';
      return;
    }
    fields.nickname.value = suggestion;
    fields.nickname.dispatchEvent(new Event('input', { bubbles: true }));
  });

  function choices(id, name, options) {
    const group = document.getElementById(id);
    options.forEach(function (value) {
      const label = document.createElement('label');
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = name;
      radio.value = value;
      radio.defaultChecked = value === options[0];
      radio.setAttribute('aria-label', value.replace(/-/g, ' '));
      label.append(radio);
      if (value === 'None') {
        label.append('None');
      } else {
        const image = document.createElement('img');
        image.alt = '';
        image.src = 'assets/introduction/' + name + '-' + value + '.png';
        if (name === 'note') {
          label.dataset.paper = value;
          const paper = document.createElement('span');
          paper.className = 'introduction-paper';
          paper.append(image);
          label.append(paper);
        } else {
          label.append(image);
        }
      }
      group.append(label);
    });
  }

  function update() {
    result.textContent = '';
    result.classList.remove('save-error');
    const words = (fields.about.value.match(/\S+/g) || []).length;
    count.textContent = words + '/100 words';
    count.classList.toggle('over-limit', words > 100);
    for (const field of [fields.nickname, fields.about]) {
      field.setCustomValidity(field.value && !field.value.trim() ? 'Please enter more than spaces.' : '');
    }
    if (words > 100) fields.about.setCustomValidity('Please use 100 words or fewer.');

    const pending = interest.value.trim();
    const decoration = fields.decor.value;
    preview.innerHTML = introductionCard([
      fields.nickname.value.trim() || 'Nickname', fields.major.value.trim(),
      pending ? tags.concat(pending) : tags, fields.note.value, decoration === 'None' ? '' : decoration
    ]);
  }

  function addInterest() {
    const tag = interest.value.trim();
    interest.value = '';
    if (tag && tags.length < 3) appendInterest(tag);
    if (interest.hidden && document.activeElement === interest) fields.about.focus();
    update();
  }

  function appendInterest(tag) {
    tags.push(tag);
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.textContent = tag + ' ×';
    chip.setAttribute('aria-label', 'Remove ' + tag);
    chip.onclick = function () {
      tags.splice(Array.from(chip.parentElement.children).indexOf(chip), 1);
      chip.remove();
      interest.hidden = false;
      interest.focus();
      update();
    };
    interest.before(chip);
    interest.hidden = tags.length === 3;
  }

  interest.addEventListener('keydown', function (event) {
    if (!event.isComposing && (event.key === 'Enter' || event.key === ',')) {
      event.preventDefault();
      addInterest();
    }
  });
  interest.addEventListener('blur', addInterest);
  form.addEventListener('input', update);

  // Show the first invalid field's message beside its own control.
  form.noValidate = true;
  const requiredFields = [
    [fields.nickname, document.getElementById('introNicknameError')],
    [fields.about, document.getElementById('introAboutError')]
  ];
  function clearError([field, error]) {
    error.textContent = '';
    field.removeAttribute('aria-invalid');
  }
  requiredFields.forEach(pair => {
    pair[0].addEventListener('input', () => clearError(pair));
    pair[0].addEventListener('blur', function () {
      if (pair[1].textContent) clearError(pair);
    });
  });

  function publishingAccount() {
    if (!introductionAvailable()) return;
    const accountId = introductionAccount();
    if (accountId) return accountId;
    dialog.close();
    showGuestPrompt();
  }

  function openEditor(requestedId) {
    const accountId = publishingAccount();
    if (!accountId || dialog.open) return;
    const ownNote = ownDemoIntroduction(accountId);
    if (requestedId && ownNote?.id !== requestedId) return;
    resetDraft();
    draftAccountId = accountId;
    editId = ownNote?.id;
    if (!fields.note) {
      choices('introPapers', 'note', introductionPapers);
      choices('introDecorations', 'decor', introductionDecorations.concat('None'));
    }
    document.getElementById('introTitle').textContent = ownNote ? 'Edit your note' : 'Introduce yourself';
    document.getElementById('introSubmit').textContent = ownNote ? 'Save changes' : 'Post my note';
    if (ownNote) {
      const [name, major, interests, paper, decoration, detail] = ownNote.card;
      fields.nickname.value = name;
      fields.major.value = major;
      fields.year.value = detail.status;
      fields.about.value = detail.about;
      fields.note.value = paper;
      fields.decor.value = decoration || 'None';
      interests.forEach(appendInterest);
    }
    dialog.showModal();
    dialog.scrollTop = 0;
    update();
  }

  document.getElementById('introOpen').onclick = () => openEditor();
  document.getElementById('introClose').onclick = () => dialog.close();
  document.getElementById('introCancel').onclick = () => dialog.close();
  function resetDraft() {
    hideBoardTooltip();
    draftAccountId = undefined;
    editId = undefined;
    showConflict(false);
    requiredFields.forEach(clearError);
    form.reset();
    category = 0;
    pools.forEach(pool => { pool.length = 0; });
    tags.length = 0;
    interest.hidden = false;
    form.querySelectorAll('.intro-chips button').forEach(chip => chip.remove());
    preview.replaceChildren();
    result.textContent = '';
    result.classList.remove('save-error');
  }
  dialog.addEventListener('close', () => { if (!dialog.open) resetDraft(); });
  form.addEventListener('submit', function (event) {
    event.preventDefault();
    if (!dialog.open) return;
    const accountId = publishingAccount();
    if (!accountId) return;
    const ownNote = ownDemoIntroduction(accountId);
    if (draftAccountId !== accountId || editId !== ownNote?.id) {
      dialog.close();
      updateIntroductionAction();
      return;
    }
    addInterest();
    // Recheck at submission even for manually typed or previously suggested names.
    const taken = claimedNicknames().has(nicknameKey(fields.nickname.value));
    showConflict(taken);
    if (taken) {
      fields.nickname.focus();
      return;
    }
    for (const [field, error] of requiredFields) {
      if (field.validity.valid) continue;
      error.textContent = field.validationMessage;
      field.setAttribute('aria-invalid', 'true');
      field.focus();
      return;
    }
    if (!form.reportValidity()) return;

    // Apply the edit only after validation. The stored record and nickname
    // remain intact while the owner edits a draft or resolves a conflict.
    const id = editId ?? ('demo-' + (crypto.randomUUID?.() ??
      crypto.getRandomValues(new Uint32Array(4)).join('-')));
    const decoration = fields.decor.value;
    const card = [
      fields.nickname.value.trim(), fields.major.value.trim(), tags.slice(),
      fields.note.value, decoration === 'None' ? '' : decoration,
      {
        ...ownNote?.card[5],
        status: fields.year.value, about: fields.about.value.trim(),
        createdAt: ownNote?.card[5].createdAt ?? new Date().toISOString()
      }
    ];
    const markup = introductionCard(card, id);
    const save = () => {
      if (saveDemoIntroduction(id, { id, accountId, card })) return true;
      result.classList.add('save-error');
      result.textContent = 'Could not save your note in this browser. Try again, or copy your draft before reloading.';
      return false;
    };
    if (ownNote) {
      // Compare the settled draft before changing its timestamps or the board.
      if (JSON.stringify(card) === JSON.stringify(ownNote.card)) {
        dialog.close();
        return;
      }
      const boardCard = introductionCardButton(id)?.closest('.introduction-note');
      if (!boardCard) return;
      card[5].updatedAt = new Date().toISOString();
      if (!save()) return;
      boardCard.outerHTML = markup;
      dialog.close();
      if (!refreshOpenIntroductionDetail(id)) showToast('Your changes are saved.');
      return;
    }

    // Checks and insertion are synchronous, so a second submission cannot publish twice.
    if (!save()) return;
    const notes = document.getElementById('introductionNotes');
    notes.insertAdjacentHTML('afterbegin', markup);
    updateIntroductionAction();
    dialog.close();
    notes.parentElement.scrollTop = 0;
    showToast('Your note is on the board.');
  });
  return openEditor;
})();

// Use a separate native dialog so browsing a note never changes the editor draft.
const refreshOpenIntroductionDetail = (function () {
  const dialog = document.getElementById('introDetail');
  const close = document.getElementById('introDetailClose');
  const content = dialog.querySelector('.intro-detail-content');
  const interests = document.getElementById('introDetailInterests');
  const pinned = document.getElementById('introDetailPinned');
  const updated = document.getElementById('introDetailUpdated');
  const dateFormat = new Intl.DateTimeFormat('en-US', {
    month: 'short', day: '2-digit', year: 'numeric'
  });
  const deleteButton = document.getElementById('introDetailDelete');
  const deleteDialog = document.getElementById('introDeleteDialog');
  const deleteConfirm = document.getElementById('introDeleteConfirm');
  const deleteError = document.getElementById('introDeleteError');
  let detailId;

  function setText(id, value = '') {
    const element = document.getElementById(id);
    element.textContent = value;
    element.hidden = !value.trim();
    return element;
  }

  function renderDate(line, value) {
    const day = new Date(value?.length === 10 ? value + 'T00:00:00' : value);
    const time = line.querySelector('time');
    line.hidden = Number.isNaN(day.getTime());
    time.dateTime = line.hidden ? '' : value;
    time.textContent = line.hidden ? '' : dateFormat.format(day);
  }

  // Render in place after an edit so the open detail dialog keeps its position.
  function renderDetail([name, major, tags, paper, , { status, pinned: isoDate, createdAt, updatedAt, about } = {}]) {
    dialog.dataset.paper = paper;
    setText('introDetailName', name);
    setText('introDetailMajor', major);
    setText('introDetailStatus', status);
    content.querySelector('.intro-detail-about').hidden = setText('introDetailAbout', about).hidden;

    interests.replaceChildren(...tags.filter(tag => tag.trim()).map(function (tag) {
      const item = document.createElement('li');
      item.textContent = tag;
      return item;
    }));
    interests.hidden = !interests.childElementCount;

    renderDate(pinned, createdAt || isoDate);
    renderDate(updated, updatedAt);
  }

  document.getElementById('introductionNotes').addEventListener('click', function (event) {
    const button = event.target.closest('button[data-intro-id]');
    if (!button || dialog.open || !introductionAvailable()) return;
    // Match the forum: the preview is public within the demo, and details require sign-in.
    if (!introductionAccount()) {
      showGuestPrompt();
      return;
    }
    const id = button.dataset.introId;
    const record = id.startsWith('sample-')
      ? introductionPlaceholders[Number(id.slice('sample-'.length))]
      : demoIntroductions.get(id)?.card;
    if (!record) return;
    detailId = id;
    renderDetail(record);
    updateOwnerActions();
    dialog.showModal();
    content.scrollTop = 0;
  });

  function ownsOpenDetail() {
    const note = demoIntroductions.get(detailId);
    return dialog.open && !!note && note.accountId === introductionAccount();
  }

  function updateOwnerActions() {
    const note = demoIntroductions.get(detailId);
    const owned = !!note && note.accountId === introductionAccount();
    document.getElementById('introDetailOwner').hidden = !owned;
    document.getElementById('introDetailReport').hidden = owned;
  }

  document.getElementById('introDetailEdit').onclick = () => {
    if (ownsOpenDetail()) openIntroductionEditor(detailId);
  };

  deleteButton.onclick = () => {
    if (!ownsOpenDetail() || deleteDialog.open) return;
    deleteError.textContent = '';
    deleteConfirm.disabled = false;
    deleteDialog.showModal();
  };
  document.getElementById('introDeleteCancel').onclick = () => deleteDialog.close();
  deleteDialog.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    // One Escape dismisses the confirmation without also closing the detail dialog.
    event.preventDefault();
    event.stopPropagation();
    deleteDialog.close();
  });

  deleteConfirm.onclick = () => {
    if (!deleteDialog.open || deleteConfirm.disabled) return;
    if (!ownsOpenDetail()) {
      deleteDialog.close();
      return;
    }
    deleteConfirm.disabled = true;
    const boardCard = introductionCardButton(detailId)?.closest('.introduction-note');
    if (!boardCard || !saveDemoIntroduction(detailId)) {
      deleteError.textContent = 'Could not delete your note in this browser. Try again or reload the board.';
      deleteConfirm.disabled = false;
      deleteConfirm.focus({ preventScroll: true });
      return;
    }
    boardCard.remove();
    updateIntroductionAction();
    deleteDialog.close();
    dialog.close();
    showToast('Your introduction has been deleted.');
  };
  deleteDialog.addEventListener('close', function () {
    if (!deleteDialog.open && dialog.open) deleteButton.focus({ preventScroll: true });
  });

  close.addEventListener('click', () => dialog.close());
  // A backdrop click must start and finish outside so a drag cannot dismiss either dialog.
  function allowBackdropDismissal(modal) {
    let pressedBackdrop = false;
    modal.addEventListener('pointerdown', event => { pressedBackdrop = event.target === modal; });
    modal.addEventListener('click', function (event) {
      if (pressedBackdrop && event.target === modal) modal.close();
      pressedBackdrop = false;
    });
  }
  allowBackdropDismissal(dialog);
  allowBackdropDismissal(deleteDialog);
  dialog.addEventListener('close', function () {
    if (dialog.open) return;
    deleteDialog.close();
    const page = document.querySelector('#page-introduction.active');
    if (detailId && page?.getClientRects().length) {
      const trigger = introductionCardButton(detailId) || document.getElementById('introOpen');
      trigger.focus({ preventScroll: true });
    }
    detailId = undefined;
  });

  return function (id) {
    if (!dialog.open || detailId !== id) return false;
    renderDetail(demoIntroductions.get(id).card);
    updateOwnerActions();
    return true;
  };
})();
