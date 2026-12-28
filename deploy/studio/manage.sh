#!/bin/bash
# Run from the private Studio directory. Packages live in releases/<name>.
set -euo pipefail
umask 077
export STUDIO_UID="$(id -u)" STUDIO_GID="$(id -g)"
mkdir -p data backups
exec 9>.deploy.lock
flock -n 9 || { echo "Studio maintenance is already running" >&2; exit 1; }
valid() { [[ $1 =~ ^[a-z0-9][a-z0-9_-]{0,46}$ && -f releases/$1/compose.yaml ]]; }
compose() {
  local name=$1
  shift
  RELEASE=$name docker compose --env-file /dev/null -p stylos-studio -f "releases/$name/compose.yaml" "$@"
}
offline() {
  local name=$1 directory=$2
  shift 2
  docker run --rm --network none --user "$STUDIO_UID:$STUDIO_GID" \
    -v "$PWD/$directory:/data" -v "$PWD/backups:/backups" "stylos-studio:$name" "$@"
}
old=""
if [[ -f current ]]; then old=$(cat current); valid "$old"; fi
snapshot() {
  local key="$old-$(date -u +%Y%m%dT%H%M%SZ)-$$"
  offline "$old" data backup "$key"
  printf '%s\n' "$key" > latest-backup
}
case "${1:-}" in
  backup) [[ -n $old ]]; snapshot ;;
  check)
    [[ -n $old ]]
    offline "$old" data check ;;
  verify-backup)
    [[ -n $old && ${2:-} =~ ^[a-zA-Z0-9_-]+$ && -d backups/$2 ]]
    restored=$(mktemp -d restore-XXXXXXXX)
    cp -a "backups/$2/." "$restored/"
    offline "$old" "$restored" check
    echo "Verified isolated restore in $restored" ;;
  deploy|rollback)
    new=${2:?supply release name}
    valid "$new"
    if [[ $1 == deploy ]]; then
      if docker image inspect "stylos-studio:$new" >/dev/null 2>&1; then
        echo "Release already built. Choose a new name or use rollback." >&2; exit 1
      fi
      compose "$new" build
    fi
    if [[ -n $old ]]; then
      snapshot
      offline "$new" "backups/$(cat latest-backup)" check
    fi
    if [[ -z $old ]]; then offline "$new" data init; fi
    offline "$new" data check
    if ! compose "$new" up -d --wait --wait-timeout 75 --no-build; then
      if [[ -n $old ]]; then compose "$old" up -d --wait --no-build; fi
      exit 1
    fi
    printf '%s\n' "$new" > current.tmp
    mv current.tmp current ;;
  *) echo "Use deploy NAME, rollback NAME, check, backup, or verify-backup NAME" >&2; exit 2 ;;
esac
