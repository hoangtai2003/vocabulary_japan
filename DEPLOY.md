# Deploy bằng Docker

Frontend, backend và PostgreSQL chạy bằng Docker Compose trên **một server**, dưới **một tên miền**. Caddy phục vụ file tĩnh của frontend, chuyển `/api` vào container API và tự lấy, tự gia hạn chứng chỉ HTTPS. Trình duyệt chỉ thấy một domain, nên cookie `SameSite=Lax` hoạt động bình thường và không cần CORS.

```
Internet → web (Caddy :80/:443, HTTPS tự động)
             ├─ /      → file tĩnh của frontend (SPA fallback về index.html)
             └─ /api/* → api:4000 (Node)
                             ├─ db:5432 (PostgreSQL, dữ liệu trong volume db-data)
                             └─ voicevox:50021 (đọc từ thành âm thanh)
```

Chỉ container `web` mở cổng ra ngoài. `api`, `db` và `voicevox` chỉ nằm trong mạng nội bộ của Compose.

| File | Dùng để |
|---|---|
| `docker-compose.yml` | khai báo 5 service: `db`, `migrate` (chạy migration rồi thoát), `voicevox` (tạo âm thanh, chỉ chạy khi gọi), `api`, `web` |
| `.env.example` | mẫu biến môi trường (chép thành `.env`) |
| `vocabulary_japan_be/Dockerfile` | image API |
| `vocabulary_japan_fe/Dockerfile` | image web: build frontend, phục vụ bằng Caddy |
| `deploy/Caddyfile` | Caddy: HTTPS, file tĩnh, SPA fallback, proxy `/api`, nén, cache |
| `deploy/deploy.sh` | deploy bản mới |
| `deploy/compose.behind-proxy.yml` | chạy sau proxy của dự án khác đang giữ cổng 80/443 (mục "Server đã có proxy") |

> **Server đã có dự án khác giữ cổng 80/443** (`docker ps` thấy một container mở `0.0.0.0:80->80`)? Làm mục 1, 2 như bình thường, rồi làm theo mục "Server đã có proxy" ở cuối thay cho mục 3, 4.

Server: Ubuntu 22.04 hoặc 24.04, **nên có từ 2 GB RAM** (bước build frontend tốn RAM; với 1 GB, xem mục "Khắc phục sự cố"). Thay `ten-mien-cua-ban.vn` bằng tên miền thật. Các lệnh chạy bằng tài khoản có `sudo`.

## 1. Chuẩn bị server

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl

# Tường lửa: chỉ mở SSH, HTTP, HTTPS (443/udp cho HTTP/3)
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443
sudo ufw enable
```

> Docker tự thêm luật iptables cho các cổng nó mở, không đi qua ufw. Vì vậy compose **chỉ** mở cổng 80/443 của `web`; tuyệt đối không thêm `ports:` cho `db`, `api` hay `voicevox`.

Cài Docker Engine và plugin Compose từ kho chính thức của Docker:

```bash
curl -fsSL https://get.docker.com -o /tmp/get-docker.sh
sudo sh /tmp/get-docker.sh
docker --version && docker compose version
```

Cho tài khoản hiện tại dùng Docker mà không cần `sudo`, rồi **đăng xuất và SSH lại** để có hiệu lực:

```bash
sudo usermod -aG docker $USER
```

> Nhóm `docker` tương đương quyền root trên server. Chỉ thêm tài khoản quản trị của bạn vào nhóm này.

**Đã từng cài theo cách cũ (Nginx, PostgreSQL, Node trên máy)?** Nginx đang giữ cổng 80 sẽ làm Caddy không khởi động được. Hãy tắt nó đi. PostgreSQL trên máy không chiếm cổng của Docker nhưng không còn dùng nữa:

```bash
sudo systemctl disable --now nginx
sudo systemctl disable --now postgresql      # nếu đã cài
# Gỡ hẳn (không bắt buộc): sudo apt purge -y nginx postgresql* nodejs
```

## 2. Lấy mã nguồn

```bash
sudo mkdir -p /opt/jpvocab && sudo chown $USER: /opt/jpvocab
git clone https://github.com/hoangtai2003/vocabulary_japan.git /opt/jpvocab
cd /opt/jpvocab
```

Repo private: tạo deploy key (`ssh-keygen -t ed25519`), thêm `~/.ssh/id_ed25519.pub` vào repo trên GitHub (Settings → Deploy keys, chỉ đọc), rồi clone bằng địa chỉ SSH `git@github.com:hoangtai2003/vocabulary_japan.git`.

Các bước sau đều chạy trong `/opt/jpvocab`.

## 3. Biến môi trường

Trỏ tên miền về server trước bước này: tạo bản ghi **A** cho `ten-mien-cua-ban.vn` với giá trị là IP server, rồi kiểm tra bằng `getent hosts ten-mien-cua-ban.vn`.

```bash
cp .env.example .env
chmod 600 .env
openssl rand -hex 24        # sinh mật khẩu database, copy kết quả
nano .env
```

| Biến | Giá trị |
|---|---|
| `SITE_ADDRESS` | `ten-mien-cua-ban.vn` |
| `PUBLIC_URL` | `https://ten-mien-cua-ban.vn` (đúng địa chỉ người dùng mở, không có `/` ở cuối) |
| `POSTGRES_PASSWORD` | chuỗi vừa sinh |
| `APP_TIMEZONE` | `Asia/Ho_Chi_Minh` |

