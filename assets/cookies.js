(function () {
  var CONSENT_KEY = 'ryme_consent';
  var VID_KEY = 'ryme_vid';
  var MAX_AGE = 15552000; // 180 days

  function getCookie(name) {
    var parts = document.cookie ? document.cookie.split('; ') : [];
    for (var i = 0; i < parts.length; i++) {
      var eq = parts[i].indexOf('=');
      if (eq !== -1 && parts[i].slice(0, eq) === name) {
        return decodeURIComponent(parts[i].slice(eq + 1));
      }
    }
    return null;
  }

  function setCookie(name, value, maxAge) {
    var secure = location.protocol === 'https:' ? '; Secure' : '';
    document.cookie =
      name + '=' + encodeURIComponent(value) +
      '; Path=/; Max-Age=' + maxAge +
      '; SameSite=Lax' + secure;
  }

  function clearCookie(name) {
    setCookie(name, '', 0);
  }

  function createVisitorId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return 'rv-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
  }

  function accept() {
    setCookie(CONSENT_KEY, 'accepted', MAX_AGE);
    if (!getCookie(VID_KEY)) {
      setCookie(VID_KEY, createVisitorId(), MAX_AGE);
    }
    removeBar();
    document.dispatchEvent(new CustomEvent('ryme:consent', { detail: { status: 'accepted' } }));
  }

  function essentialOnly() {
    setCookie(CONSENT_KEY, 'essential', MAX_AGE);
    clearCookie(VID_KEY);
    removeBar();
    document.dispatchEvent(new CustomEvent('ryme:consent', { detail: { status: 'essential' } }));
  }

  function reset() {
    clearCookie(CONSENT_KEY);
    clearCookie(VID_KEY);
    mountBar();
    document.dispatchEvent(new CustomEvent('ryme:consent', { detail: { status: 'unset' } }));
  }

  function removeBar() {
    var el = document.getElementById('ryme-cookie-dialog');
    if (el) el.remove();
  }

  function injectStyles() {
    if (document.getElementById('ryme-cookie-css')) return;
    var st = document.createElement('style');
    st.id = 'ryme-cookie-css';
    st.textContent =
      '@keyframes rymeSlideUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:translateY(0)}}' +
      '#ryme-cookie-dialog{position:fixed;right:20px;bottom:20px;z-index:9999;width:min(392px,calc(100vw - 24px));' +
      'padding:18px 20px;background:rgba(18,16,28,0.97);color:#f3effa;border:1px solid #3a3054;border-radius:12px;' +
      'box-shadow:0 18px 48px rgba(0,0,0,0.62);font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;' +
      'backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);animation:rymeSlideUp .22s ease-out}' +
      '@media(max-width:480px){#ryme-cookie-dialog{left:12px;right:12px;bottom:12px;width:auto}}' +
      '.rc-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px}' +
      '.rc-title{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:700;letter-spacing:.01em;color:#f3effa}' +
      '.rc-link{font-size:12px;color:#a59bb9;text-decoration:underline;text-underline-offset:3px}' +
      '.rc-link:hover{color:#f3effa}' +
      '.rc-desc{margin:0 0 14px;font-size:12.5px;line-height:1.5;color:#a59bb9}' +
      '.rc-prefs{display:none;margin:0 0 14px;padding:10px 12px;background:#09080f;border:1px solid #3a3054;border-radius:8px}' +
      '.rc-prefs.open{display:block}' +
      '.rc-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:6px 0}' +
      '.rc-row+.rc-row{border-top:1px solid #3a3054;margin-top:4px;padding-top:10px}' +
      '.rc-row-t{font-size:12.5px;font-weight:600;color:#f3effa}' +
      '.rc-row-s{font-size:11px;color:#a59bb9}' +
      '.rc-pill{font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#b65cff}' +
      '.rc-switch{position:relative;width:36px;height:20px;flex-shrink:0}' +
      '.rc-switch input{opacity:0;width:0;height:0}' +
      '.rc-slider{position:absolute;inset:0;background:#2a2e39;border-radius:999px;cursor:pointer;transition:.18s}' +
      '.rc-slider:before{content:"";position:absolute;left:2px;top:2px;width:16px;height:16px;background:#fff;border-radius:50%;transition:.18s}' +
      '.rc-switch input:checked+.rc-slider{background:#b65cff}' +
      '.rc-switch input:checked+.rc-slider:before{transform:translateX(16px)}' +
      '.rc-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px}' +
      '.rc-btn{padding:9px 12px;border-radius:7px;font-size:12.5px;font-weight:700;cursor:pointer;transition:opacity .15s,border-color .15s}' +
      '.rc-btn:hover{opacity:.92}' +
      '.rc-btn-pri{background:#f5b642;color:#120d06;border:1px solid #f5b642}' +
      '.rc-btn-sec{background:transparent;color:#f3effa;border:1px solid #3a3054}' +
      '.rc-btn-sec:hover{border-color:#a59bb9}' +
      '.rc-foot{margin-top:10px;display:flex;justify-content:space-between;align-items:center}' +
      '.rc-toggle{background:none;border:none;padding:0;color:#a59bb9;font-size:12px;font-weight:600;cursor:pointer}' +
      '.rc-toggle:hover{color:#f3effa}';
    document.head.appendChild(st);
  }

  function mountBar() {
    if (document.getElementById('ryme-cookie-dialog')) return;
    if (getCookie(CONSENT_KEY)) return;
    injectStyles();

    var dlg = document.createElement('aside');
    dlg.id = 'ryme-cookie-dialog';
    dlg.setAttribute('role', 'dialog');
    dlg.setAttribute('aria-label', 'Cookie Preferences');
    dlg.innerHTML =
      '<div class="rc-head">' +
        '<div class="rc-title">' +
          '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>' +
          '<span>Cookie Preferences</span>' +
        '</div>' +
        '<a class="rc-link" href="cookies.html">Cookie Policy</a>' +
      '</div>' +
      '<p class="rc-desc">We use essential security cookies and optional cookies to remember preferences and improve your experience.</p>' +
      '<div class="rc-prefs" id="rc-prefs">' +
        '<div class="rc-row">' +
          '<div><div class="rc-row-t">Essential Security</div><div class="rc-row-s">Bot verification &amp; consent state</div></div>' +
          '<span class="rc-pill">Always On</span>' +
        '</div>' +
        '<div class="rc-row">' +
          '<div><div class="rc-row-t">Preferences &amp; Experience</div><div class="rc-row-s">Anonymous visitor ID for site settings</div></div>' +
          '<label class="rc-switch" aria-label="Toggle preference cookies"><input type="checkbox" id="rc-opt-toggle" checked><span class="rc-slider"></span></label>' +
        '</div>' +
      '</div>' +
      '<div class="rc-actions">' +
        '<button type="button" class="rc-btn rc-btn-sec" id="rc-reject">Essential Only</button>' +
        '<button type="button" class="rc-btn rc-btn-pri" id="rc-accept">Accept All</button>' +
      '</div>' +
      '<div class="rc-foot">' +
        '<button type="button" class="rc-toggle" id="rc-customize">Customize</button>' +
      '</div>';

    document.body.appendChild(dlg);

    var prefsEl = document.getElementById('rc-prefs');
    var optToggle = document.getElementById('rc-opt-toggle');
    var customizeBtn = document.getElementById('rc-customize');
    var acceptBtn = document.getElementById('rc-accept');
    var rejectBtn = document.getElementById('rc-reject');

    customizeBtn.addEventListener('click', function () {
      var opened = prefsEl.classList.toggle('open');
      customizeBtn.textContent = opened ? 'Hide Options' : 'Customize';
      acceptBtn.textContent = opened ? 'Save Preferences' : 'Accept All';
    });

    acceptBtn.addEventListener('click', function () {
      if (prefsEl.classList.contains('open') && !optToggle.checked) {
        essentialOnly();
      } else {
        accept();
      }
    });
    rejectBtn.addEventListener('click', essentialOnly);
  }

  document.addEventListener('contextmenu', function (e) {
    if (e.target && e.target.closest && e.target.closest('img.pixel, .hero-art img, .market-panel img, .shot-frame img')) {
      e.preventDefault();
    }
  });
  document.addEventListener('dragstart', function (e) {
    if (e.target && e.target.tagName === 'IMG') {
      e.preventDefault();
    }
  });

  window.RymeConsent = {
    get: function () {
      return {
        consent: getCookie(CONSENT_KEY) || 'unset',
        visitorId: getCookie(VID_KEY) || null,
      };
    },
    accept: accept,
    essentialOnly: essentialOnly,
    reset: reset,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountBar);
  } else {
    mountBar();
  }
})();
