# Deploying KidLab

Two deployment shapes are supported. They are **not interchangeable**: pick the
one that matches where the app runs.

| Shape | Compose file | Ports | Data | Use for |
| --- | --- | --- | --- | --- |
| **Local / LAN** | `docker/docker-compose.yml` | publishes `${KIDLAB_PORT:-3000}` | bind mount `${KIDLAB_DATA:-./data}` | a laptop, a trusted LAN, development |
| **Home server** | `docker/docker-compose.homeserver.yml` | **no published port** | named volume `${KIDLAB_VOLUME:-kidlab-data}` on `${PROXY_NETWORK:-proxy-net}` | an always-on box behind a reverse proxy |

No `.env` is required for either shape. The local file is convenient because you
can open <http://localhost:3000>. The home-server file is the production shape:
the container is reachable only on an external Docker network and a reverse proxy
terminates TLS. Both files read an optional repo-root `.env` (or `docker/.env`
when run from `docker/`).

> **Do not run the local compose file on the home server.** It publishes host
> port 3000 (which may collide with the proxy stack) and bind-mounts an empty
> `docker/data` directory, so the app boots to the setup wizard and looks like
> data loss.

## Home-server topology

```
browser ──HTTPS──▶ Nginx Proxy Manager ──HTTP──▶ kidlab:3000
                         │                        (proxy-net)
                         └─ proxy-net ────────────┘
                                                  │
                                        kidlab-data:/data
                                        (kidlab.sqlite + media/)
```

| Piece | Value |
| --- | --- |
| Container name | `kidlab` |
| Image | `${KIDLAB_IMAGE:-kidlab:local}` (built from `docker/Dockerfile`) |
| Internal port | `3000` (never published to the host) |
| Docker network | `${PROXY_NETWORK:-proxy-net}` (external, shared with the proxy) |
| Reverse-proxy target | `http://kidlab:3000` |
| Data volume | **external** named volume `${KIDLAB_VOLUME:-kidlab-data}`, mounted at `/data` (create it first) |
| Environment file | optional `.env` at the repo root (installer writes `TRUST_PROXY=1`); `docker/.env` also works |
| Restart policy | `unless-stopped` |
| Healthcheck | `GET /api/health` every 30 s |

KidLab is a single process: the Fastify API serves the built React SPA at `/`,
the JSON API at `/api/*`, and local media at `/media/*`. There is no second web
container and no database server.

## First deploy

Requirements: Docker + Compose **2.24+** on the host (optional `env_file`
support), the repository checked out, and an existing external network shared
with the reverse proxy. **No `.env` file is required.**

The installer does all of this in one step:

```bash
./install.sh --proxy --proxy-network proxy-net
```

It verifies the network (or creates it with `--create-network`), writes an
optional `.env` with `TRUST_PROXY=1`, `PROXY_NETWORK`, `KIDLAB_VOLUME` and
`KIDLAB_IMAGE` when set, creates the external data volume, starts the container,
and prints the first-run setup token.

Manual equivalent:

```bash
# 1. Confirm the proxy network exists (create it once if it does not).
docker network inspect proxy-net >/dev/null 2>&1 || docker network create proxy-net

# 2. Create the external data volume once. Compose never creates or deletes it.
docker volume create kidlab-data

# 3. Build and start. No .env needed; the defaults are proxy-net + kidlab-data.
docker compose -f docker/docker-compose.homeserver.yml up -d --build

# Override the network, volume or image without a file:
#   PROXY_NETWORK=my-proxy docker compose -f docker/docker-compose.homeserver.yml up -d --build
#   KIDLAB_VOLUME=kidlab-data-2 docker volume create kidlab-data-2
#   KIDLAB_VOLUME=kidlab-data-2 docker compose -f docker/docker-compose.homeserver.yml up -d --build
#   KIDLAB_IMAGE=kidlab:1.5.0 docker compose -f docker/docker-compose.homeserver.yml up -d --build

# 4. Read the first-run setup token from the log.
docker compose -f docker/docker-compose.homeserver.yml logs kidlab | grep 'KIDLAB FIRST-RUN SETUP TOKEN'

# 5. Check health and logs.
docker compose -f docker/docker-compose.homeserver.yml ps
docker exec kidlab node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>r.text()).then(console.log)"
```

