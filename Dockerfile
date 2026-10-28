# Image aplikasi LMS untuk VPS (T-09). Tiga tahap yang dipakai docker-compose.yml:
#   tools  : node_modules lengkap + Prisma CLI, untuk migrasi dan skrip CLI
#            (super-admin, salin-storage, seed)
#   build  : membangun Next.js dalam mode standalone
#   runner : image kecil yang hanya menjalankan server Next.js

FROM node:22-bookworm-slim AS deps
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
# postinstall menjalankan prisma generate (butuh skema, tidak butuh database)
RUN npm ci

FROM deps AS tools
COPY scripts ./scripts
COPY tests ./tests
CMD ["npx", "prisma", "migrate", "deploy"]

FROM deps AS build
COPY . .
RUN npm run build

FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    STORAGE_DRIVER=disk \
    STORAGE_DIR=/data/berkas
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
RUN mkdir -p /data/berkas && chown node:node /data/berkas
USER node
EXPOSE 3000
CMD ["node", "server.js"]
