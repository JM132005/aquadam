FROM node:22-alpine AS build
WORKDIR /repo
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile \
 && pnpm --filter @aquadam/contracts build \
 && pnpm --filter @aquadam/api exec prisma generate \
 && pnpm --filter @aquadam/api build \
 && pnpm --filter @aquadam/api deploy --prod /out \
 && cp -r apps/api/dist /out/dist

FROM node:22-alpine
WORKDIR /app
ARG GIT_COMMIT=unknown
ARG APP_VERSION=0.0.0
ENV GIT_COMMIT=$GIT_COMMIT APP_VERSION=$APP_VERSION NODE_ENV=production
COPY --from=build /out ./
RUN npx prisma generate
USER node
EXPOSE 3000
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main.js"]
