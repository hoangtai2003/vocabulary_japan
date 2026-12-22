import type { Stroke } from '../domain/handwriting.ts';
import type { Kanji, UserKanji } from '../generated/prisma/client.ts';

/** Model Prisma → KanjiCard của hợp đồng (phụ lục K). Chưa có bản ghi user_kanji là chữ mới. */
export function toKanjiCard(kanji: Kanji, state?: UserKanji) {
  return {
    character: kanji.character,
    han_viet: kanji.hanViet,
    meaning_vi: kanji.meaningVi,
    example_word: kanji.exampleWord,
    example_reading: kanji.exampleReading,
    example_meaning: kanji.exampleMeaning,
    level: kanji.level,
    onyomi: kanji.onyomi,
    kunyomi: kanji.kunyomi,
    word_id: kanji.wordId,
    strokes: kanji.strokes as unknown as Stroke[],
    status: state?.status ?? 'new',
    due_at: state?.dueAt?.toISOString() ?? null,
  };
}
