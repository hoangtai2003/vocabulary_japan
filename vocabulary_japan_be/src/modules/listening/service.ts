import { env } from '../../config/env.ts';
import { prisma } from '../../db/prisma.ts';
import { endOfDay, startOfDay, toDateKey } from '../../domain/dates.ts';
import { listeningKind, listeningQuality } from '../../domain/listening.ts';
import { pickDistractors, primaryMeaning } from '../../domain/quiz.ts';
import { shuffle } from '../../domain/random.ts';
import { normalizeReading, speechText } from '../../domain/reading.ts';
import { applyGrade } from '../../domain/srs.ts';
import type { Prisma, Word as WordModel } from '../../generated/prisma/client.ts';
import { toSrsState, toWordJson } from '../../serializers/word.ts';
import { ApiError } from '../../utils/ApiError.ts';
import { audioUrl, HAS_AUDIO } from '../../utils/audioUrl.ts';
import { featuresOf, type UserWithGroup } from '../../utils/features.ts';
import { touchLastStudied } from '../../utils/lastStudied.ts';
import type { ListeningAnswer } from './schemas.ts';

/** Số từ đến hạn tối đa trong một phiên, giống luyện viết chữ. */
const DUE_LIMIT = 50;

/** Từ mới lấy từ thẻ, nên người không có flashcards không có từ mới (BR-256). */
const canGetNewWords = (user: UserWithGroup) => featuresOf(user).includes('flashcards');

/** Từ đã học ở thẻ mà chưa luyện nghe (BR-246). */
const unheardWhere = (userId: string): Prisma.UserWordWhereInput => ({
  userId,
  firstLearnedAt: { not: null },
  word: { listeningCards: { none: { userId } } },
});

/** Vì sao hôm nay không có câu nào, để trang chỉ đúng hướng (FR-089 A1, E2). */
async function emptyReason(user: UserWithGroup) {
  if (await prisma.listeningCard.findFirst({ where: { userId: user.id }, select: { wordId: true } })) return 'done';
  if (!canGetNewWords(user)) return 'no_flashcards';
  // Có từ đã học mà vẫn không ra câu nào: các từ đó chưa có âm thanh.
  return (await prisma.userWord.count({ where: unheardWhere(user.id) })) > 0 ? 'no_audio' : 'no_learned_words';
}

/**
 * GET /listening/today: từ đến hạn trước, rồi từ mới, học ở thẻ lâu nhất trước. Không trả chữ Hán hay
 * cách đọc (BR-249). Từ mới không chốt theo ngày, vì phụ thuộc số từ vừa học ở thẻ.
 */
export async function getListeningToday(user: UserWithGroup, now = new Date()) {
  const tz = env.APP_TIMEZONE;
  const dueWhere: Prisma.ListeningCardWhereInput = { userId: user.id, dueAt: { lte: now }, word: HAS_AUDIO };
  const [dueTotal, due, next, startedToday] = await prisma.$transaction([
    prisma.listeningCard.count({ where: dueWhere }),
    prisma.listeningCard.findMany({
      where: dueWhere,
      include: { word: true },
      orderBy: [{ dueAt: 'asc' }, { wordId: 'asc' }],
      take: DUE_LIMIT,
    }),
    prisma.listeningCard.findFirst({
      where: { userId: user.id, dueAt: { gt: now }, word: HAS_AUDIO },
      orderBy: { dueAt: 'asc' },
      select: { dueAt: true },
    }),
    prisma.listeningCard.count({
      where: { userId: user.id, firstLearnedAt: { gte: startOfDay(now, tz), lte: endOfDay(now, tz) } },
    }),
  ]);

  const remaining = canGetNewWords(user) ? Math.max(0, user.listeningNewPerDay - startedToday) : 0;
  const fresh =
    remaining === 0
      ? []
      : await prisma.userWord.findMany({
          where: { AND: [unheardWhere(user.id), { word: HAS_AUDIO }] },
          include: { word: true },
          orderBy: [{ firstLearnedAt: 'asc' }, { wordId: 'asc' }],
          take: remaining,
        });

  const items = [
    ...due.map((card) => ({ word: card.word, timesSeen: card.timesSeen })),
    ...fresh.map((row) => ({ word: row.word, timesSeen: 0 })),
  ];
  return {
    due_total: dueTotal,
    new_total: fresh.length,
    per_day: user.listeningNewPerDay,
    questions: await buildQuestions(items),
    empty_reason: items.length === 0 ? await emptyReason(user) : null,
    next_due_at: next?.dueAt?.toISOString() ?? null,
  };
}

