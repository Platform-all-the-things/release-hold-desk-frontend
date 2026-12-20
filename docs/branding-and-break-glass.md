# Runtime Branding and Break-Glass SOP

This document defines how Hold Desk frontend branding (`themeA` / `themeB`) is switched at runtime without rebuilding container images, and the break-glass operating procedure for frontend incidents.

## Runtime Branding

hold-desk-frontend loads all deployment configuration from `/config.json` at page startup (`Cache-Control: no-store`). Theme tokens and components come from `foundation-ui` (vendored under `vendor/foundation-ui`).

### Supported neutral themes

- `themeA` (default): neutral cool slate/emerald palette.
- `themeB`: neutral warm charcoal/amber palette.

All theme identifiers are neutral and never embed customer, company, or brand names.

### Switching themes with zero image rebuild

Set `APP_THEME` via Helm values or container environment variables and perform a rolling restart:

```bash
helm upgrade hold-desk-frontend charts/hold-desk-frontend -n release-hold-desk \
  -f <foundation-cluster>/adapters/staging/values.yaml \
  -f charts/hold-desk-frontend/values-staging.yaml \
  --set-json 'env=[{"name":"APP_THEME","value":"themeB"},{"name":"APP_ENVIRONMENT","value":"staging"},{"name":"HOLD_STAGE","value":"credit"}]'
```

Verify the live runtime config endpoint without rebuilding the container image:

```bash
curl -fsS https://<ingress-host>/config.json
```

Expected response includes `"theme": "themeB"`.

### Invalid theme fallback

If an unsupported `APP_THEME` value is supplied, `/usr/local/bin/entrypoint.sh` logs a warning to `stderr` and falls back to `themeA`. The browser client (`src/config.ts`) also normalizes any unknown theme value to `themeA` so invalid config never renders an unstyled or broken approval UI.

## Non-Negotiable Invariants

Even during an emergency break-glass event, the following invariants **must never be weakened**:

1. **No auto-approve**: The frontend never automatically approves or releases holds.
2. **Named human identity required**: Every release or rejection requires an authenticated `x-forwarded-user` identity supplied by the gateway in staging and production.
3. **No production mock mode**: `MOCK_MODE=true` is rejected at container startup when `APP_ENVIRONMENT=production`.
4. **No production default actor**: `DEFAULT_ACTOR` must be empty when `APP_ENVIRONMENT=production`; setting a non-empty `DEFAULT_ACTOR` in production causes container startup to fail closed.
5. **Audit trail preserved**: Every operator action taken during an incident is logged with ticket reference, operator identity, and timestamp.

## Break-Glass Procedure

Use this procedure only when a frontend release, theme change, or stage configuration update prevents human approvers from reviewing holds in staging or production.

### 1. Assess and contain

1. Confirm whether the fault is in `release-hold-desk-frontend` (`/healthz`, `/config.json`, static asset load) or upstream (`release-hold-desk-backend` `/api/holds`).
2. If the backend is unavailable, leave the frontend running in its default fail-closed error state so approvers see a clear error banner and no fabricated data is shown. Do **not** switch production to `MOCK_MODE=true`.

### 2. Revert branding or stage configuration

1. Reset `APP_THEME` to `themeA` and `HOLD_STAGE` to `credit` via Helm values if a new theme or stage configuration caused UI regressions.
2. Confirm `/config.json` reflects the reverted values and `/healthz` returns `200 {"status":"ok"}`.

### 3. Rollback

If configuration revert does not resolve the incident, roll back the Helm release to the last known-good revision:

```bash
helm history hold-desk-frontend -n release-hold-desk
helm rollback hold-desk-frontend <previous-revision> -n release-hold-desk --wait --timeout 2m
```

Verify pod readiness and check `/healthz` and `/config.json`.

### 4. Post-incident verification

1. Confirm all pods run the signed, digest-pinned release image with `readOnlyRootFilesystem: true` and `runAsNonRoot: true`.
2. Record the incident timeline, Helm revisions, and root cause in the operational incident log before closing the break-glass ticket.
