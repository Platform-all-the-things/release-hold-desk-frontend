import http from "k6/http";
import { check } from "k6";

const BASE_URL = __ENV.TARGET_URL || "http://hold-desk-k6:8080";

// Negative control: requests an intentionally missing asset with a strict error-rate threshold
// so CI proves k6 fails (exit code 99) when SLO thresholds are breached.
export const options = {
  vus: 2,
  iterations: 4,
  thresholds: {
    http_req_failed: ["rate<0.01"],
    checks: ["rate==1.0"],
  },
};

export default function () {
  const res = http.get(`${BASE_URL}/assets/missing-slo-probe.js`);
  check(res, {
    "probe expected 200": (r) => r.status === 200,
  });
}
