# syntax=docker/dockerfile:1

FROM node:20-alpine AS base
# Alpine não vem com OpenSSL — sem isso o engine do Prisma não detecta a
# versão certa em runtime e tenta carregar um binário incompatível.
RUN apk add --no-cache openssl
RUN corepack enable
WORKDIR /repo

# ---- deps: instala com o contexto completo do monorepo (workspaces) ----
FROM base AS deps
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* ./
COPY packages/domain/package.json packages/domain/package.json
COPY packages/config/package.json packages/config/package.json
COPY apps/api/package.json apps/api/package.json
RUN pnpm install --frozen-lockfile --filter @seniorease/api...

# ---- build ----
FROM deps AS build
COPY packages/domain packages/domain
COPY packages/config packages/config
COPY apps/api apps/api
RUN pnpm --filter @seniorease/domain build
RUN pnpm --filter @seniorease/api exec prisma generate --schema=./prisma/schema.prisma
RUN pnpm --filter @seniorease/api build

# ---- runtime ----
FROM node:20-alpine AS runtime
RUN apk add --no-cache openssl
RUN corepack enable
WORKDIR /repo
ENV NODE_ENV=production

COPY --from=build /repo/package.json /repo/pnpm-workspace.yaml ./
COPY --from=build /repo/node_modules ./node_modules
COPY --from=build /repo/packages ./packages
COPY --from=build /repo/apps/api ./apps/api

WORKDIR /repo/apps/api
EXPOSE 3333
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && exec node dist/main.js"]
