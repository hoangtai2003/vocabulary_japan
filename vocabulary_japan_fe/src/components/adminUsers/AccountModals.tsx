import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { isApiError } from '@/api/client';
import { FormAlert } from '@/components/auth/FormAlert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Textarea } from '@/components/ui/Textarea';
import { useSetUserRole, useSetUserStatus } from '@/hooks/queries/useAdminUsers';
import { toast } from '@/stores/toastStore';
import type { AdminUserDetail } from '@/types/adminUsers';

const REASON_MAX = 200;

const messageOf = (error: unknown) => (isApiError(error) ? error.message : 'Chưa lưu được. Thử lại nhé.');

interface AccountModalProps {
  user: AdminUserDetail;
  onClose: () => void;
}

/** Khóa tài khoản, kèm lý do không bắt buộc (FR-085). */
export function LockModal({ user, onClose }: AccountModalProps) {
  const setStatus = useSetUserStatus(user.id);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const confirm = () => {
    setError(null);
    setStatus.mutate(
      { status: 'locked', reason: reason.trim() },
      {
        onSuccess: () => {
          toast.success(`Đã khóa tài khoản của ${user.display_name}.`);
          onClose();
        },
        onError: (e) => setError(messageOf(e)),
      },
    );
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Khóa tài khoản của ${user.display_name}?`}
      size="sm"
      dismissible={!setStatus.isPending}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={setStatus.isPending}>
            Hủy
          </Button>
          <Button variant="danger" onClick={confirm} loading={setStatus.isPending}>
            Khóa tài khoản
          </Button>
        </>
      }
    >
      <FormAlert message={error} />
      <p className="mb-4 text-sm text-ink-muted">
        Người này bị đăng xuất khỏi mọi thiết bị và không đăng nhập được cho tới khi mở khóa. Dữ liệu học được giữ
        nguyên.
      </p>
      <Textarea
        label="Lý do (không bắt buộc)"
        hint="Chỉ quản trị viên thấy."
        maxLength={REASON_MAX}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        className="min-h-20"
        data-autofocus
      />
    </Modal>
  );
}

/** Cấp quyền quản trị: phải gõ đúng email của người đó (FR-086). */
export function GrantAdminModal({ user, onClose }: AccountModalProps) {
  const setRole = useSetUserRole(user.id);
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const matched = email.trim().toLowerCase() === user.email;

  const confirm = () => {
    if (!matched) return;
    setError(null);
    setRole.mutate(
      { role: 'admin', confirm_email: email.trim() },
      {
        onSuccess: () => {
          toast.success(`${user.display_name} đã là quản trị viên.`);
          onClose();
        },
        onError: (e) => setError(messageOf(e)),
      },
    );
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Cấp quyền quản trị cho ${user.display_name}?`}
      size="sm"
      dismissible={!setRole.isPending}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={setRole.isPending}>
            Hủy
          </Button>
          <Button type="submit" form="grant-admin" disabled={!matched} loading={setRole.isPending}>
            Cấp quyền
          </Button>
        </>
      }
    >
      <FormAlert message={error} />
      <p className="mb-4 text-sm text-ink-muted">
        Người này sẽ sửa được kho từ, đề thi và quản lý mọi người dùng, kể cả bạn.
      </p>
      <form
        id="grant-admin"
        onSubmit={(e) => {
          e.preventDefault();
          confirm();
        }}
      >
        <Input
          label="Gõ email của người này để xác nhận"
          hint={user.email}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          inputMode="email"
          data-autofocus
        />
      </form>
    </Modal>
  );
}

/** Gỡ quyền quản trị của người khác hoặc của chính mình. Tự gỡ thì rời khu quản trị ngay. */
export function RevokeAdminModal({
  user,
  isSelf,
  onSelfRevoked,
  onClose,
}: AccountModalProps & { isSelf: boolean; onSelfRevoked: () => void }) {
  const setRole = useSetUserRole(user.id);
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  const confirm = () => {
    setError(null);
    setRole.mutate(
      { role: 'user' },
      {
        onSuccess: (updated) => {
          const group = updated.group?.name ?? '';
          if (isSelf) {
            navigate('/', { replace: true });
            onSelfRevoked();
            toast.success(`Bạn không còn là quản trị viên. Bạn thuộc nhóm ${group}.`);
          } else {
            toast.success(`${user.display_name} không còn là quản trị viên, đã vào nhóm ${group}.`);
            onClose();
          }
        },
        onError: (e) => setError(messageOf(e)),
      },
    );
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={isSelf ? 'Gỡ quyền quản trị của bạn?' : `Gỡ quyền quản trị của ${user.display_name}?`}
      size="sm"
      dismissible={!setRole.isPending}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={setRole.isPending}>
            Hủy
          </Button>
          <Button variant="danger" onClick={confirm} loading={setRole.isPending}>
            Gỡ quyền
          </Button>
        </>
      }
    >
      <FormAlert message={error} />
      <p className="text-sm text-ink-muted">
        {isSelf
          ? 'Trang Quản trị sẽ đóng lại ngay và bạn vào nhóm mặc định. Muốn quay lại thì cần một quản trị viên khác cấp quyền.'
          : 'Người này thành thành viên và vào nhóm mặc định. Dữ liệu học được giữ nguyên.'}
      </p>
    </Modal>
  );
}
