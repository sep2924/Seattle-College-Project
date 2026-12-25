// auth.js: Welcome page, sign up / log in, guest mode, first-time onboarding, and boot() which starts the app.
// Part of the app script. All files in js/app/ share one scope, so they can use each other's
// functions and variables. Load order matters: see the <script> tags at the bottom of index.html.

const onboardCopy = [
  { t: 'A campus feed, not a group chat', 
    p: 'Boards, transfer stories, and professor reviews for Seattle Central students. Unofficial and student-run.' 
  },
  { t: 'Fully anonymous', 
    p: 'Please join with your school email. Posts and comments never show your name, nickname, or email. Be kind — report anything that feels unsafe.' 
  },
  { t: 'Post where it belongs', 
    p: 'Write posts on Boards, stories on Transfers, reviews on Profs. Your timer and schedule stay private on My Page.' 
  }
];

function renderOnboard() {
  const s = onboardCopy[onboardStep];
  document.getElementById('onboardSlides').innerHTML = 
  `<h1 class="gate-title">${s.t}</h1>
  <p class="gate-lede">${s.p}</p>
  <p class="onboard-dots">${onboardCopy.map(function (_, i) {
      return '<span class="' + (i === onboardStep ? 'on' : '') + '"></span>';
    }).join('')}</p>`;
  document.getElementById('onboardNext').textContent = onboardStep === 2 ? 'Continue' : 'Next';
}

// Welcome page for visitors who are not logged in.
function showLanding() {
  clearAuthMessages();
  document.getElementById('onboardGate').hidden = true;
  document.getElementById('authGate').hidden = true;
  document.getElementById('appRoot').hidden = true;
  document.getElementById('guestPromptOverlay').classList.remove('show');
  document.getElementById('landingPage').hidden = false;
  document.title = 'Seattle Central Community: get involved';
  window.scrollTo(0, 0);
  document.getElementById('landingPage').scrollTop = 0;
}
// Signed-in users return to the app's Home feed. Guests return to the welcome screen.
function navigateHeaderHome(e) {
  e.preventDefault();
  if (Store.currentUser()) {
    navTo('home');
    return;
  }
  closeOverlays();
  // Clear guest browsing state and the route hash so refreshing keeps the welcome screen.
  try { 
    sessionStorage.removeItem('scc_browsing'); 

  } catch (err) {}
  history.replaceState(null, '', location.pathname + location.search);
  showLanding();
  document.getElementById('welcomeHomeLink').focus();
}
document.getElementById('appHomeLink').addEventListener('click', navigateHeaderHome);
document.getElementById('welcomeHomeLink').addEventListener('click', navigateHeaderHome);

function hideLanding() {
  document.getElementById('landingPage').hidden = true;
  document.title = 'Seattle Central Community';
}
document.getElementById('landingPage').addEventListener('click', function (e) {
  const b = e.target.closest('[data-landing]');
  if (!b) 
    return;
  const a = b.dataset.landing;
  if (a === 'guest') {
    try { 
      sessionStorage.setItem('scc_browsing', '1'); 
    } catch (err) {}
    hideLanding(); 
    showEntry();
  } else {
    hideLanding(); 
    openAuth(a);
  }
});

function showApp() {
  hideLanding();
  document.getElementById('onboardGate').hidden = true;
  document.getElementById('authGate').hidden = true;
  document.getElementById('guestBar').hidden = !Store.guest;
  document.getElementById('appRoot').hidden = false;
  const h = hashPage();
  goPage(h.name, h.extra);
}

function showAuth() {
  hideLanding();
  document.getElementById('onboardGate').hidden = true;
  document.getElementById('authGate').hidden = false;
  document.getElementById('appRoot').hidden = true;
  // Use the initialized mode so URL changes cannot relabel the current session.
  const demo = Store.mode === 'local';
  document.getElementById('modeBanner').textContent = demo
    ? 'Demo mode: your changes are saved only in this browser.'
    : 'Live mode: posts are shared with signed-in Seattle Central students.';
  document.getElementById('modeBanner').className = 'mode-banner ' + (demo ? 'warn' : 'ok');
  document.getElementById('modeBanner').hidden = !demo;
}

function showEntry() {
  Store.guest = true;
  showApp();
}
function openAuth(mode) {
  document.getElementById('guestPromptOverlay').classList.remove('show');
  showAuth();
  setAuthMode(mode);
}
document.getElementById('authBack').onclick = function (e) {
  e.preventDefault();
  try { 
    sessionStorage.setItem('scc_browsing', '1'); 
  }
   catch (err) {}
  showEntry();
};

