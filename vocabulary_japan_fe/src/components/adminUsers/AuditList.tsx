import { useState } from 'react';
import { Pagination } from '@/components/admin/Pagination';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton, SkeletonGroup } from '@/components/ui/Skeleton';
import { AUDIT_PAGE_SIZE } from '@/api/adminUsersApi';
import { useAudit } from '@/hooks/queries/useAdminUsers';
import type { AuditEntry } from '@/types/adminUsers';
import { formatDateTime } from '@/utils/examFormat';
import { featureNames } from '@/utils/features';
import { USER_STATUS_LABELS } from './StatusText';

type Change = { label?: string; before?: string; after?: string };

const roleText = ({ role, group }: { role: 'user' | 'admin'; group: string | null }) =>
  role === 'admin' ? 'Quản trị viên' : `Thành viên${group ? `, nhóm ${group}` : ''}`;

const lockText = ({ status, reason }: { status: 'active' | 'locked'; reason?: string }) =>
  `${USER_STATUS_LABELS[status]}${reason ? ` (lý do: ${reason})` : ''}`;

function describe(entry: AuditEntry): { title: string; changes: Change[] } {
  switch (entry.action) {
    case 'user.group':
      return { title: 'Đổi nhóm quyền', changes: [{ before: entry.before.group ?? '–', after: entry.after.group }] };
    case 'user.lock':
    case 'user.unlock':
      return {
        title: entry.action === 'user.lock' ? 'Khóa tài khoản' : 'Mở khóa tài khoản',
        changes: [{ before: lockText(entry.before), after: lockText(entry.after) }],
      };
    case 'user.role':
      return {
        title: entry.after.role === 'admin' ? 'Cấp quyền quản trị' : 'Gỡ quyền quản trị',
        changes: [{ before: roleText(entry.before), after: roleText(entry.after) }],
      };
    case 'group.create':
      return { title: `Thêm nhóm ${entry.after.name}`, changes: [{ label: 'Tính năng', after: featureNames(entry.after.features) }] };
    case 'group.update': {
      const { before, after } = entry;
      const changes: Change[] = [];
      if (before.name !== after.name) changes.push({ label: 'Tên', before: before.name, after: after.name });
      if (before.description !== after.description) {
        changes.push({ label: 'Mô tả', before: before.description || '–', after: after.description || '–' });
      }
      if (before.features.join() !== after.features.join()) {
        changes.push({ label: 'Tính năng', before: featureNames(before.features), after: featureNames(after.features) });
      }
      return { title: `Sửa nhóm ${after.name}`, changes };
    }
    case 'group.delete':
      return {
        title: `Xóa nhóm ${entry.before.name}`,
        changes: [
          { label: 'Tính năng', before: featureNames(entry.before.features) },
          ...(entry.after.moved_to
            ? [{ label: 'Thành viên', after: `${entry.after.member_count} người chuyển sang nhóm ${entry.after.moved_to}` }]
            : []),
        ],
      };
    case 'group.default':
      return { title: 'Đổi nhóm mặc định', changes: [{ before: entry.before.group, after: entry.after.group }] };
  }
}

function ChangeLine({ change }: { change: Change }) {
  return (
    <p className="break-words text-sm">
      {change.label && <span className="text-ink-muted">{change.label}: </span>}
      {change.before && (
        <>
          <span className="sr-only">Trước: </span>
          <span className="text-ink-muted">{change.before}</span>
        </>
      )}
      {change.before && change.after && <span aria-hidden="true"> → </span>}
      {change.after && (
        <>
          <span className="sr-only"> Sau: </span>
          <span>{change.after}</span>
        </>
      )}
    </p>
  );
}

/** Nhật ký thay đổi, mới nhất trước (BR-233): của một người, hoặc chung cho các nhóm (userId null). */
export function AuditList({ userId }: { userId: string | null }) {
  const [page, setPage] = useState(1);
  const audit = useAudit(userId, page);

  if (audit.isPending) {
    return (
      <SkeletonGroup label="Đang tải nhật ký" className="flex flex-col gap-2">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
      </SkeletonGroup>
    );
  }
  if (!audit.data) {
    return <ErrorState title="Chưa tải được nhật ký" onRetry={() => void audit.refetch()} retrying={audit.isRefetching} />;
  }
  if (audit.data.total === 0) return <p className="text-ink-muted">Chưa có thay đổi nào.</p>;

  return (
    <div className="flex flex-col gap-4">
      <ol className="border-t border-rule">
        {audit.data.items.map((entry) => {
          const { title, changes } = describe(entry);
          return (
            <li key={entry.id} className="grid gap-x-6 gap-y-1 border-b border-rule py-3 sm:grid-cols-[11rem_minmax(0,1fr)]">
              <div className="text-sm text-ink-muted">
                <time dateTime={entry.created_at} className="block tabular-nums">
                  {formatDateTime(entry.created_at)}
                </time>
                <span className="break-words">
                  {entry.actor.name}
                  {entry.actor.deleted && ' (đã xóa tài khoản)'}
                </span>
              </div>
              <div className="min-w-0">
                <p className="break-words font-semibold">{title}</p>
                {changes.map((change, i) => (
                  <ChangeLine key={i} change={change} />
                ))}
              </div>
            </li>
          );
        })}
      </ol>
      {audit.data.total > AUDIT_PAGE_SIZE && (
        <Pagination page={page} pageSize={AUDIT_PAGE_SIZE} total={audit.data.total} unit="thay đổi" onPageChange={setPage} />
      )}
    </div>
  );
}
