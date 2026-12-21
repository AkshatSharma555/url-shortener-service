FROM node:22.22.0-alpine3.23@sha256:e4bf2a82ad0a4037d28035ae71529873c069b13eb0455466ae0bc13363826e34 AS base
WORKDIR /app
RUN apk add --no-cache openssl libc6-compat
ENV CHECKPOINT_DISABLE=1

FROM base AS migration
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci --no-audit --no-fund && ./node_modules/.bin/prisma generate
USER node
CMD ["./node_modules/.bin/prisma","migrate","deploy"]

FROM migration AS builder
USER root
COPY tsconfig.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev --ignore-scripts --no-audit --no-fund

FROM base AS runner
ENV NODE_ENV=production
RUN mkdir /app/logs && chown node:node /app/logs
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/package.json ./
COPY public ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=6s --start-period=30s --retries=4 CMD node -e "fetch('http://127.0.0.1:3000/ready').then(r=>process.exit(r.ok?0:1))"
CMD ["node","dist/server.js"]
