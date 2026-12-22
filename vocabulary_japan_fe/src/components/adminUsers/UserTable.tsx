import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import type { AdminUser, AdminUserSort } from '@/types/adminUsers';
import type { SortOrder } from '@/types/api';
import { cn } from '@/utils/cn';
import { formatDate } from '@/utils/format';
import { StatusText } from './StatusText';

const COLUMNS: { label: string; field?: AdminUserSort }[] = [
  { label: 'Tên hiển thị' },
  { label: 'Vai trò' },
  { label: 'Nhóm quyền' },
  { label: 'Trạng thái' },
  { label: 'Tham gia', field: 'created_at' },
  { label: 'Học gần nhất', field: 'last_studied_at' },
];

const ariaSort = { asc: 'ascending', desc: 'descending' } as const;

interface UserTableProps {
  users: AdminUser[];
  sort: AdminUserSort;
  order: SortOrder;
  onSortChange: (sort: AdminUserSort, order: SortOrder) => void;
  selected: ReadonlySet<string>;
  onToggle: (users: AdminUser[], checked: boolean) => void;
  /** Bộ lọc đang dùng, để nút quay lại ở trang chi tiết trở về đúng danh sách. */
  listSearch: string;
  stale?: boolean;
}

/** Bảng người dùng. Bấm cả dòng để mở chi tiết; tên là liên kết thật cho bàn phím. */
export function UserTable({ users, sort, order, onSortChange, selected, onToggle, listSearch, stale }: UserTableProps) {
  const navigate = useNavigate();
  const allChecked = users.every((u) => selected.has(u.id));
  const someChecked = users.some((u) => selected.has(u.id));
  const checkboxCell = 'w-11 px-0 text-center';

  return (
    <div className="relative overflow-x-auto rounded-[var(--radius-card)] border border-rule bg-surface">
      <table className={cn('w-full min-w-[860px] text-left text-sm transition-opacity', stale && 'opacity-60')}>
        <caption className="sr-only">Danh sách người dùng. Bấm một dòng để xem chi tiết.</caption>
        <thead className="border-b border-rule-strong bg-paper">
          <tr>
            <th scope="col" className={checkboxCell}>
              <label className="flex h-11 cursor-pointer items-center justify-center">
                <span className="sr-only">Chọn cả trang này</span>
                <input
                  type="checkbox"
                  className="size-4 accent-son"
                  checked={allChecked}
                  ref={(el) => {
                    if (el) el.indeterminate = someChecked && !allChecked;
                  }}
                  onChange={(e) => onToggle(users, e.target.checked)}
                />
              </label>
            </th>
            {COLUMNS.map(({ label, field }) => {
              const active = field !== undefined && field === sort;
              const Icon = !active ? ArrowUpDown : order === 'asc' ? ArrowUp : ArrowDown;
              return (
                <th
                  key={label}
                  scope="col"
                  aria-sort={active ? ariaSort[order] : undefined}
                  className="px-3 py-2 font-semibold"
                >
                  {field ? (
                    <button
                      type="button"
                      onClick={() => onSortChange(field, active && order === 'desc' ? 'asc' : 'desc')}
                      className={cn(
                        '-mx-1.5 inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-1 hover:bg-ink/5',
                        !active && 'text-ink-muted hover:text-ink',
                      )}
                    >
                      {label}
                      <Icon aria-hidden="true" className={cn('size-3.5', active ? 'text-son' : 'opacity-60')} />
                    </button>
                  ) : (
                    <span className="whitespace-nowrap text-ink-muted">{label}</span>
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {users.map((user) => {
            const to = `/quan-tri/nguoi-dung/${user.id}`;
            const state = { listSearch };
            return (
              <tr
                key={user.id}
                onClick={() => navigate(to, { state })}
                className="cursor-pointer border-b border-rule last:border-0 hover:bg-paper/60"
              >
                <td className={checkboxCell} onClick={(e) => e.stopPropagation()}>
                  <label className="flex h-12 cursor-pointer items-center justify-center">
                    <span className="sr-only">Chọn {user.display_name}</span>
                    <input
                      type="checkbox"
                      className="size-4 accent-son"
                      checked={selected.has(user.id)}
                      onChange={(e) => onToggle([user], e.target.checked)}
                    />
                  </label>
                </td>
                <td className="max-w-64 px-3 py-2">
                  <Link
                    to={to}
                    state={state}
                    onClick={(e) => e.stopPropagation()}
                    className="block truncate font-semibold hover:underline"
                  >
                    {user.display_name}
                  </Link>
                  <span className="block truncate text-xs text-ink-muted" title={user.email}>
                    {user.email}
                  </span>
                </td>
                <td className="whitespace-nowrap px-3 py-2">{user.role === 'admin' ? 'Quản trị viên' : 'Thành viên'}</td>
                <td className="max-w-44 truncate px-3 py-2" title={user.group?.name}>
                  {user.group?.name ?? '–'}
                </td>
                <td className="whitespace-nowrap px-3 py-2">
                  <StatusText status={user.status} />
                </td>
                <td className="whitespace-nowrap px-3 py-2 tabular-nums text-ink-muted">{formatDate(user.created_at)}</td>
                <td className="whitespace-nowrap px-3 py-2 tabular-nums text-ink-muted">
                  {user.last_studied_at ? formatDate(user.last_studied_at) : 'Chưa học'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
