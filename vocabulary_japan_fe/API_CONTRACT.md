# Hợp đồng API – App học từ vựng tiếng Nhật

Chép nguyên từ mục 4 của prompt frontend. Đây là nguồn sự thật duy nhất cho cả frontend và backend.
Kiểu dữ liệu (`User`, `Word`, `WordWithState`, …) xem mục 3 của prompt, bản TypeScript ở `src/types/`.
Các chi tiết đã chốt khi làm frontend nằm ở **Phụ lục** cuối file.

## 4.1 Biến môi trường

| Biến            | Giá trị                                          | Mặc định               |
| --------------- | ------------------------------------------------ | ---------------------- |
| `VITE_API_URL`  | URL gốc backend, ví dụ `https://api.example.com` | rỗng (gọi cùng domain) |

## 4.2 Client và cách tổ chức

- Một client duy nhất ở `src/api/client.ts`: fetch wrapper, tiền tố `/api`, `credentials: "include"`, header JSON, `X-Client-Version` (phụ lục N), timeout 15 giây.
- Response lỗi luôn có dạng `{ error: { code, message, fields? } }`. Client ném `ApiError` có `status`, `code`, `message`, `fields`.
- Khi nhận 401 ở bất kỳ request nào trừ `/auth/login` và `/auth/me`: xóa cache người dùng và chuyển về `/dang-nhap?next=<trang hiện tại>`.
- Các module: `authApi`, `wordsApi`, `reviewApi`, `kanjiApi`, `listeningApi`, `quizApi`, `statsApi`, `meApi`, `adminApi`, `audioAdminApi`, và cho module luyện đề (SRS 2.0) `examsApi`, `examAdminApi`. Mỗi hàm có kiểu tham số và kiểu trả về.
- Custom hook bọc TanStack Query ở `src/hooks/queries/`. Component không bao giờ gọi fetch hay module API trực tiếp.
- Query keys tập trung ở `src/api/queryKeys.ts`. Sau khi chấm điểm một thẻ, invalidate `reviews.due`, `words.today` và `stats.*`. Thao tác yêu thích và ghi chú dùng optimistic update.

## 4.3 API giả lập cho test

App chạy thật luôn gọi backend. API giả lập chỉ còn dùng trong test:

- MSW v2 (node): `src/test/mock/handlers/*.ts`, bật trong `src/test/setup.ts`. Test đi qua cùng client với app thật.
- Dữ liệu giả lưu trong localStorage (khóa tiền tố `jpvocab:`), xóa sau mỗi test.
- Phiên đăng nhập giả: lưu id người dùng hiện tại trong localStorage, mật khẩu băm SHA-256 bằng Web Crypto.
- SRS chạy trong handler giả lập bằng cùng hàm ở `src/utils/srs.ts` (mục 5).

## 4.4 Mã lỗi

| HTTP | code                  | Khi nào                                              |
| ---- | --------------------- | ---------------------------------------------------- |
| 400  | `VALIDATION_ERROR`    | Dữ liệu sai. `fields` là `{ tên_trường: thông_báo }` |
| 401  | `UNAUTHORIZED`        | Chưa đăng nhập hoặc phiên hết hạn                    |
| 401  | `INVALID_CREDENTIALS` | Sai email hoặc mật khẩu khi đăng nhập                |
| 403  | `FORBIDDEN`           | Không đủ quyền (không phải admin)                    |
| 404  | `NOT_FOUND`           | Không tìm thấy tài nguyên                            |
| 409  | `EMAIL_TAKEN`         | Email đã được đăng ký                                |
| 409  | `LAST_ADMIN`          | Xóa, khóa hoặc gỡ quyền quản trị viên cuối còn hoạt động |
| 403  | `FEATURE_DISABLED`    | Nhóm quyền không có tính năng này. `details: { feature }` (phụ lục L) |
| 403  | `ACCOUNT_LOCKED`      | Đăng nhập đúng mật khẩu vào tài khoản bị khóa        |
| 409  | `DEFAULT_GROUP`       | Xóa nhóm quyền mặc định                              |
| 409  | `SYSTEM_GROUP`        | Bớt quyền hoặc xóa nhóm hệ thống                     |
| 426  | `CLIENT_OUTDATED`     | Bản giao diện quá cũ. `details: { min_version }` (phụ lục N) |
| 429  | `RATE_LIMITED`        | Gửi quá nhiều request                                |
| 500  | `INTERNAL_ERROR`      | Lỗi server                                           |

Mã lỗi của module luyện đề (SRS 2.0, mục 5.2). Các lỗi này có thể kèm `details` (object) trong `error`:

| HTTP | code                  | Khi nào                                                                          |
| ---- | --------------------- | -------------------------------------------------------------------------------- |
| 409  | `ATTEMPT_SUBMITTED`   | Lưu câu trả lời, bắt đầu hoặc nộp một phần đã nộp                                |
| 409  | `SECTION_TIME_UP`     | Lưu câu trả lời sau hạn nộp của phần (phần được nộp tự động)                      |
| 409  | `ATTEMPT_IN_PROGRESS` | Bắt đầu lượt mới khi còn lượt dở mà chưa xác nhận bỏ. `details: { attempt_id }`  |
| 409  | `EXAM_HAS_ATTEMPTS`   | Xóa đề đã có lượt làm                                                            |
| 409  | `CONFIRM_REGRADE`     | Đổi đáp án đúng của câu đã có bài được chấm mà chưa gửi `confirm_regrade: true`. `details: { attempt_count }` |
| 422  | `EXAM_INVALID`        | Xuất bản hoặc nhập đề còn lỗi. `details: { errors: ExamIssue[], warnings: ExamIssue[] }` |

## 4.5 Endpoint

Mọi đường dẫn có tiền tố `/api`. Thành công trả 200 trừ khi ghi khác. Danh sách phân trang luôn có dạng `{ items, page, page_size, total }`.

### Hệ thống

| Method | Đường dẫn | Body / Query | Trả về          |
| ------ | --------- | ------------ | --------------- |
| GET    | `/health` |              | `{ ok: true }`  |

Không cần đăng nhập. Dùng để kiểm tra server khi deploy (thêm theo prompt backend, mục 3.1).

### Xác thực

| Method | Đường dẫn        | Body / Query                        | Trả về                    |
| ------ | ---------------- | ----------------------------------- | ------------------------- |
| POST   | `/auth/register` | `{ email, password, display_name }` | 201 `{ user: User }`      |
| POST   | `/auth/login`    | `{ email, password }`               | `{ user: User }`          |
| POST   | `/auth/logout`   |                                     | 204                       |
| GET    | `/auth/me`       |                                     | `{ user: User }` hoặc 401 |

### Từ vựng

| Method | Đường dẫn             | Body / Query                                                       | Trả về                                                              |
| ------ | --------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------- |
| GET    | `/words/today`        |                                                                    | `{ date, goal, level, level_total, new_words: WordWithState[], learned_today: number }` |
| GET    | `/words`              | `level, topic, q, favorite, status, page, page_size` (mặc định 20) | Phân trang `WordWithState`                                          |
| GET    | `/words/:id`          |                                                                    | `WordWithState`                                                     |
| GET    | `/topics`             |                                                                    | `Topic[]`                                                           |
| PUT    | `/words/:id/favorite` | `{ is_favorite }`                                                  | `WordWithState`                                                     |
| PUT    | `/words/:id/note`     | `{ note }`                                                         | `WordWithState`                                                     |

### Ôn tập (SRS)

| Method | Đường dẫn          | Body / Query          | Trả về                              |
| ------ | ------------------ | --------------------- | ----------------------------------- |
| GET    | `/reviews/due`     | `limit` (mặc định 50) | `{ items: WordWithState[], total }` |
| POST   | `/reviews/:wordId` | `{ quality: 0–5 }`    | `{ word: WordWithState }`           |

### Luyện viết chữ Hán

Mọi endpoint cần đăng nhập. Kiểu dữ liệu và luật ở phụ lục K.

