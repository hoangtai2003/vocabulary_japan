# Cấu trúc backend

Cột "GĐ" là giai đoạn tạo file (prompt backend, mục 10). ✅ = đã có. "2.0" = module luyện đề JLPT (SRS 2.0).

```
.
├── package.json               ✅ 2  Phiên bản cố định; dev/build/start/typecheck/test, db:generate/migrate/deploy/seed/reset,
│                                   create-admin, postinstall (prisma generate)
├── tsconfig.json              ✅ 2  TS strict, NodeNext, import ghi đuôi .ts (tự đổi sang .js khi build); typecheck cả prisma/
├── tsconfig.build.json        ✅ 1  Chỉ build src/ ra dist/
├── vitest.config.ts           ✅ 4  Môi trường node, DB test (5433), globalSetup, chạy lần lượt từng file
├── docker-compose.yml         ✅ 1  PostgreSQL 17: dev cổng 5432 (có volume), test cổng 5433 (tmpfs)
├── .env.example               ✅ 1  Mọi biến môi trường, có chú thích
├── prisma.config.ts           ✅ 2  Cấu hình Prisma 7: schema, migrations, lệnh seed, DATABASE_URL (nạp .env bằng Node)
├── .gitignore                 ✅ 2  + src/generated
├── README.md              ✅ 6  Cách chạy, lệnh, biến môi trường, tài khoản mẫu, kết nối frontend, thêm từ
├── EXAM_IMPORT_FORMAT.md  ✅ 2.0 Định dạng file nhập đề (DR-EX-11), cú pháp đánh dấu, lỗi/cảnh báo, dạng mondai N4
├── Dockerfile             ✅ 6  Image production: build TS rồi bỏ devDependencies, chạy dưới user node;
│                                giữ src/ để seed và create-admin chạy thẳng bằng Node 24
├── .dockerignore          ✅ 6  Bỏ node_modules, dist, src/generated, tests, .env
│                                (deploy: ../DEPLOY.md, ../docker-compose.yml, ../deploy/)
├── prisma/
│   ├── schema.prisma          ✅ 2  Schema theo prompt mục 4; bảng/cột snake_case; timestamptz; 5 index thêm (có lý do)
│   ├── migrations/            ✅ 5  …_init; …_daily_new_words_settings (thêm goal, level); …_exams (2.0)
│   ├── seed.ts                ✅ 2  Chủ đề + từ (qua vocabulary.ts); khi ≠ production: 2 tài khoản mẫu + lịch sử mẫu
│   ├── vocabulary.ts          ✅ 5  Đọc seed-data, thêm chủ đề/từ còn thiếu — dùng chung cho seed và test
│   ├── exams.ts               ✅ 2.0 11 dạng mondai N4 (mục 2.2), đọc đề mẫu — dùng chung cho seed và test
│   └── seed-data/             ✅ 2  words.json (2286 từ), topics.json (15 chủ đề), nguồn gốc của bộ từ;
│                                    exams/n4-de-luyen-11.json: đề mẫu số 11 (57 câu, lời giải đủ 6 mục)
├── src/
│   ├── app.ts                 ✅ 1  Tạo Express app: helmet, CORS, pino-http, JSON 1 MB, cookie, router /api, 404, error handler
│   ├── server.ts              ✅ 5  listen PORT, dọn phiên + quiz hết hạn (lúc khởi động + mỗi 24 giờ), tắt êm
│   ├── scripts/create-admin.ts ✅ 2  npm run create-admin -- --email … --password … [--name …]
│   ├── logger.ts              ✅ 1  pino; ẩn cookie, mật khẩu, token khỏi log
│   ├── config/env.ts          ✅ 6  Đọc .env (process.loadEnvFile), validate bằng zod, sai thì dừng ngay
│   ├── db/prisma.ts           ✅ 2  Một PrismaClient dùng chung (driver adapter @prisma/adapter-pg)
│   ├── generated/prisma/      ✅ 2  Prisma Client sinh tự động (prisma generate), không commit
│   ├── domain/                ✅ 3  Hàm thuần, chép logic từ frontend, ngày tính theo APP_TIMEZONE:
│   │                                dates, srs, normalize (+ buildSearchText), random, streak, quiz,
│   │                                today (chọn từ mới trong ngày), types (hình dạng JSON của hợp đồng);
│   │                                2.0: markup (cú pháp DR-EX-08), exam (đánh số câu, kiểm tra DR-EX-10,
│   │                                câu ★, điểm ước tính) — frontend chép hai file này
│   ├── middleware/
│   │   ├── errorHandler.ts    ✅ 1  404 JSON + error handler duy nhất (ApiError, ZodError, body hỏng/quá lớn, 500)
│   │   ├── requireAuth.ts     ✅ 4  Đọc cookie sid, tìm phiên còn hạn, gắn req.user / req.sessionId
│   │   ├── requireAdmin.ts    ✅ 4  Không phải admin → 403
│   │   ├── rateLimit.ts       ✅ 4  auth 10 lần/15 phút/IP, còn lại 300 lần/15 phút → 429 RATE_LIMITED
│   │   └── originCheck.ts     ✅ 4  POST/PUT/PATCH/DELETE phải có Origin (hoặc Referer) khớp CORS_ORIGIN
│   ├── modules/
│   │   ├── health/routes.ts   ✅ 1  GET /api/health
│   │   ├── auth/              ✅ 4  routes.ts, schemas.ts, service.ts, sessions.ts (token 32 byte, DB lưu SHA-256, cookie sid)
│   │   ├── words/             ✅ 5  /words/today (chốt theo ngày, tính lại khi đổi mục tiêu/cấp độ), /words (lọc,
│   │   │                            tìm ILIKE trên search_text, phân trang), /words/:id, /topics, favorite, note
│   │   ├── reviews/           ✅ 5  /reviews/due (+ next_due_at), POST /reviews/:wordId: SRS + user_words + review_logs
│   │   │                            trong một transaction, khóa dòng (FOR UPDATE) chống chấm song song
│   │   ├── quiz/              ✅ 5  /quiz/start (lưu đề vào quiz_sessions, hết hạn 2 giờ), /quiz/submit (server tự chấm,
│   │   │                            mỗi bài nộp một lần: UPDATE … WHERE submitted_at IS NULL)
│   │   ├── stats/             ✅ 5  overview, weekly (tuần từ thứ Hai), calendar (≤ 366 ngày): count/groupBy theo
│   │   │                            local_date, is_new trong PostgreSQL; streak từ DISTINCT local_date
│   │   ├── me/                ✅ 5  settings (strict), profile, password (xóa phiên khác, giữ phiên hiện tại), DELETE /me
│   │   │                            (cascade, xóa cookie). /me/export đã bỏ theo prompt backend
│   │   ├── admin/             ✅ 5  CRUD từ vựng: danh sách (q, level, topic, sort/order, phân trang), thêm/sửa dùng chung
│   │   │                            wordInputSchema (khớp form frontend), kiểm tra chủ đề + trùng (kể cả kanji rỗng), xóa cascade
│   │   ├── examAdmin/         ✅ 2.0 Quản trị đề (gắn trong adminRouter): schemas (dùng chung cho API và file nhập),
│   │   │                            service (danh sách, tạo, sửa, xóa, nhân bản, kiểm tra, trạng thái, sắp xếp),
│   │   │                            content (sửa từng tầng, xác nhận chấm lại, lịch sử sửa), importExport, uploads (ảnh,
│   │   │                            kiểm tra chữ ký tệp), mondaiTypes, vocab (tự gắn mã từ cho lời giải)
│   │   └── exams/             ✅ 2.0 Người học: tree (đọc cây đề, serializer), service (danh sách, chi tiết), attempts (lượt
│   │                                làm, hạn nộp do server ghi, nộp tự động khi hết giờ, lưu đáp án có khóa dòng), grading
│   │                                (chấm, câu sai, chấm lại nền), results, practice (câu sai, luyện theo dạng, thống kê,
│   │                                thêm từ vào ôn tập), content (nội dung theo bộ câu đã chốt, không lộ đáp án)
│   ├── serializers/           4–5  user.ts (GĐ4), word.ts (từ + trạng thái người dùng, chủ đề)
│   ├── types/express.d.ts     ✅ 4  Bổ sung req.user, req.sessionId cho Express
│   └── utils/
│       ├── ApiError.ts        ✅ 1  ApiError(status, code, message, fields?) + hàm tạo nhanh
│       ├── zodFields.ts       ✅ 1  Lỗi zod → fields { tên_trường: thông_báo }
│       ├── zodVi.ts           ✅    Thông báo lỗi zod và lỗi cú pháp JSON bằng tiếng Việt (nhập đề)
│       ├── jlptLevel.ts       ✅    Schema zod cấp độ JLPT dùng chung (body và query lọc); typecheck so JLPT_LEVELS với enum Prisma
│       ├── password.ts        ✅ 2  argon2id hash/verify, chuẩn hóa email, giới hạn 6–128 ký tự
│       ├── like.ts            ✅ 5  escapeLike: escape % _ \ cho ILIKE (dùng ở /words và /admin/words)
│       ├── pagination.ts      ✅ 5  page ≥ 1, page_size 20 (tối đa 100), giá trị sai dùng mặc định
│       └── background.ts      ✅ 2.0 Việc chạy nền trong tiến trình (chấm lại sau khi sửa đáp án); test chờ được
└── tests/
    ├── api/app.test.ts        ✅ 1  health, 404 JSON, body hỏng/quá lớn, CORS, helmet
    ├── api/auth.test.ts       ✅ 4  đăng ký, đăng nhập, me, đăng xuất, phiên hết hạn, phân quyền, Origin, rate limit
    ├── api/words.test.ts      ✅ 5  401, chủ đề, phân trang, lọc, tìm không dấu (+ escape %), yêu thích, ghi chú,
    │                                cách ly A/B, /words/today (chốt ngày, đổi mục tiêu/cấp độ, từ bị xóa)
    ├── api/reviews.test.ts    ✅ 5  mốc cuối ngày giờ VN, thứ tự, limit, next_due_at, lần chấm đầu/sau, Quên,
    │                                dữ liệu sai, 10 request chấm song song, cách ly A/B
    ├── api/quiz.test.ts       ✅ 5  đề đúng quy tắc, ưu tiên từ đã học, lỗi theo trường, chấm trên server, câu bỏ trống,
    │                                nộp lại / nộp song song / hết hạn / quiz của người khác, không đổi SRS, dọn hết hạn
    ├── api/stats.test.ts      ✅ 5  chỉ số khi chưa học, streak (hôm nay chưa học, bị ngắt, dài nhất), hôm nay,
    │                                tuần (thứ Hai, tuần trống), lịch (tính cả hai đầu, 366 ngày, ngày không có thật)
    ├── api/me.test.ts         ✅ 5  cài đặt (từng phần, sai, trường lạ, ảnh hưởng /words/today), tên, đổi mật khẩu
    │                                (400 không phải 401, đăng xuất thiết bị khác), xóa tài khoản (cascade, người khác giữ nguyên)
    ├── api/admin.test.ts      ✅ 5  401/403, sắp xếp (kanji rỗng, level N5→N3, giá trị sai), tìm/lọc, thêm (search_text,
    │                                lỗi giống form, chủ đề, trùng), sửa (giữ trạng thái học, trùng, 404), xóa (cascade, hôm nay)
    ├── api/contract.test.ts   ✅ 6  gọi đủ 73 endpoint của API_CONTRACT.md (đọc từ bảng, bỏ ⏸), so status + schema strict
    ├── api/examAdmin.test.ts  ✅ 2.0 nhập đề mẫu 11 (57 câu, câu ★, lỗi kèm vị trí, 5 MB), xuất/nhập lại, trạng thái,
    │                                kiểm tra, nhân bản, xóa/ẩn, soạn từng tầng, lịch sử, sắp xếp, chấm lại, ảnh, dạng mondai
    ├── api/exams.test.ts      ✅ 2.0 không lộ đáp án, làm lần lượt, chấm khớp bảng đáp án (57/57 = 120), lượt dở, hết giờ,
    │                                nộp song song, chế độ luyện, câu sai (đúng 2 lần thì rời), theo dạng, thống kê, ôn tập
    ├── domain/                ✅ 3  srs, streak, quiz, today (chép từ frontend) + dates, streak quanh nửa đêm giờ VN, normalize;
    │                                2.0: markup, exam (frontend chép)
    └── helpers/               ✅ 6  fixtures, globalSetup, db, api, testDbUrl, contract (schema zod của mọi response)
```

