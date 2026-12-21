#!/bin/sh
set -eu

json_escape() {
  printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g'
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

# Build JSON array from comma-separated HOLD_AVAILABLE_STAGES.
STAGES_JSON=""
OLD_IFS="$IFS"
# nosemgrep: bash.lang.security.ifs-tampering.ifs-tampering -- IFS is set only for the comma split below and restored after the loop
IFS=","
for raw_stage in $HOLD_AVAILABLE_STAGES; do
  trimmed="$(printf '%s' "$raw_stage" | tr -d '[:space:]')"
  if [ -n "$trimmed" ]; then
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

API_PROXY_BLOCK=""
if [ -n "$BACKEND_UPSTREAM" ]; then
  API_PROXY_BLOCK="    location /api/ {
      proxy_pass ${BACKEND_UPSTREAM};
      proxy_http_version 1.1;
      proxy_set_header Host \$host;
      proxy_set_header X-Real-IP \$remote_addr;
      proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
      proxy_set_header X-Forwarded-Proto \$scheme;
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

    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "DENY" always;
    add_header Referrer-Policy "no-referrer" always;

    location = /healthz {
      access_log off;
      default_type application/json;
      return 200 '{"status":"ok"}\n';
    }

    location = /config.json {
      default_type application/json;
      add_header Cache-Control "no-store" always;
      add_header X-Content-Type-Options "nosniff" always;
      alias /tmp/config.json;
    }

${API_PROXY_BLOCK}

    location /assets/ {
      add_header Cache-Control "public, max-age=31536000, immutable" always;
      add_header X-Content-Type-Options "nosniff" always;
      try_files \$uri =404;
    }

    location / {
      add_header Cache-Control "no-cache" always;
      add_header X-Content-Type-Options "nosniff" always;
      add_header X-Frame-Options "DENY" always;
      add_header Referrer-Policy "no-referrer" always;
      try_files \$uri \$uri/ /index.html;
    }
  }
}
EOF

exec nginx -c /tmp/nginx.conf -g "daemon off;"