| Method | Đường dẫn                  | Body / Query                                  | Trả về                                        |
| ------ | -------------------------- | --------------------------------------------- | --------------------------------------------- |
| GET    | `/kanji/session`           |                                               | `KanjiSession`                                |
| GET    | `/kanji/due-count`         |                                               | `{ total }`                                   |
| POST   | `/kanji/:character/review` | `{ strokes, hint_used?, revealed? }`            | `{ kanji: KanjiCard, grade: WritingGrade }`   |

### Âm thanh và luyện nghe

Mọi endpoint cần đăng nhập. Kiểu dữ liệu và luật ở phụ lục M.

| Method | Đường dẫn                 | Body / Query                              | Trả về                                   |
| ------ | ------------------------- | ----------------------------------------- | ---------------------------------------- |
| GET    | `/audio/words/:file`      |                                           | File MP3 (hỗ trợ Range, cache 1 năm)     |
| GET    | `/audio/credit`           |                                           | `{ credit }` (tên giọng phải ghi công)   |
| GET    | `/listening/today`        |                                           | `ListeningToday`                         |
| GET    | `/listening/hint/:wordId` |                                           | `{ length, first }`                      |
| POST   | `/listening/answers`      | `{ word_id, kind, answer, used_hint? }`   | `ListeningResult`                        |

### Quiz

| Method | Đường dẫn      | Body / Query                                                 | Trả về                                   |
| ------ | -------------- | ------------------------------------------------------------ | ---------------------------------------- |
| POST   | `/quiz/start`  | `{ mode: 'jp_vi' \| 'vi_jp', level, count: 10 \| 20 \| 30 }` | `{ quiz_id, questions: QuizQuestion[] }` |
| POST   | `/quiz/submit` | `{ quiz_id, answers: [{ question_id, option_id }] }`         | `QuizResult`                             |

```ts
interface QuizQuestion {
  id: string;
  word_id: string;
  prompt: string; // jp_vi: kanji hoặc kana; vi_jp: nghĩa tiếng Việt
  prompt_sub: string | null; // jp_vi: cách đọc, hiện sau khi trả lời
  options: { id: string; text: string }[]; // đúng 4 đáp án
  correct_option_id: string; // gửi kèm để phản hồi tức thì
}

interface QuizResult {
  total: number;
  correct: number;
  score_percent: number;
  wrong: { question_id: string; word: Word; chosen_text: string; correct_text: string }[];
}
```

### Thống kê

| Method | Đường dẫn         | Body / Query            | Trả về                                                                                                        |
| ------ | ----------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------- |
| GET    | `/stats/overview` |                         | `{ streak_days, longest_streak, studied_today, total_learned, mastered, due_today, listened, today: { new_learned, reviewed, goal } }` |
| GET    | `/stats/weekly`   | `weeks` (mặc định 8)    | `{ weeks: [{ week_start, new_learned, reviewed }] }`                                                          |
| GET    | `/stats/calendar` | `from, to` (YYYY-MM-DD) | `{ days: [{ date, count }] }`                                                                                 |

### Tài khoản

| Method | Đường dẫn      | Body / Query                         | Trả về                                        |
| ------ | -------------- | ------------------------------------ | --------------------------------------------- |
| PUT    | `/me/settings` | `Partial<UserSettings>`              | `{ user: User }`                              |
| PUT    | `/me/profile`  | `{ display_name }`                   | `{ user: User }`                              |
| PUT    | `/me/password` | `{ current_password, new_password }` | 204                                           |
| GET    | `/me/export` ⏸ |                                      | JSON gồm user, trạng thái từng từ, lịch sử ôn |
| DELETE | `/me`          | `{ password }`                       | 204                                           |

### Quản trị (chỉ `role: admin`, ngược lại 403)

| Method | Đường dẫn             | Body / Query                                                     | Trả về                                                              |
| ------ | --------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------- |
| GET    | `/admin/words`        | `q, level, topic, page, page_size`                               | Phân trang `Word`                                                   |
| POST   | `/admin/words`        | `Word` không có id                                               | 201 `Word`                                                          |
| PUT    | `/admin/words/:id`    | `Word` không có id                                               | `Word`                                                              |
| DELETE | `/admin/words/:id`    |                                                                  | 204                                                                 |
| POST   | `/admin/words/import` ⏸ | `{ format: 'csv' \| 'json', content: string, dry_run: boolean }` | `{ valid_count, created_count, errors: [{ row, field, message }] }` |
| GET    | `/admin/words/export` ⏸ | `format=csv\|json`                                               | File tải về                                                         |

Âm thanh của từ (phụ lục M):

| Method | Đường dẫn                | Body / Query                                  | Trả về                                          |
| ------ | ------------------------ | --------------------------------------------- | ----------------------------------------------- |
| GET    | `/admin/audio`           | `status, q, page, page_size`                  | Phân trang `AudioWord`, thêm `counts`           |
| POST   | `/admin/audio/generate`  | `{ word_ids }` hoặc `{ all_missing: true }`   | `{ queued }`                                    |
| POST   | `/admin/words/:id/audio` |                                               | `AudioWord`                                     |

Import với `dry_run: true` chỉ kiểm tra, không ghi. Giao diện gọi dry run trước để xem trước, rồi mới gọi thật.

> ⏸ **Tạm hoãn (22/10/2026):** ba endpoint xuất/nhập (`/me/export`, `/admin/words/import`, `/admin/words/export`) đã được gỡ khỏi frontend và mock. Prompt backend cũng đã bỏ `/me/export`, nên backend không cài đặt ba endpoint này. Giữ đặc tả ở đây (kèm phụ lục G, H) để làm lại sau.

### Quản trị người dùng và nhóm quyền (chỉ `role: admin`, ngược lại 403)

Kiểu dữ liệu và luật ở phụ lục L.

| Method | Đường dẫn                    | Body / Query                                                        | Trả về                      |
| ------ | ---------------------------- | ------------------------------------------------------------------- | --------------------------- |
| GET    | `/admin/users`               | `q, role, group_id, status, sort, order, page, page_size`           | Phân trang `AdminUser`      |
| PUT    | `/admin/users/group`         | `{ user_ids, group_id }`                                            | `{ changed, skipped }`      |
| GET    | `/admin/users/:id`           |                                                                     | `AdminUserDetail`           |
| PUT    | `/admin/users/:id/status`    | `{ status: 'active' \| 'locked', reason? }`                         | `AdminUserDetail`           |
| PUT    | `/admin/users/:id/role`      | `{ role, confirm_email? }`                                          | `AdminUserDetail`           |
| GET    | `/admin/users/:id/audit`     | `page, page_size`                                                   | Phân trang `AuditEntry`     |
| GET    | `/admin/groups`              |                                                                     | `PermissionGroup[]`         |
| POST   | `/admin/groups`              | `{ name, description, features }`                                   | 201 `PermissionGroup`       |
| GET    | `/admin/groups/audit`        | `page, page_size`                                                   | Phân trang `AuditEntry`     |
| PUT    | `/admin/groups/:id`          | `{ name, description, features }`                                   | `PermissionGroup`           |
| PUT    | `/admin/groups/:id/default`  |                                                                     | `PermissionGroup`           |
| DELETE | `/admin/groups/:id`          | `{ move_to_group_id? }`                                             | 204                         |

### Luyện đề JLPT (SRS 2.0)

Kiểu dữ liệu ở phụ lục J; bản TypeScript ở `src/types/exam.ts`. Mọi endpoint cần đăng nhập. Lượt làm của người khác trả 404.

