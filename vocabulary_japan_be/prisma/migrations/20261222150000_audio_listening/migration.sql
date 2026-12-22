-- CreateEnum
CREATE TYPE "AudioStatus" AS ENUM ('none', 'pending', 'ready', 'error');

-- CreateEnum
CREATE TYPE "ListeningKind" AS ENUM ('meaning', 'dictation');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "auto_play_audio" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "listening_new_per_day" INTEGER NOT NULL DEFAULT 10;

-- AlterTable
ALTER TABLE "words" ADD COLUMN     "audio_error" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "audio_path" TEXT,
ADD COLUMN     "audio_reading_hash" TEXT,
ADD COLUMN     "audio_status" "AudioStatus" NOT NULL DEFAULT 'none';

-- CreateTable
CREATE TABLE "audio_jobs" (
    "id" TEXT NOT NULL,
    "word_id" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "next_attempt_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMPTZ(3),

    CONSTRAINT "audio_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "listening_cards" (
    "user_id" TEXT NOT NULL,
    "word_id" TEXT NOT NULL,
    "status" "WordStatus" NOT NULL DEFAULT 'new',
    "ease" DOUBLE PRECISION NOT NULL DEFAULT 2.5,
    "interval_days" INTEGER NOT NULL DEFAULT 0,
    "repetitions" INTEGER NOT NULL DEFAULT 0,
    "due_at" TIMESTAMPTZ(3),
    "last_reviewed_at" TIMESTAMPTZ(3),
    "first_learned_at" TIMESTAMPTZ(3),
    "times_seen" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "listening_cards_pkey" PRIMARY KEY ("user_id","word_id")
);

-- CreateTable
CREATE TABLE "listening_logs" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "word_id" TEXT NOT NULL,
    "kind" "ListeningKind" NOT NULL,
    "is_correct" BOOLEAN NOT NULL,
    "hint_used" BOOLEAN NOT NULL,
    "quality" INTEGER NOT NULL,
    "is_new" BOOLEAN NOT NULL,
    "reviewed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "local_date" TEXT NOT NULL,

    CONSTRAINT "listening_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "audio_jobs_finished_at_next_attempt_at_idx" ON "audio_jobs"("finished_at", "next_attempt_at");

-- CreateIndex
CREATE INDEX "audio_jobs_word_id_idx" ON "audio_jobs"("word_id");

-- CreateIndex
CREATE INDEX "listening_cards_user_id_due_at_idx" ON "listening_cards"("user_id", "due_at");

-- CreateIndex
CREATE INDEX "listening_cards_word_id_idx" ON "listening_cards"("word_id");

-- CreateIndex
CREATE INDEX "listening_logs_user_id_local_date_idx" ON "listening_logs"("user_id", "local_date");

-- CreateIndex
CREATE INDEX "listening_logs_word_id_idx" ON "listening_logs"("word_id");

-- CreateIndex
CREATE INDEX "words_audio_status_idx" ON "words"("audio_status");

-- AddForeignKey
ALTER TABLE "audio_jobs" ADD CONSTRAINT "audio_jobs_word_id_fkey" FOREIGN KEY ("word_id") REFERENCES "words"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listening_cards" ADD CONSTRAINT "listening_cards_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listening_cards" ADD CONSTRAINT "listening_cards_word_id_fkey" FOREIGN KEY ("word_id") REFERENCES "words"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listening_logs" ADD CONSTRAINT "listening_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listening_logs" ADD CONSTRAINT "listening_logs_word_id_fkey" FOREIGN KEY ("word_id") REFERENCES "words"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Mỗi từ chỉ có một việc tạo âm thanh chưa xong, kể cả khi hai admin bấm cùng lúc.
CREATE UNIQUE INDEX "audio_jobs_one_open" ON "audio_jobs"("word_id") WHERE "finished_at" IS NULL;

-- Nhóm "Đầy đủ" luôn có mọi quyền; ghi thêm vào cột features cho khớp (BR-255). Nhóm khác giữ nguyên: tắt.
UPDATE "permission_groups" SET "features" = array_append("features", 'listening')
WHERE "is_system" AND NOT 'listening' = ANY("features");
