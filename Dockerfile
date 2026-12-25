FROM node:24-bookworm-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202 AS base
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl \
    && rm -rf /var/lib/apt/lists/*
ENV CHECKPOINT_DISABLE=1 PRISMA_HIDE_UPDATE_MESSAGE=true

FROM base AS build
COPY package.json package-lock.json ./
COPY server/prisma ./server/prisma
RUN npm ci --no-audit --no-fund && npm run db:generate
COPY tsconfig.json vite.config.ts ./
COPY client ./client
COPY engine ./engine
COPY server ./server
COPY shared ./shared
RUN npm run build
RUN npm prune --omit=dev --no-audit --no-fund && npm run db:generate

FROM base AS release
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4000
COPY --from=build /app/package*.json /app/tsconfig.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/client/dist ./client/dist
COPY --from=build /app/server/src ./server/src
COPY --from=build /app/server/prisma ./server/prisma
COPY --from=build /app/engine/src ./engine/src
COPY --from=build /app/shared ./shared
USER node
EXPOSE 4000
HEALTHCHECK --interval=10s --timeout=4s --start-period=40s --retries=5 \
  CMD ["node","-e","fetch('http://127.0.0.1:4000/healthz',{signal:AbortSignal.timeout(3000)}).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["sh","-ec","./node_modules/.bin/prisma migrate deploy --schema server/prisma/schema.prisma && exec node --import tsx server/src/index.ts"]
