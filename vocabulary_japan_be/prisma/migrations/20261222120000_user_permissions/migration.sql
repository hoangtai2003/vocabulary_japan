-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('active', 'locked');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "group_id" TEXT,
ADD COLUMN     "last_studied_at" TIMESTAMPTZ(3),
ADD COLUMN     "lock_reason" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "search_text" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "status" "UserStatus" NOT NULL DEFAULT 'active';

-- CreateTable
CREATE TABLE "permission_groups" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "name_key" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "features" TEXT[],
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "permission_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actor_id" TEXT,
    "actor_name" TEXT NOT NULL,
    "by_system" BOOLEAN NOT NULL DEFAULT false,
    "action" TEXT NOT NULL,
    "target_user_id" TEXT,
    "group_name" TEXT,
    "before" JSONB,
    "after" JSONB,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "permission_groups_name_key_key" ON "permission_groups"("name_key");

-- CreateIndex
CREATE INDEX "audit_logs_target_user_id_created_at_idx" ON "audit_logs"("target_user_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_actor_id_idx" ON "audit_logs"("actor_id");

-- CreateIndex
CREATE INDEX "users_group_id_idx" ON "users"("group_id");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "permission_groups"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_target_user_id_fkey" FOREIGN KEY ("target_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Đúng một nhóm mặc định (BR-214): không có hai nhóm cùng is_default.
CREATE UNIQUE INDEX "permission_groups_one_default" ON "permission_groups"("is_default") WHERE "is_default";

-- Nhóm "Đầy đủ" (hệ thống, mặc định); mọi học viên hiện có vào nhóm này nên không ai mất tính năng.
INSERT INTO "permission_groups" ("id", "name", "name_key", "description", "features", "is_default", "is_system")
VALUES (gen_random_uuid()::text, 'Đầy đủ', 'đầy đủ', 'Dùng được mọi tính năng',
        ARRAY['flashcards', 'quiz', 'exams', 'writing', 'dictionary'], true, true);
UPDATE "users" SET "group_id" = (SELECT "id" FROM "permission_groups" WHERE "is_system") WHERE "role" = 'user';

-- Cột tìm kiếm: cùng cách bỏ dấu với normalizeText (src/domain/normalize.ts).
UPDATE "users" SET "search_text" =
  normalize(replace(regexp_replace(normalize(lower("display_name" || ' | ' || "email"), NFD), U&'[\0300-\036f]', '', 'g'), 'đ', 'd'), NFC);

-- Lần học gần nhất, tính từ lịch sử còn lưu.
UPDATE "users" u SET "last_studied_at" = GREATEST(
  (SELECT max("reviewed_at") FROM "review_logs" WHERE "user_id" = u."id"),
  (SELECT max("reviewed_at") FROM "kanji_review_logs" WHERE "user_id" = u."id"),
  (SELECT max("submitted_at") FROM "quiz_sessions" WHERE "user_id" = u."id"),
  (SELECT max("submitted_at") FROM "attempts" WHERE "user_id" = u."id"));
