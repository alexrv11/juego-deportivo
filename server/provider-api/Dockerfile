FROM node:20-alpine AS base
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* ./
COPY server/provider-api/package.json ./server/provider-api/
COPY packages/types/package.json ./packages/types/
COPY packages/db/package.json ./packages/db/
COPY packages/risk-engine/package.json ./packages/risk-engine/
RUN pnpm install --frozen-lockfile || pnpm install

FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/server/provider-api/node_modules ./server/provider-api/node_modules
COPY packages/ ./packages/
COPY server/provider-api/ ./server/provider-api/
RUN cd server/provider-api && pnpm run build

FROM node:20-alpine AS runner
WORKDIR /app
COPY --from=build /app/server/provider-api/dist ./dist
COPY --from=build /app/node_modules ./node_modules
ENV NODE_ENV=production
EXPOSE 3001
CMD ["node", "dist/index.js"]