Optional `.env` overrides live at the repository root (the installer writes one
for proxy mode) or in `docker/.env` when you run compose from `docker/`. They are
entirely optional and contain infrastructure only:

```dotenv
TRUST_PROXY=1
PROXY_NETWORK=proxy-net
KIDLAB_VOLUME=kidlab-data
KIDLAB_IMAGE=kidlab:local
```

Set `APP_URL`, `COOKIE_SECURE`, the LLM and SMTP values in **Grown-ups →
Settings** after setup (or in `.env`, then restart). Leave `SEED_DEMO_PROFILES`
unset/`false` for a real family install. When you start compose yourself with a
root `.env`, pass `--env-file .env` so `PROXY_NETWORK`, `KIDLAB_VOLUME` and
`KIDLAB_IMAGE` interpolate (the installer already does).

The data volume is declared `external: true`, so Compose will not create it on a
fresh host and will not delete it on `docker compose down -v`. Create it once
(`docker volume create kidlab-data`, or let the installer do it) and treat it as
the family's data — back it up before upgrades.

Publishing no host port means `curl localhost:3000` on the host will *not*
reach it. Use `docker exec kidlab node -e
"fetch('http://127.0.0.1:3000/api/health').then(r=>r.text()).then(console.log)"`,
or go through the proxy.

### First-run setup token

While no parent account exists, the server prints one line to its log:

```
KIDLAB FIRST-RUN SETUP TOKEN: 7K2M-9QXA-4WPD-6RTC
```

Enter it on the setup screen along with the new parent password. It is stored
only as a salted hash, never returned by the API or shown in the browser, and is
deleted when setup completes. It is printed **once per boot** while setup is
pending; restarting before setup rotates it, so use the most recent line. For a
headless install, set `SETUP_TOKEN` to choose the value yourself. A wrong or
missing token is `401 {"error":{"code":"bad_setup_token"}}`; after setup the route
stays `409 already_setup`.

**Complete setup before exposing the app publicly.** This is the only thing
standing between a fresh container and a stranger claiming the parent account.

### Reverse proxy (Nginx Proxy Manager)

Create a Proxy Host:

- **Domain:** `kidlab.example.org` (the same value as `APP_URL`)
- **Scheme:** `http`
- **Forward hostname / IP:** `kidlab`
- **Forward port:** `3000`
- **Websockets support:** not required (KidLab has no WebSocket/SSE)
- **SSL:** request a certificate and enable Force SSL

Because the proxy terminates TLS, set `TRUST_PROXY=1` (or the real hop count) so
per-IP login lockout and rate limits see the client address rather than the
proxy's. With `TRUST_PROXY=false`, every request looks like the proxy and one
attacker can lock out everyone (`docs/DEBUGGING.md` §19). The installer sets
`TRUST_PROXY=1`; it can also be changed in Grown-ups → Settings (restart needed).

On first open you get the setup wizard: enter the setup token, create the one
**parent account**, then invite kids from **Grown-ups → Invites**. There is no
PIN.

## Settings: optional `.env` vs Grown-ups → Settings

Most operator settings can be changed in the browser. A value saved in
`settings.runtime_config` wins over the matching environment variable; remove it
to fall back to an optional `.env` when one exists. Secrets (LLM key, SMTP
password) are write-only — the settings API reports only whether a value is set
and where it came from.

| Set in Grown-ups → Settings (applies next request) | Environment only (restart) |
| --- | --- |
| LLM base URL / key / model | `PORT` |
| SMTP host / port / TLS / user / password / from | `DATA_DIR` |
| Public `APP_URL` | `NODE_ENV` |
| Session TTL and secure-cookie mode | `WEB_DIST` |
| Reverse-proxy trust (`TRUST_PROXY`) | `APP_VERSION` |
| Sandbox timeout / memory cap | `WEB_ORIGIN` (dev CORS only) |
| Run / mentor rate limits | |
| Demo-seed flag (`SEED_DEMO_PROFILES`) | |
| Daily default AI limit, leaderboard on/off | |

Two exceptions to "next request": `TRUST_PROXY` is read when Fastify is
constructed, and the demo flag is read at the next boot. Restart the container
after changing either. `PORT`, `DATA_DIR`, `NODE_ENV`, `WEB_DIST`, and
`APP_VERSION` are read at startup only and have no settings-UI counterpart.

## Upgrades