| Method | Đường dẫn                                    | Body / Query                                                     | Trả về                                   |
| ------ | -------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------- |
| GET    | `/exams`                                     | `level`                                                          | `ExamListItem[]`                         |
| GET    | `/exams/:id`                                 |                                                                  | `ExamDetail`                             |
| GET    | `/exams/:id/attempts`                        |                                                                  | `AttemptSummary[]`                       |
| POST   | `/exams/:id/attempts`                        | `{ mode, scope, discard_in_progress? }`                          | 201 `{ attempt_id }`                     |
| GET    | `/attempts/in-progress`                      |                                                                  | `OpenAttempt[]` (tối đa 3, phụ lục L)     |
| GET    | `/attempts/:id`                              |                                                                  | `AttemptState`                           |
| PUT    | `/attempts/:id/position`                     | `{ question_id }`                                                | 204                                      |
| POST   | `/attempts/:id/sections/:sectionId/start`    |                                                                  | `AttemptState`                           |
| PUT    | `/attempts/:id/answers/:questionId`          | `{ choice?, flagged?, time_spent_ms?, changed_at? }`             | `{ answer: SavedAnswer, feedback: Feedback \| null }` |
| POST   | `/attempts/:id/sections/:sectionId/submit`   |                                                                  | `{ attempt_status, next_section_id }`    |
| POST   | `/attempts/:id/finish`                       |                                                                  | `{ attempt_status: 'submitted' }`        |
| GET    | `/attempts/:id/result`                       |                                                                  | `AttemptResult`                          |
| GET    | `/practice/mondai-types`                     | `level`                                                          | `PracticeType[]`                         |
| GET    | `/practice/wrong-questions`                  |                                                                  | `{ total, items: WrongQuestionItem[] }`  |
| POST   | `/practice/wrong-questions`                  | `{ level?, limit? }` (mặc định 20, tối đa 50)                    | 201 `{ attempt_id }`                     |
| POST   | `/practice/by-type`                          | `{ level, mondai_type, count }` (1–50, mặc định 10)              | 201 `{ attempt_id }`                     |
| GET    | `/stats/exams`                               |                                                                  | `ExamStats`                              |
| POST   | `/reviews/from-explanation`                  | `{ word_id }`                                                    | `{ word: WordWithState, already_in_reviews }` |
| GET    | `/uploads/:id`                               |                                                                  | Ảnh của bài đọc (PNG, JPEG, WebP, GIF)   |

### Quản trị đề thi (chỉ `role: admin`, ngược lại 403)

| Method | Đường dẫn                           | Body / Query                                  | Trả về                                         |
| ------ | ----------------------------------- | --------------------------------------------- | ---------------------------------------------- |
| GET    | `/admin/exams`                      | `level, status`                               | `AdminExamListItem[]`                          |
| POST   | `/admin/exams`                      | `ExamInfoInput`                               | 201 `AdminExam`                                |
| GET    | `/admin/exams/:id`                  |                                               | `AdminExam`                                    |
| PUT    | `/admin/exams/:id`                  | `Partial<ExamInfoInput>`                      | `AdminExam`                                    |
| DELETE | `/admin/exams/:id`                  |                                               | 204                                            |
| POST   | `/admin/exams/:id/duplicate`        |                                               | 201 `AdminExam`                                |
| POST   | `/admin/exams/:id/validate`         |                                               | `ValidationResult`                             |
| PUT    | `/admin/exams/:id/status`           | `{ status }`                                  | `AdminExam`                                    |
| PUT    | `/admin/exams/:id/order`            | `{ sections: [{ id, mondai: [{ id, passages: id[], questions: id[] }] }] }` | `AdminExam`      |
| GET    | `/admin/exams/:id/export`           |                                               | File JSON (định dạng nhập đề)                  |
| POST   | `/admin/exams/import`               | `{ content: string, dry_run: boolean }`       | `ImportDryRun` hoặc 201 `{ exam: AdminExam, warnings }` |
| GET    | `/admin/exams/import-template`      |                                               | File JSON mẫu (đề mẫu số 11)                   |
| POST   | `/admin/sections`                   | `{ exam_id, title, kind?, duration_minutes?, score_group? }` | 201 `AdminExam`                 |
| PUT    | `/admin/sections/:id`               | `Partial<…>`                                  | `AdminSection` không có `mondai`               |
| DELETE | `/admin/sections/:id`               |                                               | `AdminExam`                                    |
| POST   | `/admin/mondai`                     | `{ section_id, type_id?, number?, instructions?, tip? }` | 201 `AdminExam`                     |
| PUT    | `/admin/mondai/:id`                 | `Partial<…>`                                  | `AdminMondai` không có `passages`, `questions` |
| DELETE | `/admin/mondai/:id`                 |                                               | `AdminExam`                                    |
| POST   | `/admin/passages`                   | `{ mondai_id, …AdminPassage }`                | 201 `AdminExam`                                |
| PUT    | `/admin/passages/:id`               | `Partial<…>`                                  | `AdminPassage`                                 |
| DELETE | `/admin/passages/:id`               |                                               | `AdminExam`                                    |
| POST   | `/admin/questions`                  | `{ mondai_id, kind?, passage_id?, …AdminQuestion }` | 201 `AdminExam`                          |
| PUT    | `/admin/questions/:id`              | `Partial<…> & { confirm_regrade? }`           | `AdminQuestion`                                |
| DELETE | `/admin/questions/:id`              |                                               | `AdminExam`                                    |
| GET    | `/admin/questions/:id/history`      |                                               | `QuestionEdit[]`                               |
| POST   | `/admin/uploads`                    | Ảnh thô, header `Content-Type: image/*` (≤ 2 MB) | 201 `{ id, content_type, size, markup }`    |
| GET    | `/admin/mondai-types`               |                                               | `MondaiType[]`                                 |
| POST   | `/admin/mondai-types`               | `MondaiType`                                  | 201 `MondaiType`                               |
| PUT    | `/admin/mondai-types/:id`           | `Partial<MondaiType>` không có `id`           | `MondaiType`                                   |

Thêm và xóa đổi cấu trúc (số câu, thứ tự) nên trả trọn cây đề; sửa (tự lưu từng phần) chỉ trả phần vừa sửa. Định dạng file nhập đề: `vocabulary_japan_be/EXAM_IMPORT_FORMAT.md`.

---

## Phụ lục: chi tiết đã chốt khi làm frontend

Những điểm hợp đồng gốc chưa nói rõ. Mock (`src/test/mock/handlers/`) đã làm đúng như dưới đây; backend nên làm giống.

### A. Phần mở rộng so với hợp đồng gốc

1. **`GET /reviews/due` trả thêm `next_due_at: string | null`**: `due_at` sớm nhất của các thẻ chưa đến hạn (xem phụ lục D). Trang Ôn tập cần trường này cho trạng thái rỗng ("Lần ôn tiếp theo: thứ Sáu"), vì hợp đồng gốc không có cách nào khác để biết.
2. **`GET /admin/words` nhận thêm `sort` và `order`**, để bảng Quản trị sắp xếp theo cột trên toàn bộ dữ liệu, không chỉ trong trang hiện tại.
   - `sort` ∈ `id | kanji | kana | romaji | level | type | topic_id`, mặc định `id`.
   - `order` ∈ `asc | desc`, mặc định `asc`.
   - `level` sắp theo thứ tự N5 → N4 → N3 (dễ → khó), không theo chuỗi. Từ không có kanji đứng đầu khi sắp `kanji` tăng dần.
   - Cùng giá trị thì sắp tiếp theo `id`, cùng chiều.
   - Giá trị không hợp lệ thì dùng mặc định.
3. **`GET /health`** trả `{ ok: true }`, không cần đăng nhập. Thêm theo prompt backend (mục 3.1) để kiểm tra khi deploy. Frontend không gọi endpoint này.

### B. Quy ước chung

