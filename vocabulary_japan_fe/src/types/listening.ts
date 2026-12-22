import type { Word } from './word';

/** Luyện nghe (API_CONTRACT.md phụ lục M). */
export type ListeningKind = 'meaning' | 'dictation';

export interface ListeningQuestion {
  word_id: string;
  kind: ListeningKind;
  audio_url: string;
  /** Chưa luyện nghe lần nào */
  is_new: boolean;
  /** 4 nghĩa ở dạng chọn nghĩa, null ở dạng nghe chép */
  options: string[] | null;
}

export interface ListeningToday {
  due_total: number;
  new_total: number;
  per_day: number;
  questions: ListeningQuestion[];
  /** null khi có câu */
  empty_reason: 'done' | 'no_flashcards' | 'no_learned_words' | 'no_audio' | null;
  next_due_at: string | null;
}

export interface ListeningAnswerRequest {
  word_id: string;
  kind: ListeningKind;
  /** Chuỗi rỗng là bỏ qua câu */
  answer: string;
  used_hint: boolean;
}

export interface ListeningResult {
  is_correct: boolean;
  quality: 1 | 3 | 4;
  due_at: string;
  next_kind: ListeningKind;
  word: Word;
}

export interface ListeningHint {
  length: number;
  first: string;
}
