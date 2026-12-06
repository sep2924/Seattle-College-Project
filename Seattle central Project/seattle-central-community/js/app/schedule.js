// schedule.js: Class schedule: the weekly table, quarters, add/edit class pop-up, and "save as picture" mode.
// Part of the app script. All files in js/app/ share one scope, so they can use each other's
// functions and variables. Load order matters: see the <script> tags at the bottom of index.html.

const SCHED_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const SCHED_START = 8, SCHED_END = 21;
// A class with days needs a real time inside the schedule's hours.
function hasTime(c) {
  return typeof c.start === 'number' && typeof c.end === 'number' && isFinite(c.start) && isFinite(c.end) &&
    c.start >= SCHED_START && c.end > c.start && c.end <= SCHED_END;
}
function needsTime(c) { return !(c.online && c.async) && !hasTime(c); }
let clsOnline = false, clsAsync = false;
const CLASS_COLORS = [
  { bg: '#E6ECF8', text: '#1E4CA2' },
  { bg: '#E8EAFF', text: '#3D4CCC' },
  { bg: '#FFF2DE', text: '#9A6210' },
  { bg: '#FFE9EC', text: '#C2354B' },
  { bg: '#F0E7FF', text: '#6D3ACC' },
  { bg: '#E7F3FF', text: '#1B6BAA' }
];
const Q_SEQ = ['Winter', 'Spring', 'Summer', 'Fall'];
let clsEditingId = null, clsSelectedDays = new Set(), clsSelectedColor = 0;

function hourLabel(h) {
  const hh = Math.floor(h), mm = Math.round((h - hh) * 60);
  const sfx = hh < 12 ? 'am' : 'pm', disp = hh > 12 ? hh - 12 : (hh === 0 ? 12 : hh);
  return mm === 0 ? disp + sfx : disp + ':' + pad2(mm) + sfx;
}
function activeQuarter() { return account().schedule.quarters[account().schedule.active]; }
function shiftQuarterName(name, dir) {
  const m = (name || '').match(/(Winter|Spring|Summer|Fall)[^0-9]*(\d{4})/i);
  if (!m) return dir < 0 ? 'Previous quarter' : 'New quarter';
  let i = Q_SEQ.findIndex(function (q) { return q.toLowerCase() === m[1].toLowerCase(); }) + dir;
  let y = parseInt(m[2], 10);
  if (i < 0) { i = 3; y--; } else if (i > 3) { i = 0; y++; }
  return Q_SEQ[i] + ' Quarter ' + y;
}
function goQuarter(dir) {
  const s = account().schedule;
  const target = s.active + dir;
  if (target >= 0 && target < s.quarters.length) s.active = target;
  else if (dir < 0) {
    s.quarters.unshift({ name: shiftQuarterName(s.quarters[0].name, -1), classes: [] });
    s.active = 0;
  } else {
    s.quarters.push({ name: shiftQuarterName(s.quarters[s.quarters.length - 1].name, +1), classes: [] });
    s.active = s.quarters.length - 1;
  }
  saveAccount(); renderSchedule();
}

