import type { UserStatus } from '@/types/adminUsers';

export const USER_STATUS_LABELS: Record<UserStatus, string> = { active: 'Đang hoạt động', locked: 'Đã khóa' };

export function StatusText({ status }: { status: UserStatus }) {
  return (
    <span className={status === 'locked' ? 'font-semibold text-son-ink' : undefined}>{USER_STATUS_LABELS[status]}</span>
  );
}
