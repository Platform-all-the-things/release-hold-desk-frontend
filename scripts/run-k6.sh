#!/usr/bin/env bash
# Run k6 load tests (positive SLO run + negative threshold-breach verification)
# against the hardened read-only hold-desk-frontend container.
set -euo pipefail

IMAGE="${1:-candidate:k6}"
ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
K6_IMAGE="docker.io/grafana/k6:0.57.0@sha256:70af91f86cd8e142e0544a4edaf79835a80033f71974b92edd5ac36fd4442a7b"
NET="hold-desk-k6-net"
APP="hold-desk-k6"

cleanup() {
  docker rm -f "$APP" >/dev/null 2>&1 || true
  docker network rm "$NET" >/dev/null 2>&1 || true
}
trap cleanup EXIT
cleanup

docker network create "$NET" >/dev/null

echo "==> Starting hardened hold-desk-frontend container for k6 load run"
docker run -d --name "$APP" --network "$NET" \
  --read-only --tmpfs /tmp:size=64m \
  --cap-drop ALL --security-opt no-new-privileges:true \
  -e APP_THEME=themeA \
  -e HOLD_STAGE=credit \
  -e APP_ENVIRONMENT=staging \
  -e MOCK_MODE=false \
  "$IMAGE" >/dev/null

for _ in $(seq 1 25); do
  if docker run --rm --network "$NET" "$K6_IMAGE" run --quiet --vus 1 --iterations 1 -e "TARGET_URL=http://${APP}:8080" - <<'JS' >/dev/null 2>&1
import http from "k6/http";
import { check } from "k6";
export default function () {
  const r = http.get(`${__ENV.TARGET_URL}/healthz`);
  if (!check(r, { ok: (x) => x.status === 200 })) throw new Error("not ready");
}
JS
  then
    break
  fi
  sleep 0.5
done

echo "==> Positive test: k6 concurrent load against /, /config.json, /healthz"
docker run --rm --network "$NET" \
  -v "${ROOT_DIR}/load:/scripts:ro" \
  -e "TARGET_URL=http://${APP}:8080" \
  "$K6_IMAGE" run /scripts/hold-desk-frontend.js

echo "==> Negative test: k6 must fail with exit code 99 on SLO threshold breach"
set +e
docker run --rm --network "$NET" \
  -v "${ROOT_DIR}/load:/scripts:ro" \
  -e "TARGET_URL=http://${APP}:8080" \
  "$K6_IMAGE" run /scripts/threshold-breach.js
rc=$?
set -e
if [ "$rc" -ne 99 ]; then
  echo "FAIL: expected k6 exit code 99 on threshold breach, got $rc"
  exit 1
fi
echo "ok   k6 threshold-breach negative control exited with code 99 as expected"
echo "k6-load-suite: ok"