- `JlptLevel` hiện là `'N5' | 'N4' | 'N3'`, xếp từ dễ đến khó; mọi danh sách có sắp theo cấp độ đều theo thứ tự này. Cấp độ ngoài danh sách (kể cả N2, N1 khi chưa thêm) trả 400 `VALIDATION_ERROR` với `fields.level = "Cấp độ không hợp lệ"`, ở cả body lẫn query lọc. Query lọc để trống `level` thì không lọc.
- Tham số boolean trên query (`favorite`) gửi dưới dạng `true`. Server chấp nhận cả `true` và `1`.
- `page` bắt đầu từ 1. `page_size` tối đa 100. Giá trị không hợp lệ thì dùng mặc định.
- Email được trim và chuyển về chữ thường trước khi lưu và so sánh.
- Sai mật khẩu hiện tại ở `PUT /me/password` và `DELETE /me` trả **400 `VALIDATION_ERROR`** với `fields.current_password` hoặc `fields.password`, **không trả 401**. Lý do: client hiểu 401 ở các endpoint này là phiên hết hạn và sẽ đăng xuất người dùng.
- `DELETE /me`: hệ thống luôn còn ít nhất một quản trị viên (FR-044). Đúng mật khẩu nhưng người xóa là admin duy nhất còn hoạt động thì trả **409 `LAST_ADMIN`**, không xóa gì, `message = "Bạn là quản trị viên duy nhất. Cần có thêm một quản trị viên khác trước khi xóa tài khoản này."`. Kiểm tra mật khẩu trước, rồi mới kiểm tra điều kiện này. Hai admin cùng xóa một lúc thì chỉ một người xóa được.
- Validate theo các schema zod ở `src/schemas/`: tên hiển thị 2–40 ký tự, mật khẩu tối thiểu 6 ký tự, ghi chú tối đa 500 ký tự.
- `POST /auth/register` đăng nhập luôn (đặt cookie phiên). Cài đặt mặc định của tài khoản mới: `{ daily_goal: 10, level: 'N5', theme: 'system' }`.

### C. Từ vựng

- `GET /words`:
  - Sắp xếp theo cấp độ (N5, N4, N3), rồi `topic_id`, rồi `id`.
  - `q` tìm trong kanji, kana, romaji và mọi nghĩa tiếng Việt. Không phân biệt hoa thường và dấu tiếng Việt (xem `src/utils/normalize.ts`).
- `GET /words/today`:
  - `date` là ngày hiện tại dạng YYYY-MM-DD.
  - Danh sách được chốt cho cả ngày, cùng với `goal` và `level` dùng khi chọn. Đổi `daily_goal` hoặc `level` giữa ngày **chỉ áp dụng từ ngày mai**: hôm nay vẫn trả đúng danh sách, `goal` và `level` đã chốt (có thể khác cài đặt hiện tại). Giao diện hiển thị tiến độ và nhãn cấp độ theo hai giá trị này.
  - `new_words` gồm cả từ đã học hôm nay, với trạng thái mới, để giao diện đánh dấu "đã học".
  - `level_total` là tổng số từ của cấp độ trong kho, để phân biệt "đã học hết" với "cấp độ chưa có từ".
  - `learned_today` là số từ trong danh sách hôm nay được chấm lần đầu trong hôm nay.
- `DELETE /admin/words/:id` xóa luôn trạng thái của từ đó ở mọi người dùng.
- `POST` và `PUT /admin/words`:
  - `topic_id` không tồn tại → 400 `VALIDATION_ERROR`, `fields.topic_id = "Chủ đề không tồn tại"`.
  - Trùng `(kanji, kana, level)` với một từ khác (hai kanji rỗng coi là bằng nhau) → 400 `VALIDATION_ERROR`, `fields.kana = "Từ này đã có trong dữ liệu"`. Sửa một từ mà giữ nguyên nội dung thì không tính là trùng với chính nó.
  - Câu ví dụ là tùy chọn: bốn trường `example_jp`, `example_kana`, `example_romaji`, `example_vi` để trống cả bốn (chuỗi rỗng `""`) hoặc nhập đủ cả bốn. Nhập một phần → 400 `VALIDATION_ERROR`, `fields.<trường còn trống> = "Nhập …"`. Từ không có câu ví dụ được trả về với cả bốn trường là `""`; giao diện không hiện khung ví dụ.

### D. Ôn tập

- `quality` là số nguyên 0–5; ngoài khoảng này trả 400. Giao diện chỉ gửi 1, 3, 4, 5.
- Mỗi lần chấm được ghi vào lịch sử với `was_new = true` nếu trước đó từ có `status = new`.
- Từ **đến hạn** (`GET /reviews/due`, `due_today` của `/stats/overview`, huy hiệu menu Ôn tập): `status ≠ new` và `due_at ≤ thời điểm hiện tại`. Từ chấm Quên (đến hạn sau 10 phút) chỉ được tính khi đủ 10 phút; từ có `interval_days ≥ 1` đến hạn từ 00:00 ngày đó nên được tính cả ngày.
- `next_due_at` là `due_at` sớm nhất của các thẻ chưa đến hạn (`due_at > thời điểm hiện tại`).

### E. Quiz

- `prompt_sub` ở chế độ `jp_vi`:
  - Từ có kanji: `"<kana> · <romaji>"`.
  - Từ không có kanji: `"<romaji>"`.
  - Ở chế độ `vi_jp`, `prompt_sub` luôn là `null`.
- Nội dung đáp án:
  - `jp_vi`: nghĩa chính.
  - `vi_jp`: `"<kanji>（<kana>）"`, hoặc chỉ kana nếu từ không có kanji.
- Cấp độ có ít hơn 4 từ thì trả 400, với `fields.level`. Cấp độ có ít từ hơn `count` thì quiz có ít câu hơn.
- `POST /quiz/submit`: câu không có trong `answers` được tính là sai, với `chosen_text = ""`. Quiz của người khác hoặc không tồn tại thì trả 404.
- Bộ câu hỏi lưu ở server và hết hạn sau 2 giờ kể từ `POST /quiz/start`. Server chấm lại bằng bộ câu đã lưu, không tin kết quả client tự tính.
- Mỗi bài chỉ nộp được một lần (theo prompt backend, mục 3.2). Lỗi đều là 400 `VALIDATION_ERROR` ở trường `quiz_id`:
  - Bài đã nộp: `"Bài quiz này đã được nộp. Làm bài mới nhé."`
  - Bài hết hạn: `"Bài quiz đã hết hạn. Làm bài mới nhé."`

### F. Thống kê

- `week_start` là thứ Hai đầu tuần. Danh sách tuần tăng dần và kết thúc ở tuần hiện tại.
- Phân loại lượt chấm cho `new_learned` và `reviewed`:
  - `new_learned` là số lượt chấm có `was_new = true`.
  - `reviewed` là số lượt chấm còn lại, kể cả lượt chấm lại một thẻ vừa "Quên" trong cùng phiên.
- `/stats/calendar`:
  - `from` và `to` là bắt buộc, tính cả hai đầu, tối đa 366 ngày (theo prompt backend, mục 5.4). Sai định dạng, ngày không có thật hoặc `from` sau `to` thì trả 400.
  - Chỉ trả những ngày có `count > 0`. `count` là tổng số lượt chấm trong ngày.
- `studied_today`: hôm nay đã có lượt chấm thẻ, chấm chữ viết hoặc trả lời câu nghe nào chưa.
- `today.new_learned` đếm số từ khác nhau, không đếm số lượt.
- Luyện viết chữ Hán (phụ lục K): mỗi lần chấm một chữ là một lượt. `streak_days`, `longest_streak`, `/stats/weekly` (lượt đầu của chữ vào `new_learned`, còn lại vào `reviewed`) và `/stats/calendar` tính cả lượt viết. `total_learned`, `mastered`, `due_today` và `today` chỉ tính từ vựng.
- Luyện nghe (phụ lục M): mỗi câu được chấm là một lượt, tính như lượt viết. `listened` là số từ đã luyện nghe ít nhất một lần.

### G. Xuất dữ liệu ⏸ (tạm hoãn)

`GET /me/export` trả về:

```ts
{
  exported_at: string;
  user: User;
  words: (UserWordState & { word_id: string; kanji: string | null; kana: string })[]; // chỉ từ đã có tương tác
  reviews: { word_id: string; quality: number; reviewed_at: string; was_new: boolean }[];
}
```

### H. Import và export từ vựng ⏸ (tạm hoãn)

