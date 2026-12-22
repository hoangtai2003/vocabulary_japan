import { useState, type FormEvent } from 'react';
import { isApiError } from '@/api/client';
import { FormAlert } from '@/components/auth/FormAlert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Textarea } from '@/components/ui/Textarea';
import { useSaveGroup } from '@/hooks/queries/useAdminUsers';
import { toast } from '@/stores/toastStore';
import type { PermissionGroup } from '@/types/adminUsers';
import { FEATURES, type Feature } from '@/types/user';
import { FEATURE_LABELS, groupWarnings } from '@/utils/features';

/**
 * Thêm nhóm (group null) hoặc sửa nhóm (FR-082). Đổi quyền của nhóm đang có thành viên thì hỏi xác
 * nhận và nêu số người bị ảnh hưởng (BR-216).
 */
export function GroupFormModal({ group, onClose }: { group: PermissionGroup | null; onClose: () => void }) {
  const save = useSaveGroup();
  const [name, setName] = useState(group?.name ?? '');
  const [description, setDescription] = useState(group?.description ?? '');
  const [features, setFeatures] = useState<Feature[]>(group?.features ?? [...FEATURES]);
  const [confirming, setConfirming] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const isSystem = group?.is_system ?? false;
  const warnings = groupWarnings(features);
  const members = group?.member_count ?? 0;
  const removed = group ? group.features.filter((f) => !features.includes(f)) : [];
  const added = group ? features.filter((f) => !group.features.includes(f)) : [];
  const needsConfirm = members > 0 && removed.length + added.length > 0;

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setErrors({ name: trimmed ? 'Tên nhóm cần ít nhất 2 ký tự' : 'Nhập tên nhóm' });
      return;
    }
    setErrors({});
    setFormError(null);
    if (needsConfirm && !confirming) {
      setConfirming(true);
      return;
    }
    save.mutate(
      { id: group?.id ?? null, input: { name: trimmed, description: description.trim(), features } },
      {
        onSuccess: (saved) => {
          toast.success(group ? `Đã lưu nhóm ${saved.name}.` : `Đã thêm nhóm ${saved.name}.`);
          onClose();
        },
        onError: (error) => {
          setConfirming(false);
          if (isApiError(error) && error.fields) setErrors(error.fields);
          else setFormError(isApiError(error) ? error.message : 'Chưa lưu được. Thử lại nhé.');
        },
      },
    );
  };

  const toggle = (feature: Feature, on: boolean) =>
    setFeatures((list) => FEATURES.filter((f) => (f === feature ? on : list.includes(f))));

  const names = (list: Feature[]) => list.map((f) => FEATURE_LABELS[f]).join(', ');
  const warningList = warnings.length > 0 && (
    <ul role="status" className="flex flex-col gap-1 border-l-[3px] border-l-son bg-son-wash/60 px-3 py-2.5 text-sm">
      {warnings.map((w) => (
        <li key={w}>{w}</li>
      ))}
    </ul>
  );

  if (confirming) {
    return (
      <Modal
        key="confirm"
        open
        onClose={() => setConfirming(false)}
        title={`Đổi quyền của ${members} người?`}
        size="sm"
        dismissible={!save.isPending}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirming(false)} disabled={save.isPending} data-autofocus>
              Quay lại sửa
            </Button>
            <Button onClick={() => submit()} loading={save.isPending}>
              Lưu thay đổi
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3 text-[15px]">
          <p>Thay đổi áp dụng ngay cho mọi thành viên của nhóm {group?.name}.</p>
          {removed.length > 0 && (
            <p>
              <span className="font-semibold">Sẽ tắt:</span> {names(removed)}
            </p>
          )}
          {added.length > 0 && (
            <p>
              <span className="font-semibold">Sẽ bật:</span> {names(added)}
            </p>
          )}
          {warningList}
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      key="form"
      open
      onClose={onClose}
      title={group ? 'Sửa nhóm' : 'Thêm nhóm'}
      dismissible={!save.isPending}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={save.isPending}>
            Hủy
          </Button>
          <Button type="submit" form="group-form" loading={save.isPending}>
            {group ? 'Lưu' : 'Thêm nhóm'}
          </Button>
        </>
      }
    >
      <FormAlert message={formError} />
      <form id="group-form" onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Input
          label="Tên nhóm"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
          autoComplete="off"
          error={errors.name}
          data-autofocus
        />
        <Textarea
          label="Mô tả (không bắt buộc)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={200}
          error={errors.description}
          className="min-h-20"
        />
        <fieldset disabled={isSystem}>
          <legend className="mb-1 text-sm font-medium">Tính năng được dùng</legend>
          {isSystem && (
            <p className="mb-1 text-sm text-ink-muted">Nhóm hệ thống luôn có đủ mọi tính năng, chỉ đổi được tên và mô tả.</p>
          )}
          <div className="border-t border-rule">
            {FEATURES.map((feature) => (
              <label
                key={feature}
                className="flex min-h-11 cursor-pointer items-center gap-3 border-b border-rule has-[:disabled]:cursor-not-allowed"
              >
                <input
                  type="checkbox"
                  className="size-4 accent-son"
                  checked={features.includes(feature)}
                  onChange={(e) => toggle(feature, e.target.checked)}
                />
                {FEATURE_LABELS[feature]}
              </label>
            ))}
          </div>
          {errors.features && (
            <p role="alert" className="mt-2 text-sm font-medium text-son-ink">
              {errors.features}
            </p>
          )}
        </fieldset>
        {warningList}
      </form>
    </Modal>
  );
}
