# Multi-arch bases pinned by OCI index digest (covers linux/amd64 and linux/arm64).
FROM docker.io/library/node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400 AS builder
WORKDIR /src
COPY package.json package-lock.json ./
COPY vendor ./vendor
RUN npm ci --no-audit --no-fund
COPY index.html tsconfig.json vite.config.ts ./
COPY public ./public
COPY src ./src
RUN npm run build

FROM docker.io/nginxinc/nginx-unprivileged:1.27-alpine@sha256:65e3e85dbaed8ba248841d9d58a899b6197106c23cb0ff1a132b7bfe0547e4c0
COPY --from=builder --chown=101:101 /src/dist /usr/share/nginx/html
COPY --chmod=0755 docker/entrypoint.sh /usr/local/bin/entrypoint.sh
ENV PORT=8080 \
    API_BASE_URL="" \
    HOLD_STAGE="credit" \
    HOLD_AVAILABLE_STAGES="credit" \
    APP_THEME="themeA" \
    MOCK_MODE="false" \
    DEFAULT_ACTOR="" \
    APP_ENVIRONMENT="local"
USER 101:101
EXPOSE 8080
ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