function showGuestPrompt() {
  document.getElementById('guestPromptOverlay').classList.add('show');
}
document.getElementById('gpNot').onclick = function () { 
  document.getElementById('guestPromptOverlay').classList.remove('show'); 
};
document.getElementById('gpLogin').onclick = function () { 
  openAuth('login'); 
};
document.getElementById('gpSignup').onclick = function () { 
  openAuth('signup'); 
};
document.getElementById('guestBarLogin').onclick = function () { 
  openAuth('login'); 
};
document.getElementById('guestBarSignup').onclick = function () { 
  openAuth('signup'); 
};

var GUEST_LOCKED = '.post[data-post-id], .hot-item[data-post-id], [data-like], .story-save-btn, #storyComposer, #profComposer, [data-empty-action], #fab, #alertsBtn, #searchBtn, [data-page="my"], [data-page="timer"], [data-page="schedule"], [data-lvote], [data-ladd], [data-ldel], [data-rv-send], [data-home-tool="schedule"], [data-home-tool="timer"]';
document.addEventListener('click', function (e) {
  if (!Store.guest || document.getElementById('appRoot').hidden) 
    return;
  const auth = e.target.closest('[data-guest-auth]');
  if (auth) { e.preventDefault(); e.stopPropagation(); openAuth(auth.dataset.guestAuth); 
    return; }
  if (e.target.closest('#guestPromptOverlay') || e.target.closest('#guestBar')) 
    return;
  if (e.target.closest(GUEST_LOCKED)) { 
    e.preventDefault(); 
    e.stopPropagation(); 
    showGuestPrompt(); 
  }
}, true);

function guestFoot() {
  if (!Store.guest) return '';
  return `<div class="guest-foot"><p>Sign up free to see more posts and write your own.</p>
      <div class="guest-foot-btns"><button class="btn btn-ghost" type="button" data-guest-auth="login">Log in</button>
      <button class="btn btn-primary" type="button" data-guest-auth="signup">Sign up</button></div></div>`;
}

function showOnboard() {
  document.getElementById('onboardGate').hidden = false;
  document.getElementById('authGate').hidden = true;
  document.getElementById('appRoot').hidden = true;
  onboardStep = 0;
  renderOnboard();
}

async function boot() {
  await Store.init();
  // Show the strip for every browser-backed session, including a missing-client fallback.
  if (Store.mode === 'local') {
    const strip = document.createElement('div');
    strip.className = 'dev-strip';
    strip.setAttribute('role', 'status');
    strip.textContent = 'Demo mode: your changes are saved only in this browser.';
    document.body.appendChild(strip);
  }
  window.addEventListener('pagehide', function () { 
    clearSignupConfirmation();
    Store.flushPrivate(); 
  });
  document.addEventListener('visibilitychange', function () { 
    if (document.visibilityState === 'hidden') Store.flushPrivate(); 
  });
  try { 
    localStorage.setItem('scc_onboard_done', '1'); 
  } catch (e) {}
  if (!Store.currentUser()) {
    // Shared links (like a post) open straight in guest mode; otherwise show the welcome page.
    let browsing = false;
    try { 
      browsing = sessionStorage.getItem('scc_browsing') === '1'; 
    } catch (e) {}
    const h = hashPage().name;
    if (browsing || (h !== 'home' && location.hash)) showEntry();
    else showLanding();
    return;
  }
  showApp();
}

document.getElementById('onboardSkip').onclick = function () {
  localStorage.setItem('scc_onboard_done', '1');
  if (Store.currentUser()) showApp(); 
  else showEntry();
};
document.getElementById('onboardNext').onclick = function () {
  if (
    onboardStep < 2) { 
      onboardStep++;  
      renderOnboard(); 
    return; }
  localStorage.setItem('scc_onboard_done', '1');
  if (
    Store.currentUser()) showApp(); 
    else showEntry();
};

let authMode = 'login';
let authFormRevision = 0;
let signupConfirmationTimer;

function clearSignupConfirmation() {
  clearTimeout(signupConfirmationTimer);
  document.getElementById('appSignupSuccess').textContent = '';
}


function clearAuthMessages() {
  document.getElementById('authError').textContent = '';
  document.getElementById('authSuccess').textContent = '';
  clearSignupConfirmation();
}

