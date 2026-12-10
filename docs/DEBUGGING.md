# Debugging

Symptom → likely cause → command → fix. Each entry is something that has actually
happened or is a direct consequence of the code in this repo.

> Run everything from the repo root unless the command says otherwise.
> **Never use port 3001 for a smoke test** — the Orchestrator daemon owns it.

---

## 1. `EADDRINUSE` on :3001 / "port already in use"

**Cause.** Something else owns 3001. On this machine that is the Orchestrator daemon;
`PORT` in `.env`/shell was set to 3001, or a stale KidLab process is still listening.

**Check.**

```bash
lsof -nP -iTCP:3001 -sTCP:LISTEN
lsof -nP -iTCP:3000 -sTCP:LISTEN
```

**Fix.** Use a free port for smoke tests (`PORT=3100`), keep the default 3000 for dev,
and do not kill `ao`/orchestrator processes. If a *KidLab* process is stale, kill only
that PID.

## 2. Web app loads but every API call fails (proxy)

**Cause.** Vite proxies `/api` and `/media` to `KIDLAB_API_TARGET` (default
`http://localhost:3000`); the API is down or on another port.

**Check.**

```bash
curl -fsS localhost:3000/api/health
curl -fsS localhost:5173/api/health      # through the Vite proxy
```

**Fix.** Start the API (`npm --prefix apps/api run dev`), or point the proxy at the
right port: `KIDLAB_API_TARGET=http://localhost:3100 npm --prefix apps/web run dev`
(`apps/web/vite.config.ts`).

## 3. API exits immediately / 500 on boot

**Cause.** Usually one of: `DATA_DIR` not writable, a stale SQLite lock, a corrupt
DB, or the DDL/schema out of sync (`ddl.ts` vs `schema.ts`).

**Check.**

```bash
DATA_DIR=$(mktemp -d) PORT=3100 NODE_ENV=production node apps/api/dist/index.js
# error message is printed by start().catch() — it never prints secrets
ls -la "$DATA_DIR"
sqlite3 "$DATA_DIR/kidlab.sqlite" '.tables'
```

**Fix.** Point `DATA_DIR` somewhere writable (in Docker, the bind mount must be
writable by UID 1000 — see §10). If the DB is corrupt or the schema is mid-change,
stop the app and move `kidlab.sqlite*` aside (this resets to seed; see §11).

## 4. `SQLITE_BUSY` / "database is locked"

**Cause.** Two processes (or two containers) writing the same file, or a crashed
process left `-wal`/`-shm` behind.

**Check.**

```bash
ls -la "${DATA_DIR:-./data}"/kidlab.sqlite*
lsof "${DATA_DIR:-./data}/kidlab.sqlite"
```

**Fix.** One writer only. Stop duplicates, keep `busy_timeout=5000`
(`apps/api/src/db/index.ts`). Do not run two replicas against one volume
(`ARCHITECTURE.md` → Known constraints).

## 5. `npm ci` fails ("lockfile out of sync" / missing package)

**Cause.** A dependency was added with `npm install --no-save`, or a machine-level
`package-lock=false` stopped the lockfile from updating. The Dockerfile runs
`npm ci || npm install`, so this surfaces first in a Docker build.

**Check.**

```bash
cat apps/api/.npmrc      # must say package-lock=true
npm --prefix apps/api ci
npm --prefix apps/web ci
git diff --stat -- apps/*/package-lock.json
```

**Fix.** Run `npm --prefix apps/api install` (with `.npmrc` in effect) to regenerate
the lockfile, commit it, and re-run `npm ci`. Do not delete the lockfile to "fix" it —
that is the failure mode (`INV-10`).

## 6. TypeScript errors after a dependency bump

**Cause.** Major bumps change types (React 19, Radix, CodeMirror, Drizzle, Zod 4).
`apps/web` runs `tsc --noEmit` inside `npm run build`, so a type error blocks the build.
`noUnusedLocals`/`noUnusedParameters` are on.

**Check.**

