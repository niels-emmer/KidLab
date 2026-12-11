# Security

KidLab now has real accounts, sessions, invites, and optional email, but it is
still a **family service, not a hardened multi-tenant platform**. Put it behind a
TLS reverse proxy before exposing it beyond the LAN, and read the residual risks
below. The app makes no outbound call unless the operator configures the LLM or
SMTP.

## Trust boundaries

```
┌──────────────────────────── host / LAN ─────────────────────────────┐
│  browser (child or parent)                                          │
│    │ 1. untrusted child code: HTML/CSS/JS typed by a kid             │
│    ▼                                                                 │
│  iframe  sandbox=allow-scripts, opaque origin, CSP default-src none  │
│    │ 2. console text via postMessage (source-checked)               │
│    ▼                                                                 │
│  SPA  ── /api ──────────────▶ Fastify                               │
│                                 │ 3. account session (httpOnly cookie)│
│                                 │ 4. child code #2: /api/run child    │
│                                 ▼    process (empty env, temp cwd)   │
│                              SQLite + media  (DATA_DIR)              │
└─────────────────────────────────────────────────────────────────────┘
                                     │ 5. optional LLM egress
                                     │ 6. optional SMTP egress
                                     ▼
                              operator-chosen providers
```

1. **Child code (client).** The preview iframe is the primary boundary.
2. **Child code (server).** `/api/run` executes arbitrary JS/Python in a child process.
3. **Accounts & sessions.** The only authentication; scrypt passwords, hashed
   session tokens in httpOnly cookies. The parent role is the admin boundary.
4. **LLM egress.** Optional, operator-configured; child code + console are sent.
5. **SMTP egress.** Optional, operator-configured; recipient addresses and
   invite/reset links are sent.
6. **Media.** Served from a confined directory.

## Threats and mitigations

### T1 — Sandbox escape via the preview iframe

**Mitigation.** `sandbox="allow-scripts"` only; no `allow-same-origin`, so the frame
has an opaque origin and cannot read the parent DOM, storage, or cookies. The srcdoc
CSP is `default-src 'none'` with inline script/style only, so child code cannot fetch
remote resources, `eval` is not needed, and `img-src` is limited to `data:`/`blob:`.

**Residual.** `allow-scripts` without `allow-same-origin` is the correct pairing, but
a browser engine bug could still escape. The frame can `postMessage` with `*` target
origin; the parent only accepts messages whose `event.source` is the iframe window, but
a sibling frame with the same source-window identity is out of scope here because there
is exactly one preview frame.

### T2 — SSRF through `LLM_BASE_URL`

**Mitigation.** The URL comes from `.env` or from the parent-only
`runtime_config` row (INV-19); no child request, kid session, or unauthenticated
field can influence it. The only outbound request is `POST {base}/chat/completions`
with a fixed path, 20 s timeout (`AbortSignal.timeout(20_000)`), and
`max_tokens: 500`.

**Residual.** A parent can point it at any host the container can reach (including
`169.254.169.254` or internal services). That is deliberate: online onboarding and a
local model server must not require editing files on the server. A compromised parent
account already controls the install; still, keep the app off untrusted networks.

### T3 — Prompt injection from child code

**Mitigation.** The mentor is a *hint* surface, not an executor: its output is Markdown
rendered by `react-markdown` with raw HTML disabled (no `rehype-raw`), so model output
cannot inject scripts. The system prompt forbids full solutions and tells the model to
redirect unsafe/off-topic requests to a parent.

**Residual.** A model can still emit misleading or unsafe prose; that is inherent to
LLMs. Offline mode is deterministic and cannot be injected in the same way. Never wire
mentor output into `dangerouslySetInnerHTML`, and never let a model call tools.

### T4 — Password guessing, lockout, and account enumeration

**Mitigation.** Passwords are salted `scrypt` hashes compared with
`timingSafeEqual`; the raw password never touches disk or logs. `/api/auth/login`
is rate-limited to 20 requests/min/IP and locks a username+IP pair for 15 minutes
after 5 failures, persisted in `login_attempts` so a restart does not reset the
window. A missing username still pays a dummy scrypt comparison, and failures
return the same message. Reset requests always return the same generic response.
The password policy rejects common passwords, personal data, and simple
sequences.

**Residual.** Scrypt makes offline cracking expensive but not impossible for a very
weak password; the policy is the real defense. Distributed attacks across many IPs
are not stopped by the per-IP lock. Login is plaintext over HTTP unless a TLS
proxy terminates in front — **always use HTTPS for real exposure**.

**Behind a reverse proxy.** `req.ip` is the socket peer unless Fastify is told to
trust the proxy. With `TRUST_PROXY=false` (the default), a reverse proxy makes
every request look like it came from the proxy, so the per-IP login lockout and
rate limit become *global* — one attacker can lock everyone out. Set
`TRUST_PROXY` to the proxy hop count (usually `1`) or `true` so `X-Forwarded-For`
is honoured. It can also be set in Grown-ups → Settings → Other server settings,
where it takes effect at the next server start. Do not enable it when clients reach
the app directly, or a client can spoof its address.

### T5 — Session theft / CSRF

**Mitigation.** The session cookie is `HttpOnly`, `SameSite=Lax`, `Path=/`, and
`Secure` when HTTPS is configured. Session tokens are random and stored only as
SHA-256 hashes. `SameSite=Lax` blocks cross-site POSTs from carrying the cookie;
the SPA and API are same-origin in production. A password reset deletes every
session; a password change deletes all but the current one.

**Residual.** XSS in the SPA (unlikely; no raw HTML, no third-party scripts) could
act as the logged-in user, though it cannot read the httpOnly cookie. A stolen
cookie is valid until it expires; there is no per-session device list yet.

