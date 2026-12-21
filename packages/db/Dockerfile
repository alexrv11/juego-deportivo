FROM node:20-alpine
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* ./
COPY packages/db/package.json ./packages/db/
COPY packages/types/package.json ./packages/types/

RUN pnpm install --frozen-lockfile || pnpm install

COPY packages/types/ ./packages/types/
COPY packages/db/ ./packages/db/

WORKDIR /app/packages/db
CMD ["sh", "-c", "pnpm migrate && pnpm seed"]