```bash
npm --prefix apps/web run typecheck
npm --prefix apps/api run typecheck
```

**Fix.** Fix the type errors; if a bump is not viable, revert that one package. Do not
add `// @ts-ignore` to get green — it hides the contract break (`INV-1`).

## 7. SPA shows 404 or a blank page in production

**Cause.** `apps/web/dist` missing or in an unexpected place, a wrong asset `base`, or
the fallback handler not seeing the dist directory.

**Check.**

```bash
ls apps/web/dist/index.html
curl -i localhost:3100/            # expect 200 text/html
curl -i localhost:3100/learn       # expect 200 with index.html (fallback)
curl -i localhost:3100/api/nope    # expect 404 JSON, NOT html
```

**Fix.** Build the web app (`npm --prefix apps/web run build`), or set `WEB_DIST` to
the absolute dist path. `resolveWebDist()` probes several locations
(`apps/api/src/index.ts`); the first directory containing `index.html` wins.

## 8. Preview is blank, console is silent

Three distinct causes, in order of likelihood:

1. **CSP blocks something.** The srcdoc CSP is
   `default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:;`.
   An external image/font/script is blocked by design. Inline it or use `data:`.
2. **Sandbox attribute changed.** If someone added `allow-same-origin`, the frame
   escapes the opaque origin and the message-source check still matches, but the
   security model is broken (`INV-3`). Revert to `sandbox="allow-scripts"`.
3. **Console bridge not reached.** `console.*` is patched *before* user code inside
   `buildSrcdoc`. If a syntax error occurs in the injected script, nothing runs.
   Check DevTools → Console in the top frame; `SyntaxError` there means the user's JS
   failed to parse, and the in-app console will be empty.

**Check.**

```bash
grep -n "sandbox=" apps/web/src/components/SandboxPreview.tsx
grep -n "Content-Security-Policy" apps/web/src/components/SandboxPreview.tsx
```

## 9. Mentor returns 429

**Cause.** 429 has two meanings here:

- `{"error":{"code":"ai_limit"}}` — the profile hit its daily cap **and** an LLM is
  configured. Resets at local midnight (`dayKey()`).
- `{"error":{"code":"rate_limited"}}` — more than 30 requests/minute
  (`RATE_LIMIT_MENTOR_MAX`).

**Check.**

```bash
curl -s localhost:3000/api/profiles | jq '.[] | {name, dailyAiLimit, aiUsedToday}'
curl -s localhost:3000/api/config | jq '{llmConfigured}'
```

**Fix.** Offline hints are never capped — with no LLM configured the cap does not
apply (`INV-8`). To raise the cap, update the profile's `dailyAiLimit` (Parent →
Profiles) or the default (Parent → Settings). To reset today's count, delete the
profile's `ai_usage` row or use a fresh `DATA_DIR`.

## 10. Docker: permission denied writing `/data` (UID 1000)

**Cause.** The image runs as `USER node` (UID 1000). A Linux bind mount keeps host
ownership, so the container cannot write the SQLite file.

**Check.**

```bash
ls -ln docker/data
docker compose -f docker/docker-compose.yml logs --tail=50
```

**Fix.**

```bash
mkdir -p docker/data
sudo chown -R 1000:1000 docker/data
```

On macOS/Windows Docker Desktop this is automatic.

## 11. Media returns 404 or 403

**Cause.** 404 = file absent from `${DATA_DIR}/media`. 403 = the resolved path escaped
the media directory (traversal guard, `INV-14`).

**Check.**

```bash
ls -la "${DATA_DIR:-./data}"/media
curl -i localhost:3000/media/your-file.mp4
curl -s localhost:3000/api/config | jq '{media}'
```

**Fix.** Copy the file into `media/` and reference it as `/media/your-file.mp4` in the
lesson's `videoPath`. `GET /api/config` returns `media: true` only when the directory
exists.

## 12. Seed changes don't show up after editing the curriculum

**Cause.** The seed is one-shot behind `settings.seeded_v1`. Editing
`apps/api/src/data/curriculum.ts` does not re-run inserts on an existing DB.

