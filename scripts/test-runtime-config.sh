#!/usr/bin/env bash
# Verify runtime /config.json theming (zero-rebuild rebrand), SOP documentation,
# and fail-closed production break-glass guardrails against the built container.
set -euo pipefail

IMAGE="${1:-candidate:branding}"
ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
SOP_FILE="$ROOT_DIR/docs/branding-and-break-glass.md"

cleanup() {
  docker rm -f hd-cfg-a hd-cfg-b hd-cfg-bad-theme hd-cfg-prod-mock hd-cfg-prod-actor >/dev/null 2>&1 || true
}
trap cleanup EXIT
cleanup

echo "==> Checking branding and break-glass SOP document"
test -f "$SOP_FILE"
for heading in "## Runtime Branding" "## Non-Negotiable Invariants" "## Break-Glass Procedure" "### 3. Rollback"; do
  grep -Fq "$heading" "$SOP_FILE" || { echo "FAIL: missing required heading: $heading"; exit 1; }
done
echo "ok   SOP document contains required sections"

wait_ready() {
  local port="$1"
  for _ in $(seq 1 25); do
    if curl -fsS "http://127.0.0.1:${port}/healthz" >/dev/null 2>&1; then
      return 0
    fi
    sleep 0.5
  done
  return 1
}

echo "==> Test 1 (positive): runtime /config.json serves themeA and multi-stage config"
docker run -d --name hd-cfg-a \
  --read-only --tmpfs /tmp:size=64m \
  --cap-drop ALL --security-opt no-new-privileges:true \
  -p 18081:8080 \
  -e APP_THEME=themeA \
  -e HOLD_STAGE=credit \
  -e HOLD_AVAILABLE_STAGES=credit,pricing \
  -e APP_ENVIRONMENT=staging \
  -e MOCK_MODE=false \
  "$IMAGE" >/dev/null

wait_ready 18081 || { docker logs hd-cfg-a; exit 1; }
HEADERS_A="$(curl -fsSI http://127.0.0.1:18081/config.json)"
printf '%s\n' "$HEADERS_A" | grep -qi 'cache-control:.*no-store' || { echo "FAIL: /config.json missing Cache-Control: no-store"; exit 1; }
BODY_A="$(curl -fsS http://127.0.0.1:18081/config.json)"
python3 - "$BODY_A" <<'PY'
import json, sys
cfg = json.loads(sys.argv[1])
assert cfg["theme"] == "themeA", cfg
assert cfg["stage"] == "credit", cfg
assert cfg["availableStages"] == ["credit", "pricing"], cfg
assert cfg["environment"] == "staging", cfg
assert cfg["mockMode"] is False, cfg
assert cfg["actor"] == "", cfg
PY
echo "ok   themeA + multi-stage runtime config verified"

echo "==> Test 2 (positive): same image switches to themeB with zero rebuild"
docker run -d --name hd-cfg-b \
  --read-only --tmpfs /tmp:size=64m \
  --cap-drop ALL --security-opt no-new-privileges:true \
  -p 18082:8080 \
  -e APP_THEME=themeB \
  -e HOLD_STAGE=pricing \
  -e APP_ENVIRONMENT=staging \
  "$IMAGE" >/dev/null

wait_ready 18082 || { docker logs hd-cfg-b; exit 1; }
BODY_B="$(curl -fsS http://127.0.0.1:18082/config.json)"
python3 - "$BODY_B" <<'PY'
import json, sys
cfg = json.loads(sys.argv[1])
assert cfg["theme"] == "themeB", cfg
assert cfg["stage"] == "pricing", cfg
assert cfg["availableStages"] == ["pricing"], cfg
PY
echo "ok   zero-rebuild themeB switch verified"

echo "==> Test 3 (negative): unsupported APP_THEME falls back safely to themeA"
docker run -d --name hd-cfg-bad-theme \
  --read-only --tmpfs /tmp:size=64m \
  --cap-drop ALL --security-opt no-new-privileges:true \
  -p 18083:8080 \
  -e APP_THEME=unknown-theme-xyz \
  -e APP_ENVIRONMENT=staging \
  "$IMAGE" >/dev/null

wait_ready 18083 || { docker logs hd-cfg-bad-theme; exit 1; }
BODY_BAD="$(curl -fsS http://127.0.0.1:18083/config.json)"
python3 - "$BODY_BAD" <<'PY'
import json, sys
cfg = json.loads(sys.argv[1])
assert cfg["theme"] == "themeA", f"expected fallback to themeA, got {cfg}"
PY
docker logs hd-cfg-bad-theme 2>&1 | grep -q 'falling back to themeA' || { echo "FAIL: missing fallback warning in logs"; exit 1; }
echo "ok   invalid theme safely fell back to themeA"

echo "==> Test 4 (negative): production refuses MOCK_MODE=true"
if docker run --name hd-cfg-prod-mock \
  --read-only --tmpfs /tmp:size=64m \
  --cap-drop ALL --security-opt no-new-privileges:true \
  -e APP_ENVIRONMENT=production \
  -e MOCK_MODE=true \
  "$IMAGE" >/tmp/prod-mock.log 2>&1; then
  echo "FAIL: container unexpectedly started with MOCK_MODE=true in production"
  exit 1
fi
grep -q 'MOCK_MODE=true is forbidden when APP_ENVIRONMENT=production' /tmp/prod-mock.log || {
  cat /tmp/prod-mock.log
  echo "FAIL: missing expected refusal reason for production MOCK_MODE"
  exit 1
}
echo "ok   production refused MOCK_MODE=true"

echo "==> Test 5 (negative): production refuses non-empty DEFAULT_ACTOR"
if docker run --name hd-cfg-prod-actor \
  --read-only --tmpfs /tmp:size=64m \
  --cap-drop ALL --security-opt no-new-privileges:true \
  -e APP_ENVIRONMENT=production \
  -e DEFAULT_ACTOR=breakglass-user \
  "$IMAGE" >/tmp/prod-actor.log 2>&1; then
  echo "FAIL: container unexpectedly started with DEFAULT_ACTOR set in production"
  exit 1
fi
grep -q 'DEFAULT_ACTOR must be empty when APP_ENVIRONMENT=production' /tmp/prod-actor.log || {
  cat /tmp/prod-actor.log
  echo "FAIL: missing expected refusal reason for production DEFAULT_ACTOR"
  exit 1
}
echo "ok   production refused non-empty DEFAULT_ACTOR"

echo "branding-and-break-glass verification: all tests passed"