- CSV dùng UTF-8, dòng đầu là tên cột.
- Các cột: `kanji, kana, romaji, meanings_vi, type, level, topic_id, example_jp, example_kana, example_romaji, example_vi`.
  - `meanings_vi` ngăn cách bằng `|`.
  - Ô `kanji` để trống nghĩa là `null`.
  - Cột `id` nếu có thì bị bỏ qua.
- File export CSV:
  - Có cột `id` đứng đầu.
  - Có BOM UTF-8, để Excel nhận đúng mã hóa.
  - Tên file `tu-vung-YYYY-MM-DD.csv` hoặc `.json`, gửi qua header `Content-Disposition: attachment`.
- JSON import là một mảng các object `Word` không có id.
- Số dòng `row` trong lỗi import:
  - `row = 1` là dòng dữ liệu đầu tiên: với CSV là dòng ngay sau tiêu đề, với JSON là phần tử đầu tiên của mảng.
  - Lỗi cấu trúc file (thiếu cột, JSON hỏng, file trống) có `row = 0` và `field = "content"`.
- Mỗi dòng có thể có nhiều lỗi, mỗi trường một lỗi.
- Từ trùng cặp `kanji` + `kana` với dữ liệu sẵn có, hoặc với dòng trước trong cùng file, bị báo lỗi ở `field = "kana"`.
- Nhập thật (`dry_run: false`) ghi các dòng hợp lệ và bỏ qua dòng lỗi. Khi đó `created_count = valid_count`.

### J. Luyện đề JLPT (SRS 2.0)

Cú pháp đánh dấu trong mọi nội dung đề (DR-EX-08): furigana `{漢字|かんじ}`, phần được hỏi `【…】`, chữ đậm `**…**`, chỗ trống `（　）`, chỗ trống đánh số `[[18]]`, bảng Markdown, ảnh `![mô tả](upload:<id>)` trên một dòng riêng. Bộ phân tích dùng chung: backend `src/domain/markup.ts`, frontend `src/utils/markup.ts`.

**Luật chính**

- Người học chỉ thấy đề `published`. Đề `hidden` vẫn xem lại được kết quả các lượt cũ.
- `mode`: `exam` (thi thử trọn đề, `scope.type = 'exam'`), `section` (luyện một phần có bấm giờ, `scope.type = 'section'`), `practice` (không giới hạn giờ, `scope.type` là `exam`, `section` hoặc `mondai`). Lượt `wrong_review` và `by_type` tạo qua `/practice/*`, không thuộc một đề (`exam = null`).
- Chế độ có bấm giờ: mỗi phần bắt đầu bằng `POST …/start`; server ghi `deadline_at`. Phần chưa bắt đầu hoặc đã nộp có `mondai: null` (không gửi câu hỏi). Phần sau chỉ bắt đầu được khi phần trước đã nộp. Hết hạn thì server tự nộp phần đó ở request kế tiếp, với `submitted_at = deadline_at`. Đồng hồ trên trình duyệt tính theo `deadline_at` và độ lệch `server_now`.
- Trước khi phần được nộp, không response nào của người học chứa `correct_option`, `star_order`, `explanation`, `learner_note` (trừ chế độ không giới hạn giờ).
- Chế độ không giới hạn giờ: lựa chọn đầu tiên của một câu được chấm ngay, `PUT …/answers` trả `feedback`; câu đã chấm không đổi lựa chọn nữa. Kết thúc bằng `POST /attempts/:id/finish`.
- `PUT …/answers`: trường nào không gửi thì giữ nguyên. `time_spent_ms` là tổng thời gian ở câu, server giữ giá trị lớn nhất. Bản gửi có `changed_at` cũ hơn bản đã lưu thì không ghi đè lựa chọn và cờ.
- Điểm ước tính (`score`) chỉ có khi `scope_type = 'exam'` và cấp N4, N5: `round(đúng ÷ tổng × 120)`, điểm liệt 38, tổng cần đỗ 90 (N4) hoặc 80 (N5), `listening_needed = max(19, tổng cần đỗ − điểm)`; `null` nếu chưa qua điểm liệt hoặc cần hơn 60.
- Danh sách câu sai: câu trả lời sai (khi nộp phần có bấm giờ, hoặc khi trả lời ở chế độ luyện) vào danh sách; câu trong danh sách làm đúng 2 lần liên tiếp thì rời danh sách. Câu không trả lời không tính.
- Sửa đáp án đúng của câu đã có bài được chấm: lần đầu trả 409 `CONFIRM_REGRADE`; gửi lại kèm `confirm_regrade: true` thì lưu và chấm lại nền; các lượt bị ảnh hưởng có `regraded_at`.

**Kiểu dữ liệu**