`.env` có quyền 600 và nằm trong `.gitignore`, nên không bao giờ lên git.

> **Chưa có tên miền?** Có thể chạy thử bằng IP qua HTTP: đặt `SITE_ADDRESS=:80`, `PUBLIC_URL=http://<IP-server>`, `COOKIE_SECURE=false`, `NODE_ENV=development` (backend từ chối chạy production khi không có HTTPS). Cách này chỉ để thử: mật khẩu và cookie đi qua mạng không mã hóa, và bước seed sẽ tạo thêm 2 tài khoản mẫu có mật khẩu `123456`. Khi có tên miền, sửa lại 4 dòng này rồi làm lại từ bước 4 trên một database mới (`docker compose down -v`, **lệnh này xóa hết dữ liệu**).

## 4. Build và khởi động

```bash
docker compose build api
docker compose build web
docker compose up -d --wait
docker compose ps
```

Build lần lượt từng image để server ít RAM không bị nghẽn. Lần đầu mất vài phút để build. Compose lần lượt khởi động `db`, chạy `migrate` (tạo bảng, rồi container thoát với trạng thái `Exited (0)`), sau đó `api` và cuối cùng `web`. `--wait` chỉ trả về khi mọi container đã khỏe; có bước nào lỗi thì lệnh báo lỗi.

Kết quả đúng: `db`, `api`, `web` ở trạng thái `Up ... (healthy)` hoặc `Up`, còn `migrate` là `Exited (0)`. `voicevox` không tự chạy (mục "Âm thanh cách đọc").

Ngay khi `web` chạy, Caddy tự xin chứng chỉ Let's Encrypt cho tên miền. Xem tiến trình:

```bash
docker compose logs -f web      # Ctrl+C để thoát; thấy "certificate obtained successfully" là xong
```

## 5. Dữ liệu ban đầu và tài khoản admin

```bash
# Chủ đề, từ vựng, chữ Hán luyện viết và danh sách dạng mondai của module luyện đề (ở production, seed bỏ qua tài
# khoản, lịch sử và đề mẫu). Chạy lại không tạo trùng. Bản cập nhật có module luyện đề: chạy lại
# lệnh này một lần sau khi deploy để có danh sách dạng mondai N4.
docker compose exec api node prisma/seed.ts

# Tài khoản admin thật
docker compose exec api node src/scripts/create-admin.ts \
  --email ban@ten-mien-cua-ban.vn --password 'mat-khau-manh' --name 'Quản trị viên'
```

Mở `https://ten-mien-cua-ban.vn` và đăng nhập bằng tài khoản admin vừa tạo.

**Đề thi:** vào Quản trị → Đề thi → Nhập đề, bấm "Tải file mẫu" (đề luyện N4 số 11) rồi chọn đúng file đó để nhập, kiểm tra bằng Xem trước, sau đó Gửi duyệt → Xuất bản. Định dạng file: `vocabulary_japan_be/EXAM_IMPORT_FORMAT.md`.

## 6. Xem log, khởi động lại

```bash
docker compose ps                     # trạng thái các container
docker compose logs -f api            # log API trực tiếp (dạng JSON, đã ẩn mật khẩu và cookie)
docker compose logs --tail 200 api    # 200 dòng gần nhất
docker compose restart api            # khởi động lại API
docker compose down                   # dừng tất cả (giữ nguyên dữ liệu)
docker compose up -d                  # chạy lại
```

Mọi container có `restart: unless-stopped`, nên tự chạy lại khi server khởi động lại hoặc khi tiến trình bị lỗi.

> **Không bao giờ chạy `docker compose down -v`** trên server thật: `-v` xóa volume `db-data` (toàn bộ database) và `uploads` (ảnh của bài đọc đề thi, âm thanh của từ).

**Sao lưu ảnh của đề thi.** Ảnh chèn vào bài đọc nằm trong volume `uploads` (`/app/uploads` trong container `api`), không nằm trong database. Nếu sao lưu database thì sao lưu cả volume này (NFR-EX-10), ví dụ:

