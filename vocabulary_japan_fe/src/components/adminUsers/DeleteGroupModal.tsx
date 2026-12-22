import { useState } from 'react';
import { isApiError } from '@/api/client';
import { FormAlert } from '@/components/auth/FormAlert';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { useDeleteGroup } from '@/hooks/queries/useAdminUsers';
import { toast } from '@/stores/toastStore';
import type { PermissionGroup } from '@/types/adminUsers';
import { featureNames } from '@/utils/features';

/** Xóa nhóm; còn thành viên thì phải chọn nhóm nhận họ (FR-082 A2). */
export function DeleteGroupModal({
  group,
  groups,
  onClose,
}: {
  group: PermissionGroup;
  groups: PermissionGroup[];
  onClose: () => void;
}) {
  const remove = useDeleteGroup();
  const [moveTo, setMoveTo] = useState('');
  const [fieldError, setFieldError] = useState<string>();
  const [error, setError] = useState<string | null>(null);
  const hasMembers = group.member_count > 0;
  const target = groups.find((g) => g.id === moveTo);

  const confirm = () => {
    if (hasMembers && !target) {
      setFieldError('Chọn nhóm nhận các thành viên');
      return;
    }
    setFieldError(undefined);
    setError(null);
    remove.mutate(
      { id: group.id, moveTo: target?.id ?? null },
      {
        onSuccess: () => {
          toast.success(
            target ? `Đã xóa nhóm ${group.name}, thành viên chuyển sang nhóm ${target.name}.` : `Đã xóa nhóm ${group.name}.`,
          );
          onClose();
        },
        onError: (e) => {
          const field = isApiError(e) ? e.fields?.move_to_group_id : undefined;
          if (field) setFieldError(field);
          else setError(isApiError(e) ? e.message : 'Chưa xóa được. Thử lại nhé.');
        },
      },
    );
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Xóa nhóm ${group.name}?`}
      size="sm"
      dismissible={!remove.isPending}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={remove.isPending}>
            Giữ lại
          </Button>
          <Button variant="danger" onClick={confirm} loading={remove.isPending}>
            Xóa nhóm
          </Button>
        </>
      }
    >
      <FormAlert message={error} />
      {hasMembers ? (
        <Select
          label={`Chuyển ${group.member_count} thành viên sang nhóm`}
          value={moveTo}
          onChange={(e) => setMoveTo(e.target.value)}
          error={fieldError}
          hint={target ? `Dùng được: ${featureNames(target.features)}.` : undefined}
          options={[
            { value: '', label: 'Chọn nhóm' },
            ...groups.filter((g) => g.id !== group.id).map((g) => ({ value: g.id, label: g.name })),
          ]}
        />
      ) : (
        <p className="text-ink-muted">Nhóm này chưa có thành viên nào.</p>
      )}
    </Modal>
  );
}
