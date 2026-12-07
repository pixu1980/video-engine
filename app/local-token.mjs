/**
 * Per-run token for the two local servers (security item S2, plan step WS1-T2).
 *
 * Both servers answer any request from anything that can resolve 127.0.0.1, so a page on another
 * origin can read the monitor payload or the project tree. The fix a token can make: a value that
 * exists only in this run, printed once in the URL the server announces.
 *
 * A token is not an origin check. A DNS-rebinding attacker who can read the announced URL still wins;
 * that residual risk is recorded in docs/contracts/trust-boundaries.md rather than hidden here.
 *
 * Three carriers, because the page cannot rewrite its own sub-requests:
 *   - `?token=` on the URL the server prints: accepted once, and it sets the cookie;
 *   - the cookie, for every request the page makes afterwards;
 *   - `x-jsv-token`, for curl and for a test.
 */
import { randomBytes, timingSafeEqual } from 'node:crypto';

/** A fresh token for this run: 32 hex characters. */
export function createToken() {
  return randomBytes(16).toString('hex');
}

/** The token a request carries, or null. */
export function tokenOf(req, url) {
  const header = req.headers['x-jsv-token'];
  const query = url.searchParams.get('token');
  const cookie = /(?:^|;\s*)jsv_token=([a-f0-9]{32})(?:;|$)/.exec(String(req.headers.cookie || ''));

  if (typeof header === 'string' && header.length) {
    return header;
  }

  if (query) {
    return query;
  }

  return cookie ? cookie[1] : null;
}

/** True when the presented token matches, compared in constant time. */
export function accepts(presented, token) {
  if (!presented || presented.length !== token.length) {
    return false;
  }

  return timingSafeEqual(Buffer.from(presented), Buffer.from(token));
}

/** Answer 401 and log the attempt with the Host value: a rebinding attempt then leaves a trace. */
export function refuse(req, res, url) {
  const host = String(req.headers.host || 'none');
  const reason = tokenOf(req, url) ? 'bad-token' : 'no-token';

  console.log(`[reject] ${req.method} ${url.pathname} host=${host} reason=${reason}`);
  res.writeHead(401, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end('401: a token is required. Open the URL this server printed.\n');

  return false;
}

/** True when the request may be served; answers 401 and returns false when it may not. */
export function allow(req, res, url, token) {
  const presented = tokenOf(req, url);

  if (!accepts(presented, token)) {
    return refuse(req, res, url);
  }

  // A first visit with `?token=` gets the cookie, so the page's own sub-requests carry it too.
  // No `Secure`: this is loopback http, and a Secure cookie would never be sent. That is the
  // deployment, not an oversight (ADR 008).
  if (url.searchParams.get('token')) {
    res.setHeader('Set-Cookie', `jsv_token=${token}; Path=/; SameSite=Strict; HttpOnly`);
  }

  return true;
}
