#!/bin/sh
set -eu

json_escape() {
  printf '%s' "$1" | tr '\r\n\t' '   ' | tr -d '\000-\037' | sed 's/\\/\\\\/g; s/"/\\"/g'
}

API_BASE_URL="${API_BASE_URL:-}"
HOLD_STAGE="${HOLD_STAGE:-credit}"
HOLD_AVAILABLE_STAGES="${HOLD_AVAILABLE_STAGES:-$HOLD_STAGE}"
APP_THEME="${APP_THEME:-themeA}"
MOCK_MODE="${MOCK_MODE:-false}"
DEFAULT_ACTOR="${DEFAULT_ACTOR:-}"
APP_ENVIRONMENT="${APP_ENVIRONMENT:-local}"
BACKEND_UPSTREAM="${BACKEND_UPSTREAM:-}"
PORT="${PORT:-8080}"

case "$PORT" in
  ''|*[!0-9]*) printf 'ERROR: invalid PORT "%s"\n' "$PORT" >&2; exit 1 ;;
esac
if [ "$PORT" -lt 1 ] || [ "$PORT" -gt 65535 ]; then
  printf 'ERROR: PORT out of range "%s"\n' "$PORT" >&2
  exit 1
fi

if [ -n "$BACKEND_UPSTREAM" ]; then
  case "$BACKEND_UPSTREAM" in
    http://*|https://*) ;;
    *) printf 'ERROR: invalid BACKEND_UPSTREAM scheme "%s"\n' "$BACKEND_UPSTREAM" >&2; exit 1 ;;
  esac
  if printf '%s' "$BACKEND_UPSTREAM" | grep -qE '[[:space:];{}'"'"'"]'; then
    printf 'ERROR: invalid characters in BACKEND_UPSTREAM\n' >&2
    exit 1
  fi
fi

if [ "$MOCK_MODE" = "true" ]; then
  MOCK_JSON="true"
else
  MOCK_JSON="false"
fi

case "$APP_THEME" in
  themeA|themeB)
    ;;
  *)
    printf 'WARN: unsupported APP_THEME "%s"; falling back to themeA\n' "$APP_THEME" >&2
    APP_THEME="themeA"
    ;;
esac

if [ "$APP_ENVIRONMENT" = "production" ]; then
  if [ "$MOCK_JSON" = "true" ]; then
    printf 'ERROR: MOCK_MODE=true is forbidden when APP_ENVIRONMENT=production\n' >&2
    exit 1
  fi
  if [ -n "$DEFAULT_ACTOR" ]; then
    printf 'ERROR: DEFAULT_ACTOR must be empty when APP_ENVIRONMENT=production\n' >&2
    exit 1
  fi
fi

# Build JSON array from comma-separated HOLD_AVAILABLE_STAGES with globbing disabled.
STAGES_JSON=""
OLD_IFS="$IFS"
set -f
# nosemgrep: bash.lang.security.ifs-tampering.ifs-tampering -- IFS is set only for the comma split below and restored after the loop
IFS=","
for raw_stage in $HOLD_AVAILABLE_STAGES; do
  trimmed="$(printf '%s' "$raw_stage" | tr -d '[:space:]')"
  if [ -n "$trimmed" ]; then
    case "$trimmed" in
      *[!a-zA-Z0-9_-]*) printf 'ERROR: invalid stage name "%s"\n' "$trimmed" >&2; exit 1 ;;
    esac
    escaped="$(json_escape "$trimmed")"
    if [ -n "$STAGES_JSON" ]; then
      STAGES_JSON="${STAGES_JSON}, \"${escaped}\""
    else
      STAGES_JSON="\"${escaped}\""
    fi
  fi
done
# nosemgrep: bash.lang.security.ifs-tampering.ifs-tampering -- IFS is restored from OLD_IFS straight after the loop
IFS="$OLD_IFS"
set +f

