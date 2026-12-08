#!/bin/sh
set -eu
compose() { docker compose --env-file .env -f prod.compose.yml "$@"; }
docker network inspect atelie-shared >/dev/null 2>&1 || docker network create atelie-shared >/dev/null
set_env_value() {
  key=$1 value=$2
  tmp=$(mktemp .env.XXXXXX)
  awk -v key="$key" -v value="$value" 'BEGIN{found=0} index($0,key "=")==1{print key "=" value;found=1;next}{print} END{if(!found)print key "=" value}' .env > "$tmp"
  chmod 600 "$tmp"; mv "$tmp" .env
}
previous=$(compose ps -q front | xargs -r docker inspect --format '{{.Config.Image}}' 2>/dev/null || true)
compose config -q
compose pull front
compose up -d --no-deps front
attempt=0
while :; do
  id=$(compose ps -q front)
  status=missing
  [ -z "$id" ] || status=$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$id")
  [ "$status" = healthy ] && break
  attempt=$((attempt + 1))
  if [ "$attempt" -ge 36 ]; then
    echo 'Frontend healthcheck failed; attempting image rollback.' >&2
    if [ -n "$previous" ]; then
      set_env_value FRONT_IMAGE "$previous"
      compose up -d --no-deps --pull never front || true
    fi
    exit 1
  fi
  sleep 5
done
compose ps front
