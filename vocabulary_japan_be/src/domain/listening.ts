import type { Quality } from './srs.ts';

export type ListeningKind = 'meaning' | 'dictation';

/** Hai lần gặp đầu là nghe chọn nghĩa, từ lần thứ ba là nghe chép (BR-247). */
const MEANING_TIMES = 2;

export const listeningKind = (timesSeen: number): ListeningKind =>
  timesSeen < MEANING_TIMES ? 'meaning' : 'dictation';

/** Mức nhớ theo kết quả (BR-250): sai → Quên, đúng nhờ gợi ý → Khó, đúng → Được. Không dùng mức Dễ. */
export function listeningQuality(isCorrect: boolean, hintUsed: boolean): Extract<Quality, 1 | 3 | 4> {
  if (!isCorrect) return 1;
  return hintUsed ? 3 : 4;
}
