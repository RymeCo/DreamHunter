const STATIC_EXT_RE = /\.(?:css|js|mjs|wasm|png|jpe?g|webp|gif|svg|ico|json|woff2?|otf|ttf|map|xml|txt|apk|ipa|ogg|mp3|wav|tmx|tsx)$/i;

const PUBLIC_PATHS = new Set([
  '/_verify',
  '/robots.txt',
  '/sitemap.xml',
  '/ads.txt',
  '/app-ads.txt',
  '/privacy',
  '/privacy.html',
  '/account-deletion',
  '/account-deletion.html',
  '/cookies',
  '/cookies.html',
  '/license',
  '/LICENSE',
  '/404',
  '/404.html',
]);

const CRAWLER_UA_RE = /(googlebot|adsbot-google|mediapartners-google|google-inspectiontool|bingbot|duckduckbot|applebot|slurp|yandexbot|facebookexternalhit|twitterbot|discordbot|linkedinbot|whatsapp|telegrambot)/i;

function parseCookies(header) {
  const map = Object.create(null);
  if (!header) return map;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) map[k] = v;
  }
  return map;
}

function fromBase64Url(str) {
  const pad = '='.repeat((4 - (str.length % 4)) % 4);
  const b64 = (str + pad).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function verifyGateCookie(cookieVal, secret, host) {
  if (!cookieVal || !secret) return false;
  const parts = cookieVal.split('.');
  if (parts.length !== 2) return false;
  const [expStr, sigStr] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false;

  try {
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify'],
    );
    const sigBytes = fromBase64Url(sigStr);
    const data = new TextEncoder().encode(`${expStr}|${host}`);
    return await crypto.subtle.verify('HMAC', key, sigBytes, data);
  } catch {
    return false;
  }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[c]);
}

function renderGatePage(siteKey, nextPath) {
  const safeNext = escapeHtml(nextPath);
  const safeKey = escapeHtml(siteKey);
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="robots" content="noindex, nofollow">
  <title>Security Check | DreamHunter</title>
  <link rel="icon" type="image/png" href="/assets/favicon.png">
  <script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      background: #09080f;
      color: #f3effa;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      padding: 20px;
    }
    .gate {
      width: 100%;
      max-width: 390px;
      padding: 28px 24px;
      background: #12101c;
      border: 1px solid #2d2640;
      border-radius: 10px;
      text-align: center;
    }
    .logo {
      width: 44px;
      height: 44px;
      margin: 0 auto 12px;
      display: block;
      object-fit: contain;
    }
    h1 {
      margin: 0 0 6px;
      font-size: 16px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    p {
      margin: 0 0 20px;
      font-size: 13px;
      color: #a59bb9;
    }
    .widget-wrap {
      display: flex;
      justify-content: center;
      min-height: 68px;
    }
    .err {
      margin-top: 12px;
      font-size: 12px;
      color: #e8435e;
      display: none;
    }
    .foot {
      margin-top: 18px;
      font-size: 11px;
      color: #726888;
    }
  </style>
</head>
<body>
  <main class="gate">
    <img class="logo" src="/assets/logo.png" alt="DreamHunter">
    <h1>DreamHunter</h1>
    <p>Verifying connection</p>
    <form id="gate-form" method="POST" action="/_verify">
      <input type="hidden" name="next" value="${safeNext}">
      <div class="widget-wrap">
        <div class="cf-turnstile" data-sitekey="${safeKey}" data-theme="dark" data-callback="onVerified" data-error-callback="onGateError"></div>
      </div>
    </form>
    <div id="gate-err" class="err">Verification failed. Reload to try again.</div>
    <div class="foot">&copy; 2026 RymeCo. All rights reserved.</div>
  </main>
  <script>
    function onVerified() {
      document.getElementById('gate-form').submit();
    }
    function onGateError() {
      var el = document.getElementById('gate-err');
      if (el) el.style.display = 'block';
    }
  </script>
</body>
</html>`;
}

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);
  const path = url.pathname;

  if (request.method === 'HEAD' || request.method === 'OPTIONS') {
    return next();
  }

  if (
    PUBLIC_PATHS.has(path) ||
    path.startsWith('/assets/') ||
    path.startsWith('/downloads/') ||
    STATIC_EXT_RE.test(path)
  ) {
    return next();
  }

  const ua = request.headers.get('user-agent') || '';
  if (CRAWLER_UA_RE.test(ua)) {
    return next();
  }

  const siteKey = env.TURNSTILE_SITE_KEY;
  const secretKey = env.TURNSTILE_SECRET_KEY;
  const signingSecret = env.SESSION_SIGNING_SECRET;

  if (!siteKey || !secretKey || !signingSecret) {
    return next();
  }

  const cookies = parseCookies(request.headers.get('cookie') || '');
  const valid = await verifyGateCookie(cookies.ryme_gate, signingSecret, url.host);
  if (valid) {
    return next();
  }

  // Let missing routes return true HTTP 404 (no soft-404 SEO penalties) and let redirects/non-HTML pass cleanly
  const upstream = await next();
  if (upstream.status === 404 || upstream.status === 308 || upstream.status === 301) {
    return upstream;
  }
  const ct = upstream.headers.get('content-type') || '';
  if (!ct.includes('text/html')) {
    return upstream;
  }

  const target = url.pathname + url.search;
  return new Response(renderGatePage(siteKey, target), {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store, max-age=0',
      'X-Robots-Tag': 'noindex, nofollow',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'SAMEORIGIN',
    },
  });
}
