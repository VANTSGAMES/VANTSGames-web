FROM node:22-bookworm-slim AS build
COPY --from=oven/bun:1.4-slim /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY . .

ARG VITE_ROUTER=history
ARG VITE_SITE_URL=https://vants.cc
ARG VITE_INT_ORIGIN=https://vants.cc/int
ARG VITE_FN_ORIGIN=https://vants.cc
ARG VITE_ASSET_ORIGIN=""
ENV VITE_ROUTER=$VITE_ROUTER \
    VITE_SITE_URL=$VITE_SITE_URL \
    VITE_INT_ORIGIN=$VITE_INT_ORIGIN \
    VITE_FN_ORIGIN=$VITE_FN_ORIGIN \
    VITE_ASSET_ORIGIN=$VITE_ASSET_ORIGIN

RUN bun run build

FROM node:22-bookworm-slim
WORKDIR /app

COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/package.json ./package.json

ENV NODE_ENV=production \
    PORT=8080 \
    HOST=0.0.0.0

EXPOSE 8080
USER node
CMD ["node", "dist/index.cjs"]
