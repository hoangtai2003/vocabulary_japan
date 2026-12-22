import type { SortOrder } from './api';
import type { Feature, UserRole } from './user';

/** Quản trị người dùng và nhóm quyền (API_CONTRACT.md phụ lục L). */
export type UserStatus = 'active' | 'locked';

export interface PermissionGroup {
  id: string;
  name: string;
  description: string;
  features: Feature[];
  is_default: boolean;
  /** Nhóm hệ thống: luôn đủ quyền, không xóa được. */
  is_system: boolean;
  member_count: number;
}

export interface AdminUser {
  id: string;
  email: string;
  display_name: string;
  role: UserRole;
  status: UserStatus;
  /** null với admin */
  group: { id: string; name: string } | null;
  created_at: string;
  last_studied_at: string | null;
}

export interface AdminUserDetail extends AdminUser {
  features: Feature[];
  lock_reason: string;
  progress: {
    streak_days: number;
    longest_streak: number;
    total_learned: number;
    mastered: number;
    kanji_written: number;
    exam_attempts: number;
    last_mock_exam: {
      exam_title: string;
      correct: number;
      total: number;
      estimated_score: number | null;
      submitted_at: string;
    } | null;
  };
}

export type AdminUserSort = 'created_at' | 'last_studied_at';

export interface AdminUsersQuery {
  q?: string;
  role?: UserRole;
  group_id?: string;
  status?: UserStatus;
  sort?: AdminUserSort;
  order?: SortOrder;
  page?: number;
  page_size?: number;
}

export interface MoveUsersResponse {
  changed: { id: string; display_name: string }[];
  skipped: { id: string; display_name: string; reason: 'admin' | 'same_group' }[];
}

export interface GroupInput {
  name: string;
  description: string;
  features: Feature[];
}

interface GroupSnapshot {
  name: string;
  description: string;
  features: Feature[];
}

interface AuditBase {
  id: string;
  created_at: string;
  actor: { name: string; deleted: boolean };
  /** Chỉ có ở nhật ký nhóm. */
  group_name: string | null;
}

export type AuditEntry = AuditBase &
  (
    | { action: 'user.group'; before: { group: string | null }; after: { group: string } }
    | { action: 'user.lock' | 'user.unlock'; before: LockState; after: LockState }
    | { action: 'user.role'; before: RoleState; after: RoleState }
    | { action: 'group.create'; before: null; after: GroupSnapshot }
    | { action: 'group.update'; before: GroupSnapshot; after: GroupSnapshot }
    | { action: 'group.delete'; before: GroupSnapshot; after: { moved_to: string | null; member_count: number } }
    | { action: 'group.default'; before: { group: string }; after: { group: string } }
  );

interface LockState {
  status: UserStatus;
  reason?: string;
}

interface RoleState {
  role: UserRole;
  group: string | null;
}