function renderSchedule() {
  const s = account().schedule;
  const q = activeQuarter();
  document.getElementById('schedSemester').value = q.name;
  const credits = q.classes.reduce(function (sum, c) { return sum + (c.credits || 0); }, 0);
  document.getElementById('schedCredits').textContent = credits + ' credits';
  document.getElementById('qtrPos').textContent = s.quarters.length > 1 ? 'Quarter ' + (s.active + 1) + ' of ' + s.quarters.length : '';
  const prevBtn = document.getElementById('qtrPrevBtn');
  const nextBtn = document.getElementById('qtrNextBtn');
  if (s.active > 0) { prevBtn.textContent = '‹ ' + s.quarters[s.active - 1].name; prevBtn.classList.remove('qtr-new'); }
  else { prevBtn.textContent = '‹ Add previous quarter'; prevBtn.classList.add('qtr-new'); }
  if (s.active < s.quarters.length - 1) { nextBtn.textContent = s.quarters[s.active + 1].name + ' ›'; nextBtn.classList.remove('qtr-new'); }
  else { nextBtn.textContent = '+ New quarter'; nextBtn.classList.add('qtr-new'); }
  const grid = document.getElementById('schedGrid');
  const asyncBox = document.getElementById('schedOnline');
  const asyncList = q.classes.filter(function (c) { return c.online && c.async; });
  const fixList = q.classes.filter(needsTime);
  if (asyncBox) {
    asyncBox.hidden = asyncList.length === 0 && fixList.length === 0;
    asyncBox.innerHTML = (asyncList.length ? '<div class="so-title">Online classes</div>' + asyncList.map(function (c) {
      return '<button type="button" class="so-chip" data-cls-id="' + c.id + '">' + escapeHtml(c.code) + (c.prof ? ' · ' + escapeHtml(c.prof) : (c.room ? ' · ' + escapeHtml(c.room) : ' · Async')) + '</button>';
    }).join('') : '') +
    (fixList.length ? '<div class="so-title so-fix-t">Needs a time</div>' + fixList.map(function (c) {
      return '<button type="button" class="so-chip so-fix" data-cls-id="' + c.id + '">' + escapeHtml(c.code) + ' · Set a time</button>';
    }).join('') : '');
  }
  const empty = document.getElementById('schedEmpty');
  empty.hidden = q.classes.length > 0;
  const todayIdx = new Date().getDay() - 1;
  const rows = SCHED_END - SCHED_START;
  const rowH = 44;
  let html = '<div class="sg-head"><div class="cell"></div>' +
    SCHED_DAYS.map(function (d, i) { return '<div class="cell' + (i === todayIdx ? ' today' : '') + '">' + d + '</div>'; }).join('') +
    '</div><div class="sg-body">';
  html += '<div class="sg-timecol">' + Array.from({ length: rows }, function (_, r) { return '<div class="tl">' + hourLabel(SCHED_START + r) + '</div>'; }).join('') + '</div>';
  for (let day = 0; day < 5; day++) {
    html += '<div class="sg-daycol" data-day="' + day + '">';
    html += Array.from({ length: rows }, function () { return '<div class="hline"></div>'; }).join('');
    q.classes.filter(function (c) { return !needsTime(c) && !c.async && (c.days || []).indexOf(day) >= 0; }).forEach(function (c) {
      const top = (c.start - SCHED_START) * rowH;
      const height = Math.max(20, (c.end - c.start) * rowH - 3);
      const col = CLASS_COLORS[c.color % CLASS_COLORS.length];
      html += `<button class="sg-block${c.online ? ' sg-online' : ''}" type="button" data-cls-id="${c.id}"
          style="top:${top}px;height:${height}px;background:${col.bg};color:${col.text};${c.online ? 'border:1px dashed ' + col.text + ';' : ''}">
          <div class="code">${escapeHtml(c.code)}</div>
          <div class="room">${c.online ? 'Online' + (c.room ? ' · ' + escapeHtml(c.room) : '') : escapeHtml(c.room || '')}</div>${c.prof && height >= 40 ? '<div class="room">' + escapeHtml(c.prof) + '</div>' : ''}</button>`;
    });
    html += '</div>';
  }
  html += '</div>';
  grid.innerHTML = html;
}

