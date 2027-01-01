FROM oven/bun:1.5-slim AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun --bun run build

FROM oven/bun:1.5-slim AS production
WORKDIR /app
ENV HOST=0.0.0.0 PORT=4321 DATA_DIR=/app/data
COPY package.json bun.lock ./
RUN bun install --production --frozen-lockfile
COPY --from=build /app/dist ./dist
COPY db/migrations ./db/migrations
COPY scripts/backup.ts ./scripts/backup.ts
RUN mkdir -p /app/data && chown bun:bun /app/data
USER bun
EXPOSE 4321
CMD ["bun", "dist/server/entry.mjs"]
