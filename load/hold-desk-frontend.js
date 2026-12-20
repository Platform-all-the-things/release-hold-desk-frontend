import http from "k6/http";
import { check, sleep } from "k6";

const BASE_URL = __ENV.TARGET_URL || "http://hold-desk-k6:8080";

export const options = {
  scenarios: {
    steady_desk_load: {
      executor: "ramping-vus",
      startVUs: 2,
      stages: [
        { duration: "4s", target: 10 },
        { duration: "8s", target: 10 },
        { duration: "3s", target: 0 },
      ],
      gracefulRampDown: "2s",
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<250", "p(99)<500"],
    checks: ["rate==1.0"],
  },
};

export default function () {
  const healthRes = http.get(`${BASE_URL}/healthz`, { tags: { endpoint: "healthz" } });
  check(healthRes, {
    "healthz status is 200": (r) => r.status === 200,
    "healthz reports ok": (r) => r.json("status") === "ok",
  });

  const cfgRes = http.get(`${BASE_URL}/config.json`, { tags: { endpoint: "config" } });
  check(cfgRes, {
    "config status is 200": (r) => r.status === 200,
    "config has no-store header": (r) =>
      String(r.headers["Cache-Control"] || "").toLowerCase().includes("no-store"),
    "config returns themeA": (r) => r.json("theme") === "themeA",
    "config returns credit stage": (r) => r.json("stage") === "credit",
  });

  const appRes = http.get(`${BASE_URL}/`, { tags: { endpoint: "index" } });
  check(appRes, {
    "index status is 200": (r) => r.status === 200,
    "index includes Hold Desk root": (r) =>
      r.body.includes("Hold Desk") && r.body.includes('id="root"'),
    "index sets X-Frame-Options DENY": (r) => r.headers["X-Frame-Options"] === "DENY",
  });

  sleep(0.1);
}