```ts
type ExamStatus = 'draft' | 'pending_review' | 'published' | 'hidden';
type AnswerKind = 'choice' | 'star';
type AttemptMode = 'exam' | 'section' | 'practice' | 'wrong_review' | 'by_type';
type ScopeType = 'exam' | 'section' | 'mondai' | 'wrong' | 'by_type';

interface Explanation {
  answer: string; full_sentence: string; translation_vi: string; why_correct: string; why_wrong: string;
  grammar: { pattern: string; explanation: string; examples: string[] }[];
  vocab: { word: string; reading: string; meaning: string; word_id: string | null }[];
}
interface Attachment { kind: 'image' | 'audio'; upload_id: string; caption: string }

// ----- Người học -----
interface ExamListItem {
  id: string; title: string; level: JlptLevel; difficulty: string | null; description: string;
  question_count: number; total_minutes: number;
  best: { attempt_id: string; correct: number; total: number; estimated_score: number | null; submitted_at: string } | null;
  in_progress_attempt_id: string | null;
}
interface ExamDetail {
  id: string; title: string; level: JlptLevel; difficulty: string | null; description: string; instructions: string;
  question_count: number; total_minutes: number;
  sections: { id: string; title: string; kind: 'reading' | 'listening'; duration_minutes: number | null; question_count: number;
    mondai: { id: string; number: number; type_id: string | null; type_label_ja: string | null; type_name_vi: string | null; question_count: number }[] }[];
  in_progress: { attempt_id: string; mode: AttemptMode; scope_type: ScopeType; scope_id: string | null; started_at: string } | null;
}
interface AttemptSummary {
  id: string; mode: AttemptMode; status: 'in_progress' | 'submitted'; scope_type: ScopeType; scope_id: string | null; scope_label: string;
  started_at: string; submitted_at: string | null; correct: number | null; total: number; estimated_score: number | null; regraded: boolean;
}
interface LearnerQuestion {
  id: string; number: number; kind: AnswerKind; prompt: string; options: string[];
  star_prefix: string; star_suffix: string; star_position: number | null; passage_id: string | null; attachments: Attachment[];
}
interface AttemptState {
  id: string; mode: AttemptMode; timed: boolean; status: 'in_progress' | 'submitted' | 'abandoned';
  scope_type: ScopeType; scope_id: string | null; scope_label: string; level: JlptLevel;
  exam: { id: string; title: string; level: JlptLevel } | null;
  started_at: string; submitted_at: string | null; server_now: string; current_question_id: string | null;
  sections: {
    id: string; exam_id: string; exam_title: string; title: string; position: number; duration_minutes: number | null;
    started_at: string | null; deadline_at: string | null; submitted_at: string | null; question_count: number;
    mondai: {
      id: string; number: number; type_id: string | null; type_label_ja: string | null; type_name_vi: string | null;
      instructions: string; tip: string | null; // tip chỉ ở chế độ không giới hạn giờ
      passages: { id: string; label: string; intro: string; content: string; attachments: Attachment[];
        content_furigana: string | null; translation_vi: string | null }[]; // null ở chế độ có bấm giờ
      questions: LearnerQuestion[];
    }[] | null;
  }[];
  answers: SavedAnswer[];
  feedback: Feedback[]; // chỉ chế độ không giới hạn giờ
}
interface SavedAnswer { question_id: string; choice: number | null; flagged: boolean; time_spent_ms: number }
interface Solution {
  correct_option: number | null; star_order: number[]; learner_note: string;
  explanation: Explanation & { vocab: (Explanation['vocab'][number] & { in_reviews: boolean; audio_url: string | null })[] };
}
interface Feedback extends Solution { question_id: string; is_correct: boolean }
interface ScoreSummary {
  group: string; estimated_score: number; max_score: 120; sectional_min: 38; meets_sectional_min: boolean;
  pass_total: number; listening_needed: number | null;
}
interface AttemptResult {
  id: string; mode: AttemptMode; timed: boolean; scope_type: ScopeType; scope_id: string | null; level: JlptLevel;
  exam: { id: string; title: string; level: JlptLevel } | null;
  started_at: string; submitted_at: string; regraded_at: string | null;
  correct: number; total: number; score: ScoreSummary | null;
  sections: {
    id: string; exam_id: string; exam_title: string; title: string; duration_minutes: number | null; time_used_seconds: number | null;
    correct: number; total: number;
    mondai: {
      id: string; number: number; type_id: string | null; type_label_ja: string | null; type_name_vi: string | null;
      instructions: string; tip: string; correct: number; total: number;
      passages: { id: string; label: string; intro: string; content: string; content_furigana: string; translation_vi: string; attachments: Attachment[] }[];
      questions: (LearnerQuestion & Solution & { chosen: number | null; is_correct: boolean; flagged: boolean; time_spent_ms: number })[];
    }[];
  }[];
}
/** Dạng mondai có câu trong đề đã xuất bản (chọn khi luyện theo dạng). */
interface PracticeType {
  id: string; level: JlptLevel; section_title: string; label_ja: string; name_vi: string; has_passage: boolean; question_count: number;
}
interface WrongQuestionItem {
  question_id: string; exam_id: string; exam_title: string; level: JlptLevel; section_title: string; mondai_number: number;
  type_id: string | null; type_name_vi: string | null; number: number | null; prompt_preview: string;
  correct_streak: number; last_wrong_at: string;
}
interface ExamStats {
  attempts: { attempt_id: string; exam_id: string | null; exam_title: string; level: JlptLevel; submitted_at: string;
    correct: number; total: number; estimated_score: number | null }[]; // thi thử trọn đề, cũ → mới
  by_type: { type_id: string; level: JlptLevel | null; label_ja: string; name_vi: string; answered: number; correct: number;
    accuracy: number; avg_time_ms: number | null; standard_time_ms: number | null }[]; // accuracy tăng dần
}

// ----- Quản trị -----
interface ExamInfo {
  id: string; title: string; level: JlptLevel; difficulty: string | null; description: string; instructions: string;
  source: string; status: ExamStatus; published_at: string | null; created_at: string; updated_at: string;
}
type ExamInfoInput = Pick<ExamInfo, 'title' | 'level' | 'difficulty' | 'description' | 'instructions' | 'source'>;
interface AdminExamListItem extends ExamInfo { question_count: number; flagged_count: number; attempt_count: number }
interface AdminExam extends ExamInfo { attempt_count: number; sections: AdminSection[] }
interface AdminSection { id: string; position: number; title: string; kind: 'reading' | 'listening'; duration_minutes: number | null; score_group: string; mondai: AdminMondai[] }
interface AdminMondai { id: string; position: number; number: number; type_id: string | null; instructions: string; tip: string; passages: AdminPassage[]; questions: AdminQuestion[] }
interface AdminPassage { id: string; position: number; label: string; intro: string; content: string; content_furigana: string; translation_vi: string; attachments: Attachment[] }
interface AdminQuestion {
  id: string; position: number; number: number; number_override: number | null; passage_id: string | null; kind: AnswerKind;
  prompt: string; options: string[]; correct_option: number | null;
  star_prefix: string; star_suffix: string; star_position: number | null; star_order: number[];
  explanation: Explanation; learner_note: string; needs_review: boolean; internal_note: string; attachments: Attachment[]; updated_at: string;
}
interface MondaiType {
  id: string; level: JlptLevel; section_title: string; label_ja: string; name_vi: string;
  answer_kind: AnswerKind; has_passage: boolean; default_instructions: string; sort_order: number;
}
interface ExamIssue {
  message: string;
  location: { section: number | null; section_title: string | null; mondai: number | null; question: number | null; field: string | null };
  path?: string | null; // chỉ ở lỗi nhập đề: vị trí trong file JSON
}
interface ValidationResult { errors: ExamIssue[]; warnings: ExamIssue[] }
interface ImportDryRun {
  valid: boolean; summary: { sections: number; mondai: number; passages: number; questions: number } | null;
  errors: ExamIssue[]; warnings: ExamIssue[]; preview: AdminExam | null; // id trong preview là id giả
}
interface QuestionEdit { id: string; edited_at: string; editor: { display_name: string; email: string } | null; fields: string[] }
```

- Chuyển trạng thái được phép: `draft → pending_review`, `pending_review → draft | published`, `published → hidden`, `hidden → published | draft`. Chuyển khác → 400 ở `fields.status`.
- `POST /admin/exams` tạo sẵn hai phần thi theo thời gian chuẩn của cấp (N5: 20 và 40 phút, N4: 25 và 55, N3: 30 và 70).
- Mục từ vựng của lời giải chưa có `word_id` mà kanji và cách đọc khớp một từ trong kho (hoặc từ chỉ có kana khớp kana) thì server tự gán khi lưu.

### I. Chỉ ở API giả lập (test)

- `?mockError=1` trên URL trang làm mọi request trả 500, **trừ `/api/auth/*`**, để vẫn đăng nhập được khi kiểm tra giao diện lỗi.
- Không có độ trễ giả lập khi chạy test.
- Khóa localStorage: `jpvocab:mock-db` (toàn bộ dữ liệu) và `jpvocab:mock-session` (id người dùng đang đăng nhập).

### K. Luyện viết chữ Hán

`UserSettings` có thêm hai trường (đổi qua `PUT /me/settings`):

- `new_kanji_per_day`: 3, 5 hoặc 10, mặc định 5. Sai → `fields.new_kanji_per_day = "Số chữ mới mỗi ngày là 3, 5 hoặc 10"`.
- `kanji_prompt`: `random` (mặc định), `han_viet` hoặc `meaning`. Sai → `fields.kanji_prompt = "Kiểu đề không hợp lệ"`.

```ts
type Point = [number, number];      // khung toạ độ 109 × 109
interface KanjiCard {
  character: string; han_viet: string; meaning_vi: string;
  example_word: string; example_reading: string; example_meaning: string;
  level: JlptLevel; onyomi: string; kunyomi: string;
  word_id: string | null;           // từ ví dụ trong kho từ vựng
  strokes: Point[][];               // nét mẫu theo đúng thứ tự viết
  status: WordStatus; due_at: string | null;
}
interface KanjiSession {
  level: JlptLevel; per_day: number;
  due: KanjiCard[];                 // tối đa 50, quá hạn lâu nhất trước
  due_total: number;
  new_items: KanjiCard[];           // chữ mới hôm nay chưa chấm, theo thứ tự học
  next_due_at: string | null;
}
interface WritingGrade {
  result: 'correct' | 'noted' | 'wrong';
  missing: number[]; extra: number[]; reversed: number[]; misordered: number | null;
  quality: 1 | 3 | 4;
}
```

