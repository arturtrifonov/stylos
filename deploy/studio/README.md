# Stylos site and private Studio

The target is `https://stylos.arturtrifonov.com/app/` on the owner's Hetzner host.
A single Node 24 container serves the editor, preview and API through the shared
Caddy network. It publishes no host port. The documentation site and Colors
have separate deployments. The [local editor](../../apps/studio/README.md)
continues to use loopback without a sign-in.

## Public site

Run `npm run site:package` from the repository root. This builds the site with
Storybook and an Open Studio link. Only the generated site enters the public
image. Deploy each public build to its own directory, independently of Studio.

```sh
release="site-$(git rev-parse --short HEAD)"
tar -czf - --transform='s,^build,public,' build -C deploy/site Caddyfile Dockerfile compose.yaml manage.sh | ssh deploy@at-hetzner \
  "set -eu; umask 077; mkdir -p stylos-public/releases; cd stylos-public; mkdir releases/$release; tar -xzf - -C releases/$release; bash releases/$release/manage.sh deploy $release"
```

To roll back the public site, run `bash releases/NAME/manage.sh rollback NAME`
from `~/stylos-public` with a previously built release. Never upload
untrusted scripts or user HTML. Both services share the same browser origin.

## Studio build and upload

The [editor lock](../../apps/studio/README.md#editor-appearance) is an input
to the frontend build. Package and deploy without a Connect token. Deploying
a new editor lock leaves the server's Published pointer and drafts alone.
Check project compatibility separately when changing generator builds.

Use Node 24 and run `npm ci`, then `npm run studio:package` at the repository root.
This also installs the pinned host dependencies in this directory. The package
contains static files, a bundled server, the engine definition, CSS metadata
prepared Figma recipes and icons, and a verified initial Stylos publication.
Packaging publishes a modified project in an isolated directory, compares both
outputs with the offline generator and reopens the store. No source checkout or npm install is needed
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
Only Caddy should forward public requests. Studio uses the last address in
`X-Forwarded-For` to limit each client to eight pending logins for ten minutes.
At 100 pending logins a new attempt replaces the oldest. Active sessions are unaffected.
Sessions are in memory. A restart requires sign-in again. If a save reports
expiry, sign in in another tab, then retry in the original tab. The server
requires its exact origin and the Studio header on writes.

When migrating the original standalone Studio host, run the provisioning
helper once before deploying the new package. It moves only the known client
to `/app/auth/callback` and preserves its owner restriction and secret. Keep
the previous configuration private for rollback. Old root-only server images
require their original routing and Pocket ID settings.

## Product access

The [Connect endpoints](../../apps/studio/README.md#connect) use the existing
`/app/` proxy. Keep the Authorization header on that proxy. Only the owner
session manages connections. Allow the Figma panel's empty OPTIONS preflight
and Authorization header only on the hosted Connect manifest and numbered
Figma file. An opaque origin receives no cookie access. Every GET on these
routes still requires a product token. A product token authorizes downloads for a
single project. The server stores only token digests. Snapshots contain
the connection list at backup time. After restoring an older database,
check the list and revoke any credentials that were revoked after that backup.

## Shared Caddy route and DNS

Run the check below after both containers are healthy. It uses a temporary
internal certificate in a separate proxy on the same network. Install the
shared route once, validate and reload Caddy at cutover.

```sh
bash "releases/$release/check-routes.sh"
install -m 644 "releases/$release/site.caddy" /srv/caddy/sites/stylos.caddy
docker exec caddy-caddy-1 caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile &&
  docker exec caddy-caddy-1 caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
```

Point the `stylos` A and AAAA records in `arturtrifonov.com` to the Hetzner
IPv4 and IPv6 addresses. Remove conflicting Netlify destinations for that name.
Leave the Netlify site available until caches expire. Keep DNS hosting and
other records unchanged. After DNS propagation and certificate issuance, check
the original public URLs, the redirect from `/app/` to Pocket ID, a 401 for anonymous `/app/api/projects`
and a successful owner login. Create a test project, save an edit, reopen it
and check the same value after a second deployment. The container's `/health`
is internal. The initial publication stays private.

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
