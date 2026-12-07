/**
 * Response headers both local servers owe on every answer (ADR 004, security item S2).
 *
 * The monitor renders page content it did not author: project titles, prompts, tool summaries. The
 * headers below are the cheap half of that decision - no inline script, no framing, no MIME sniffing,
 * and no referrer leaving the machine. They wrap the 401 as well: a refused request is still a
 * response, and a page that can read any header should read the safe ones.
 *
 * HTTP is loopback only here, so no `Strict-Transport-Security`, and no `Secure` cookie: a `Secure`
 * cookie is refused over http, and loopback http is the deployment. That is a decision, not an
 * omission.
 */

/** The policy: self only, no inline, no eval, no remote anything. */
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

/** Apply the four headers. Called by both servers before any body is written. */
export function setSecurityHeaders(res) {
  res.setHeader('Content-Security-Policy', CSP);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
}
