# Build: admin SPA → dist/  +  server production → dist-server/
# Run:   node dist-server/index.js — KHÔNG cần vite, tsx hay mã nguồn src/ lúc chạy.

FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# Không `npm i @rollup/rollup-linux-*@latest` — lệch phiên bản với rollup trong lockfile có thể làm bundle JS ~vài trăm byte (chỉ polyfill).
RUN npm ci

FROM node:22-bookworm-slim AS build
WORKDIR /app
# VPS RAM thấp — tránh minify/Rollup bị OOM giữa chừng (file JS chỉ vài trăm byte).
ENV NODE_OPTIONS=--max-old-space-size=4096
COPY --from=deps /app/node_modules ./node_modules
# Không dùng `COPY . .` — tránh host ghi đè node_modules (bundle ~711B) kể cả .dockerignore sai tên/SFTP.
COPY package.json package-lock.json ./
COPY index.html vite.config.ts tsconfig.json tsconfig.app.json tsconfig.node.json ./
COPY postcss.config.js tailwind.config.js ./
COPY src ./src
COPY public ./public
RUN rm -rf dist dist-server node_modules/.vite && \
    node_modules/.bin/vite build && \
    sed -i '/src="\/src\/client\/app\/index\.tsx"/d' dist/index.html && \
    node_modules/.bin/vite build --ssr src/server/index.ts

# Chỉ dependency chạy thật (express, supabase, ws, cookie-parser…) — không kéo vite/typescript/vitest vào image.
FROM node:22-bookworm-slim AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    PORT=8090 \
    HOST=0.0.0.0

COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/package.json ./
COPY --from=build /app/dist ./dist
COPY --from=build /app/dist-server ./dist-server

USER node
EXPOSE 8090

# Image slim không có curl → kiểm tra bằng chính node.
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8090)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# Nhận SIGTERM trực tiếp (không qua npm) → server đóng kết nối gọn khi `docker stop`.
CMD ["node", "dist-server/index.js"]
