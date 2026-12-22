import {
  BookOpen,
  ChartColumn,
  Ellipsis,
  FilePenLine,
  Headphones,
  Library,
  ListChecks,
  PenTool,
  RotateCcw,
  ShieldCheck,
  Sunrise,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import type { Feature, User } from '@/types/user';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Huy hiệu số đến hạn: thẻ từ vựng hoặc chữ cần viết */
  badge?: 'review' | 'writing';
  adminOnly?: boolean;
  /** Quyền cần có để thấy mục này; bỏ trống là luôn hiện. */
  feature?: Feature;
}

export const NAV_TODAY: NavItem = { to: '/', label: 'Hôm nay', icon: Sunrise };
export const NAV_LEARN: NavItem = { to: '/hoc', label: 'Học', icon: BookOpen, feature: 'flashcards' };
export const NAV_REVIEW: NavItem = {
  to: '/on-tap',
  label: 'Ôn tập',
  icon: RotateCcw,
  badge: 'review',
  feature: 'flashcards',
};
export const NAV_WRITING: NavItem = {
  to: '/viet-chu',
  label: 'Viết chữ',
  icon: PenTool,
  badge: 'writing',
  feature: 'writing',
};
export const NAV_LISTENING: NavItem = {
  to: '/luyen-nghe',
  label: 'Luyện nghe',
  icon: Headphones,
  feature: 'listening',
};
export const NAV_QUIZ: NavItem = { to: '/quiz', label: 'Quiz', icon: ListChecks, feature: 'quiz' };
export const NAV_EXAMS: NavItem = { to: '/de-thi', label: 'Luyện đề', icon: FilePenLine, feature: 'exams' };
export const NAV_WORDS: NavItem = { to: '/tu-vung', label: 'Từ vựng', icon: Library, feature: 'dictionary' };
export const NAV_PROGRESS: NavItem = { to: '/tien-do', label: 'Tiến độ', icon: ChartColumn };
export const NAV_PROFILE: NavItem = { to: '/ho-so', label: 'Hồ sơ', icon: UserRound };
export const NAV_ADMIN: NavItem = {
  to: '/quan-tri',
  label: 'Quản trị',
  icon: ShieldCheck,
  adminOnly: true,
};
export const NAV_MORE: NavItem = { to: '/them', label: 'Thêm', icon: Ellipsis };

/** Sidebar desktop: tất cả trang. */
export const SIDEBAR_ITEMS = [
  NAV_TODAY,
  NAV_LEARN,
  NAV_REVIEW,
  NAV_WRITING,
  NAV_LISTENING,
  NAV_QUIZ,
  NAV_EXAMS,
  NAV_WORDS,
  NAV_PROGRESS,
  NAV_PROFILE,
  NAV_ADMIN,
];

/** Thanh dưới điện thoại: 5 mục. */
export const BOTTOM_ITEMS = [NAV_TODAY, NAV_LEARN, NAV_REVIEW, NAV_WRITING, NAV_MORE];

/** Trang "Thêm" trên điện thoại. Luyện đề nằm ở đây (SRS 2.0, mục 7.2, điểm cần chốt số 1), Luyện nghe cũng vậy (BR-254). */
export const MORE_ITEMS = [NAV_LISTENING, NAV_QUIZ, NAV_EXAMS, NAV_WORDS, NAV_PROGRESS, NAV_PROFILE, NAV_ADMIN];

/** Tính năng học ngoài flashcard, cho trang Hôm nay của người không có flashcard. Luyện nghe đã có thẻ riêng. */
export const OTHER_STUDY_ITEMS = [NAV_WRITING, NAV_QUIZ, NAV_EXAMS, NAV_WORDS];

/** Bỏ các mục người dùng không có quyền, giữ nguyên thứ tự còn lại (FR-084). */
export const visibleItems = (items: NavItem[], user: User | null) =>
  items.filter(
    (item) =>
      (!item.adminOnly || user?.role === 'admin') && (!item.feature || (user?.features.includes(item.feature) ?? false)),
  );

/** Đường dẫn được coi là thuộc mục "Thêm" (để đánh dấu đang chọn trên thanh dưới). */
export const MORE_PATHS = ['/them', ...MORE_ITEMS.map((i) => i.to)];