### T6 — Email abuse / SMTP credentials

**Mitigation.** SMTP is opt-in and read from `.env` or the parent-only
`runtime_config` row; blank host/from disables it entirely, so there is no mail
egress by default. Reset requests are capped at three per account per hour and
always answer generically. Tokens are single-use, hashed at rest, and short-lived
(invite 7 days, reset 1 hour). The recipient and message body are never logged.

**Residual.** A compromised SMTP credential lets an attacker send mail as the
operator. When configured through the app, the LLM key and SMTP password are stored
in plaintext inside `DATA_DIR/kidlab.sqlite` (`settings.runtime_config`); this is the
same trust boundary as every other family record. Restrict `DATA_DIR` permissions and
treat database backups as secrets. Deliverability depends on the chosen provider.

### T7 — Path traversal on `/media/*`

**Mitigation.** The request path is `decodeURIComponent`-ed, leading slashes stripped,
resolved against `paths.media`, and rejected with 403 unless the absolute path equals
the media dir or starts with `media + path.sep` (`apps/api/src/lib/media.ts`). Range
headers are parsed with a strict regex and bounds-checked (416 otherwise).

**Residual.** Encoded `%2e%2e` is decoded before the check, so it is covered. Symlinks
inside `media/` that point outside are followed by `fs.statSync`/`createReadStream` —
only relevant if an operator plants one.

### T8 — Dependency supply chain

**Mitigation.** Two committed lockfiles, `npm ci` (or `npm ci || npm install` in the
image), `.npmrc` pinning `package-lock=true`, and `npm audit` clean at the time of the
last commit (`c87c2a4 fix(deps): clear all npm advisories`). No postinstall-running
runtime dependencies beyond `better-sqlite3`'s native build.

**Residual.** `allowScripts` in both `package.json` files is permissive for
`better-sqlite3`, `esbuild`, `fsevents`. A compromised transitive package is still
possible; re-run `npm audit` before publishing images.

### T9 — Data exfiltration from child code

**Mitigation.** The iframe cannot reach the network (CSP `default-src 'none'`). The
server runner spawns with `env: {}` (no API keys, no `LLM_API_KEY`), a throwaway cwd,
and no inherited file descriptors. The JS harness nulls `fetch`, `WebSocket`,
`XMLHttpRequest`, and `process.getBuiltinModule`; Python blocks `os`, `socket`,
`subprocess`, `urllib`, `http`, `ctypes`, `importlib`, `pathlib`, and friends.

**Residual — read this.** The runner is a *teaching* sandbox, **not a security
boundary**. Node has no seccomp/namespace isolation here, and Python's import guard is a
denylist that can be bypassed with dynamic imports or engine features. A determined
program may read files the `node` user can read, including `DATA_DIR/kidlab.sqlite`, and
may reach the network via a language runtime path not covered by the prelude (DNS
resolution is not blocked at the OS level; there is no network namespace). There is no
container-per-run. Mitigate by trusting the people at the keyboard and by not exposing
the service.

### T10 — First-run takeover through the unauthenticated setup route

**Mitigation.** While no parent account exists, `POST /api/setup` requires a
one-time setup token. It is randomly generated (16 unambiguous symbols, ~80 bits),
stored only as a salted scrypt hash in `settings`, printed once per boot to the
server log, and never returned by the API or shown in the browser. The route is
rate-limited (10 requests/minute/IP); a wrong or missing token is
`401 {"error":{"code":"bad_setup_token"}}` and creates no account. Setup itself
is one-time: after the parent exists the route stays `409 already_setup`, the
stored token is deleted, and a restart does not print it. For a headless
installer, `SETUP_TOKEN` pins the value; it is used and printed until setup
completes.

**Residual.** Anyone who can read the container log before setup can claim the
install. That is the intended trust boundary — the log is server access. On a LAN
the token stops another device from racing the first open; behind a proxy,
complete setup before exposing the host. Tokens rotate on restart while setup is
pending, so a token copied from an earlier boot stops working.

## Non-negotiables

- Never mount `/var/run/docker.sock`; never run privileged (`INV-5`).
- Never add `allow-same-origin` to the preview iframe (`INV-3`).
- Never spawn through a shell (`INV-4`).
- Never log request bodies, passwords, reset/invite tokens, or `LLM_API_KEY`
  (`logger: false` in `index.ts`).
- Never return an LLM key or SMTP password from the API. The parent settings view
  may say a secret is set and where it came from, never its value (INV-19).
- Keep every runtime-settings and preview route behind `requireParentSession`; the
  `kidlab_preview` cookie is a parent convenience, not a permission (INV-20).
- Keep the 2 MB body limit and per-route rate limits on auth, `/api/run`, and
  `/api/mentor`.
- Serve the SPA and API from one origin, use HTTPS for reachability beyond the LAN,
  and keep `NODE_ENV=production` so CORS is disabled.
- Never make a parent-only route reachable by a kid session; check
  `requireParentSession` or `requireProfileAccess` (`INV-2`).
- Never store a password or token in plaintext; hash and expire (`INV-16`).
- Keep the first-run setup route behind its one-time token while no parent exists;
  never return or log the token after setup (`INV-22`).

## Reporting

This is a family project, not a commercial product. If you find a vulnerability,
use GitHub's private vulnerability reporting
(<https://github.com/niels-emmer/KidLab/security/advisories/new>) rather than
publishing it. Include the route, a minimal reproduction, and whether it requires
a login or the parent role. Do not test against someone else's deployment.

Production topology, proxy trust and backup steps are in
[docs/DEPLOY.md](DEPLOY.md).