function setAuthMode(m) {
  authFormRevision++;
  authMode = m;
  const signup = m === 'signup';
  document.getElementById('tabLogin').classList.toggle('on', !signup);
  document.getElementById('tabSignup').classList.toggle('on', signup);
  document.getElementById('nickRow').hidden = !signup;
  document.getElementById('confirmRow').hidden = !signup;
  document.getElementById('authSubmit').textContent = signup ? 'Create account' : 'Log in';
  document.getElementById('authLede').textContent = signup
    ? 'Posts and comments are anonymous. Signed-in students can read everything, and guests can read some recent posts.'
    : 'Welcome back. Log in with your email.';
  document.getElementById('authPassword').autocomplete = signup ? 'new-password' : 'current-password';
  clearAuthMessages();
  document.getElementById('schoolNote').hidden = !signup;
  syncSchoolHint();
}
// Encourage (not require) a school email when signing up.
function syncSchoolHint() {
  const v = document.getElementById('authEmail').value.trim();
  const show = authMode === 'signup' && /@[^@\s]+\.[^@\s]+$/.test(v) && !Store.isSchoolEmail(v);
  document.getElementById('schoolHint').hidden = !show;
}
document.getElementById('authEmail').addEventListener('input', syncSchoolHint);
document.getElementById('tabLogin').onclick = function () { 
  setAuthMode('login'); 
};
document.getElementById('tabSignup').onclick = function () { 
  setAuthMode('signup'); 
};

document.getElementById('authSubmit').onclick = async function () {
  const email = document.getElementById('authEmail').value;
  const nickname = document.getElementById('authNickname').value;
  const password = document.getElementById('authPassword').value;
  const err = document.getElementById('authError');
  const btn = document.getElementById('authSubmit');
  const signup = authMode === 'signup';
  const revision = authFormRevision;
  clearAuthMessages();
  if (signup && password !== document.getElementById('authPassword2').value) {
    err.textContent = 'The two passwords do not match.';
    return;
  }
  btn.disabled = true;
  let result;
  try {
    result = signup
      ? await Store.signUp(email, nickname, password)
      : await Store.logIn(email, password);
  } catch (e) {
    result = { 
      ok: false, 
      error: 'Something went wrong. Please try again.' 
    };
  }
  btn.disabled = false;
  // A response that leaves users signed out belongs to the form they submitted.
  if ((!result.ok || result.confirmEmail) &&
      (revision !== authFormRevision || document.getElementById('authGate').hidden)) return;
  if (!result.ok) { 
    err.textContent = result.error; 
    return; 
  }
  if (result.confirmEmail) {
    setAuthMode('login');
    // Switch forms first so the login form reset does not erase the confirmation.
    document.getElementById('authSuccess').innerHTML =
      '<strong class="auth-success-heading"><span class="auth-success-icon" aria-hidden="true">✓</span>Account created successfully!</strong>' +
      '<span class="auth-success-instructions">Check your email to confirm, then log in.</span>';
    return;
  }
  Store.guest = false;
  showApp();
  // This confirmation belongs to the first Home view after signup.
  if (signup && hashPage().name === 'home') {
    document.getElementById('appSignupSuccess').textContent = 'Account created. You’re signed in.';
    signupConfirmationTimer = setTimeout(clearSignupConfirmation, 6000);
  }
};

document.querySelectorAll('.navbtn, .dn-item').forEach(function (btn) {
  btn.addEventListener('click', function () { 
    navTo(btn.dataset.page); 
  });
});
document.getElementById('searchBtn').onclick = function () { 
  navTo('search'); 
};
document.getElementById('alertsBtn').onclick = function () { 
  navTo('alerts'); 
};
document.getElementById('postBackBtn').onclick = function () {
  const h = lastHash || '#home';
  if (location.hash !== h) location.hash = h; 
  else { 
    const hp = hashPage(); 
    goPage(hp.name, hp.extra); 
  }
};
const asideShare = document.getElementById('asideShareBtn'); 
if (asideShare) asideShare.onclick = openStoryModal;

document.getElementById('fab').onclick = function () {
  const name = hashPage().name;
  if (name === 'stories') openStoryModal();
  else if (name === 'professors') openProfModal();
  else if (name === 'class') openProfModal({ 
    classKey: classKey 
  });
  else openModal(name === 'board' ? activeBoard : 'free');
};
