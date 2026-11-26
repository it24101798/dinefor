#!/usr/bin/env bash
set -Eeuo pipefail

# The preserved project holds the uploaded media used by the active release.
# Keep that directory when retaining or cleaning up previous releases.
script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)"
release_dir="${1:-$(dirname -- "$script_dir")}"
release_dir="$(realpath -- "$release_dir")"
app_dir="${DINEFOR_APP_DIR:-/var/www/dinefor}"
app_dir="$(realpath -- "$app_dir")"
process_name=dinefor-api
previous_dir="${app_dir}-preserved-$(date -u +%Y%m%d-%H%M%S)-$$"
health_url="http://127.0.0.1:5000/api/health/readiness"
ready_attempts="${DINEFOR_READY_ATTEMPTS:-30}"
ready_delay="${DINEFOR_READY_DELAY:-2}"

exec 9>"${app_dir}.activation.lock"
if ! flock -n 9; then
  printf 'Another DineFor activation is running.\n' >&2
  exit 1
fi

if [[ "$release_dir" == "$app_dir" ]]; then
  printf 'The selected release is already in the active project folder.\n' >&2
  exit 1
fi

for required_file in "$app_dir/server/server.js" "$app_dir/server/.env" \
  "$release_dir/server/server.js" "$release_dir/client/dist/index.html"; do
  if [[ ! -f "$required_file" ]]; then
    printf 'Required file is missing %s\n' "$required_file" >&2
    exit 1
  fi
done
test ! -e "$previous_dir"
cp -p "$app_dir/server/.env" "$release_dir/server/.env"
chmod 600 "$release_dir/server/.env"

for directory in uploads private_uploads; do
  source_media="$app_dir/server/$directory"
  staged_media="$release_dir/server/$directory"
  mkdir -p "$source_media"
  if [[ -d "$staged_media" && ! -L "$staged_media" ]]; then
    find "$staged_media" -depth -type d -empty -delete
  fi
  if [[ -e "$staged_media" && ! -L "$staged_media" ]]; then
    printf 'The staged media path already contains data %s\n' "$staged_media" >&2
    exit 1
  fi
  ln -sfnT "$previous_dir/server/$directory" "$staged_media"
done
printf '\n/server/uploads\n/server/private_uploads\n' >> "$release_dir/.git/info/exclude"

old_moved=0
new_moved=0
api_touched=0

rollback() {
  failure_status=$?
  trap - ERR
  set +e
  printf '\nActivation failed. Restoring the previous project.\n' >&2
  if [[ "$new_moved" == 1 ]]; then
    mv -T -- "$app_dir" "$release_dir"
  fi
  if [[ "$old_moved" == 1 ]]; then
    mv -T -- "$previous_dir" "$app_dir"
  fi
  if [[ "$api_touched" == 1 ]]; then
    NODE_ENV=production pm2 restart "$process_name" --update-env
    pm2 save
  fi
  printf 'Recovery commands finished. Review the output before retrying.\n' >&2
  exit "$failure_status"
}
trap rollback ERR

# Keep the shell outside directories that are about to move.
cd -- "$(dirname -- "$app_dir")"
api_touched=1
pm2 stop "$process_name"
mv -T -- "$app_dir" "$previous_dir"
old_moved=1
mv -T -- "$release_dir" "$app_dir"
new_moved=1
NODE_ENV=production pm2 restart "$process_name" --update-env

ready=0
readiness_response=''
for ((attempt = 1; attempt <= ready_attempts; attempt++)); do
  if readiness_response="$(curl --fail --silent --max-time 3 "$health_url")" \
    && grep -Eq '"status"[[:space:]]*:[[:space:]]*"ready"' <<< "$readiness_response"; then
    ready=1
    break
  fi
  sleep "$ready_delay"
done
if [[ "$ready" != 1 ]]; then
  printf 'The new API did not become ready.\n' >&2
  false
fi

pm2 save
trap - ERR
printf '\nDineFor release activated\nActive project %s\nPreserved project and uploads %s\n' \
  "$app_dir" "$previous_dir"
printf '%s\n' "$readiness_response"