- **Lịch ôn viết** tách khỏi lịch ôn từ vựng, dùng cùng công thức SRS. Đến hạn: `status ≠ new` và `due_at ≤` hiện tại.
- **Chữ mới**: chỉ lấy đúng cấp độ của người học, theo `order` trong cấp. Danh sách chốt cho cả ngày cùng `per_day` và `level`; đổi cài đặt giữa ngày áp dụng từ ngày mai. Ngày chưa có chữ nào để chốt thì chưa lưu danh sách, nên đổi cấp độ có tác dụng ngay.
- `GET /kanji/due-count` chỉ đếm chữ đến hạn (huy hiệu menu), không chốt danh sách chữ mới.
- **`POST …/review`**: server chấm lại `strokes` theo nét mẫu đã lưu (`src/domain/handwriting.ts`), không tin kết quả client. `strokes` tối đa 60 nét, mỗi nét tối đa 100 điểm. Không có nét nào đủ dài → 400, `fields.strokes = "Viết chữ vào ô trước"`. Chữ không tồn tại → 404.
- **Mức nhớ** (`quality`): xem cách viết trước khi kiểm tra (`revealed`) hoặc chưa đúng → 1; đúng có dùng gợi ý (`hint_used`) → 3; đúng, kể cả sai thứ tự hoặc chiều nét → 4.
- Xem cách viết rồi thoát, không kiểm tra, thì không ghi gì.
- `missing`, `reversed`, `misordered` đánh số nét theo chữ mẫu (từ 1); `extra` là vị trí (từ 0) trong `strokes` đã gửi, sau khi bỏ các nét quá ngắn. `misordered` là nét đầu tiên bị lệch thứ tự.
- **Nguồn nét chữ**: KanjiVG (kanjivg.tagaini.net), CC BY-SA 3.0; giao diện trang Viết chữ phải ghi nguồn.

### L. Phân quyền và quản lý người dùng

Theo "Đặc tả – Quản lý người dùng và phân quyền" (FR-080 đến FR-086), cùng các điểm bổ sung chốt ngày 22/12/2026.

```ts
type Feature = 'flashcards' | 'quiz' | 'exams' | 'writing' | 'listening' | 'dictionary';
// User (mọi response có User: đăng nhập, đăng ký, /auth/me, /me/settings, /me/profile) có thêm:
//   features: Feature[]; group: { id: string; name: string } | null;   // admin: đủ quyền, group = null

interface PermissionGroup {
  id: string; name: string; description: string; features: Feature[];
  is_default: boolean; is_system: boolean; member_count: number;
}
interface AdminUser {
  id: string; email: string; display_name: string; role: 'user' | 'admin'; status: 'active' | 'locked';
  group: { id: string; name: string } | null; created_at: string; last_studied_at: string | null;
}
interface AdminUserDetail extends AdminUser {
  features: Feature[]; lock_reason: string;
  progress: {
    streak_days: number; longest_streak: number; total_learned: number; mastered: number;
    kanji_written: number; exam_attempts: number;
    last_mock_exam: { exam_title: string; correct: number; total: number; estimated_score: number | null; submitted_at: string } | null;
  };
}
interface AuditEntry {
  id: string; created_at: string;
  actor: { name: string; deleted: boolean };   // deleted: người thực hiện đã xóa tài khoản
  action: 'user.group' | 'user.lock' | 'user.unlock' | 'user.role'
        | 'group.create' | 'group.update' | 'group.delete' | 'group.default';
  group_name: string | null;
  before: Record<string, unknown> | null; after: Record<string, unknown> | null;
}
interface OpenAttempt { attempt_id: string; mode: AttemptMode; exam_title: string | null; scope_label: string; started_at: string }
```

**API nào cần quyền nào** (thiếu → 403 `FEATURE_DISABLED`; admin luôn qua)

| Quyền        | API                                                                                     |
| ------------ | --------------------------------------------------------------------------------------- |
| `flashcards` | `/words/today`, `/reviews/*`                                                            |
| `dictionary` | `/words`, `/words/:id`, `/words/:id/favorite`, `/words/:id/note`                        |
| `quiz`       | `/quiz/*`                                                                               |
| `writing`    | `/kanji/*`                                                                              |
| `listening`  | `/listening/*`                                                                          |
| `exams`      | `/exams/*`, `/practice/*`, `/stats/exams`, `/attempts/:id/*`, `/uploads/:id`           |
| cả `exams` và `flashcards` | `/reviews/from-explanation`                                              |
| luôn mở      | `/auth/*`, `/me/*`, `/topics`, `/audio/*`, `/stats/overview`, `/stats/weekly`, `/stats/calendar`, `/attempts/in-progress` |

- **Thiếu `exams` khi còn lượt dở**: mọi API của lượt đang làm (`/attempts/:id/*`) vẫn mở, kể cả bắt đầu phần tiếp theo. Lượt đã nộp xem được kết quả trong **24 giờ** từ `submitted_at`, sau đó 403. `/uploads/:id` mở khi người học còn lượt như vậy.
- `GET /attempts/in-progress`: tối đa 3 lượt dở mới nhất. Phần hết giờ được nộp trước khi liệt kê, nên lượt chỉ biến mất khi đã nộp cả lượt.
- **Nhóm hệ thống** ("Đầy đủ"): luôn có mọi quyền, kể cả quyền thêm sau này; đổi tên và mô tả được. Tắt quyền hoặc xóa → 409 `SYSTEM_GROUP`. Luôn có đúng một nhóm mặc định; xóa nhóm mặc định → 409 `DEFAULT_GROUP`.
- Tên nhóm 2–40 ký tự, không trùng (không phân biệt hoa thường) → `fields.name`. Mô tả tối đa 200 ký tự.
- Xóa nhóm còn thành viên mà thiếu `move_to_group_id` → 400 `fields.move_to_group_id`.
- `PUT /admin/users/group`: 1–100 người. `changed` và `skipped` là `{ id, display_name }[]`; `skipped` có thêm `reason: 'admin' | 'same_group'`. Nhóm không còn → 404, không đổi gì.
- `PUT …/status`: khóa thì xóa mọi phiên của người đó. Tự khóa mình → 400 `fields.status`, riêng admin cuối → 409 `LAST_ADMIN`. `reason` tối đa 200 ký tự, chỉ admin thấy.
- `PUT …/role`: cấp admin cần `confirm_email` đúng email người đó (sai → 400 `fields.confirm_email`); tài khoản đang khóa → 400 `fields.role`. Gỡ quyền thì người đó vào nhóm mặc định.
- Hai admin thao tác lên nhau cùng lúc: chỉ một lệnh thành công, lệnh kia 403 hoặc 409.
- `GET /admin/users`: `sort` ∈ `created_at | last_studied_at`, mặc định `created_at`; `order` mặc định `desc`; chưa học thì đứng cuối. `q` tìm trong tên và email, không phân biệt hoa thường và dấu.
- `last_studied_at`: lần gần nhất chấm thẻ, chấm chữ viết, trả lời câu nghe, nộp quiz hoặc nộp bài làm đề. Đăng nhập và tra từ không tính.
- API quản trị người dùng không trả ghi chú, mục yêu thích, mật khẩu hay phiên đăng nhập.
- Nhật ký mới nhất trước. Người dùng xóa tài khoản thì nhật ký về họ bị xóa theo; nhật ký do họ thực hiện thì giữ tên, `actor.deleted = true`. Script `create-admin` ghi tên "Hệ thống (script)".

**`before` và `after` của nhật ký** (`null` khi không có)

| `action`                     | `before`                             | `after`                              |
| ---------------------------- | ------------------------------------ | ------------------------------------ |
| `user.group`                 | `{ group }` (tên nhóm)               | `{ group }`                          |
| `user.lock`                  | `{ status: 'active' }`               | `{ status: 'locked', reason }`       |
| `user.unlock`                | `{ status: 'locked', reason }`       | `{ status: 'active' }`               |
| `user.role`                  | `{ role, group }`                    | `{ role, group }` (admin: group null) |
| `group.create`               | `null`                               | `{ name, description, features }`    |
| `group.update`               | `{ name, description, features }`    | `{ name, description, features }`    |
| `group.delete`               | `{ name, description, features }`    | `{ moved_to, member_count }`         |
| `group.default`              | `{ group }`                          | `{ group }`                          |

**Phía giao diện**: menu và nút chỉ hiện tính năng có quyền. FE tải lại `/auth/me` khi chuyển trang và khi gặp `FEATURE_DISABLED`. Trang Tiến độ của người thiếu `flashcards` ẩn các ô số từ, thiếu `exams` ẩn phần luyện đề; streak, biểu đồ tuần và lịch luôn hiện đủ. Nhóm thiếu cả `flashcards`, `writing` và `listening` thì thành viên không giữ được streak (BR-215).