if [ -z "$STAGES_JSON" ]; then
  STAGES_JSON="\"$(json_escape "$HOLD_STAGE")\""
fi

cat > /tmp/config.json <<EOF
{
  "apiBaseUrl": "$(json_escape "$API_BASE_URL")",
  "stage": "$(json_escape "$HOLD_STAGE")",
  "availableStages": [${STAGES_JSON}],
  "theme": "$(json_escape "$APP_THEME")",
  "mockMode": ${MOCK_JSON},
  "actor": "$(json_escape "$DEFAULT_ACTOR")",
  "environment": "$(json_escape "$APP_ENVIRONMENT")"
}
EOF

CSP="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
SEC_HEADERS="    add_header X-Content-Type-Options \"nosniff\" always;
    add_header X-Frame-Options \"DENY\" always;
    add_header Referrer-Policy \"no-referrer\" always;
    add_header Permissions-Policy \"camera=(), microphone=(), geolocation=()\" always;
    add_header Strict-Transport-Security \"max-age=31536000; includeSubDomains\" always;
    add_header Content-Security-Policy \"${CSP}\" always;"

API_PROXY_BLOCK=""
if [ -n "$BACKEND_UPSTREAM" ]; then
  STRIP_HEADERS=""
  if [ "$APP_ENVIRONMENT" != "local" ]; then
    STRIP_HEADERS="      proxy_set_header X-Forwarded-User \"\";
      proxy_set_header X-Forwarded-Groups \"\";
      proxy_set_header X-Gateway-Secret \"\";"
  fi
  API_PROXY_BLOCK="    location /api/ {
      proxy_pass ${BACKEND_UPSTREAM};
      proxy_http_version 1.1;
      proxy_set_header Host \$host;
      proxy_set_header X-Real-IP \$remote_addr;
      proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
      proxy_set_header X-Forwarded-Proto \$scheme;
${STRIP_HEADERS}
      add_header Cache-Control \"no-store\" always;
      add_header X-Content-Type-Options \"nosniff\" always;
      add_header X-Frame-Options \"DENY\" always;
      add_header Referrer-Policy \"no-referrer\" always;
      add_header Content-Security-Policy \"${CSP}\" always;
    }"
fi

cat > /tmp/nginx.conf <<EOF
worker_processes auto;
pid /tmp/nginx.pid;
error_log /dev/stderr notice;

events {
  worker_connections 1024;
}

http {
  include /etc/nginx/mime.types;
  default_type application/octet-stream;

  access_log /dev/stdout;
  sendfile on;
  tcp_nopush on;
  keepalive_timeout 65;
  server_tokens off;

  client_body_temp_path /tmp/client_temp;
  proxy_temp_path /tmp/proxy_temp;
  fastcgi_temp_path /tmp/fastcgi_temp;
  uwsgi_temp_path /tmp/uwsgi_temp;
  scgi_temp_path /tmp/scgi_temp;

  gzip on;
  gzip_types text/plain text/css application/json application/javascript text/xml application/xml text/javascript;

  server {
    listen ${PORT};
    listen [::]:${PORT};
    server_name _;

    root /usr/share/nginx/html;
    index index.html;

${SEC_HEADERS}

    location = /healthz {
      access_log off;
      default_type application/json;
      return 200 '{"status":"ok"}\n';
    }

    location = /config.json {
      default_type application/json;
      add_header Cache-Control "no-store" always;
${SEC_HEADERS}
      alias /tmp/config.json;
    }

${API_PROXY_BLOCK}

    location /assets/ {
      add_header Cache-Control "public, max-age=31536000, immutable" always;
${SEC_HEADERS}
      try_files \$uri =404;
    }

    location / {
      add_header Cache-Control "no-cache" always;
${SEC_HEADERS}
      try_files \$uri \$uri/ /index.html;
    }
  }
}
EOF

exec nginx -c /tmp/nginx.conf -g "daemon off;"