**Check.**

```bash
sqlite3 "${DATA_DIR:-./data}/kidlab.sqlite" \
  "select key, value from settings where key='seeded_v1';"
```

**Fix.** Either delete the data directory (resets profiles, projects and lessons) for
local dev:

```bash
rm -rf ./data && npm --prefix apps/api run dev
```

…or bump the sentinel (`SEED_SENTINEL` in `apps/api/src/db/seed.ts`) and implement an
explicit re-seed for the new content. Never silently delete a family's projects in
production; document the migration instead.

## 13. Parent area returns 401

**Cause.** Missing/invalid `X-Parent-Pin`, or the browser's `sessionStorage` PIN no
longer matches the stored hash (PIN was reset on the server).

**Check.**

```bash
curl -s -H 'X-Parent-Pin: 1234' localhost:3000/api/parent/settings
```

**Fix.** A fresh development/demo DB uses `1234`; production generates a random
6-digit PIN printed once at first boot (`PARENT_PIN` set up front overrides both).
The hash is written once; changing the env var later does not rewrite it. Change it
in Grown-ups → Settings, or see §16 to reset a forgotten PIN. In the UI, "Lock"
clears the cached PIN.

## 14. Runner timeout / non-zero exit codes

**Cause.** `POST /api/run` kills at `SANDBOX_TIMEOUT_MS` (3000 ms) with `SIGKILL`.

**Exit codes.** `0` success · `1` uncaught error / spawn failure · `124` timed out.
Output is truncated at 200 000 characters (`MAX_OUTPUT`).

**Check.**

```bash
curl -s localhost:3000/api/run -H 'content-type: application/json' \
  -d '{"language":"javascript","code":"console.log(1+1)"}'
```

**Fix.** Infinite loops are the usual cause; a `setInterval` never returns. For
Python, a blocked import (`os`, `socket`, …) raises `ImportError` by design — that is
the sandbox working, not a bug.

## 15. Iframe preview reloads on every keystroke

**Cause.** The preview rebuild has a 600 ms debounce; if it fires per character,
something bypassed it.

**Check.** `apps/web/src/pages/StudioEditor.tsx` and `ChallengeDetail.tsx` both debounce
`setPreviewFiles`. If `previewFiles` is set inside `updateFile`, the debounce is gone.

**Fix.** Keep `files` (editor state) and `previewFiles` (iframe input) separate.

## 16. Forgot the parent PIN / missed the generated first-boot PIN

**Cause.** The PIN is stored only as a salted `scrypt` hash (`settings.parent_pin`),
so there is nothing to read back. In production with no `PARENT_PIN`, a random
6-digit PIN is printed **once** on the first boot and never again.

**Check.** Look for the one-time line in the retained startup logs:

```bash
docker compose -f docker/docker-compose.yml logs kidlab | grep 'FIRST-BOOT PARENT PIN'
# local/prod: the terminal scrollback or journald from the first run
sqlite3 "${DATA_DIR:-./data}/kidlab.sqlite" "select key from settings where key='parent_pin';"
```

The `sqlite3` query proves a hash exists; it cannot reveal the PIN. If the log line
was never captured, the generated PIN is unrecoverable — that is the point of
hashing it.

**Fix (reset).** There is no documented way to recover a lost PIN; reset instead:

1. Stop KidLab.
2. **Back up** the database first (this is destructive to profiles/projects):
   `cp "${DATA_DIR:-./data}/kidlab.sqlite" kidlab.backup.sqlite`
3. Move the file aside and restart:
   `mv "${DATA_DIR:-./data}/kidlab.sqlite"* /tmp/ && docker compose ... up -d`
4. On a real install (`SEED_DEMO_PROFILES=false`) the first-run wizard appears;
   create a new parent PIN and profiles. With demo seeding on, the PIN is `1234`.

If you still know the current PIN, do **not** reset: sign in and use
Grown-ups → Settings → **Change parent PIN** (`PUT /api/parent/pin`).
