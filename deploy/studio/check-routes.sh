#!/bin/bash
# Test the exact site block on the shared Docker network without changing DNS,
# exposing a port or asking a public certificate authority for a certificate.
set -euo pipefail
tmp=$(mktemp -d)
name="stylos-check-$$"
host=stylos.arturtrifonov.com
trap 'docker stop "$name" >/dev/null 2>&1 || true; rm -f "$tmp"/{Caddyfile,root.crt,headers,body}; rmdir "$tmp"' EXIT
sed '1a\    tls internal' "$(dirname "$0")/site.caddy" > "$tmp/Caddyfile"
docker run -d --rm --name "$name" --network web --tmpfs /data --tmpfs /config \
  -v "$tmp/Caddyfile:/etc/caddy/Caddyfile:ro" caddy:2 >/dev/null
ip=$(docker inspect "$name" --format '{{.NetworkSettings.Networks.web.IPAddress}}')
for _ in {1..20}; do
  if docker exec "$name" cat /data/caddy/pki/authorities/local/root.crt > "$tmp/root.crt" 2>/dev/null; then break; fi
  sleep 0.3
done
get() {
  local status
  status=$(curl --silent --show-error --max-time 10 --retry 2 --retry-all-errors \
    --resolve "$host:443:$ip" --cacert "$tmp/root.crt" -D "$tmp/headers" \
    -o "$tmp/body" -w '%{http_code}' "https://$host$1")
  echo "$1 $status"
  [[ $status == "$2" ]]
}
get / 200
grep -q 'href="/app/"' "$tmp/body"
for path in /guidelines /guidelines.html /components/ /components/button /components/button.html /registry /registry.html /storybook/ /storybook/iframe.html /colors/stylos.json; do
  get "$path" 200
done
get /api/projects 404
get /app 308
grep -qi '^location: /app/[[:space:]]*$' "$tmp/headers"
get /app/ 303
grep -qi '^location: /app/auth/login' "$tmp/headers"
get /app/auth/login 303
grep -qi '^location: https://id.arturtrifonov.com/.*redirect_uri=https%3A%2F%2Fstylos.arturtrifonov.com%2Fapp%2Fauth%2Fcallback' "$tmp/headers"
get /app/auth/callback 400
get /app/preview.html 401
get /app/api/projects 401
get /app/api/projects/stylos/connections 401
get /app/api/connect/stylos/manifest.json 401
get /app/api/system 401
get /app/assets/private.js 401
get /app/signed-out 200
