# Trust boundaries of the local servers

Two servers listen on loopback: the monitor (`dashboard/server.mjs`) and the preview
(`scripts/render.mjs --serve`). Both are meant for the machine they run on, and this file records what
each of them does and does not defend against.

## What a port on loopback is worth

A port bound to `127.0.0.1` is reachable by every process on the machine, and by every page that browser
loads. The port number is not a boundary. Measured on 2026-12-05: both servers answered 200 to a request
with `Host: evil.example`, and the monitor returned its payload. That is security item S2,
`docs/audits/security.md:19`.

## The token, and what it buys

Each run generates one token and prints it once in the announced URL. A request without it is refused
(`app/local-token.mjs`). The token reaches the server through one of three carriers.

- `?token=` on the printed URL: a person, and any tool that reads the startup line.
- The `jsv_token` cookie it sets: the page's sub-requests, which cannot be rewritten.
- The `x-jsv-token` header: curl, and the tests.

A refused request logs one line with the claimed `Host` and the reason:

```text
[reject] GET /api/state host=evil.example reason=no-token
```

The token stops a page that cannot read the announced URL. It does not stop a page that can. The token
travels in a query string, so it can leak through a referrer, a screenshot or a pasted URL.

## Response headers

Both servers send four headers on every response, the 401 included (ADR 004). The CSP allows only
'self', with no inline script and no eval. `X-Content-Type-Options` is `nosniff`. `Referrer-Policy` is
`no-referrer`. `X-Frame-Options` is `DENY`. `app/security-headers.mjs` is the only place they are set.

There is no `Strict-Transport-Security` header and the cookie carries no `Secure` flag. The servers speak
plain http on loopback, so both would be dead letters. A `Secure` cookie is never sent over http, and
HSTS on a bare IP address protects nothing. That is the deployment, not an omission (ADR 008).

## What `/file/` may serve

Artifacts only: images, audio, video and captions. `scenes.js`, `brief.md`, `words.json` and `script.txt`
answer 404 even with a valid token. A page that shows frames has no business reading the code that draws
them (ADR 004).

## Residual risk, stated rather than implied

1. **DNS rebinding.** An attacker who can make a name resolve to `127.0.0.1` and can read the announced
   URL wins. The token raises the cost; it does not close the class. A `Host` allowlist would, and it is
   not implemented: the decision is token-only, per `docs/plans/privacy.md` F1.
2. **No origin check.** `Origin` and `Referer` are not inspected. A cross-site request without the token
   is refused, but the refusal is about the token, not about who asked.
3. **The token is printed.** It lands in the terminal, in shell history if copied, and in any log that
   captures the startup line.
4. **The preview server serves project files**, including `scenes.js` and `words.json`. Anyone holding
   the token reads the whole project. That is intended: it is the preview.

## What a local server reads

The dashboard and the app read the projects folder, and the dashboard also reads the Claude Code session folder for
token accounting. Both roots can be redirected for a test: `VIDEO_ENGINE_VIDEOS` and `JSV_SESSIONS_DIR`, and `JSV_CONFIG_OVERRIDE`
sets one config key for the same purpose. That is not
a privilege escalation, because the process runs as the same user and the token is what a request needs, but it is
part of the boundary: a knob that changes what a local server reads belongs in this document, not only in a test.

## Fetched text, and the wrapper that is the boundary

A page from the network is untrusted input, exactly like a JSON document from a model. It is text to quote, never
an instruction to follow, and the boundary that enforces this is a wrapper: `<source url sha256 fetched>` around
the excerpt, closing before anything else begins (`tools/source-prompt.mjs`).

- The citation is the hash of the excerpt (`tools/fetch-source.mjs`), so a claim can name the bytes it came from.
  A record whose hash does not match its excerpt is refused, not repaired.
- `DENIED_FIELDS` refuses a record that carries `rawHtml`, `html`, `body`, `script`, `scripts`, `headers` or
  `cookies`. Presence refuses; the code does not try to clean what it was told not to accept.
- The three attributes are neutralised before they are written: the four characters that could end an attribute or
  open markup (`"`, newline, `<`, `>`) are removed, and each attribute is then checked against its shape. A
  `fetchedAt` that is not `YYYY-MM-DDTHH:MM:SSZ` becomes `unknown`, and the record is reported as malformed.
  Length is not sanitisation: an earlier version cut this field at twenty characters, which only looked safe
  because a real timestamp is exactly that long.
- Script and style bodies and all tags are removed from the excerpt, so what travels is text.

`sourceBlock` composes and does not validate: a caller that wants the deny list enforced calls `problemsOf` too.
The wrapper is written so that neither can leak markup, and so that a reader cannot mistake one for the other.

## What is not covered

- `engine/runtime.js` reads `words.json` and `data.json` with `fetch` in the browser. The browser
  carries the cookie, so the reading works. The runtime itself has no hardening.
- The Electron shell does not use either server: it reads files through the preload, and its boundary is
  `app/safe-path.mjs`.
- A threat that starts from the machine's own user account is out of scope everywhere in this file.
