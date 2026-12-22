import { useState } from 'react';
import { isApiError } from '@/api/client';
import { FormAlert } from '@/components/auth/FormAlert';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { useMoveUsers, usePermissionGroups } from '@/hooks/queries/useAdminUsers';
import { toast } from '@/stores/toastStore';
import type { AdminUser } from '@/types/adminUsers';
import { FEATURES, type Feature } from '@/types/user';
import { FEATURE_LABELS, featureNames } from '@/utils/features';

interface MoveGroupModalProps {
  users: AdminUser[];
  onClose: () => void;
  onMoved?: () => void;
}

function FeatureChange({ title, features }: { title: string; features: Feature[] }) {
  if (features.length === 0) return null;
  return (
    <div>
      <p className="text-sm font-semibold">
        {title} ({features.length})
      </p>
      <ul className="mt-1 list-disc pl-5 text-sm">
        {features.map((f) => (
          <li key={f}>{FEATURE_LABELS[f]}</li>
        ))}
      </ul>
    </div>
  );
}

/** Đổi nhóm cho một người (nêu quyền thêm, quyền mất) hoặc nhiều người cùng lúc (FR-083). */
export function MoveGroupModal({ users, onClose, onMoved }: MoveGroupModalProps) {
  const groups = usePermissionGroups();
  const move = useMoveUsers();
  const [groupId, setGroupId] = useState('');
  const [error, setError] = useState<string | null>(null);

  const members = users.filter((u) => u.role !== 'admin');
  const admins = users.filter((u) => u.role === 'admin');
  const single = users.length === 1 ? users[0] : undefined;
  const target = groups.data?.find((g) => g.id === groupId);
  const current = single && groups.data?.find((g) => g.id === single.group?.id);
  const options = (groups.data ?? []).filter((g) => !single || g.id !== single.group?.id);

  const submit = () => {
    if (!target) return;
    setError(null);
    move.mutate(
      { user_ids: users.map((u) => u.id), group_id: target.id },
      {
        onSuccess: ({ changed, skipped }) => {
          const who = changed.length === 1 ? changed[0]!.display_name : `${changed.length} người`;
          if (changed.length > 0) toast.success(`Đã chuyển ${who} sang nhóm ${target.name}.`);
          const skippedAdmins = skipped.filter((s) => s.reason === 'admin').map((s) => s.display_name);
          if (skippedAdmins.length > 0) toast.info(`Đã bỏ qua quản trị viên: ${skippedAdmins.join(', ')}.`);
          if (changed.length === 0 && skippedAdmins.length === 0) toast.info(`Không có ai cần chuyển sang nhóm ${target.name}.`);
          onMoved?.();
          onClose();
        },
        onError: (e) => {
          setGroupId('');
          setError(isApiError(e) ? e.message : 'Chưa chuyển được. Thử lại nhé.');
        },
      },
    );
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={single ? `Đổi nhóm của ${single.display_name}` : `Đổi nhóm cho ${members.length} người`}
      size="sm"
      dismissible={!move.isPending}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={move.isPending}>
            Hủy
          </Button>
          <Button onClick={submit} disabled={!target || members.length === 0} loading={move.isPending}>
            Chuyển nhóm
          </Button>
        </>
      }
    >
      <FormAlert message={error} />
      <div className="flex flex-col gap-4">
        {admins.length > 0 && (
          <p className="text-sm text-ink-muted">
            Quản trị viên không thuộc nhóm nào nên được bỏ qua: {admins.map((a) => a.display_name).join(', ')}.
          </p>
        )}
        {single && <p className="text-sm text-ink-muted">Nhóm hiện tại: {single.group?.name ?? '–'}</p>}
        <Select
          label="Nhóm mới"
          value={groupId}
          onChange={(e) => setGroupId(e.target.value)}
          disabled={!groups.data}
          error={groups.isError ? 'Chưa tải được danh sách nhóm. Đóng rồi mở lại.' : undefined}
          options={[{ value: '', label: 'Chọn nhóm' }, ...options.map((g) => ({ value: g.id, label: g.name }))]}
        />
        {target && (
          <div role="status" className="flex flex-col gap-3 border-t border-rule pt-3">
            {current ? (
              <>
                <FeatureChange title="Sẽ mất" features={FEATURES.filter((f) => current.features.includes(f) && !target.features.includes(f))} />
                <FeatureChange title="Sẽ thêm" features={FEATURES.filter((f) => !current.features.includes(f) && target.features.includes(f))} />
                {current.features.length === target.features.length &&
                  current.features.every((f) => target.features.includes(f)) && (
                    <p className="text-sm">Hai nhóm có cùng tính năng, quyền không đổi.</p>
                  )}
              </>
            ) : (
              <p className="text-sm">Dùng được: {featureNames(target.features)}.</p>
            )}
            <p className="text-sm text-ink-muted">Dữ liệu học được giữ nguyên, kể cả ở tính năng bị tắt.</p>
          </div>
        )}
      </div>
    </Modal>
  );
}
