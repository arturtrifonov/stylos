# Private Studio host

The target is `https://app.stylos.arturtrifonov.com` on the owner's Hetzner host.
A single Node 24 container serves the editor, preview and API through the shared
Caddy network. It publishes no host port. The documentation site and Colors
have separate deployments. The [local editor](../../apps/studio/README.md)
continues to use loopback without a sign-in.

## Build and upload

Use Node 24 and run `npm ci`, then `npm run studio:package` at the repository root.
This also installs the pinned host dependencies in this directory. The package
contains static files, a bundled server, the engine definition, CSS metadata
and a verified initial Stylos publication. Packaging checks initialization and
reopening in an isolated directory. No source checkout or npm install is needed
on the host. Keep `.local/studio-host/` out of the documentation upload.

Use a unique release name for each build. Upload only the package, never local
projects. For example, from a clean checkout after a reviewed change lands in
`stylos-from-contract`:

```sh
release="studio-$(git rev-parse --short HEAD)"
tar -C .local/studio-host -czf - . | ssh deploy@at-hetzner \
  "set -eu; umask 077; mkdir -p stylos-studio/releases; cd stylos-studio; mkdir releases/$release; tar -xzf - -C releases/$release"
```

## First launch

Run the following on the host from `/home/deploy/stylos-studio` as `deploy`.
Set `release` to the uploaded directory name. The host needs Docker Compose,
the shared `web` network and its existing Pocket ID provisioning service.

```sh
python3 "releases/$release/connect-pocket-id.py" --owner artur
bash "releases/$release/manage.sh" deploy "$release"
```

The helper creates the dedicated Stylos Studio client, restricts it to the
owner group and stores credentials outside the package in `.env` (0600).
The application checks the owner subject again. Login uses authorization code
with PKCE, state and nonce. The opaque session cookie expires after eight hours.
Sessions are in memory. A restart requires sign-in again. If a save reports
expiry, sign in in another tab, then retry in the original tab. The server
requires its exact origin and the Studio header on writes.

Point the DNS A record for `app.stylos` within `arturtrifonov.com` at the
Hetzner host. Install the route once, validate and reload Caddy:

```sh
install -m 644 "releases/$release/site.caddy" /srv/caddy/sites/stylos-studio.caddy
docker exec caddy-caddy-1 caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile &&
  docker exec caddy-caddy-1 caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
```

Confirm HTTPS, the redirect to Pocket ID, a 401 for anonymous `/api/projects`
and a successful owner login. Create a test project, save an edit, reopen it
and check the same value after a second deployment. Only `/health` (204) and
the sign-in and signed-out flow are public. The initial publication stays private.

## Updates, backup and recovery

Upload a new package and run the same `deploy` command, without provisioning
the client again. Keep `data/`, `.env`, the release folders, images, `current`
and `backups/` between deployments. Never use `docker compose down -v`.
The first launch initializes only an empty directory. Later deployments take
a SQLite online backup and copy immutable artifacts. They check that snapshot
and live storage before switching. Checks cover database integrity, the
published copy source, draft versions and builds, engine validation and file
checksums. On mismatch keep the old release. Upgrading a project to another
engine is a separate operation. A failed container health check brings back
the previous image. Rollback reuses the live data.

```sh
manage="releases/$(cat current)/manage.sh"
bash "$manage" check
bash "$manage" backup
bash "$manage" verify-backup "$(cat latest-backup)"
bash "$manage" rollback PREVIOUS_RELEASE
```

`verify-backup` copies a snapshot to a fresh `restore-*` directory and checks it
without touching live projects. To recover damaged data use a known good backup
and its matching release. Stop only the Studio container, retain the original
data directory under a separate name, put the verified copy at `data/` and
start the matching release with its Compose settings. Recheck before accepting
edits. Backup directories stay on the same host. Copy verified snapshots to
private off-host storage for protection against loss of the host. No scheduled
off-host export or automatic release deployment is configured.
