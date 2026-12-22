import { env } from '../../config/env.ts';
import { prisma } from '../../db/prisma.ts';
import { toDateKey } from '../../domain/dates.ts';
import { gradeWriting, realStrokes, writingQuality, type Stroke } from '../../domain/handwriting.ts';
import { applyGrade } from '../../domain/srs.ts';
import type { Prisma, User } from '../../generated/prisma/client.ts';
import { toKanjiCard } from '../../serializers/kanji.ts';
import { toSrsState } from '../../serializers/word.ts';
import { touchLastStudied } from '../../utils/lastStudied.ts';
import { ApiError } from '../../utils/ApiError.ts';

/** Số chữ đến hạn tối đa trả về trong một phiên. */
const DUE_LIMIT = 50;

/** Lấy kèm đúng một bản ghi user_kanji của người đang đăng nhập. */
const withUserState = (userId: string) => ({ userKanji: { where: { userId }, take: 1 } }) as const;

const dueWhere = (userId: string, now: Date): Prisma.UserKanjiWhereInput => ({
  userId,
  status: { not: 'new' },
  dueAt: { lte: now },
});

/**
 * Danh sách chữ mới của hôm nay, chốt một lần mỗi ngày (bảng daily_new_kanji). Chưa có chữ nào để
 * chốt thì không lưu, để người học đổi sang cấp độ có dữ liệu là học được ngay.
 */
async function todayNewCharacters(user: User, now: Date) {
  const localDate = toDateKey(now, env.APP_TIMEZONE);
  const where = { userId_localDate: { userId: user.id, localDate } };
  const saved = await prisma.dailyNewKanji.findUnique({ where });
  if (saved) return saved;

  const fresh = await prisma.kanji.findMany({
    where: { level: user.level, NOT: { userKanji: { some: { userId: user.id, status: { not: 'new' } } } } },
    orderBy: [{ position: 'asc' }, { character: 'asc' }],
    take: user.newKanjiPerDay,
    select: { character: true },
  });
  const data = {
    userId: user.id,
    localDate,
    characters: fresh.map((k) => k.character),
    perDay: user.newKanjiPerDay,
    level: user.level,
  };
  if (fresh.length === 0) return data;
  // upsert với update rỗng: hai request đầu ngày chạy song song không tạo trùng.
  return prisma.dailyNewKanji.upsert({ where, create: data, update: {} });
}

/** GET /kanji/session */
export async function getSession(user: User, now = new Date()) {
  const daily = await todayNewCharacters(user, now);

  const [dueTotal, dueRows, next, newRows] = await prisma.$transaction([
    prisma.userKanji.count({ where: dueWhere(user.id, now) }),
    prisma.userKanji.findMany({
      where: dueWhere(user.id, now),
      include: { kanji: true },
      orderBy: [{ dueAt: 'asc' }, { character: 'asc' }],
      take: DUE_LIMIT,
    }),
    prisma.userKanji.findFirst({
      where: { userId: user.id, status: { not: 'new' }, dueAt: { gt: now } },
      orderBy: { dueAt: 'asc' },
      select: { dueAt: true },
    }),
    prisma.kanji.findMany({
      where: {
        character: { in: daily.characters },
        NOT: { userKanji: { some: { userId: user.id, status: { not: 'new' } } } },
      },
      include: withUserState(user.id),
    }),
  ]);

  const byCharacter = new Map(newRows.map((k) => [k.character, k]));
  return {
    level: daily.level,
    per_day: daily.perDay,
    due: dueRows.map((row) => toKanjiCard(row.kanji, row)),
    due_total: dueTotal,
    // Giữ đúng thứ tự đã chốt; bỏ chữ đã chấm hoặc đã bị xóa.
    new_items: daily.characters.flatMap((c) => {
      const kanji = byCharacter.get(c);
      return kanji ? [toKanjiCard(kanji, kanji.userKanji[0])] : [];
    }),
    next_due_at: next?.dueAt?.toISOString() ?? null,
  };
}

/** GET /kanji/due-count */
export async function getDueCount(userId: string, now = new Date()) {
  return { total: await prisma.userKanji.count({ where: dueWhere(userId, now) }) };
}

/**
 * POST /kanji/:character/review. Chấm lại nét bằng chữ mẫu đã lưu, rồi cập nhật lịch ôn viết trong
 * một transaction có khóa dòng, giống chấm thẻ từ vựng (modules/reviews).
 */
export async function reviewKanji(
  userId: string,
  character: string,
  input: { strokes: Stroke[]; hint_used: boolean; revealed: boolean },
  now = new Date(),
) {
  const tz = env.APP_TIMEZONE;
  const strokes = realStrokes(input.strokes);
  if (strokes.length === 0) throw ApiError.validation({ strokes: 'Viết chữ vào ô trước' });

  return prisma.$transaction(async (tx) => {
    const kanji = await tx.kanji.findUnique({ where: { character } });
    if (!kanji) throw ApiError.notFound('Không tìm thấy chữ này');

    const grade = gradeWriting(strokes, kanji.strokes as unknown as Stroke[]);
    const quality = writingQuality(grade.result, input.hint_used, input.revealed);

    await tx.userKanji.createMany({ data: [{ userId, character }], skipDuplicates: true });
    await tx.$queryRaw`SELECT 1 FROM user_kanji WHERE user_id = ${userId} AND character = ${character} FOR UPDATE`;
    const key = { userId_character: { userId, character } };
    const before = await tx.userKanji.findUniqueOrThrow({ where: key });

    const isNew = !before.firstLearnedAt;
    const next = applyGrade(toSrsState(before), quality, now, tz);
    const state = await tx.userKanji.update({
      where: key,
      data: {
        status: next.status,
        ease: next.ease,
        intervalDays: next.interval_days,
        repetitions: next.repetitions,
        dueAt: next.due_at ? new Date(next.due_at) : null,
        lastReviewedAt: now,
        ...(isNew ? { firstLearnedAt: now } : {}),
      },
    });
    const wrongStrokes = [...new Set([...grade.missing, ...grade.reversed, ...(grade.misordered ? [grade.misordered] : [])])];
    await tx.kanjiReviewLog.create({
      data: {
        userId,
        character,
        quality,
        isNew,
        hintUsed: input.hint_used,
        wrongStrokes,
        reviewedAt: now,
        localDate: toDateKey(now, tz),
      },
    });
    await touchLastStudied(tx, userId, now);
    return { kanji: toKanjiCard(kanji, state), grade: { ...grade, quality } };
  });
}
