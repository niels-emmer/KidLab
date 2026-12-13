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

**Fix.** Copy the file into `media/`. `GET /api/config` returns `media: true` only when the
directory exists. The API still stores `videoUrl`/`videoPath` on a lesson, but 2.1
does not render a lesson video player and the parent editor no longer exposes those
fields; the media route remains available for local assets.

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

## 13. Logged-out / 401 or "Only a grown-up can do that"

**Cause.** No valid `kidlab_session` cookie, an expired session, a password reset
(which ends every session), or a kid account calling a parent route.

**Check.**

```bash
curl -s -i localhost:3000/api/auth/me           # 200 with a session, 401 without
curl -s -i -X POST localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' -d '{"username":"parent","password":"…"}'
```

**Fix.** Log in again. A parent action from a kid account is a deliberate `403`
(`parent_only`); log out and log in as `parent` for admin work. If the parent
password is forgotten, see §16.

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

## 16. Forgotten parent password / locked-out parent

**Cause.** Passwords are stored only as salted `scrypt` hashes, so nothing can be
read back. A login also locks for 15 minutes after 5 failures.

**Check.** Confirm the account exists and the hash is present (this cannot reveal
the password):

```bash
sqlite3 "${DATA_DIR:-./data}/kidlab.sqlite" \
  "select username, role from accounts; select at, success from login_attempts order by at desc limit 5;"
```

**Fix (wait or reset).**

1. Wait out the lockout window (15 minutes) and try again.
2. If the password is truly lost, there is no recovery — that is the point of
   hashing. On a real install, stop KidLab, back up
   `${DATA_DIR:-./data}/kidlab.sqlite`, move it aside, and restart. A fresh database
   shows the setup wizard and prints a new `KIDLAB FIRST-RUN SETUP TOKEN` in the
   log; existing learners' work is in the backup, not the new DB.
3. On a dev/demo database, the seeded demo logins are `parent` / `demo1234`.

If you still know the current parent password, don't reset: log in and use
**Grown-ups → Settings → Change your password**.

## 17. A kid can't log in / invite acceptance fails

**Check.**

```bash
curl -s localhost:3000/api/invites/XXXX-XXXX-XXXX   # preview; 404 = used/expired/revoked
```

- `404` on `GET /api/invites/:code`: the code was used, revoked, or older than 7
  days. Create a new invite in **Grown-ups → Invites**.
- `409 username_taken`: pick another username; `parent` and admin-style names are
  reserved.
- `400 weak_password`: the lesson lists the failing rule. The server enforces the
  same policy as `/api/auth/password/check`.
