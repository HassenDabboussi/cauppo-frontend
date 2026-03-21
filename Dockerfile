FROM oven/bun:1.3.10 AS build
WORKDIR /app

COPY package.json bun.lock tsconfig.json tsconfig.app.json tsconfig.node.json vite.config.ts playwright.config.ts biome.json components.json index.html .env.example ./
COPY public ./public
COPY src ./src
COPY tests ./tests
COPY e2e ./e2e

RUN bun install --frozen-lockfile
RUN bun run build

FROM nginx:1.27-alpine AS runtime
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD wget -qO- http://127.0.0.1/health || exit 1