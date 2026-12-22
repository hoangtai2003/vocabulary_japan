import { FEATURES, type Feature } from '@/types/user';

/** Tên tính năng trên giao diện quản trị. */
export const FEATURE_LABELS: Record<Feature, string> = {
  flashcards: 'Học và ôn flashcard',
  quiz: 'Quiz',
  exams: 'Luyện đề',
  writing: 'Viết chữ',
  listening: 'Luyện nghe',
  dictionary: 'Tra từ vựng',
};

export const featureNames = (features: Feature[]): string => {
  if (features.length === FEATURES.length) return 'Mọi tính năng';
  if (features.length === 0) return 'Không có tính năng nào';
  return FEATURES.filter((f) => features.includes(f))
    .map((f) => FEATURE_LABELS[f])
    .join(', ');
};

/** Cảnh báo khi nhóm thiếu quyền (BR-215); vẫn lưu được. */
export function groupWarnings(features: Feature[]): string[] {
  const warnings: string[] = [];
  if (!(['flashcards', 'writing', 'listening'] as const).some((f) => features.includes(f))) {
    warnings.push(
      'Thành viên sẽ không giữ được chuỗi ngày học, vì chỉ chấm flashcard, viết chữ và luyện nghe mới tính vào chuỗi.',
    );
  }
  if (features.length === 0) warnings.push('Thành viên chỉ còn trang Hôm nay, Tiến độ và Hồ sơ.');
  return warnings;
}
