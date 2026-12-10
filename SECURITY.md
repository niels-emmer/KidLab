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

## Threat model at a glance

| Asset | Exposure | Protection |
| --- | --- | --- |
| Child's code (HTML/CSS/JS) | Runs in a preview iframe and, for challenges, in `POST /api/run` | Iframe `sandbox="allow-scripts"` with an opaque origin and a `default-src 'none'` CSP; server runs a child process with a 3 s timeout, a 64 MB V8 cap, an empty environment, and a throwaway working directory |
| Parent area | Browser and `X-Parent-Pin` header | PIN stored as a salted `scrypt` hash; no session token; PIN never written in plaintext |
| Profile, project, lesson and mentor data | Local SQLite file in `DATA_DIR` | Filesystem permissions of the host; no cloud sync, telemetry, or analytics |
| Optional LLM calls | Outbound HTTPS to an operator-chosen endpoint | Endpoint comes from server environment only; 20 s timeout; `max_tokens` capped; never configurable by a child request |
| Local media | Served at `/media/*` | Confined to `DATA_DIR/media`; path traversal rejected; no directory listing |
| HTTP API | `/api/*` | 2 MB body cap, per-route rate limits, Zod validation at the boundary |

## Controls that are real

- **No telemetry, analytics, external fonts, or CDNs.** KidLab makes no outbound
  request unless an operator configures an LLM endpoint.
- **Parent authentication.** Parent routes require `X-Parent-Pin`. The PIN is read
  once on first boot and stored only as a salted `scrypt` hash; a production
  install still using the development default logs a warning on every boot.
- **Answer keys stay server-side.** Rule-world and choice answer keys are stripped
  before a challenge payload is sent to the browser.
- **Sandbox isolation.** `/api/run` uses `child_process.spawn` (never `sh -c`),
  with no inherited environment, no shell, no Docker socket, and a hard timeout.
- **Single-container deployment.** The runtime image runs as the non-root `node`
  user and only mounts the data directory.

## Accepted risks (read these)

1. **The sandbox is a teaching tool, not a security boundary.** A determined
   program may escape via language-runtime features, native modules, or engine
   bugs. Do not run KidLab for untrusted internet users.
2. **The parent PIN is the only authentication.** It is a 4–6 digit family PIN,
   not an account system. Anyone with network access to the app can attempt it;
   the UI is not designed to resist a determined online attacker.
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
- Set a real `PARENT_PIN` (or save the generated one) before letting kids use a
  production install.
- Keep the host, Docker, Node, and dependencies patched. `npm audit` is run in CI;
  review its output before exposing the app beyond your network.
- Back up `DATA_DIR` (the SQLite database and media) if the data matters.

The detailed threat model, per-threat mitigations, and residual risks live in
[docs/SECURITY.md](docs/SECURITY.md).