## Luyện viết chữ Hán

| File | Vai trò |
|---|---|
| `prisma/kanji.ts` | Đọc `seed-data/kanji.json` và file nét, thêm chữ còn thiếu (seed) |
| `prisma/seed-data/kanji.json` | Danh sách chữ (các cột theo đặc tả mục 3.1); 343 chữ N3: 20 chữ thử ban đầu, rồi chữ Hán sách N3 (chương 1–9, theo thứ tự sách) |
| `prisma/seed-data/kanjivg/` | File SVG của KanjiVG cho đúng các chữ trong danh sách, CC BY-SA 3.0. Thêm chữ thì thêm file `<mã 5 chữ số hex>.svg` |
| `src/domain/handwriting.ts` | Chấm chữ viết theo nét (chép đôi với frontend) |
| `src/utils/kanjiVg.ts` | Đổi đường SVG của KanjiVG thành dãy điểm |
| `src/modules/kanji/` | `/kanji/session`, `/kanji/due-count`, `/kanji/:character/review` |
| `src/serializers/kanji.ts` | `KanjiCard` của hợp đồng |

## Âm thanh và luyện nghe (API_CONTRACT.md phụ lục M)

| File | Vai trò |
|---|---|
| `src/domain/reading.ts` | Chữ đưa cho engine đọc (`speechText`), chuẩn hóa cách đọc khi chấm nghe chép (`normalizeReading`). Chỉ có ở backend |
| `src/domain/listening.ts` | Dạng câu theo số lần gặp, mức chấm của một câu nghe. Chỉ có ở backend |
| `src/utils/audioUrl.ts` | `audio_url` của một từ, điều kiện "đã có âm thanh" |
| `src/modules/audio/voicevox.ts` | Gọi VOICEVOX, đổi WAV sang MP3 bằng ffmpeg |
| `src/modules/audio/storage.ts` | Ghi, đọc, xóa file ở `UPLOAD_DIR/audio` |
| `src/modules/audio/queue.ts` | Hàng đợi tạo âm thanh trong database, chạy nền cùng API, thử lại khi lỗi |
| `src/modules/audio/{routes,service,schemas}.ts` | `/audio/words/:file`, `/audio/credit`, `/admin/audio`, `/admin/words/:id/audio` |
| `src/modules/listening/` | `/listening/today`, `/listening/hint/:wordId`, `/listening/answers` |
| `prisma/migrations/20261222150000_audio_listening/` | Cột âm thanh của `words`, bảng `audio_jobs`, `listening_cards`, `listening_logs`; thêm quyền `listening` cho nhóm hệ thống |

