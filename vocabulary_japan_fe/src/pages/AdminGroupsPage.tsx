import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { isApiError } from '@/api/client';
import { AdminTableSkeleton } from '@/components/admin/AdminTableSkeleton';
import { AdminTabs } from '@/components/admin/AdminTabs';
import { AuditList } from '@/components/adminUsers/AuditList';
import { DeleteGroupModal } from '@/components/adminUsers/DeleteGroupModal';
import { GroupFormModal } from '@/components/adminUsers/GroupFormModal';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { buttonClasses } from '@/components/ui/buttonStyles';
import { ErrorState } from '@/components/ui/ErrorState';
import { usePermissionGroups, useSetDefaultGroup } from '@/hooks/queries/useAdminUsers';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { toast } from '@/stores/toastStore';
import type { PermissionGroup } from '@/types/adminUsers';
import { featureNames } from '@/utils/features';

type Dialog = { kind: 'form'; group: PermissionGroup | null } | { kind: 'delete'; group: PermissionGroup } | null;

/** /quan-tri/nguoi-dung/nhom-quyen (FR-082): các nhóm quyền và nhật ký thay đổi nhóm. */
export default function AdminGroupsPage() {
  useDocumentTitle('Nhóm quyền');
  const groups = usePermissionGroups();
  const setDefault = useSetDefaultGroup();
  const [dialog, setDialog] = useState<Dialog>(null);
  const close = () => setDialog(null);

  const makeDefault = (group: PermissionGroup) =>
    setDefault.mutate(group.id, {
      onSuccess: () => toast.success(`Người đăng ký mới sẽ vào nhóm ${group.name}.`),
      onError: (e) => toast.error(isApiError(e) ? e.message : 'Chưa đổi được nhóm mặc định. Thử lại nhé.'),
    });

  return (
    <>
      <PageHeader
        title="Nhóm quyền"
        description="Mỗi thành viên thuộc một nhóm. Người đăng ký mới vào nhóm mặc định."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link to="/quan-tri/nguoi-dung" className={buttonClasses({ variant: 'secondary', size: 'sm' })}>
              Về danh sách
            </Link>
            <Button size="sm" onClick={() => setDialog({ kind: 'form', group: null })}>
              <Plus aria-hidden="true" className="size-4" />
              Thêm nhóm
            </Button>
          </div>
        }
      />
      <AdminTabs />

      {groups.isPending ? (
        <AdminTableSkeleton rows={3} label="Đang tải nhóm quyền" />
      ) : !groups.data ? (
        <ErrorState
          title="Chưa tải được nhóm quyền"
          onRetry={() => void groups.refetch()}
          retrying={groups.isRefetching}
        />
      ) : (
        <ul aria-label="Các nhóm quyền" className="border-t border-rule">
          {groups.data.map((group) => (
            <li
              key={group.id}
              className="flex flex-col gap-x-6 gap-y-3 border-b border-rule py-4 lg:flex-row lg:items-center"
            >
              <div className="min-w-0 flex-1">
                <h2 className="break-words font-sans text-base font-semibold">
                  {group.name}
                  {group.is_default && (
                    <span className="ml-2 whitespace-nowrap border border-son px-1.5 py-0.5 text-xs text-son-ink">
                      Mặc định
                    </span>
                  )}
                </h2>
                {group.description && <p className="break-words text-sm text-ink-muted">{group.description}</p>}
                <p className="mt-1 text-sm">{featureNames(group.features)}</p>
              </div>
              <Link
                to={`/quan-tri/nguoi-dung?nhom=${encodeURIComponent(group.id)}`}
                className="shrink-0 self-start text-sm tabular-nums underline underline-offset-4 lg:self-center"
              >
                {group.member_count} thành viên
              </Link>
              <div className="flex shrink-0 flex-wrap gap-2 lg:w-80 lg:justify-end">
                {!group.is_default && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => makeDefault(group)}
                    disabled={setDefault.isPending}
                    aria-label={`Đặt ${group.name} làm mặc định`}
                    className="-ml-3 lg:ml-0"
                  >
                    Đặt mặc định
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setDialog({ kind: 'form', group })}
                  aria-label={`Sửa nhóm ${group.name}`}
                >
                  Sửa
                </Button>
                {/* Nhóm hệ thống không xóa được; nhóm mặc định phải nhường dấu mặc định trước. */}
                {!group.is_system && (
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() =>
                      group.is_default
                        ? toast.info('Đây là nhóm mặc định. Đặt nhóm khác làm mặc định rồi mới xóa được.')
                        : setDialog({ kind: 'delete', group })
                    }
                    aria-label={`Xóa nhóm ${group.name}`}
                  >
                    Xóa
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <section aria-labelledby="group-audit" className="mt-8">
        <h2 id="group-audit" className="mb-3 text-xl">
          Nhật ký thay đổi nhóm
        </h2>
        <AuditList userId={null} />
      </section>

      {dialog?.kind === 'form' && <GroupFormModal group={dialog.group} onClose={close} />}
      {dialog?.kind === 'delete' && (
        <DeleteGroupModal group={dialog.group} groups={groups.data ?? []} onClose={close} />
      )}
    </>
  );
}
