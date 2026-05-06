FROM oven/bun:1.3.11-alpine AS build
WORKDIR /app

ARG FRONTEND_BUILD_VARS

COPY package.json bun.lock tsconfig.json tsconfig.app.json tsconfig.node.json vite.config.ts playwright.config.ts biome.json components.json index.html ./
COPY public ./public
COPY src ./src
COPY contracts ./contracts
COPY tests ./tests
COPY e2e ./e2e
COPY scripts ./scripts

RUN printf '%s\n' "$FRONTEND_BUILD_VARS" > .env.test
RUN bun -e "const fs = require('fs'); const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')); if (pkg.devDependencies) { delete pkg.devDependencies['@biomejs/biome']; } fs.writeFileSync('package.json', JSON.stringify(pkg, null, 2));"
RUN bun install
RUN bun run build:test

# nginxinc/nginx-unprivileged: official rootless nginx for a non-root static runtime
# Use the refreshed 1.29 Alpine 3.23 slim tag: it keeps the NGINX 1.29 line while picking up patched Alpine packages such as musl 1.2.5-r23.
FROM nginxinc/nginx-unprivileged:1.29-alpine3.23-slim AS runtime
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD wget -qO- http://127.0.0.1:8080/health || exit 1