```bash
docker compose exec api tar -czf - -C /app --exclude=uploads/audio uploads > uploads-$(date +%F).tar.gz
```

Lệnh trên bỏ qua `uploads/audio` vì âm thanh tạo lại được. Khôi phục mà không có thư mục này thì vào Quản trị → Âm thanh để tạo lại.

### Âm thanh cách đọc (VOICEVOX)

Service `voicevox` đọc từng từ thành âm thanh; API đổi sang MP3 và lưu trong volume `uploads`. Engine hỏng hay bị tắt thì app vẫn chạy, file đã có vẫn nghe được. Từ mới được thử lại 3 lần trong khoảng 80 giây rồi báo Lỗi; khi engine chạy lại, bấm "Tạo âm thanh còn thiếu" để tạo lại cả những từ báo Lỗi.

Engine **mặc định không chạy** vì image nặng 4,5 GB và tốn RAM. Bật trước khi tạo âm thanh (lần đầu phải tải image):

```bash
docker compose up -d voicevox
```

Tạo xong thì tắt và xóa image để lấy lại chỗ:

```bash
docker compose rm -sf voicevox
docker rmi voicevox/voicevox_engine:cpu-0.26.2
```

Thêm từ hoặc sửa cách đọc trong lúc engine tắt thì từ đó báo Lỗi ở Quản trị → Âm thanh; lần bật engine sau, bấm "Tạo âm thanh còn thiếu".

**1. Chọn giọng trước khi tạo cho cả kho.** Mặc định là 四国めたん (số 2). Xem danh sách giọng và số của từng kiểu giọng:

```bash
docker compose exec api node -e "fetch('http://voicevox:50021/speakers').then(r => r.json()).then(all => all.forEach(s => console.log(s.name, s.styles.map(t => t.id + '=' + t.name).join(', '))))"
```

