# syntax=docker/dockerfile:1.7
FROM node:24-alpine AS backend-build
WORKDIR /app
COPY package.json package-lock.json tsconfig.json ./
RUN npm ci --no-audit --no-fund
COPY src ./src
COPY scripts/seed.mjs ./scripts/
RUN mkdir data && node scripts/seed.mjs --export > data/thinkers.json
RUN npm run build && npm prune --omit=dev

FROM node:24-alpine AS web-build
WORKDIR /app/web
COPY web/package.json web/package-lock.json web/tsconfig.json ./
COPY web/tsconfig.app.json web/tsconfig.node.json web/vite.config.ts ./
RUN npm ci --no-audit --no-fund
COPY web/src ./src
COPY web/public ./public
COPY web/index.html ./
RUN npm run build

FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8080
COPY --from=backend-build /app/node_modules ./node_modules
COPY --from=backend-build /app/dist ./dist
COPY --from=backend-build /app/package.json ./package.json
COPY --from=web-build /app/web/dist ./web-dist
COPY --from=backend-build --chown=node:node /app/data ./data
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT}/healthz || exit 1
CMD ["node", "dist/bin/http.js"]
