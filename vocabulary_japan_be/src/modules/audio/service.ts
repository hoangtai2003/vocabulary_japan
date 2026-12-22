import { prisma } from '../../db/prisma.ts';
import { normalizeText } from '../../domain/normalize.ts';
import type { AudioStatus, Prisma, Word } from '../../generated/prisma/client.ts';
import { ApiError } from '../../utils/ApiError.ts';
import { audioUrl } from '../../utils/audioUrl.ts';
import { escapeLike } from '../../utils/like.ts';
import { paginated, skipTake } from '../../utils/pagination.ts';
import { enqueueAudio, wakeAudioWorker } from './queue.ts';
import type { AudioListQuery, GenerateAudioInput } from './schemas.ts';
import { readingHash } from './storage.ts';

const toAudioWord = (word: Word) => ({
  id: word.id,
  kanji: word.kanji,
  kana: word.kana,
  level: word.level,
  audio_status: word.audioStatus,
  audio_error: word.audioError,
  audio_url: audioUrl(word),
});

/** GET /admin/audio. counts tính trên cả kho, không theo bộ lọc. */
export async function listAudio(query: AudioListQuery) {
  const q = query.q ? escapeLike(normalizeText(query.q)) : '';
  const where: Prisma.WordWhereInput = {
    audioStatus: query.status,
    ...(q ? { searchText: { contains: q, mode: 'insensitive' } } : {}),
  };
  const [total, words, groups] = await prisma.$transaction([
    prisma.word.count({ where }),
    prisma.word.findMany({ where, orderBy: [{ level: 'asc' }, { id: 'asc' }], ...skipTake(query) }),
    prisma.word.groupBy({ by: ['audioStatus'], _count: { _all: true }, orderBy: { audioStatus: 'asc' } }),
  ]);
  const counts: Record<AudioStatus, number> = { none: 0, pending: 0, ready: 0, error: 0 };
  for (const g of groups) counts[g.audioStatus] = typeof g._count === 'object' ? (g._count._all ?? 0) : 0;
  return { ...paginated(words.map(toAudioWord), query, total), counts };
}

/** POST /admin/audio/generate. all_missing gồm cả từ Lỗi và từ tạo bằng giọng khác giọng đang cấu hình. */
export async function generateAudio(input: GenerateAudioInput) {
  const queued = await prisma.$transaction(
    async (tx) => {
      const words = await tx.word.findMany({
        where: input.word_ids ? { id: { in: input.word_ids } } : { audioStatus: { not: 'pending' } },
        select: { id: true, kana: true, audioStatus: true, audioReadingHash: true },
        orderBy: [{ level: 'asc' }, { id: 'asc' }],
      });
      const targets = input.word_ids
        ? words
        : words.filter((w) => w.audioStatus !== 'ready' || w.audioReadingHash !== readingHash(w.kana));
      return enqueueAudio(tx, targets);
    },
    { timeout: 30_000 },
  );
  wakeAudioWorker();
  return { queued };
}

/** POST /admin/words/:id/audio */
export async function regenerateAudio(id: string) {
  const word = await prisma.$transaction(async (tx) => {
    const found = await tx.word.findUnique({ where: { id }, select: { id: true, kana: true } });
    if (!found) throw ApiError.notFound('Không tìm thấy từ này');
    await enqueueAudio(tx, [found]);
    return tx.word.findUniqueOrThrow({ where: { id } });
  });
  wakeAudioWorker();
  return toAudioWord(word);
}
