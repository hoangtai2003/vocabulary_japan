import type { JlptLevel } from './word';

export type DailyGoal = 5 | 10 | 20;
export type ThemePreference = 'light' | 'dark' | 'system';
/** Số chữ Hán mới mỗi ngày */
export type NewKanjiPerDay = 3 | 5 | 10;
/** Số từ mới mỗi ngày ở Luyện nghe */
export type ListeningNewPerDay = 5 | 10 | 20;
/** Kiểu đề khi luyện viết chữ */
export type KanjiPromptSetting = 'random' | 'han_viet' | 'meaning';
export type UserRole = 'user' | 'admin';

/** Tính năng bật, tắt được theo nhóm quyền, theo thứ tự hiển thị (API_CONTRACT.md phụ lục L). */
export const FEATURES = ['flashcards', 'quiz', 'exams', 'writing', 'listening', 'dictionary'] as const;
export type Feature = (typeof FEATURES)[number];

export interface UserSettings {
  /** Số từ mới mỗi ngày */
  daily_goal: DailyGoal;
  /** Cấp độ học từ mới */
  level: JlptLevel;
  theme: ThemePreference;
  new_kanji_per_day: NewKanjiPerDay;
  kanji_prompt: KanjiPromptSetting;
  /** Tự phát âm khi lật thẻ ở Học và Ôn tập */
  auto_play_audio: boolean;
  listening_new_per_day: ListeningNewPerDay;
}

export interface User {
  id: string;
  email: string;
  display_name: string;
  role: UserRole;
  created_at: string;
  /** Admin có đủ mọi quyền. */
  features: Feature[];
  /** null với admin. */
  group: { id: string; name: string } | null;
  settings: UserSettings;
}

export const DAILY_GOALS = [5, 10, 20] as const satisfies readonly DailyGoal[];
export const NEW_KANJI_PER_DAY = [3, 5, 10] as const satisfies readonly NewKanjiPerDay[];
export const LISTENING_NEW_PER_DAY = [5, 10, 20] as const satisfies readonly ListeningNewPerDay[];
export const KANJI_PROMPTS = ['random', 'han_viet', 'meaning'] as const satisfies readonly KanjiPromptSetting[];
export const THEME_PREFERENCES = [
  'light',
  'dark',
  'system',
] as const satisfies readonly ThemePreference[];

export const DEFAULT_SETTINGS: UserSettings = {
  daily_goal: 10,
  level: 'N5',
  theme: 'system',
  new_kanji_per_day: 5,
  kanji_prompt: 'random',
  auto_play_audio: false,
  listening_new_per_day: 10,
};
