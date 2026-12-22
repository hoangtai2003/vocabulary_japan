import type { Stroke, WritingGrade } from '@/utils/handwriting';
import type { JlptLevel, WordStatus } from './word';

/** Một chữ Hán kèm trạng thái ôn viết của người học (API_CONTRACT.md phụ lục K). */
export interface KanjiCard {
  character: string;
  han_viet: string;
  meaning_vi: string;
  example_word: string;
  example_reading: string;
  example_meaning: string;
  level: JlptLevel;
  onyomi: string;
  kunyomi: string;
  word_id: string | null;
  /** Nét mẫu theo đúng thứ tự viết, khung toạ độ 109 × 109 */
  strokes: Stroke[];
  status: WordStatus;
  due_at: string | null;
}

export interface KanjiSession {
  level: JlptLevel;
  per_day: number;
  due: KanjiCard[];
  due_total: number;
  /** Chữ mới hôm nay chưa chấm */
  new_items: KanjiCard[];
  next_due_at: string | null;
}

export interface KanjiReviewRequest {
  strokes: Stroke[];
  hint_used: boolean;
  revealed: boolean;
}

export interface KanjiReviewResponse {
  kanji: KanjiCard;
  grade: WritingGrade & { quality: 1 | 3 | 4 };
}