Vào Quản trị → Âm thanh, tạo thử khoảng 20 từ rồi nghe. Đọc điều khoản chính thức của giọng (liên kết ở https://voicevox.hiroshiba.jp) trước khi dùng. Đổi giọng thì đặt `VOICEVOX_SPEAKER` và `VOICEVOX_CREDIT` trong `.env`, chạy `docker compose up -d --wait`, rồi bấm "Tạo âm thanh còn thiếu": từ đã tạo bằng giọng cũ cũng được tạo lại.

**2. Tạo cho cả kho:** Quản trị → Âm thanh → "Tạo âm thanh còn thiếu". Việc chạy nền lần lượt từng từ; khởi động lại server thì chạy tiếp. Trong lúc chạy, xem RAM bằng `docker stats`: đo thực tế rồi quyết định có cần thêm RAM hay không.

**3. Từ báo Lỗi:** xem lý do ngay trong bảng và `docker compose logs voicevox`, sửa xong bấm Tạo lại.

## 7. Deploy bản mới

Sau khi push code lên GitHub, trên server chạy:

```bash
/opt/jpvocab/deploy/deploy.sh
```

Script dừng ngay nếu một bước lỗi:
1. Kéo code mới (`git pull --ff-only`).
2. Build lần lượt image `api` và `web`, rồi `docker compose up -d --wait`: chạy migration, thay container. Container cũ vẫn chạy trong lúc build, nên trang chỉ gián đoạn vài giây khi đổi container.
3. Xóa image cũ không còn dùng.

### App đã cài trên điện thoại

- Sau khi deploy, app đã cài báo "Có bản mới" khi mở hoặc khi quay lại từ nền. Không bấm Tải lại thì đóng hẳn rồi mở lại app cũng chạy bản mới.
- App gắn với tên miền. Đổi tên miền (hoặc đổi IP khi dùng `sslip.io`) thì mọi người phải cài lại và đăng nhập lại. Vì vậy hãy chuyển sang tên miền riêng **trước khi** mời người khác cài.
- Kiểm tra sau lần deploy đầu có tính năng này:

```bash
curl -sI https://ten-mien-cua-ban.vn/sw.js | grep -i cache-control                   # no-cache
curl -sI https://ten-mien-cua-ban.vn/manifest.webmanifest | grep -i content-type     # application/manifest+json
```

## Server đã có proxy

Khi server đã có một Caddy (hoặc Nginx) của dự án khác giữ cổng 80/443, jpvocab không mở cổng nữa. Proxy có sẵn nhận cả hai tên miền, lo HTTPS, và chuyển tên miền của jpvocab sang container `web` của jpvocab qua một mạng Docker dùng chung tên `web-proxy`:

```
Internet → Caddy của dự án khác (:80/:443, HTTPS cho mọi tên miền)
             ├─ shop.vn        → dự án khác (như cũ)
             └─ tu-vung.shop.vn → jpvocab-web:80 (mạng web-proxy) → api → db
```

Mỗi app cần một tên miền riêng, ví dụ một tên miền phụ `tu-vung.ten-mien-cua-ban.vn`. Tạo bản ghi **A** cho nó trỏ về IP server.

**1. Tạo mạng dùng chung** (một lần):

```bash
docker network create web-proxy
```

**2. `.env` của jpvocab** (làm như mục 3, nhưng `SITE_ADDRESS` là `:80` vì HTTPS do proxy kia lo):

```
SITE_ADDRESS=:80
PUBLIC_URL=https://tu-vung.ten-mien-cua-ban.vn
POSTGRES_PASSWORD=<openssl rand -hex 24>
APP_TIMEZONE=Asia/Ho_Chi_Minh
COMPOSE_FILE=docker-compose.yml:deploy/compose.behind-proxy.yml
```

Dòng `COMPOSE_FILE` để mọi lệnh `docker compose` (kể cả `deploy.sh`) tự dùng thêm `compose.behind-proxy.yml`, không cần gõ `-f`.

**3. Chạy jpvocab** (như mục 4, 5):

```bash
docker compose up -d --build --wait
docker compose ps        # web không còn cột cổng 0.0.0.0:80
```

**4. Nối proxy của dự án kia vào mạng `web-proxy`** và thêm tên miền của jpvocab. Trong `docker-compose.yml` của dự án kia, ở service chạy Caddy (giữ nguyên các network nó đang có, nếu có):

```yaml
services:
  frontend:            # service đang giữ cổng 80/443
    networks:
      - default
      - web-proxy

networks:
  web-proxy:
    external: true
```

Thêm vào Caddyfile của dự án kia:

```
tu-vung.ten-mien-cua-ban.vn {
	reverse_proxy jpvocab-web:80
}
```

Rồi áp dụng trong thư mục dự án kia: `docker compose up -d` (thêm `--build` nếu Caddyfile được chép vào image chứ không gắn bằng volume). Caddy tự xin chứng chỉ cho tên miền mới; xem bằng `docker compose logs -f <service>`.

Proxy kia là **Nginx**: thêm một khối `server` cho tên miền mới với `proxy_pass http://jpvocab-web:80;` và các header `Host`, `X-Forwarded-For`, `X-Forwarded-Proto`, rồi lấy chứng chỉ theo cách dự án đó đang làm.

## Khắc phục sự cố

| Triệu chứng | Kiểm tra |
|---|---|
| `docker compose up` báo cổng 80 hoặc 443 đã bị dùng | Nginx hoặc Apache cũ còn chạy: `sudo ss -ltnp \| grep -E ':80\|:443'`, tắt theo mục 1 |
| `migrate` lỗi, `api` không khởi động | `docker compose logs migrate`; lỗi xác thực thường do `POSTGRES_PASSWORD` bị đổi sau khi volume đã được tạo (xem dòng cuối bảng) |
| `api` unhealthy, log báo "Biến môi trường không hợp lệ" | sửa `.env` theo dòng báo lỗi, rồi `docker compose up -d --wait` |
| Trình duyệt báo lỗi chứng chỉ, log `web` báo không lấy được chứng chỉ | tên miền chưa trỏ đúng IP (`getent hosts <tên miền>`) hoặc cổng 80/443 bị chặn ở tường lửa của nhà cung cấp VPS |
| Đăng nhập được nhưng mọi thao tác lưu báo 403 | `PUBLIC_URL` phải trùng đúng địa chỉ trên thanh địa chỉ (`https://`, không có `/` cuối) |
| Đăng nhập xong bị đăng xuất ngay | đang mở bằng HTTP trong khi `COOKIE_SECURE=true`: dùng HTTPS |
| Build bị dừng giữa chừng, log báo `Killed` | server thiếu RAM: tạo swap 2 GB (`sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile`, thêm `/swapfile none swap sw 0 0` vào `/etc/fstab`) |
| Build rất chậm (`tsc` chạy nhiều phút) | server thiếu RAM: xem `free -h` và `docker stats --no-stream`, tắt `voicevox` nếu còn chạy (`docker compose rm -sf voicevox`), tạo swap như dòng trên |
| Build `web` báo `Cannot find native binding` hoặc "Cài gói lần 3 chưa đủ" | gói native tải thiếu do mạng: `docker compose build --no-cache web` |
| Đổi `POSTGRES_PASSWORD` trong `.env` nhưng API không kết nối được | PostgreSQL chỉ đọc biến này lần đầu tạo volume. Đổi cả trong DB: `docker compose exec db psql -U jpvocab -c "ALTER USER jpvocab PASSWORD '<mật khẩu mới>'"`, rồi `docker compose up -d --wait` |