function buildTimeOptions() {
  let opts = '';
  for (let m = SCHED_START * 60; m <= SCHED_END * 60; m += 5) { const h = m / 60; opts += '<option value="' + h + '">' + hourLabel(h) + '</option>'; }
  document.getElementById('clsStart').innerHTML = opts;
  document.getElementById('clsEnd').innerHTML = opts;
}
function buildDayPicker() {
  document.getElementById('clsDays').innerHTML = SCHED_DAYS.map(function (d, i) {
    return '<button class="day-chip' + (clsSelectedDays.has(i) ? ' on' : '') + '" type="button" data-day="' + i + '">' + d + '</button>';
  }).join('');
}
function buildColorPicker() {
  document.getElementById('clsColors').innerHTML = CLASS_COLORS.map(function (c, i) {
    return '<button class="color-dot' + (i === clsSelectedColor ? ' on' : '') + '" type="button" data-color="' + i + '" style="background:' + c.bg + ';box-shadow:inset 0 0 0 6px ' + c.bg + ', inset 0 0 0 20px ' + c.text + '22;" aria-label="Color ' + (i + 1) + '"></button>';
  }).join('');
}
function syncClsType() {
  document.querySelectorAll('#clsType .day-chip').forEach(function (b) { b.classList.toggle('on', (b.dataset.online === '1') === clsOnline); });
  document.querySelectorAll('#clsWhen .day-chip').forEach(function (b) { b.classList.toggle('on', (b.dataset.async === '1') === clsAsync); });
  document.getElementById('clsWhenWrap').hidden = !clsOnline;
  document.getElementById('clsTimeWrap').hidden = clsOnline && clsAsync;
  document.getElementById('clsRoomLabel').textContent = clsOnline ? 'Where (optional)' : 'Lecture room (optional)';
  document.getElementById('clsRoom').placeholder = clsOnline ? 'e.g. Canvas, Zoom link' : 'e.g. BE 3175';
}
document.getElementById('clsType').addEventListener('click', function (e) {
  const b = e.target.closest('.day-chip'); if (!b) return;
  const was = clsOnline; clsOnline = b.dataset.online === '1'; if (!clsOnline) clsAsync = false; else if (!was) clsAsync = true; syncClsType();
});
document.getElementById('clsWhen').addEventListener('click', function (e) {
  const b = e.target.closest('.day-chip'); if (!b) return;
  clsAsync = b.dataset.async === '1'; syncClsType();
});
function openClassModal(id) {
  clsEditingId = id == null ? null : id;
  const c = id != null ? activeQuarter().classes.find(function (x) { return x.id === id; }) : null;
  document.getElementById('classModalTitle').textContent = c ? 'Edit class' : 'Add class';
  document.getElementById('clsCode').value = (c && c.code) || '';
  document.getElementById('clsName').value = (c && c.name) || '';
  document.getElementById('clsRoom').value = (c && c.room) || '';
  document.getElementById('clsProf').value = (c && c.prof) || '';
  document.getElementById('clsCredits').value = (c && c.credits) != null ? c.credits : 5;
  clsSelectedDays = new Set((c && c.days) || []);
  clsSelectedColor = (c && c.color) != null ? c.color : (activeQuarter().classes.length % CLASS_COLORS.length);
  clsOnline = !!(c && c.online); clsAsync = !!(c && c.online && c.async);
  syncClsType();
  buildTimeOptions(); buildDayPicker(); buildColorPicker();
  const okTime = c && hasTime(c);
  document.getElementById('clsStart').value = okTime ? c.start : 9;
  document.getElementById('clsEnd').value = okTime ? c.end : 10;
  if (!document.getElementById('clsStart').value) document.getElementById('clsStart').value = 9;
  if (!document.getElementById('clsEnd').value) document.getElementById('clsEnd').value = 10;
  document.getElementById('clsDelete').hidden = !c;
  document.getElementById('classModalOverlay').classList.add('show');
}