- A kid with no email cannot self-reset; set their password in **Grown-ups → Kids**
  (the key button on the kid's row).

## 18. Invite or reset email never arrives

**Check.** `GET /api/config` and `GET /api/parent/settings` report
`smtpConfigured`. If false, set `SMTP_HOST` and `SMTP_FROM` (and usually
`SMTP_USER`/`SMTP_PASS`) and restart. Emailed invite and reset links also need
`APP_URL` set to the address people open in a browser.

**Fix.** Without SMTP the feature degrades by design: copy the invite code from the
Invites tab, and set kid passwords directly. A reset request always answers
`{ok:true}` even when email is off, so check the server log for
`email send failed (<code>)`.

## 19. Login lockout or rate limit hits everyone behind a proxy

**Cause.** The login lockout (5 failures per username+IP) and the per-IP rate
limit key on Fastify's `req.ip`. With a reverse proxy in front and
`TRUST_PROXY=false` (the default), every request arrives from the proxy's address,
so all clients share one bucket: one person's failures lock the whole house out.

**Check.** Compare `req.ip` with the client address. If they are identical for
different devices, the proxy is not trusted. Confirm the proxy sets
`X-Forwarded-For`/`X-Real-IP` and that KidLab sees it:

```bash
curl -s -H 'X-Forwarded-For: 203.0.113.9' localhost:3000/api/health >/dev/null
# then watch one failed login; with trust off the lockout applies to 127.0.0.1
```

**Fix.** Set `TRUST_PROXY` to the number of proxy hops (usually `1`) or `true`,
and restart. Leave it `false` when clients reach KidLab directly — otherwise a
client can spoof its address and evade the lockout. If you run multiple proxies,
use the exact hop count, not `true`.

## 20. A kid's score does not go up

**Cause.** Points are awarded by the server at the mutation point, not by the
score endpoint. A save that changed nothing, a replayed lesson/challenge, a third
version save in one day, or a second agent test for the same project that day are
all deduped on purpose.

**Check.** Look at the event rows for that profile:

```bash
DATA_DIR=./data sqlite3 "$DATA_DIR/kidlab.sqlite" \
  "SELECT kind, slug, points, datetime(created_at/1000,'unixepoch') FROM activity_events
   WHERE profile_id='prof_alex' ORDER BY created_at DESC LIMIT 20;"
```

If a lesson/challenge is missing, confirm the action actually passed
(`recordProgress` only runs on a first-time insert). If a version is missing,
check that the files really differ from the stored project and that fewer than two
`version` events exist today. If an agent test is missing, the request must have
`stage:"test"`, `passed:true`, and an optional `projectId` (without one it is
capped at one per day for `none`).

**Fix.** Do not insert points by hand. Re-run the action through its normal route
(`POST /api/progress`, the challenge check, `PUT /api/projects/:id`, or
`POST /api/agent`); the unique index makes a repeat safe. Remember the +5 active
day is only paid on the first event of a UTC day.

## 21. Points moved to "last week" at an odd hour / the week boundary

**Cause.** Gamification weeks are **ISO weeks in UTC**, Monday 00:00 UTC. A family
in a non-UTC timezone sees the reset happen at a local evening/morning hour, and
the active-day streak also uses the UTC day. `lib/store.ts` `dayKey()` is local
time and is only for the AI cap; the two clocks are intentionally different.

**Check.** Ask the server what it thinks:

```bash
node -e "const g=require('./apps/api/dist/lib/gamification');
console.log(g.weekStartKey(Date.now()), g.windowBounds('week'));"
```

**Fix.** This is expected, not a bug. Do not "fix" it by switching one path to
local time — a mixed clock makes a Sunday-evening event land in two weeks. If the
family wants a different reset day, that is a design change across weeks,
streaks and champion settlement, not a config toggle.

## 22. The board is empty after upgrading an older install

**Cause.** Pre-gamification data lives in `progress` and `projects`; the board
reads `activity_events`. The one-time `backfillActivity()` must have run, which
happens on the first boot after the upgrade and is guarded by
`settings.activity_backfill_v1`.

**Check.**

```bash
sqlite3 "$DATA_DIR/kidlab.sqlite" \
  "SELECT key, value FROM settings WHERE key='activity_backfill_v1';"
sqlite3 "$DATA_DIR/kidlab.sqlite" \
  "SELECT kind, COUNT(*), COALESCE(SUM(points),0) FROM activity_events GROUP BY kind;"
```

Zero `activity_events` rows with a sentinel present means the sentinel was written
on an earlier boot when there was no history to import. Delete the sentinel row and
restart; every award is idempotent, so a re-run cannot duplicate points.

```bash
sqlite3 "$DATA_DIR/kidlab.sqlite" \
  "DELETE FROM settings WHERE key='activity_backfill_v1';"
```

The backfill keeps each row's original `created_at`, so a closed week that
predates the upgrade can still crown its champion on the next boot. If the board
shows points but no champion for a past week, check `weekly_champions` and the
`week_start` values; `sweepChampions()` only settles weeks strictly before the
current Monday.

## 23. AI help still says "offline mentor" after saving a key

**Cause.** `llmConfigured()` is `apiKey && model`. A key with no model, or a model
with no key, stays offline. The settings modal also stores overrides separately from
`.env`; a field that is blank or reset falls back to `.env`.

**Check.** Open Grown-ups → Settings → AI help. The badge shows `Set here` or
`From .env`, and the status box says which model is in use. From the API:

```bash
curl -fsS -b /tmp/kidlab.jar localhost:3100/api/parent/settings \
  | jq '.runtime.llm'
curl -fsS localhost:3100/api/config | jq '{llmConfigured, llmModel}'
```

A `/api/mentor` reply with `"provider":"offline"` means either the key/model pair is
incomplete or the provider call failed (bad key, wrong base URL, timeout). The
mentor deliberately falls back to the offline hints instead of erroring. Confirm the
base URL ends in the provider's API root (for OpenAI:
`https://api.openai.com/v1`) and that the model name exists on that provider.

## 24. "View as Explorer" shows a preview profile

**Expected.** `Explorer preview` / `Builder preview` are two hidden `profiles` rows
(`is_preview = 1`) used so the parent can exercise the real kid UI. They are
deliberately absent from Kids, the family board, mentor logs, and the Stats tab.

