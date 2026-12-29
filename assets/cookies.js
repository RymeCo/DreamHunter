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
    var el = document.getElementById('ryme-cookie-bar');
    if (el) el.remove();
  }

  function mountBar() {
    if (document.getElementById('ryme-cookie-bar')) return;
    if (getCookie(CONSENT_KEY)) return;

    var bar = document.createElement('aside');
    bar.id = 'ryme-cookie-bar';
    bar.setAttribute('role', 'dialog');
    bar.setAttribute('aria-label', 'Cookie preferences');
    bar.style.cssText =
      'position:fixed;right:16px;bottom:16px;z-index:9999;display:flex;align-items:center;' +
      'flex-wrap:wrap;gap:8px;max-width:calc(100vw - 32px);padding:10px 12px;' +
      'background:rgba(18,16,28,0.96);color:#f3effa;border:1px solid #493b6b;' +
      'border-radius:8px;box-shadow:0 12px 32px rgba(0,0,0,0.55);' +
      'font-family:"Space Grotesk",system-ui,sans-serif;font-size:12px;' +
      'backdrop-filter:blur(10px);';

    var label = document.createElement('span');
    label.textContent = 'Cookies';
    label.style.cssText = 'font-weight:700;color:#f3effa;margin-right:2px;';

    var policy = document.createElement('a');
    policy.href = 'cookies.html';
    policy.textContent = 'Policy';
    policy.style.cssText = 'color:#a59bb9;text-decoration:underline;margin-right:4px;';

    var btnEssential = document.createElement('button');
    btnEssential.type = 'button';
    btnEssential.textContent = 'Essential Only';
    btnEssential.style.cssText =
      'padding:6px 10px;border-radius:5px;border:1px solid #493b6b;background:transparent;' +
      'color:#f3effa;font-size:12px;font-weight:600;cursor:pointer;';
    btnEssential.addEventListener('click', essentialOnly);

    var btnAccept = document.createElement('button');
    btnAccept.type = 'button';
    btnAccept.textContent = 'Accept';
    btnAccept.style.cssText =
      'padding:6px 12px;border-radius:5px;border:1px solid #ffd57e;background:#f5b642;' +
      'color:#120d06;font-size:12px;font-weight:800;cursor:pointer;';
    btnAccept.addEventListener('click', accept);

    bar.appendChild(label);
    bar.appendChild(policy);
    bar.appendChild(btnEssential);
    bar.appendChild(btnAccept);
    document.body.appendChild(bar);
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
