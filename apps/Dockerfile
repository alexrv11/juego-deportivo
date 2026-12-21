FROM node:20-alpine
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* tsconfig.json global.d.ts postcss.config.mjs ./
COPY packages/ ./packages/
COPY server/gateway/package.json ./server/gateway/
ARG APP_NAME
COPY apps/${APP_NAME}/ ./apps/${APP_NAME}/

RUN pnpm install --frozen-lockfile || pnpm install

ENV APP_NAME=${APP_NAME}
ENV NEXT_TELEMETRY_DISABLED=1
CMD ["sh", "-c", "pnpm --filter @cashbet/${APP_NAME} dev"]
