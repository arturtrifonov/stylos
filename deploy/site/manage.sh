#!/bin/bash
# Run from ~/stylos-public. Studio and its persistent data live outside this tree.
set -euo pipefail
umask 077
exec 9>.deploy.lock
flock -n 9
compose() {
  local name=$1
  shift
  [[ $name =~ ^[a-z0-9][a-z0-9_-]{0,46}$ ]] || return 1
  RELEASE=$name docker compose -p stylos-public -f "releases/$name/compose.yaml" "$@"
}
name=${2:?supply release name}
[[ $name =~ ^[a-z0-9][a-z0-9_-]{0,46}$ ]]
case "${1:-}" in
  deploy)
    if docker image inspect "stylos-public:$name" >/dev/null 2>&1; then
      echo "Release already built. Choose a new name or use rollback." >&2; exit 1
    fi
    for file in index.html components/index.html registry.html guidelines.html storybook/index.html colors/stylos.json; do
      test -s "releases/$name/public/$file"
    done
    test ! -e "releases/$name/public/app"
    compose "$name" build ;;
  rollback) ;;
  *) echo "Use deploy NAME or rollback NAME" >&2; exit 2 ;;
esac
if ! compose "$name" up -d --wait --wait-timeout 60 --no-build; then
  if [[ -f current ]]; then compose "$(cat current)" up -d --wait --no-build; fi
  exit 1
fi
printf '%s\n' "$name" > current.tmp
mv current.tmp current