## App cài trên điện thoại (API_CONTRACT.md phụ lục N)

| File | Vai trò |
| --- | --- |
| `src/middleware/clientVersion.ts` | Bản giao diện thấp hơn `MIN_CLIENT_VERSION` → 426 `CLIENT_OUTDATED` |

## Phân quyền và quản lý người dùng (API_CONTRACT.md phụ lục L)

| File | Vai trò |
| --- | --- |
| `src/utils/features.ts` | Danh sách tính năng, quyền thực tế của một người (`featuresOf`) |
| `src/middleware/requireFeature.ts` | Thiếu quyền → 403 `FEATURE_DISABLED` |
| `src/modules/exams/access.ts` | Ngoại lệ cho người mất quyền luyện đề: làm nốt lượt dở, xem kết quả trong 24 giờ |
| `src/utils/lastStudied.ts` | Ghi lần học gần nhất |
| `src/modules/adminUsers/` | `users` (danh sách, chi tiết, chuyển nhóm, khóa, vai trò), `groups` (nhóm quyền), `audit` (nhật ký), `locks` (khóa admin và nhóm khi ghi song song) |
| `prisma/migrations/20261222120000_user_permissions/` | Bảng `permission_groups`, `audit_logs`; tạo nhóm "Đầy đủ" và xếp mọi học viên hiện có vào đó |
