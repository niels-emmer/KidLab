# Security Policy

KidLab runs on a **trusted home network** and is explicitly *not* hardened for
exposure to the public internet. This policy says what is defended, what is not,
and how to report a problem.

## Reporting a vulnerability

Please **do not open a public issue** for a security problem.

Use GitHub's private vulnerability reporting:
<https://github.com/niels-emmer/KidLab/security/advisories/new>

Include the affected version/commit, a reproduction, and the impact you believe
it has. You can expect an acknowledgement within a few days. There is no bug
bounty; this is a family project maintained on a best-effort basis.

## Supported versions

The latest `main` and the most recent tagged release receive fixes. Older
releases are not maintained.

## Authentication model

KidLab is account-based, not PIN-based:

- **Accounts and roles.** `accounts.role` is `kid` or `parent`. Exactly one
  `parent` account owns the grown-ups area; each kid account is linked to one
  learner profile. Access control is server-side (`requireParentSession`,
  `requireProfileAccess`).
- **Passwords.** Salted `scrypt` hashes; the plaintext is never stored or logged.
  The policy rejects short, common, personal and trivial-sequence passwords.
- **Sessions.** Login sets a random `kidlab_session` cookie. It is `HttpOnly`,
  `SameSite=Lax`, `Path=/`, `Secure` when HTTPS is configured, and rolls for 30
  days by default. Only a SHA-256 hash of the token is stored. Logout ends one
  session; a password reset ends them all.
- **Onboarding.** A fresh install prints a one-time setup token to the server log
  while no parent exists; the first-run wizard requires it before the parent
  account is created. Only its salted hash is stored, it is never returned by the
  API, and it is deleted once setup completes. Kids join through a single-use
  invite code (7-day expiry), optionally emailed over SMTP; the parent can also
  create a passwordless profile and issue a claim code.
- **Password reset.** A one-hour, single-use token, requested at most 3 times per
  account per hour, with the same generic response whether or not the account
  exists.
- **Login limits.** 20 attempts/min/IP; five failures lock that username+IP pair
  for 15 minutes (`login_attempts`), so a restart does not clear it.
- **Proxy awareness.** `TRUST_PROXY` (hop count or `true`) makes per-IP limits and
  the lockout use `X-Forwarded-For`. Leave it off when clients reach the app
  directly.

**Legacy installs.** Releases before 1.1.0 used a single parent PIN
(`PARENT_PIN`, `X-Parent-Pin`) and a PIN-gated dashboard. That model is gone.
`lib/pin.ts` remains only to verify the old PIN **once** during migration: an
upgrade detects `needsMigration`, the parent proves control of the old PIN and
sets a parent password, and each existing child receives a one-time claim code.
It is not an active authentication path.

## Threat model at a glance

| Asset | Exposure | Protection |
| --- | --- | --- |
| Child's code (HTML/CSS/JS) | Runs in a preview iframe and, for challenges, in `POST /api/run` | Iframe `sandbox="allow-scripts"` with an opaque origin and a `default-src 'none'` CSP; server runs a child process with a 3 s timeout, a 64 MB V8 cap, an empty environment, and a throwaway working directory |
| Parent area | `kidlab_session` cookie with a `parent` role | httpOnly, `SameSite=Lax`, hashed session tokens, scrypt passwords; every parent route checks the role server-side |
| Profile, project, lesson and mentor data | Local SQLite file in `DATA_DIR` | Filesystem permissions of the host; no cloud sync, telemetry, or analytics |
| Optional LLM calls | Outbound HTTPS to an operator-chosen endpoint | Endpoint comes from server environment or parent-only runtime settings; 20 s timeout; `max_tokens` capped; never configurable by a child request |
| Optional email | Outbound SMTP to an operator-chosen server | Credentials from environment or parent-only runtime settings; only invite and reset messages |
| Local media | Served at `/media/*` | Confined to `DATA_DIR/media`; path traversal rejected; no directory listing |
| HTTP API | `/api/*` | 2 MB body cap, per-route rate limits, Zod validation at the boundary |

## Controls that are real

- **No telemetry, analytics, external fonts, or CDNs.** KidLab makes no outbound
  request unless an operator configures an LLM endpoint or SMTP.
- **Account authentication.** Parent routes require a session whose account role
  is `parent`. Sessions are httpOnly cookies; tokens are stored hashed; a
  password reset invalidates every session.
- **Invite-only kid onboarding.** A join needs a live single-use invite code or a
  parent-issued claim code. Unused invites expire after 7 days and can be revoked.
- **Answer keys stay server-side.** Rule-world and choice answer keys are stripped
  before a challenge payload is sent to the browser.
- **Sandbox isolation.** `/api/run` uses `child_process.spawn` (never `sh -c`),
  with no inherited environment, no shell, no Docker socket, and a hard timeout.
- **Write-only secrets.** The settings API reports whether an LLM key or SMTP
  password is set and where it came from, never the value.
- **Single-container deployment.** The runtime image runs as the non-root `node`
  user and only mounts the data directory.

## Accepted risks (read these)

1. **The sandbox is a teaching tool, not a security boundary.** A determined
   program may escape via language-runtime features, native modules, or engine
   bugs. Do not run KidLab for untrusted internet users.
2. **The parent account is the admin boundary.** Anyone who can reach the login
   page can attempt a password; login is rate-limited to 20/min/IP and locks a
   username+IP pair for 15 minutes after five failures. A weak parent password is
   still the weakest link — choose a strong one and use HTTPS.
3. **The LLM endpoint is an operator decision.** `LLM_BASE_URL` may point at any
   host the container can reach, including internal services. That is trusted
   operator configuration, not a child-controlled value.
4. **Child code and console output are sent to the LLM** when LLM mode is enabled.
   If that is not acceptable, leave `LLM_API_KEY` empty and use offline hints.
5. **Local media is served without authentication.** Anyone who can reach the app
   can fetch files under `DATA_DIR/media/`. Do not put private material there.
6. **The preview iframe uses `allow-scripts` without `allow-same-origin`.** This
   is the correct pairing, but it relies on browser-engine correctness.

## Deployment guidance

- Run KidLab on a trusted LAN or behind a VPN. Do not port-forward it to the
  internet.
- Never mount `/var/run/docker.sock` into the container or grant it extra
  privileges.
- Create the parent account through the first-run wizard and choose a strong
  password. There is no PIN and no default PIN to replace.
- Terminate TLS in a reverse proxy, set `APP_URL=https://…` (and/or
  `COOKIE_SECURE=true`), and set `TRUST_PROXY` to the proxy hop count. The
  home-server topology is documented in [docs/DEPLOY.md](docs/DEPLOY.md).
- Keep the host, Docker, Node, and dependencies patched. `npm audit` is run in CI;
  review its output before exposing the app beyond your network.
- Back up `DATA_DIR` (the SQLite database and media) if the data matters. On the
  home server that is the `kidlab-data` volume; use the WAL-safe backup in
  [docs/DEPLOY.md](docs/DEPLOY.md).

The detailed threat model, per-threat mitigations, and residual risks live in
[docs/SECURITY.md](docs/SECURITY.md).
