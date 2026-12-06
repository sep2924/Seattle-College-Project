// timer.js: Study timer: the clock, saving a running session, and daily stats.
// Part of the app script. All files in js/app/ share one scope, so they can use each other's
// functions and variables. Load order matters: see the <script> tags at the bottom of index.html.

const pad2 = function (n) { return String(n).padStart(2, '0'); };
const hmsFmt = function (s) { return pad2(Math.floor(s / 3600)) + ':' + pad2(Math.floor(s % 3600 / 60)) + ':' + pad2(s % 60); };
const hFmt = function (s) { return s < 60 ? s + 's' : s < 3600 ? Math.floor(s / 60) + 'm' : (s / 3600).toFixed(1) + 'h'; };
function dateKey(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }

function renderTimerClock() {
  const tClock = document.getElementById('timerClock');
  if (!tClock) return;
  tClock.textContent = hmsFmt(tSession);
  const savedToday = account().timer.days[dateKey(new Date())] || 0;
  const pct = Math.min(1, (savedToday + tSession) / (account().timer.goalHours * 3600));
  document.getElementById('goalFill').style.width = (pct * 100) + '%';
  document.getElementById('goalPct').textContent = Math.round(pct * 100) + '% of daily goal';
  document.getElementById('goalInput').value = account().timer.goalHours;
  if (document.getElementById('timerStats') && document.getElementById('timerChart')) renderTimerStats();
}

function saveLive() {
  const t = account().timer;
  if (!tSession && !tInterval) delete t.live;
  else t.live = { sec: tSession, running: !!tInterval, at: Date.now() };
  saveAccount();
}
function restoreLive() {
  const l = account().timer.live;
  if (!l || tInterval || tSession) return;
  tSession = (l.sec || 0) + (l.running ? Math.max(0, Math.floor((Date.now() - l.at) / 1000)) : 0);
  if (l.running) {
    tInterval = setInterval(function () { tSession++; renderTimerClock(); if (tSession % 15 === 0) saveLive(); }, 1000);
  }
}

function timerToggle() {
  const tStartBtn = document.getElementById('timerStartBtn');
  const tClock = document.getElementById('timerClock');
  if (tInterval) {
    clearInterval(tInterval); tInterval = null;
    tStartBtn.textContent = 'Start';
    tClock.classList.remove('running');
  } else {
    tInterval = setInterval(function () { tSession++; renderTimerClock(); if (tSession % 15 === 0) saveLive(); }, 1000);
    tStartBtn.textContent = 'Pause';
    tClock.classList.add('running');
  }
  saveLive();
}

function bindTimer() {
  document.getElementById('timerStartBtn').onclick = timerToggle;
  document.getElementById('timerResetBtn').onclick = function () {
    if (tInterval) timerToggle();
    tSession = 0; saveLive(); renderTimerClock();
  };
  document.getElementById('timerSaveBtn').onclick = function () {
    if (!tSession) return;
    const k = dateKey(new Date());
    account().timer.days[k] = (account().timer.days[k] || 0) + tSession;
    saveAccount();
    if (tInterval) timerToggle();
    tSession = 0; saveLive();
    renderTimerClock(); renderTimerStats();
  };
  document.getElementById('goalInput').onchange = function (e) {
    account().timer.goalHours = Math.min(24, Math.max(1, parseInt(e.target.value, 10) || 3));
    saveAccount(); renderTimerClock();
  };
}

function renderTimerStats() {
  const now = new Date();
  const days = account().timer.days;
  const live = tSession || 0;
  let today = 0, week = 0, month = 0, all = 0;
  const monday = new Date(now); monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  Object.keys(days).forEach(function (k) {
    const s = days[k]; all += s;
    const d = new Date(k + 'T00:00:00');
    if (k === dateKey(now)) today = s;
    if (d >= monday) week += s;
    if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()) month += s;
  });
  today += live; week += live; month += live; all += live;
  document.getElementById('timerStats').innerHTML = [
    ['Today', today], ['This week', week], ['This month', month], ['All time', all]
  ].map(function (pair) {
    return `<div class="tstat"><div class="v">${hFmt(pair[1])}</div><div class="l">${pair[0]}</div></div>`;
  }).join('');
  const bars = [];
  let max = 0;
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now); d.setDate(d.getDate() - i);
    const secs = (days[dateKey(d)] || 0) + (i === 0 ? live : 0);
    max = Math.max(max, secs);
    bars.push({ label: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'][d.getDay()], secs: secs, isToday: i === 0 });
  }
  document.getElementById('timerChart').innerHTML = bars.map(function (b) {
    const h = max ? Math.max(2, Math.round(b.secs / max * 70)) : 2;
    return `<div class="tbar${b.isToday ? ' today' : ''}">
        <div class="h">${b.secs ? hFmt(b.secs) : ''}</div>
        <div class="bar" style="height:${h}px"></div>
        <div class="d">${b.label}</div></div>`;
  }).join('');
}
