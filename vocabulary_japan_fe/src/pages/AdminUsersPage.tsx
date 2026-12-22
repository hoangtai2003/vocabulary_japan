import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AdminTableSkeleton } from '@/components/admin/AdminTableSkeleton';
import { AdminTabs } from '@/components/admin/AdminTabs';
import { Pagination } from '@/components/admin/Pagination';
import { MoveGroupModal } from '@/components/adminUsers/MoveGroupModal';
import { UserTable } from '@/components/adminUsers/UserTable';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { buttonClasses } from '@/components/ui/buttonStyles';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { controlClasses } from '@/components/ui/field';
import { Select } from '@/components/ui/Select';
import { useAdminUsers, usePermissionGroups } from '@/hooks/queries/useAdminUsers';
import { useDebounce } from '@/hooks/useDebounce';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import type { AdminUser } from '@/types/adminUsers';
import { cn } from '@/utils/cn';

const PAGE_SIZE = 20;
/** Giới hạn của API cho một lần chuyển nhóm. */
const MAX_SELECTED = 100;

const oneOf = <T extends string>(value: string | null, allowed: readonly T[]): T | undefined =>
  allowed.find((v) => v === value);

/** /quan-tri/nguoi-dung (FR-080). Bộ lọc nằm trên URL, nên quay lại từ trang chi tiết vẫn giữ nguyên. */
export default function AdminUsersPage() {
  useDocumentTitle('Người dùng');
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const role = oneOf(params.get('vai-tro'), ['user', 'admin']);
  const status = oneOf(params.get('trang-thai'), ['active', 'locked']);
  const groupId = params.get('nhom') ?? '';
  const sort = oneOf(params.get('sap-xep'), ['created_at', 'last_studied_at']) ?? 'created_at';
  const order = oneOf(params.get('chieu'), ['asc', 'desc']) ?? 'desc';
  const page = Math.max(1, Math.trunc(Number(params.get('trang'))) || 1);

  const [searchText, setSearchText] = useState(q);
  const debounced = useDebounce(searchText.trim(), 300);
  const [selected, setSelected] = useState<ReadonlyMap<string, AdminUser>>(new Map());
  const [moving, setMoving] = useState(false);

  /** Đổi bộ lọc hoặc cách sắp xếp thì về trang 1; giá trị rỗng thì bỏ khỏi URL. */
  const update = (changes: Record<string, string>) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (!('trang' in changes)) next.delete('trang');
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true },
    );
  /** Đổi bộ lọc thì bỏ chọn, để không chuyển nhóm nhầm người đang không nhìn thấy. */
  const filter = (changes: Record<string, string>) => {
    setSelected(new Map());
    update(changes);
  };

  useEffect(() => {
    if (debounced !== q) filter({ q: debounced });
    // Chỉ chạy khi người dùng gõ xong; q đổi do chính effect này.
  }, [debounced]);

  // Bộ lọc bị xóa từ ngoài ô tìm (bấm lại tab Người dùng) thì ô tìm cũng trống theo.
  useEffect(() => {
    if (!q) setSearchText('');
  }, [q]);

  const groups = usePermissionGroups();
  const users = useAdminUsers({
    q: q || undefined,
    role,
    status,
    group_id: groupId || undefined,
    sort,
    order,
    page,
    page_size: PAGE_SIZE,
  });
  const data = users.data;

  const clearFilters = () => {
    setSearchText('');
    filter({ q: '', 'vai-tro': '', 'trang-thai': '', nhom: '' });
  };

  const toggle = (list: AdminUser[], checked: boolean) =>
    setSelected((current) => {
      const next = new Map(current);
      for (const user of list) {
        if (!checked) next.delete(user.id);
        else if (next.size < MAX_SELECTED) next.set(user.id, user);
      }
      return next;
    });

  let content;
  if (users.isPending) {
    content = <AdminTableSkeleton label="Đang tải danh sách người dùng" />;
  } else if (!data) {
    content = (
      <ErrorState
        title="Chưa tải được danh sách người dùng"
        onRetry={() => void users.refetch()}
        retrying={users.isRefetching}
      />
    );
  } else if (data.total === 0) {
    content = (
      <EmptyState
        mark="無"
        title="Không có người dùng nào khớp"
        description="Thử từ khóa khác hoặc bỏ bớt bộ lọc. Tìm kiếm không phân biệt dấu."
        action={
          <Button variant="secondary" onClick={clearFilters}>
            Xóa bộ lọc
          </Button>
        }
      />
    );
  } else {
    content = (
      <div className="flex flex-col gap-4">
        {users.isError && (
          <ErrorState
            title="Chưa tải được trang này"
            message="Bảng đang hiện dữ liệu cũ."
            onRetry={() => void users.refetch()}
            retrying={users.isRefetching}
          />
        )}
        {data.items.length > 0 && (
          <UserTable
            users={data.items}
            sort={sort}
            order={order}
            onSortChange={(nextSort, nextOrder) => update({ 'sap-xep': nextSort, chieu: nextOrder })}
            selected={new Set(selected.keys())}
            onToggle={toggle}
            listSearch={params.toString()}
            stale={users.isPlaceholderData}
          />
        )}
        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          total={data.total}
          unit="người"
          onPageChange={(next) => update({ trang: next > 1 ? String(next) : '' })}
        />
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title="Quản trị"
        description="Tài khoản và quyền dùng tính năng của từng người."
        actions={
          <Link to="/quan-tri/nguoi-dung/nhom-quyen" className={buttonClasses({ variant: 'secondary', size: 'sm' })}>
            Nhóm quyền
          </Link>
        }
      />
      <AdminTabs />

      <section aria-label="Người dùng" className="flex flex-col gap-4">
        <div className="grid gap-2 lg:grid-cols-[minmax(0,1fr)_auto_auto_auto]">
          <div className="relative">
            <label htmlFor="user-search" className="sr-only">
              Tìm người dùng
            </label>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-ink-muted"
            />
            <input
              id="user-search"
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Tìm theo tên hoặc email"
              autoComplete="off"
              maxLength={100}
              className={cn(controlClasses, 'pl-10')}
            />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:contents">
            <Select
              label="Vai trò"
              hideLabel
              value={role ?? ''}
              onChange={(e) => filter({ 'vai-tro': e.target.value })}
              options={[
                { value: '', label: 'Mọi vai trò' },
                { value: 'user', label: 'Thành viên' },
                { value: 'admin', label: 'Quản trị viên' },
              ]}
            />
            <Select
              label="Nhóm quyền"
              hideLabel
              value={groupId}
              onChange={(e) => filter({ nhom: e.target.value })}
              options={[
                { value: '', label: 'Mọi nhóm' },
                ...(groups.data ?? []).map((g) => ({ value: g.id, label: g.name })),
              ]}
            />
            <Select
              label="Trạng thái"
              hideLabel
              value={status ?? ''}
              onChange={(e) => filter({ 'trang-thai': e.target.value })}
              options={[
                { value: '', label: 'Mọi trạng thái' },
                { value: 'active', label: 'Đang hoạt động' },
                { value: 'locked', label: 'Đã khóa' },
              ]}
            />
          </div>
        </div>

        {selected.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-y border-rule py-2">
            <p className="mr-auto text-sm" role="status">
              Đã chọn <span className="font-semibold tabular-nums">{selected.size}</span> người
              {selected.size >= MAX_SELECTED && ` (tối đa ${MAX_SELECTED})`}
            </p>
            <Button size="sm" variant="ghost" onClick={() => setSelected(new Map())}>
              Bỏ chọn
            </Button>
            <Button size="sm" onClick={() => setMoving(true)}>
              Đổi nhóm
            </Button>
          </div>
        )}
        {content}
      </section>

      {moving && (
        <MoveGroupModal
          users={[...selected.values()]}
          onClose={() => setMoving(false)}
          onMoved={() => setSelected(new Map())}
        />
      )}
    </>
  );
}
