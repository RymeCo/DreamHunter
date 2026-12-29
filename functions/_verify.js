function toBase64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function signGateCookie(expStr, host, secret) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(`${expStr}|${host}`),
  );
  return `${expStr}.${toBase64Url(new Uint8Array(sig))}`;
}

function sanitizeNext(raw) {
  if (typeof raw !== 'string' || !raw.startsWith('/') || raw.startsWith('//')) {
    return '/';
  }
  return raw;
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const url = new URL(request.url);

  let token = '';
  let nextPath = '/';
  const contentType = request.headers.get('content-type') || '';

  if (contentType.includes('application/json')) {
    const body = await request.json().catch(() => ({}));
    token = body['cf-turnstile-response'] || body.token || '';
    nextPath = sanitizeNext(body.next);
  } else {
    const form = await request.formData().catch(() => null);
    if (form) {
      token = String(form.get('cf-turnstile-response') || '');
      nextPath = sanitizeNext(String(form.get('next') || '/'));
    }
  }

  if (!token || !env.TURNSTILE_SECRET_KEY || !env.SESSION_SIGNING_SECRET) {
    return Response.redirect(new URL(nextPath, url.origin).toString(), 303);
  }

  const verifyBody = new FormData();
  verifyBody.append('secret', env.TURNSTILE_SECRET_KEY);
  verifyBody.append('response', token);
  const ip = request.headers.get('CF-Connecting-IP');
  if (ip) verifyBody.append('remoteip', ip);

  const verifyRes = await fetch(
    'https://challenges.cloudflare.com/turnstile/v0/siteverify',
    { method: 'POST', body: verifyBody },
  );
  const outcome = await verifyRes.json().catch(() => ({ success: false }));

  if (!outcome.success) {
    return Response.redirect(new URL(nextPath, url.origin).toString(), 303);
  }

  const expStr = String(Math.floor(Date.now() / 1000) + 86400);
  const cookieVal = await signGateCookie(
    expStr,
    url.host,
    env.SESSION_SIGNING_SECRET,
  );

  const headers = new Headers({
    Location: new URL(nextPath, url.origin).toString(),
    'Cache-Control': 'no-store',
  });
  headers.append(
    'Set-Cookie',
    `ryme_gate=${cookieVal}; Path=/; Max-Age=86400; HttpOnly; Secure; SameSite=Lax`,
  );

  return new Response(null, { status: 303, headers });
}