function shotTime(a, b) {
  const sa = hourLabel(a), sb = hourLabel(b);
  const same = sa.slice(-2) === sb.slice(-2);
  return (same ? sa.slice(0, -2) : sa.replace(/m$/, '')) + '-' + sb.replace(/m$/, '');
}
function openShotMode() {
  const q = activeQuarter();
  const box = document.getElementById('shotMode');
  let first = 8, last = 17;
  const timed = q.classes.filter(function (c) { return !c.async && hasTime(c); });
  const noTime = q.classes.filter(needsTime);
  const asyncL = q.classes.filter(function (c) { return c.async; });
  if (timed.length) {
    first = Math.floor(Math.min.apply(null, timed.map(function (c) { return c.start; })));
    last = Math.ceil(Math.max.apply(null, timed.map(function (c) { return c.end; })));
    if (last - first < 4) last = first + 4;
  }
  const rows = last - first;
  const rowH = Math.max(36, Math.min(90, Math.floor((window.innerHeight - 190) / rows)));
  const credits = q.classes.reduce(function (sum, c) { return sum + (c.credits || 0); }, 0);
  let grid = '<div class="shot-head"><div></div>' + SCHED_DAYS.map(function (d) { return '<div>' + d + '</div>'; }).join('') + '</div>';
  grid += '<div class="shot-body" style="--sr:' + rowH + 'px">';
  grid += '<div class="shot-times">' + Array.from({ length: rows }, function (_, r) { return '<div>' + hourLabel(first + r) + '</div>'; }).join('') + '</div>';
  for (let day = 0; day < 5; day++) {
    grid += '<div class="shot-col">' + Array.from({ length: rows }, function () { return '<i></i>'; }).join('');
    timed.filter(function (c) { return (c.days || []).indexOf(day) >= 0; }).forEach(function (c) {
      const col = CLASS_COLORS[c.color % CLASS_COLORS.length];
      const top = (c.start - first) * rowH;
      const height = Math.max(26, (c.end - c.start) * rowH - 3);
      grid += '<div class="shot-block" style="top:' + top + 'px;height:' + height + 'px;background:' + col.bg + ';color:' + col.text + ';' + (c.online ? 'border:1px dashed ' + col.text + ';' : '') + '">' +
        '<b>' + escapeHtml(c.code) + '</b>' +
        (c.name ? '<span>' + escapeHtml(c.name) + '</span>' : '') +
        (c.online ? '<span>Online</span>' : (c.room ? '<span>' + escapeHtml(c.room) + '</span>' : '')) +
        (c.prof ? '<span>' + escapeHtml(c.prof) + '</span>' : '') +
        '<span>' + shotTime(c.start, c.end) + '</span></div>';
    });
    grid += '</div>';
  }
  grid += '</div>';
  box.innerHTML = '<div class="shot-title"><h2>' + escapeHtml(q.name) + '</h2><span>' + credits + ' credits</span></div>' +
    (asyncL.length ? '<div class="shot-async"><b>Online classes:</b> ' + asyncL.map(function (c) { return escapeHtml(c.code) + (c.name ? ' (' + escapeHtml(c.name) + ')' : ''); }).join(', ') + '</div>' : '') +
    (noTime.length ? '<div class="shot-async"><b>No time set:</b> ' + noTime.map(function (c) { return escapeHtml(c.code); }).join(', ') + '</div>' : '') +
    '<div class="shot-grid">' + grid + '</div>' +
    '<div class="shot-hint">Take your screenshot now. Tap anywhere to close.</div>';
  box.hidden = false;
}
document.getElementById('shotMode').addEventListener('click', function () { this.hidden = true; });

function bindSchedule() {
  document.getElementById('qtrPrevBtn').onclick = function () { goQuarter(-1); };
  document.getElementById('qtrNextBtn').onclick = function () { goQuarter(1); };
  document.getElementById('schedAddBtn').onclick = function () { openClassModal(); };
  document.getElementById('schedShotBtn').onclick = openShotMode;
  document.getElementById('schedSemester').onchange = function (e) {
    activeQuarter().name = e.target.value.trim() || 'My quarter';
    saveAccount(); renderSchedule();
  };
  document.getElementById('schedOnline').onclick = function (e) {
    const chip = e.target.closest('.so-chip');
    if (chip) openClassModal(Number(chip.dataset.clsId));
  };
  document.getElementById('schedGrid').onclick = function (e) {
    const block = e.target.closest('.sg-block');
    if (block) openClassModal(Number(block.dataset.clsId));
  };
}
