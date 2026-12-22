-- CreateEnum
CREATE TYPE "KanjiPrompt" AS ENUM ('random', 'han_viet', 'meaning');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "kanji_prompt" "KanjiPrompt" NOT NULL DEFAULT 'random',
ADD COLUMN     "new_kanji_per_day" INTEGER NOT NULL DEFAULT 5;

-- CreateTable
CREATE TABLE "kanji" (
    "character" TEXT NOT NULL,
    "han_viet" TEXT NOT NULL,
    "meaning_vi" TEXT NOT NULL,
    "example_word" TEXT NOT NULL,
    "example_reading" TEXT NOT NULL,
    "example_meaning" TEXT NOT NULL,
    "level" "JlptLevel" NOT NULL,
    "position" INTEGER NOT NULL,
    "onyomi" TEXT NOT NULL DEFAULT '',
    "kunyomi" TEXT NOT NULL DEFAULT '',
    "strokes" JSONB NOT NULL,
    "word_id" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kanji_pkey" PRIMARY KEY ("character")
);

-- CreateTable
CREATE TABLE "user_kanji" (
    "user_id" TEXT NOT NULL,
    "character" TEXT NOT NULL,
    "status" "WordStatus" NOT NULL DEFAULT 'new',
    "ease" DOUBLE PRECISION NOT NULL DEFAULT 2.5,
    "interval_days" INTEGER NOT NULL DEFAULT 0,
    "repetitions" INTEGER NOT NULL DEFAULT 0,
    "due_at" TIMESTAMPTZ(3),
    "last_reviewed_at" TIMESTAMPTZ(3),
    "first_learned_at" TIMESTAMPTZ(3),

    CONSTRAINT "user_kanji_pkey" PRIMARY KEY ("user_id","character")
);

-- CreateTable
CREATE TABLE "kanji_review_logs" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "character" TEXT NOT NULL,
    "quality" INTEGER NOT NULL,
    "is_new" BOOLEAN NOT NULL,
    "hint_used" BOOLEAN NOT NULL,
    "wrong_strokes" INTEGER[],
    "reviewed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "local_date" TEXT NOT NULL,

    CONSTRAINT "kanji_review_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_new_kanji" (
    "user_id" TEXT NOT NULL,
    "local_date" TEXT NOT NULL,
    "characters" TEXT[],
    "per_day" INTEGER NOT NULL,
    "level" "JlptLevel" NOT NULL,

    CONSTRAINT "daily_new_kanji_pkey" PRIMARY KEY ("user_id","local_date")
);

-- CreateIndex
CREATE INDEX "kanji_level_position_idx" ON "kanji"("level", "position");

-- CreateIndex
CREATE INDEX "kanji_word_id_idx" ON "kanji"("word_id");

-- CreateIndex
CREATE INDEX "user_kanji_user_id_due_at_idx" ON "user_kanji"("user_id", "due_at");

-- CreateIndex
CREATE INDEX "user_kanji_character_idx" ON "user_kanji"("character");

-- CreateIndex
CREATE INDEX "kanji_review_logs_user_id_local_date_idx" ON "kanji_review_logs"("user_id", "local_date");

-- CreateIndex
CREATE INDEX "kanji_review_logs_character_idx" ON "kanji_review_logs"("character");

-- AddForeignKey
ALTER TABLE "kanji" ADD CONSTRAINT "kanji_word_id_fkey" FOREIGN KEY ("word_id") REFERENCES "words"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_kanji" ADD CONSTRAINT "user_kanji_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_kanji" ADD CONSTRAINT "user_kanji_character_fkey" FOREIGN KEY ("character") REFERENCES "kanji"("character") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kanji_review_logs" ADD CONSTRAINT "kanji_review_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kanji_review_logs" ADD CONSTRAINT "kanji_review_logs_character_fkey" FOREIGN KEY ("character") REFERENCES "kanji"("character") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_new_kanji" ADD CONSTRAINT "daily_new_kanji_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