**Check.**

```bash
sqlite3 "$DATA_DIR/kidlab.sqlite" \
  "SELECT id, name, tier, is_preview FROM profiles;"
```

If a preview profile appears in an overview, the route is missing the
`is_preview` filter (INV-20). If the parent sees the kid view but the top-right menu
says Grown-ups, the `kidlab_preview` cookie was cleared on the last login. Use the
header menu to re-enter the preview, and the preview banner's **Exit preview** to
leave it. Deleting a preview row is safe; it is recreated on the next boot.

## 25. Moved to the home server and the app shows the first-run wizard

**Cause.** The container is mounting an empty directory instead of the data volume.
The local compose file bind-mounts `./data`; the home-server deployment uses the
named volume `kidlab-data`. Running the local file on the server (or renaming the
volume) presents a fresh database, so `needsSetup` is true and the family looks
gone. Nothing was deleted — the old rows are in the volume you are no longer
mounting.

**Check.**

```bash
docker inspect kidlab --format '{{json .Mounts}}'
docker volume ls | grep kidlab
docker exec kidlab ls -la /data
```

**Fix.** Use `docker compose -f docker/docker-compose.homeserver.yml` with
`kidlab-data:/data` and no `ports:`. Attach the old volume (or restore a backup
from [docs/DEPLOY.md](DEPLOY.md)) and restart. Do not re-run setup on the empty
mount; that writes a second parent account to a database nobody will use.

## 26. The proxy returns 502 but the container is healthy

**Cause.** The container is not on the proxy's Docker network, or the proxy targets
the wrong name/port. In production KidLab publishes no host port on purpose.

**Check.**

```bash
docker inspect kidlab --format '{{json .NetworkSettings.Networks}}'
docker network inspect proxy-net
docker exec kidlab node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>r.text()).then(console.log)"
```

**Fix.** Attach the service to `proxy-net` in the compose file (it is already in
`docker-compose.homeserver.yml`) and point Nginx Proxy Manager at `kidlab`, port
`3000`, scheme `http`. Do not add a host `ports:` entry to "make it reachable".

## 27. Setup wizard rejects the token / no token in the log

**Cause.** The first-run token is minted **once per boot** while no parent account
exists. A token copied from an earlier boot is stale (restarting rotates it), a
completed install prints nothing, and demo seeding skips setup entirely.

**Fix.** Read the newest line and enter it (case and dashes are forgiving):

```bash
docker compose -f docker/docker-compose.yml logs kidlab | grep 'KIDLAB FIRST-RUN SETUP TOKEN'
```

For a headless install, set `SETUP_TOKEN` before boot. If `GET /api/config`
reports `needsSetup:false`, setup is already done — do not reset the database to
get a token back.

## 28. No sound from a Studio template

**Cause.** Sound is a family preference and starts **off**. A template that calls
`KIDLAB.tone()` is silent while `KIDLAB.soundOn` is false, and it must stay silent
so the toy still works without sound.

**Fix.** Turn sound on with the speaker icon in the header and reload the preview. Confirm `localStorage["kidlab.sound"] === "true"`. If it is
on and still silent, the template probably created its `AudioContext` before a
gesture: call `KIDLAB.unlockAudio()` on the first `pointerdown`.

## 29. A project shows "Starter project" instead of a name

**Cause.** `templateLabel()` falls back to "Starter project" when the project's
`template` id has no `PROJECT_KINDS` entry in `apps/web/src/lib/templates.ts`.

**Fix.** Add the missing label. Retired ids keep their labels on purpose
(`ai-prompt-tester` → "Prompt tester", `mini-chatbot` → "Chatbot") so old projects
still read correctly. `npm --prefix apps/web run check:templates` asserts coverage.

## 30. "Save PNG" does nothing

**Cause.** Exports cross a validated bridge: the sandbox posts
`{type:"kidlab-save"}`, and the parent only accepts a `data:image/png;base64,`
payload under 2 MiB with a sanitised filename. Anything else is dropped with one
`console.warn` on the parent page — by design, never an error in the child.

**Fix.** Open the browser console and look for `KidLab export ignored: …`. Confirm
the template calls `KIDLAB.exportPng(canvas, "name")` on a real canvas, and that the
canvas is not larger than 2 MiB when encoded. The `sandbox` attribute must not gain
`allow-downloads`; the bridge is the supported path.
