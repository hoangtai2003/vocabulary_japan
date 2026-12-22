import type { PermissionGroup, User } from '../generated/prisma/client.ts';

/**
 * Các tính năng admin bật, tắt được cho nhóm quyền (API_CONTRACT.md phụ lục L). Thêm tính năng
 * mới vào đây thì nhóm hệ thống và admin có ngay, các nhóm khác mặc định tắt.
 */
export const FEATURES = ['flashcards', 'quiz', 'exams', 'writing', 'listening', 'dictionary'] as const;
export type Feature = (typeof FEATURES)[number];

export type UserWithGroup = User & { group: PermissionGroup | null };

export const groupFeatures = (group: Pick<PermissionGroup, 'isSystem' | 'features'>): Feature[] =>
  FEATURES.filter((f) => group.isSystem || group.features.includes(f));

/** Quyền thực tế của một người: admin đủ quyền, học viên theo nhóm. */
export function featuresOf(user: UserWithGroup): Feature[] {
  if (user.role === 'admin') return [...FEATURES];
  return user.group ? groupFeatures(user.group) : [];
}
