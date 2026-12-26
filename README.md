# release-hold-desk-frontend

Hold Desk web UI for reviewing blocked order-to-cash holds, inspecting governed agent recommendations and evidence, and recording named human approval or rejection decisions.

Part of the Hold Desk stack: `frontend -> backend -> agent -> [skill, LiteLLM, MCP] -> mock ERP`. Owned by `platform-foundation` (profile `release`).

## Governance model

- The agent recommends (`release`, `keep_hold`, or `escalate`) and **never releases a hold alone**.
- There is **no auto-approve**. Every release or rejection requires an explicit human click, confirmation modal, and named approver identity (`x-forwarded-user`).
- Rejecting a recommendation requires a reason note. Approving against a `keep_hold` or `escalate` recommendation also requires an override justification note.
- Stage selection is driven by runtime config (`credit` first; additional stages can be enabled through configuration without code changes).

## Backend contract

Connects to [`Platform-all-the-things/release-hold-desk-backend`](https://github.com/Platform-all-the-things/release-hold-desk-backend):

| Method & Path | Purpose |
| --- | --- |
| `GET /api/holds?stage=<stage>` | List open holds for the configured stage with any recorded recommendations |
| `POST /api/holds/:id/recommend` | Ask the backend to request a recommendation from the agent (`POST /v1/recommend`) |
| `POST /api/holds/:id/decision` | Record `approve` or `reject` with `x-forwarded-user` approver header and optional/required `comment` |
| `GET /api/audit` | Retrieve recorded recommendation and decision audit events |

## Develop locally

Requires Node.js 22.

```bash
npm ci
npm test            # run Vitest unit and component tests
npm run typecheck   # run TypeScript strict type checking
npm run build       # produce static bundle in dist/
```

### Mock API mode (no backend required)

Run the UI standalone against the built-in mock backend (seeded with fictional data matching `release-erp-mock`):

```bash
npm run dev:mock
```

You can also toggle mock mode at runtime via `?mock=1` / `?mock=0` in the URL or the **Use Mock API** button in the top bar.

### Running against a local backend

Start `release-hold-desk-backend` on `http://127.0.0.1:8080` (or set `BACKEND_URL`), then run:

```bash
BACKEND_URL=http://127.0.0.1:8080 npm run dev
```

The Vite dev server proxies `/api/*` and `/healthz` to `BACKEND_URL` so `x-forwarded-user` works on the same origin during local development.

## Runtime configuration

Configuration is loaded at runtime from `/config.json` (never baked into the bundle at build time).

```json
{
  "apiBaseUrl": "",
  "stage": "credit",
  "availableStages": ["credit"],
  "theme": "themeA",
  "mockMode": false,
  "actor": "",
  "environment": "local"
}
```

UI primitives and multi-tenant themes (`themeA`, `themeB`) come from [`Platform-all-the-things/foundation-ui`](https://github.com/Platform-all-the-things/foundation-ui) (vendored compiled build in `vendor/foundation-ui`, see `vendor/foundation-ui/VENDORED.md`). You can also preview themes via `?theme=themeB` or the top-bar selector.

In the container image, `/usr/local/bin/entrypoint.sh` renders `/tmp/config.json` and `/tmp/nginx.conf` at startup (keeping the root filesystem read-only) from environment variables:

| Environment variable | Default | Description |
| --- | --- | --- |
| `API_BASE_URL` | `""` | Base URL for backend API requests (leave empty when using same-origin `/api` proxy or ingress) |
| `BACKEND_UPSTREAM` | `""` | Optional upstream URL (e.g. `http://hold-desk-backend`) for nginx `/api/` reverse proxying |
| `HOLD_STAGE` | `"credit"` | Default active hold stage |
| `HOLD_AVAILABLE_STAGES` | `$HOLD_STAGE` | Comma-separated list of stages enabled in the stage selector |
| `APP_THEME` | `"themeA"` | Runtime UI theme (`themeA` or `themeB`) from `foundation-ui` |
| `MOCK_MODE` | `"false"` | Set `"true"` to boot in standalone mock-API mode |
| `DEFAULT_ACTOR` | `""` | Optional local default approver username (in staging/production the gateway sets `x-forwarded-user`) |
| `APP_ENVIRONMENT` | `"local"` | Environment label displayed in the top bar |
| `PORT` | `"8080"` | Listening port for unprivileged nginx |

Health endpoint: `GET /healthz` returns `200 {"status":"ok"}`.

## Container build

```bash
docker build -t hold-desk-frontend:local .
docker run --rm --read-only --tmpfs /tmp:size=64m \
  --cap-drop ALL --security-opt no-new-privileges:true \
  -p 8080:8080 -e MOCK_MODE=true -e DEFAULT_ACTOR=kb \
  hold-desk-frontend:local
```

## Deploy (Helm)

`charts/hold-desk-frontend` builds on the shared `platform-service` library chart (pulled from `oci://ghcr.io/platform-all-the-things/charts`, a private package: CI logs in with the workflow token, so this repo needs Read on the package; locally run `helm registry login ghcr.io` first).

```bash
helm dependency build charts/hold-desk-frontend
helm install hold-desk-frontend charts/hold-desk-frontend -n release-hold-desk \
  -f <foundation-cluster>/adapters/local/values.yaml \
  -f charts/hold-desk-frontend/values-local.yaml \
  --set image.digest=sha256:<digest>
```

Tiers: `values-local.yaml`, `values-staging.yaml`, `values-production.yaml`.

## Releasing

Images are built for `linux/amd64` and `linux/arm64` via GitHub Actions `buildx` and are **not pushed to GHCR from CI**. The chart ships with a placeholder digest (`sha256:0000...`); a release stamps the real image digest before chart publishing.

## Checks

CI runs unit/component tests and production build, native `amd64` and `arm64` buildx image builds with a read-only smoke test, the `governance-org` Helm render matrix (`helm lint`, `kubeconform`, policy, and `scripts/guard-checks.sh`), `actionlint`, and the org forbidden-terms, secret, and licence scans.
