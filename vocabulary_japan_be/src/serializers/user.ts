import type { JlptLevel } from '../domain/types.ts';
import { featuresOf, type Feature, type UserWithGroup } from '../utils/features.ts';

/** User trong hợp đồng API. Không bao giờ có password_hash. */
export interface UserJson {
  id: string;
  email: string;
  display_name: string;
  role: 'user' | 'admin';
  created_at: string;
  /** Tính năng được dùng: admin đủ mọi quyền, học viên theo nhóm. */
  features: Feature[];
  group: { id: string; name: string } | null;
  settings: {
    daily_goal: number;
    level: JlptLevel;
    theme: 'light' | 'dark' | 'system';
    new_kanji_per_day: number;
    kanji_prompt: 'random' | 'han_viet' | 'meaning';
    auto_play_audio: boolean;
    listening_new_per_day: number;
  };
}

/** Model Prisma (camelCase) → User của hợp đồng (snake_case). Chọn từng trường, không trả thẳng object Prisma. */
export function toUserJson(user: UserWithGroup): UserJson {
  return {
    id: user.id,
    email: user.email,
    display_name: user.displayName,
    role: user.role,
    created_at: user.createdAt.toISOString(),
    features: featuresOf(user),
    group: user.group ? { id: user.group.id, name: user.group.name } : null,
    settings: {
      daily_goal: user.dailyGoal,
      level: user.level,
      theme: user.theme,
      new_kanji_per_day: user.newKanjiPerDay,
      kanji_prompt: user.kanjiPrompt,
      auto_play_audio: user.autoPlayAudio,
      listening_new_per_day: user.listeningNewPerDay,
    },
  };
}