```bash
cd /path/to/KidLab
git pull --ff-only
docker compose -f docker/docker-compose.homeserver.yml up -d --build
docker image prune -f          # optional: drop the old image layer
```

Schema changes are additive (`CREATE TABLE IF NOT EXISTS`) and run on boot.
Authored curriculum updates are gated by `CONTENT_REVISION` and also run on
boot. There is no separate migration command. **Back up first** — a bad build or
a wrong volume name is indistinguishable from data loss.

## Backup and restore

The whole state is the external `kidlab-data` volume: `kidlab.sqlite` (plus
`-wal`/`-shm` while running) and `media/`. Because Compose treats it as external,
`docker compose down -v` will not remove it; that is deliberate.

### Consistent backup (container stopped)

```bash
docker compose -f docker/docker-compose.homeserver.yml stop kidlab
docker run --rm \
  -v kidlab-data:/data:ro \
  -v "$PWD/backups":/backup \
  alpine sh -c 'cd /data && tar czf /backup/kidlab-$(date +%F-%H%M).tgz kidlab.sqlite* media'
docker compose -f docker/docker-compose.homeserver.yml start kidlab
```

### Live backup (WAL checkpoint first)

`kidlab.sqlite` is in WAL mode, so copying it while the app writes can produce a
torn file. Checkpoint, then copy:

```bash
docker exec kidlab node -e "
  const db = require('/app/apps/api/node_modules/better-sqlite3')('/data/kidlab.sqlite');
  db.pragma('wal_checkpoint(TRUNCATE)');
  db.close();
"
docker run --rm -v kidlab-data:/data:ro -v "$PWD/backups":/backup \
  alpine sh -c 'cd /data && tar czf /backup/kidlab-live-$(date +%F-%H%M).tgz kidlab.sqlite media'
```

### Restore

```bash
docker compose -f docker/docker-compose.homeserver.yml stop kidlab
docker run --rm -v kidlab-data:/data -v "$PWD/backups":/backup \
  alpine sh -c 'rm -rf /data/* && tar xzf /backup/kidlab-YYYY-MM-DD-HHMM.tgz -C /data'
docker compose -f docker/docker-compose.homeserver.yml start kidlab
```

Keep the archive off the host that runs Docker. Media files are large; back them
up separately if a full-volume archive is too big.

## Release flow (maintainer)

Releases are cut from `main`. Branch protection requires a pull request and a
green CI run; a maintainer may use the repository's **admin bypass** for a
direct `main` push when the change has been verified locally. Never force-push.

```bash
# 1. Version bump + changelog entry on a branch, verified locally.
#    (root package.json, apps/api/package.json, apps/web/package.json, CHANGELOG.md)

# 2. Merge/push to main (PR, or admin bypass when authorised).
git switch main
git pull --ff-only
git merge --ff-only <release-branch>
git push origin main

# 3. Tag the release commit and publish notes.
git tag -a v1.5.0 -m "KidLab 1.5.0"
git push origin v1.5.0
gh release create v1.5.0 --notes-from-tag
```

Do not tag from an unmerged branch, and do not move an existing tag. The
container does not need a registry image: the home server builds from the
checked-out commit.

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| First boot shows the setup wizard though the family exists | Wrong volume or bind mount — a fresh empty `/data` | Check `docker inspect kidlab` for the `kidlab-data` mount; restore the backup |
| `curl localhost:3000` fails on the host | Production compose publishes no port on purpose | Probe from inside the container, or use the proxy hostname |
| Proxy returns 502 | Container down, or not on `proxy-net` | `docker compose ... ps`; `docker network inspect proxy-net` |
| Everyone is locked out after failed logins | `TRUST_PROXY` is off behind the proxy | Set `TRUST_PROXY=1` and restart |
| Invite/reset links point at `localhost` | `APP_URL` is empty or wrong | Set `APP_URL=https://…` in Settings or `.env` |
| Setup wizard rejects the token | Token is from an earlier boot, mistyped, or setup was completed | Re-read the newest `KIDLAB FIRST-RUN SETUP TOKEN` log line, or set `SETUP_TOKEN` before boot |
| Setup token is missing from the log | Setup already completed (the token is not printed again), or demo seeding ran | Check `GET /api/config` for `needsSetup`; demo mode skips the wizard |

More symptoms: [docs/DEBUGGING.md](DEBUGGING.md).
