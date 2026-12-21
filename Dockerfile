FROM --platform=${BUILDPLATFORM} node:24@sha256:8530f76a96d88820d288761f022e318970dda93d01536919fbc16076b7983e63 AS build

WORKDIR /opt/node_app

# pnpm is provided by corepack, at the version pinned by "packageManager" in
# package.json
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable

COPY . .

# do not ignore optional dependencies:
# Error: Cannot find module @rollup/rollup-linux-x64-gnu
#
# the pnpm store lives in a cache mount, so packages are copied (not linked)
# into node_modules
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    npm_config_target_arch=${TARGETARCH} pnpm install --frozen-lockfile \
    --store-dir /pnpm/store --package-import-method copy \
    --config.fetch-timeout=600000

ARG NODE_ENV=production

RUN npm_config_target_arch=${TARGETARCH} pnpm build:app:docker

# Self-contained install of the runtime env injector for the nginx stage
RUN mkdir -p /opt/runtime-env \
    && cd /opt/runtime-env \
    && npm init -y >/dev/null \
    && npm install @import-meta-env/cli@0.7.4 --omit=dev

FROM nginx:stable-alpine-slim@sha256:2c605dbeab79a6b2a63340474fe58119d0ef95bdc4b1f41df0aa689659b3d13b

RUN apk add --no-cache nodejs

COPY --from=build /opt/node_app/excalidraw-app/build /usr/share/nginx/html
COPY LICENSE /usr/share/nginx/html/LICENSE
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /opt/node_app/.env.example /opt/.env.example
COPY --from=build /opt/runtime-env /opt/runtime-env
COPY docker/40-inject-runtime-env.sh /docker-entrypoint.d/40-inject-runtime-env.sh
COPY docker/50-same-origin-services.sh /docker-entrypoint.d/50-same-origin-services.sh
RUN chmod +x /docker-entrypoint.d/40-inject-runtime-env.sh /docker-entrypoint.d/50-same-origin-services.sh

HEALTHCHECK CMD wget -q -O /dev/null http://localhost || exit 1
