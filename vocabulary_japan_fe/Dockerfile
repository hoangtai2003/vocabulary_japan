# Image production của frontend: build bằng Node, phục vụ bằng Caddy (file tĩnh + proxy /api
# sang container api + HTTPS tự động). Cấu hình Caddy: ../deploy/Caddyfile, gắn vào lúc chạy.

FROM node:24-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
# npm bỏ qua lỗi tải gói tùy chọn mà không báo, trong đó có bản native của Rolldown, Lightning CSS và
# Tailwind. Nạp thử ngay ở đây: thiếu thì cài lại, vẫn thiếu thì dừng (không cache bước cài hỏng).
RUN for i in 1 2 3; do \
      npm ci --no-audit --no-fund \
        && node --input-type=module -e "import 'vite'; import '@tailwindcss/vite'" \
        && exit 0; \
      echo "Cài gói lần $i chưa đủ"; \
    done; exit 1

COPY . .
# VITE_API_URL rỗng: gọi /api trên chính domain của trang, Caddy chuyển vào API.
RUN VITE_API_URL= npm run build

FROM caddy:2.10-alpine
COPY --from=build /app/dist /srv
