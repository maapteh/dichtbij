# Stage 1: Compile TypeScript
FROM node:26-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

COPY tsconfig*.json ./
COPY src ./src
RUN npm run build

# Stage 2: Install production-only dependencies (clean musl native binaries)
FROM node:26-alpine AS prod-deps
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts \
  && npm cache clean --force

# Stage 3: Assemble a minimal, shell-free (distroless) rootfs
FROM node:26-alpine AS rootfs
RUN apk upgrade --no-cache \
  && apk add --no-cache font-liberation \
  && mkdir -p \
    /rootfs/lib \
    /rootfs/usr/lib \
    /rootfs/usr/local/bin \
    /rootfs/etc/ssl/certs \
    /rootfs/app/fonts \
    /rootfs/app/data \
    /rootfs/tmp \
  && cp -a /lib/ld-musl-*.so.1 /lib/libc.musl-*.so.1 /rootfs/lib/ \
  && cp -a /usr/lib/libgcc_s.so.1 /usr/lib/libstdc++.so.6* /usr/lib/libatomic.so.1* /rootfs/usr/lib/ \
  && cp -a /usr/local/bin/node /rootfs/usr/local/bin/node \
  && cp -a /etc/ssl/certs/ca-certificates.crt /rootfs/etc/ssl/certs/ \
  && printf 'root:x:0:0:root:/root:/sbin/nologin\nnode:x:1000:1000:node:/app:/sbin/nologin\n' > /rootfs/etc/passwd \
  && printf 'root:x:0:\nnode:x:1000:\n' > /rootfs/etc/group \
  && cp \
    /usr/share/fonts/liberation/LiberationSans-Regular.ttf \
    /usr/share/fonts/liberation/LiberationSans-Bold.ttf \
    /rootfs/app/fonts/ \
  && chown -R 1000:1000 /rootfs/app \
  && chmod 1777 /rootfs/tmp

# Stage 4: Ultra-minimal distroless runtime image (FROM scratch)
# - Zero shell (/bin/sh), zero OS package manager (apk), zero busybox
# - Zero npm/npx/yarn/corepack in any layer
# - Zero fontconfig/freetype/libpng/expat/openssl-libs C dependencies
# - Only: Node 26 binary, musl + libstdc++ + libgcc, CA bundle, 2 TTF fonts, app code
FROM scratch AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV DATABASE_PATH=/app/data/dichtbij.db
ENV EINK_FONT_DIR=/app/fonts

COPY --from=rootfs /rootfs /
COPY --chown=1000:1000 package.json ./
COPY --chown=1000:1000 --from=prod-deps /app/node_modules ./node_modules
COPY --chown=1000:1000 --from=builder /app/dist ./dist

USER 1000:1000

VOLUME ["/app/data"]
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["/usr/local/bin/node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]

ENTRYPOINT ["/usr/local/bin/node", "dist/index.js"]
