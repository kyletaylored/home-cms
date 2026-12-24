#!/usr/bin/env bash
# Runs compose.yaml with a local image and a throwaway folder in place of the dataset, and checks that:
#   1. it doesn't validate until every FILL IN value is there
#   2. a dataset with the wrong owner stops the app with a clear message
#   3. a dataset with the right owner gives a healthy app
# and that the image also starts with no volume and no DATABASE_PATH.
#
# Usage: docker/truenas/check.sh <image>   (PORT=8080 to use another host port)
set -euo pipefail

# Git Bash on Windows would rewrite the Linux paths below.
export MSYS_NO_PATHCONV=1 MSYS2_ENV_CONV_EXCL="*"
# A local .env must not fill in the values this script leaves out.
export COMPOSE_DISABLE_ENV_FILE=1

IMAGE="${1:?usage: check.sh <image>}"
PORT="${PORT:-4663}"
cd "$(dirname "$0")"

PROJECT="home-cms-truenas-check"
WORK="/var/tmp/$PROJECT-$$" # on the Docker host, which is a VM under Docker Desktop
OVERRIDE="check-override.$$.yaml"

compose() { docker compose -p "$PROJECT" -f compose.yaml -f "$OVERRIDE" "$@"; }
on_host() { docker run --rm --user 0 --entrypoint sh -v "$WORK:/work" "$IMAGE" -c "$1"; }
fail() {
  echo "FAIL: $1" >&2
  compose logs --tail 50 >&2 || true
  exit 1
}

cleanup() {
  compose down --volumes --timeout 5 > /dev/null 2>&1 || true
  docker rm -f "$PROJECT-no-volume" > /dev/null 2>&1 || true
  docker run --rm --pull never --user 0 --entrypoint rm -v /var/tmp:/host "$IMAGE" -rf "/host/$PROJECT-$$" || true
  rm -f "$OVERRIDE"
}

docker image inspect "$IMAGE" > /dev/null || { echo "FAIL: build $IMAGE first" >&2; exit 1; }

trap cleanup EXIT
cat > "$OVERRIDE" <<YAML
services:
  home-cms:
    image: "$IMAGE"
    ports: !override ["$PORT:3000"]
YAML

echo "== Refuses to validate while a value is missing"
unset HOME_CMS_DATASET JWT_SECRET NEXTAUTH_SECRET ENCRYPTION_KEY NEXTAUTH_URL
names=(HOME_CMS_DATASET JWT_SECRET NEXTAUTH_SECRET ENCRYPTION_KEY NEXTAUTH_URL)
values=("$WORK/dataset" "$(openssl rand -hex 32)" "$(openssl rand -hex 32)" "$(openssl rand -hex 32)" "http://localhost:$PORT")
for missing in "${!names[@]}"; do
  vars=()
  for i in "${!names[@]}"; do
    [ "$i" = "$missing" ] || vars+=("${names[$i]}=${values[$i]}")
  done
  if output="$(env "${vars[@]}" docker compose -f compose.yaml config 2>&1)"; then
    echo "FAIL: validated without ${names[$missing]}" >&2
    exit 1
  fi
  grep -q "${names[$missing]}.*FILL IN" <<< "$output" || { echo "FAIL: $output" >&2; exit 1; }
done

for i in "${!names[@]}"; do export "${names[$i]}=${values[$i]}"; done

echo "== Validates once every value is filled in"
docker compose -f compose.yaml config --quiet

echo "== Refuses a dataset path that doesn't exist"
if output="$(compose up -d --pull never 2>&1)"; then fail "started with a dataset path that doesn't exist"; fi
grep -q "bind source path does not exist" <<< "$output" || fail "unexpected error: $output"

echo "== Stops with a clear message when the dataset has the wrong owner"
on_host "mkdir /work/dataset && chown 0:0 /work/dataset && chmod 755 /work/dataset"
compose up -d --pull never
for _ in $(seq 30); do
  logs="$(compose logs --no-log-prefix 2>&1)"
  grep -q "Help:" <<< "$logs" && break
  sleep 1
done
echo "$logs" | head -20
grep -qF "can't create or write its data folder /app/data (EACCES)" <<< "$logs" || fail "no clear message"
grep -qF "chown -R 568:568" <<< "$logs" || fail "the message doesn't name the user"
restarts="$(docker inspect --format '{{.RestartCount}}' "$(compose ps -aq home-cms)")"
[ "$restarts" -ge 1 ] || { sleep 3; restarts="$(docker inspect --format '{{.RestartCount}}' "$(compose ps -aq home-cms)")"; }
[ "$restarts" -ge 1 ] || fail "the container kept running instead of stopping"
compose down --timeout 5

echo "== Starts healthy when the apps user owns the dataset"
on_host "chown -R 568:568 /work/dataset"
compose up -d --pull never --wait --wait-timeout 120 || fail "not healthy"
on_host "[ \"\$(stat -c %u /work/dataset/home-cms.db)\" = 568 ]" || fail "no database owned by 568 in the dataset"
curl -fsS "http://localhost:$PORT/api/health"
echo
compose logs --no-log-prefix | tail -20
logs="$(compose logs --no-log-prefix 2>&1)" # captured first: grep -q closing a pipe early would hide a match
if grep -qE "EACCES|permission denied" <<< "$logs"; then fail "permission errors in the log"; fi

echo "== Starts with no volume and no DATABASE_PATH"
docker run -d --pull never --name "$PROJECT-no-volume" -e JWT_SECRET -e NEXTAUTH_SECRET -e ENCRYPTION_KEY -e NEXTAUTH_URL "$IMAGE" > /dev/null
for _ in $(seq 45); do
  health="$(docker inspect --format '{{.State.Health.Status}}' "$PROJECT-no-volume")"
  [ "$health" = healthy ] && break
  sleep 1
done
[ "$health" = healthy ] || { docker logs --tail 50 "$PROJECT-no-volume" >&2; fail "not healthy without a volume"; }

echo "== All checks passed"
