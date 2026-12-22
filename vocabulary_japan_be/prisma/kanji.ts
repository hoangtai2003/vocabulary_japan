import { readFileSync } from 'node:fs';
import type { JlptLevel } from '../src/domain/types.ts';
import type { PrismaClient } from '../src/generated/prisma/client.ts';
import { parseKanjiVg } from '../src/utils/kanjiVg.ts';

/** Một chữ trong seed-data/kanji.json (các cột theo đặc tả Luyện viết chữ Hán, mục 3.1). */
export interface SeedKanji {
  kanji: string;
  han_viet: string;
  meaning_vi: string;
  example_word: string;
  example_reading: string;
  example_meaning: string;
  level: JlptLevel;
  order: number;
  onyomi: string;
  kunyomi: string;
}

export const loadKanji = () =>
  JSON.parse(readFileSync(new URL('./seed-data/kanji.json', import.meta.url), 'utf8')) as SeedKanji[];

/** Nét của một chữ, đọc từ file KanjiVG đặt tên theo mã ký tự (05b66.svg). */
export function loadStrokes(character: string) {
  const code = character.codePointAt(0)!.toString(16).padStart(5, '0');
  return parseKanjiVg(readFileSync(new URL(`./seed-data/kanjivg/${code}.svg`, import.meta.url), 'utf8'));
}

/** Kiểm tra một dòng dữ liệu trước khi ghi: sai thì dừng seed và chỉ rõ chữ nào. */
function assertValid(item: SeedKanji) {
  if ([...item.kanji].length !== 1 || !/\p{Script=Han}/u.test(item.kanji)) {
    throw new Error(`kanji.json: "${item.kanji}" không phải đúng một chữ Hán`);
  }
  if (!item.example_word.includes(item.kanji)) {
    throw new Error(`kanji.json: từ ví dụ "${item.example_word}" không chứa chữ ${item.kanji}`);
  }
}

/** Thêm các chữ còn thiếu; không ghi đè chữ đã có. Trả về số chữ đã thêm. */
export async function seedKanji(prisma: PrismaClient) {
  const items = loadKanji();
  const data = [];
  for (const item of items) {
    assertValid(item);
    // Nối với từ ví dụ trong kho, nếu có (đặc tả mục 3.1).
    const word = await prisma.word.findFirst({
      where: { kanji: item.example_word, kana: item.example_reading },
      select: { id: true },
    });
    data.push({
      character: item.kanji,
      hanViet: item.han_viet,
      meaningVi: item.meaning_vi,
      exampleWord: item.example_word,
      exampleReading: item.example_reading,
      exampleMeaning: item.example_meaning,
      level: item.level,
      position: item.order,
      onyomi: item.onyomi,
      kunyomi: item.kunyomi,
      strokes: loadStrokes(item.kanji),
      wordId: word?.id ?? null,
    });
  }
  const result = await prisma.kanji.createMany({ data, skipDuplicates: true });
  return { total: items.length, added: result.count };
}
