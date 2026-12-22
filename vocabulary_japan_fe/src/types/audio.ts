import type { Paginated } from './api';
import type { JlptLevel } from './word';

export const AUDIO_STATUSES = ['none', 'pending', 'ready', 'error'] as const;
export type AudioStatus = (typeof AUDIO_STATUSES)[number];

/** Một từ ở trang Quản trị → Âm thanh (API_CONTRACT.md phụ lục M). */
export interface AudioWord {
  id: string;
  kanji: string | null;
  kana: string;
  level: JlptLevel;
  audio_status: AudioStatus;
  audio_error: string;
  audio_url: string | null;
}

export interface AdminAudioQuery {
  status?: AudioStatus;
  q?: string;
  page: number;
  page_size: number;
}

export interface AdminAudioList extends Paginated<AudioWord> {
  /** Số từ theo trạng thái, tính trên cả kho */
  counts: Record<AudioStatus, number>;
}
