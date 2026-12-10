# Deploying KidLab

Two deployment shapes are supported. They are **not interchangeable**: pick the
one that matches where the app runs.

| Shape | Compose file | Ports | Data | Use for |
| --- | --- | --- | --- | --- |
| **Local / demo** | `docker/docker-compose.yml` | publishes `3000:3000` | bind mount `docker/data` | a laptop, a quick look, development |
| **Home server** | `docker/docker-compose.homeserver.yml` | **no published port** | named volume `kidlab-data` | a always-on box behind a reverse proxy |

The local file is convenient because you can open <http://localhost:3000>. The
home-server file is the production shape: the container is reachable only on an
external Docker network and a reverse proxy terminates TLS.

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
| Image | `kidlab:local` (built from `docker/Dockerfile`) |
| Internal port | `3000` (never published to the host) |
| Docker network | `proxy-net` (external, shared with the proxy) |
| Reverse-proxy target | `http://kidlab:3000` |
| Data volume | named volume `kidlab-data`, mounted at `/data` |
| Environment file | `docker/.env.production` |
| Restart policy | `unless-stopped` |
| Healthcheck | `GET /api/health` every 30 s |

KidLab is a single process: the Fastify API serves the built React SPA at `/`,
the JSON API at `/api/*`, and local media at `/media/*`. There is no second web
container and no database server.

## First deploy

Requirements: Docker + Compose v2 on the host, the repository checked out, and an
existing external network shared with the reverse proxy.

```bash
# 1. Confirm the proxy network exists (create it once if it does not).
docker network inspect proxy-net >/dev/null 2>&1 || docker network create proxy-net

# 2. Create the production environment file.
cp docker/.env.example docker/.env.production
$EDITOR docker/.env.production
```

At minimum set:

```dotenv
APP_URL=https://kidlab.example.org     # public URL; also turns on Secure cookies
TRUST_PROXY=1                          # one reverse-proxy hop
COOKIE_SECURE=true                     # explicit, though APP_URL=https implies it
```

Leave `SEED_DEMO_PROFILES=false` for a real family install. Leave `SMTP_*` and
`LLM_*` empty to stay fully offline; both can also be configured later in
**Grown-ups → Settings** (see the settings matrix below).

```bash
# 3. Build and start.
docker compose -f docker/docker-compose.homeserver.yml up -d --build

# 4. Check health and logs.
docker compose -f docker/docker-compose.homeserver.yml ps
docker compose -f docker/docker-compose.homeserver.yml logs --tail=100 kidlab
docker exec kidlab node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>r.text()).then(console.log)"
```

Publishing no host port means `curl localhost:3000` on the host will *not*
reach it. Use `docker exec kidlab node -e
"fetch('http://127.0.0.1:3000/api/health').then(r=>r.text()).then(console.log)"`,
or go through the proxy.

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
attacker can lock out everyone (`docs/DEBUGGING.md` §19).

On first open you get the setup wizard: create the one **parent account**, then
invite kids from **Grown-ups → Invites**. There is no PIN.

## Settings: `.env.production` vs Grown-ups → Settings

Most operator settings can be changed in the browser. A value saved in
`settings.runtime_config` wins over the matching environment variable; remove it
to fall back to `.env`. Secrets (LLM key, SMTP password) are write-only — the
settings API reports only whether a value is set and where it came from.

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

The whole state is the `kidlab-data` volume: `kidlab.sqlite` (plus `-wal`/`-shm`
while running) and `media/`.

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
git tag -a v1.3.0 -m "KidLab 1.3.0"
git push origin v1.3.0
gh release create v1.3.0 --notes-from-tag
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
| Invite/reset links point at `localhost` | `APP_URL` is empty or wrong | Set `APP_URL=https://…` in Settings or `.env.production` |

More symptoms: [docs/DEBUGGING.md](DEBUGGING.md).