async function buildQuestions(items: { word: WordModel; timesSeen: number }[]) {
  const needOptions = items.some((i) => listeningKind(i.timesSeen) === 'meaning');
  // pickDistractors ưu tiên từ cùng cấp độ; lấy cả kho để cấp độ quá ít từ vẫn đủ 4 nghĩa.
  const pool = needOptions ? (await prisma.word.findMany()).map(toWordJson) : [];
  return items.map(({ word, timesSeen }) => {
    const kind = listeningKind(timesSeen);
    const target = toWordJson(word);
    return {
      word_id: word.id,
      kind,
      audio_url: audioUrl(word)!,
      is_new: timesSeen === 0,
      options:
        kind === 'meaning'
          ? shuffle([target, ...pickDistractors(target, pool, 'jp_vi')].map(primaryMeaning))
          : null,
    };
  });
}

/**
 * Từ phải đã có trong lịch nghe, hoặc đủ điều kiện làm từ mới. Không cho gợi ý hay chấm một từ bất kỳ
 * trong kho, vì chấm là tạo lịch ôn và tính streak.
 */
async function getPracticeWord(user: UserWithGroup, wordId: string) {
  const word = await prisma.word.findUnique({
    where: { id: wordId },
    include: {
      listeningCards: { where: { userId: user.id }, take: 1, select: { wordId: true } },
      userWords: { where: { userId: user.id }, take: 1, select: { firstLearnedAt: true } },
    },
  });
  if (!word) throw ApiError.notFound('Không tìm thấy từ này');
  const isNewCandidate = canGetNewWords(user) && Boolean(word.userWords[0]?.firstLearnedAt);
  if (word.listeningCards.length === 0 && !isNewCandidate) {
    throw ApiError.validation({ word_id: 'Từ này chưa có trong phần luyện nghe' });
  }
  return word;
}

/** GET /listening/hint/:wordId (FR-089 A2) */
export async function getHint(user: UserWithGroup, wordId: string) {
  const word = await getPracticeWord(user, wordId);
  const characters = [...(speechText(word.kana) ?? word.kana)];
  return { length: characters.length, first: characters[0] ?? '' };
}

/**
 * POST /listening/answers (FR-090). Server tự chấm rồi cập nhật lịch ôn nghe trong một transaction có
 * khóa dòng, giống chấm thẻ (modules/reviews). Không đụng tới user_words (BR-251).
 */
export async function answerListening(user: UserWithGroup, input: ListeningAnswer, now = new Date()) {
  const tz = env.APP_TIMEZONE;
  const word = await getPracticeWord(user, input.word_id);
  const isCorrect =
    input.kind === 'meaning'
      ? input.answer.normalize('NFC').trim() === primaryMeaning({ meanings_vi: word.meaningsVi }).normalize('NFC').trim()
      : normalizeReading(input.answer) === normalizeReading(word.kana);
  const hintUsed = input.kind === 'dictation' && input.used_hint;
  const quality = listeningQuality(isCorrect, hintUsed);
  const ids = { userId: user.id, wordId: word.id };

  const { dueAt, timesSeen } = await prisma.$transaction(async (tx) => {
    await tx.listeningCard.createMany({ data: [ids], skipDuplicates: true });
    await tx.$queryRaw`SELECT 1 FROM listening_cards WHERE user_id = ${ids.userId} AND word_id = ${ids.wordId} FOR UPDATE`;
    const before = await tx.listeningCard.findUniqueOrThrow({ where: { userId_wordId: ids } });
    const isNew = !before.firstLearnedAt;
    const next = applyGrade(toSrsState(before), quality, now, tz);
    const card = await tx.listeningCard.update({
      where: { userId_wordId: ids },
      data: {
        status: next.status,
        ease: next.ease,
        intervalDays: next.interval_days,
        repetitions: next.repetitions,
        dueAt: next.due_at,
        lastReviewedAt: now,
        timesSeen: { increment: 1 },
        ...(isNew ? { firstLearnedAt: now } : {}),
      },
    });
    await tx.listeningLog.create({
      data: { ...ids, kind: input.kind, isCorrect, hintUsed, quality, isNew, reviewedAt: now, localDate: toDateKey(now, tz) },
    });
    await touchLastStudied(tx, user.id, now);
    return { dueAt: next.due_at, timesSeen: card.timesSeen };
  });
  return {
    is_correct: isCorrect,
    quality,
    due_at: dueAt,
    // Câu sai quay lại trong phiên: có thể đã đến lần gặp thứ ba nên đổi sang nghe chép.
    next_kind: listeningKind(timesSeen),
    word: toWordJson(word),
  };
}
