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

function renderGatePage(siteKey, nextPath, host, rayId) {
  const safeNext = escapeHtml(nextPath);
  const safeKey = escapeHtml(siteKey);
  const safeHost = escapeHtml(host);
  const safeRay = escapeHtml(rayId || 'cloudflare');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="robots" content="noindex, nofollow">
  <title>Just a moment... | DreamHunter</title>
  <link rel="icon" type="image/png" href="/assets/favicon.png">
  <script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      background: #0a0a0c;
      color: #f0f0f2;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    main {
      flex: 1;
      width: 100%;
      max-width: 720px;
      margin: 0 auto;
      padding: clamp(64px, 14vh, 140px) 24px 48px;
    }
    .host-row {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 10px;
    }
    .host-mark {
      width: 28px;
      height: 28px;
      border-radius: 6px;
      background: #17181f;
      border: 1px solid #2b2d38;
      display: inline-grid;
      place-items: center;
      font-weight: 800;
      font-size: 13px;
      color: #f0f0f2;
      flex-shrink: 0;
    }
    h1 {
      margin: 0;
      font-size: clamp(24px, 4vw, 32px);
      font-weight: 700;
      letter-spacing: -0.02em;
      color: #ffffff;
    }
    h2 {
      margin: 0 0 10px;
      font-size: clamp(16px, 2.4vw, 20px);
      font-weight: 600;
      color: #e4e4e7;
    }
    p.msg {
      margin: 0 0 28px;
      font-size: 14px;
      line-height: 1.55;
      color: #a1a1aa;
      max-width: 560px;
    }
    .widget-wrap {
      min-height: 70px;
      margin-bottom: 16px;
    }
    .err {
      font-size: 13px;
      color: #f87171;
      display: none;
    }
    footer {
      width: 100%;
      max-width: 720px;
      margin: 0 auto;
      padding: 18px 24px 28px;
      border-top: 1px solid #23242b;
      text-align: center;
      font-size: 12px;
      color: #71717a;
      line-height: 1.7;
    }
    footer a {
      color: #a1a1aa;
      text-decoration: underline;
      text-underline-offset: 2px;
    }
  </style>
</head>
<body>
  <main>
    <div class="host-row">
      <span class="host-mark" aria-hidden="true">R</span>
      <h1>${safeHost}</h1>
    </div>
    <h2>Performing security verification</h2>
    <p class="msg">This website uses a security service to protect against malicious bots. This page is displayed while the website verifies you are not a bot.</p>
    <form id="gate-form" method="POST" action="/_verify">
      <input type="hidden" name="next" value="${safeNext}">
      <div class="widget-wrap">
        <div class="cf-turnstile" data-sitekey="${safeKey}" data-theme="dark" data-callback="onVerified" data-error-callback="onGateError"></div>
      </div>
    </form>
    <div id="gate-err" class="err">Verification failed. Reload this page to try again.</div>
  </main>
  <footer>
    <div>Ray ID: <code>${safeRay}</code></div>
    <div>Performance &amp; security by <a href="https://www.cloudflare.com/" target="_blank" rel="noopener noreferrer">Cloudflare</a> &middot; <a href="/cookies">Cookies</a></div>
  </footer>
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

  const upstream = await next();
  if (upstream.status === 404 || upstream.status === 308 || upstream.status === 301) {
    return upstream;
  }
  const ct = upstream.headers.get('content-type') || '';
  if (!ct.includes('text/html')) {
    return upstream;
  }

  const target = url.pathname + url.search;
  const rayId = request.headers.get('cf-ray') || '';
  return new Response(renderGatePage(siteKey, target, url.host, rayId), {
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