### M. Âm thanh của từ và luyện nghe

Theo "Đặc tả – Nghe và phát âm" (FR-087 đến FR-091), cùng các điểm chốt khi làm ngày 22/12/2026.

`Word` (mọi response có `Word` hoặc `WordWithState`) có thêm `audio_url: string | null`: đường dẫn bắt đầu bằng `/api/audio/words/`, `null` khi chưa có âm thanh hoặc trạng thái là `error`. Trường này không có trong body thêm, sửa từ.

`UserSettings` có thêm hai trường:

- `auto_play_audio`: boolean, mặc định `false`. Sai → `fields.auto_play_audio = "Giá trị phải là true hoặc false"`.
- `listening_new_per_day`: 5, 10 hoặc 20, mặc định 10. Sai → `fields.listening_new_per_day = "Số từ nghe mới mỗi ngày là 5, 10 hoặc 20"`.

```ts
type AudioStatus = 'none' | 'pending' | 'ready' | 'error';   // Chưa có, Đang tạo, Đã có, Lỗi
interface AudioWord {
  id: string; kanji: string | null; kana: string; level: JlptLevel;
  audio_status: AudioStatus; audio_error: string; audio_url: string | null;
}
// GET /admin/audio: { items: AudioWord[], page, page_size, total, counts: Record<AudioStatus, number> }

type ListeningKind = 'meaning' | 'dictation';                // Nghe chọn nghĩa, Nghe chép
interface ListeningQuestion {
  word_id: string; kind: ListeningKind; audio_url: string;
  is_new: boolean;                  // chưa luyện nghe lần nào
  options: string[] | null;         // meaning: 4 nghĩa đã xáo; dictation: null
}
interface ListeningToday {
  due_total: number; new_total: number; per_day: number;
  questions: ListeningQuestion[];   // tối đa 50 câu đến hạn (quá hạn lâu nhất trước), rồi từ mới
  empty_reason: 'done' | 'no_flashcards' | 'no_learned_words' | 'no_audio' | null;   // null khi có câu
  next_due_at: string | null;
}
interface ListeningResult {
  is_correct: boolean; quality: 1 | 3 | 4; due_at: string; word: Word;
  next_kind: ListeningKind;         // dạng câu của lần gặp kế tiếp, cho câu sai quay lại trong phiên
}
```

**Tạo âm thanh**

- Thêm từ hoặc đổi cách đọc (`kana`) thì từ vào hàng đợi trong cùng transaction, trạng thái `pending`. Sửa trường khác không tạo lại. Hàng đợi xử lý lần lượt từng từ.
- Văn bản gửi VOICEVOX là cách đọc, bỏ khoảng trắng và các ký hiệu `〜 ～ ・`. Không còn kana nào → `error`, `audio_error = "Thiếu cách đọc"`.
- Lỗi thì thử lại 3 lần (sau 5, 15 và 60 giây), vẫn lỗi thì `error` kèm lý do.
- Trong lúc tạo lại, `audio_url` vẫn là file cũ. Tạo xong mới đổi sang file mới và xóa file cũ. Tên file luôn mới, nên trình duyệt lưu lâu được.
- `all_missing: true` xếp mọi từ `none`, `error`, và từ `ready` tạo bằng giọng khác giọng đang cấu hình. `word_ids` 1–100 mã; gửi cả hai hoặc không gửi gì → 400. `queued` là số từ vừa xếp.
- `GET /admin/audio`: `status` sai → 400 `fields.status`; `q` tìm như `/admin/words`; `counts` tính trên cả kho, không theo bộ lọc; sắp theo cấp độ rồi `id`.
- `/audio/*` có hạn mức riêng 1500 lần mỗi 15 phút, không tính vào hạn mức chung.

**Luyện nghe**

- **Lịch ôn nghe** tách khỏi lịch ôn thẻ, dùng cùng công thức SRS. Đến hạn: `due_at ≤` hiện tại.
- **Từ mới**: từ đã chấm ở thẻ ít nhất một lần, chưa luyện nghe, học ở thẻ lâu nhất trước, không giới hạn theo cấp độ. Số lượng là `listening_new_per_day` trừ số từ đã luyện nghe lần đầu trong hôm nay. Danh sách **không chốt theo ngày**: học thêm thẻ hoặc đổi cài đặt có tác dụng ngay.
- Thiếu quyền `flashcards` thì không có từ mới, kể cả khi trước đây đã học từ ở thẻ (BR-256); từ đã có trong lịch nghe vẫn ôn tiếp.
- Từ có `audio_url = null` không xuất hiện.
- **Dạng câu**: hai lần gặp đầu của một từ là `meaning`, từ lần thứ ba là `dictation`. Mỗi câu được chấm là một lần gặp.
- Nghĩa nhiễu chọn như quiz (phụ lục E): ưu tiên cùng loại từ và cùng cấp độ, không lấy từ trùng nghĩa chính hoặc trùng cách đọc.
- `GET /listening/today` không chứa chữ Hán hay cách đọc. `GET /listening/hint/:wordId` trả số ký tự và ký tự đầu của cách đọc.
- **`POST /listening/answers`**: server tự chấm. `answer` tối đa 100 ký tự; chuỗi rỗng là bỏ qua, chấm sai. `meaning` so với nghĩa chính. `dictation` so sau khi NFKC, đổi katakana sang hiragana, bỏ khoảng trắng và `〜 ～ ・`; dấu `ー` phải đúng như cách đọc gốc. Server chỉ nhận kana; việc đổi romaji sang kana do giao diện làm.
- Từ không tồn tại → 404. Từ chưa đủ điều kiện (chưa học ở thẻ và chưa có trong lịch nghe, hoặc thiếu `flashcards` với từ chưa luyện nghe) → 400 `fields.word_id = "Từ này chưa có trong phần luyện nghe"`. Áp dụng cho cả gợi ý.
- **Mức nhớ**: sai → 1; đúng có dùng gợi ý (`used_hint`, chỉ ở `dictation`) → 3; đúng → 4. Nghe lại và nghe chậm không làm giảm mức.
- Câu sai quay lại cuối phiên một lần (giao diện làm), giống thẻ và viết chữ.
- Bấm loa không ghi gì. Trang Luyện nghe và mục Giới thiệu trong Hồ sơ phải hiện `credit`.

### N. Phiên bản giao diện (app cài trên điện thoại)

Theo "Đặc tả – Cài app trên điện thoại (PWA)" (FR-094, BR-266), chốt ngày 22/12/2026.

- Mọi request của `src/api/client.ts` gửi header `X-Client-Version`: số nguyên dương, là `CLIENT_VERSION` trong `src/api/clientVersion.ts`.
- Server so với `MIN_CLIENT_VERSION` trong `src/middleware/clientVersion.ts`. Nhỏ hơn → **426 `CLIENT_OUTDATED`**, `details: { min_version: number }`, không xử lý gì thêm. Kiểm tra này đứng trước mọi kiểm tra khác, kể cả đăng nhập.
- Thiếu header hoặc header không phải số nguyên dương thì cho qua: thẻ `<img>`, `<audio>` và lệnh kiểm tra server không gửi được header này.
- **Khi nào tăng số**: chỉ khi đổi API không tương thích ngược. Tăng `CLIENT_VERSION` và `MIN_CLIENT_VERSION` lên cùng một số, trong cùng một lần deploy. Thay đổi khác không đụng tới hai số này.
- **Phía giao diện**: nhận `CLIENT_OUTDATED` thì tải bản mới ngay, kể cả đang giữa một lượt, vì mọi request khác cũng sẽ bị từ chối. Câu trả lời đề thi chưa gửi vẫn nằm trong hàng đợi trên máy và được gửi sau khi tải lại. Server chưa có bản mới (đang deploy) thì báo và để người dùng thử lại, không tải lại liên tục.
