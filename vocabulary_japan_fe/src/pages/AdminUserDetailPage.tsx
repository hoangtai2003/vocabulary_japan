import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { isApiError } from '@/api/client';
import { queryKeys } from '@/api/queryKeys';
import { AdminTabs } from '@/components/admin/AdminTabs';
import { GrantAdminModal, LockModal, RevokeAdminModal } from '@/components/adminUsers/AccountModals';
import { AuditList } from '@/components/adminUsers/AuditList';
import { MoveGroupModal } from '@/components/adminUsers/MoveGroupModal';
import { StatusText } from '@/components/adminUsers/StatusText';
import { PageHeader } from '@/components/layout/PageHeader';
import { ProfileSection } from '@/components/profile/ProfileSection';
import { Button } from '@/components/ui/Button';
import { buttonClasses } from '@/components/ui/buttonStyles';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton, SkeletonGroup } from '@/components/ui/Skeleton';
import { useAdminUser, useSetUserStatus } from '@/hooks/queries/useAdminUsers';
import { useAuth } from '@/hooks/useAuth';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { toast } from '@/stores/toastStore';
import type { AdminUserDetail } from '@/types/adminUsers';
import { formatDateTime } from '@/utils/examFormat';
import { featureNames } from '@/utils/features';
import { formatDate } from '@/utils/format';

type Dialog = 'group' | 'lock' | 'grant' | 'revoke' | null;

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-4 border-b border-rule py-2.5 sm:grid-cols-[11rem_minmax(0,1fr)]">
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

function Progress({ user }: { user: AdminUserDetail }) {
  const { progress: p } = user;
  const mock = p.last_mock_exam;
  return (
    <dl className="border-t border-rule tabular-nums">
      <Fact label="Học gần nhất">{user.last_studied_at ? formatDateTime(user.last_studied_at) : 'Chưa học'}</Fact>
      <Fact label="Chuỗi ngày học">
        {p.streak_days} ngày, dài nhất {p.longest_streak} ngày
      </Fact>
      <Fact label="Từ đã học">
        {p.total_learned} từ, đã thuộc {p.mastered} từ
      </Fact>
      <Fact label="Chữ đã viết">{p.kanji_written} chữ</Fact>
      <Fact label="Lượt luyện đề">{p.exam_attempts} lượt</Fact>
      <Fact label="Thi thử gần nhất">
        {mock ? (
          <>
            {mock.estimated_score !== null && `Khoảng ${mock.estimated_score} điểm, `}
            đúng {mock.correct}/{mock.total} câu
            <span className="block text-sm text-ink-muted">
              {mock.exam_title}, nộp {formatDateTime(mock.submitted_at)}
            </span>
          </>
        ) : (
          'Chưa thi thử'
        )}
      </Fact>
    </dl>
  );
}

/** /quan-tri/nguoi-dung/:userId (FR-081, 083, 085, 086): thông tin chỉ đọc và các thao tác quản trị. */
export default function AdminUserDetailPage() {
  const { userId = '' } = useParams();
  const { user: me } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const location = useLocation();
  const listSearch = (location.state as { listSearch?: string } | null)?.listSearch;
  const listPath = `/quan-tri/nguoi-dung${listSearch ? `?${listSearch}` : ''}`;

  const query = useAdminUser(userId);
  const unlock = useSetUserStatus(userId);
  const [dialog, setDialog] = useState<Dialog>(null);
  const user = query.data;
  useDocumentTitle(user?.display_name ?? 'Người dùng');

  // Tài khoản bị xóa trong lúc xem (E1): báo rồi quay về danh sách.
  const gone = isApiError(query.error) && query.error.status === 404;
  useEffect(() => {
    if (!gone) return;
    toast.error('Tài khoản này không còn nữa.');
    navigate(listPath, { replace: true });
  }, [gone, listPath, navigate]);

  const back = (
    <Link to={listPath} className={buttonClasses({ variant: 'secondary', size: 'sm' })}>
      Về danh sách
    </Link>
  );

  if (!user || gone) {
    return (
      <>
        <PageHeader title="Người dùng" actions={back} />
        <AdminTabs />
        {query.isError && !gone ? (
          <ErrorState
            title="Chưa tải được người dùng này"
            onRetry={() => void query.refetch()}
            retrying={query.isRefetching}
          />
        ) : (
          <SkeletonGroup label="Đang tải người dùng" className="grid gap-5 lg:grid-cols-2">
            <Skeleton className="h-72 w-full" />
            <Skeleton className="h-72 w-full" />
          </SkeletonGroup>
        )}
      </>
    );
  }

  const isSelf = user.id === me?.id;
  const isAdmin = user.role === 'admin';
  const locked = user.status === 'locked';
  const close = () => setDialog(null);

  const doUnlock = () =>
    unlock.mutate(
      { status: 'active' },
      {
        onSuccess: () => toast.success(`Đã mở khóa tài khoản của ${user.display_name}.`),
        onError: (e) => toast.error(isApiError(e) ? e.message : 'Chưa mở khóa được. Thử lại nhé.'),
      },
    );

  return (
    <>
      <PageHeader
        title={user.display_name}
        description={
          <>
            <span className="break-all">{user.email}</span>
            {isSelf && ' (tài khoản của bạn)'}
          </>
        }
        actions={back}
      />
      <AdminTabs />

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <ProfileSection title="Tài khoản">
          <dl className="border-t border-rule">
            <Fact label="Vai trò">{isAdmin ? 'Quản trị viên' : 'Thành viên'}</Fact>
            <Fact label="Nhóm quyền">{user.group?.name ?? '–'}</Fact>
            <Fact label="Dùng được">{featureNames(user.features)}</Fact>
            <Fact label="Trạng thái">
              <StatusText status={user.status} />
              {locked && user.lock_reason && (
                <span className="block text-sm text-ink-muted">Lý do: {user.lock_reason}</span>
              )}
            </Fact>
            <Fact label="Tham gia">{formatDate(user.created_at)}</Fact>
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            {!isAdmin && (
              <Button size="sm" variant="secondary" onClick={() => setDialog('group')}>
                Đổi nhóm
              </Button>
            )}
            {isAdmin ? (
              <Button size="sm" variant="secondary" onClick={() => setDialog('revoke')}>
                Gỡ quyền quản trị
              </Button>
            ) : (
              !locked && (
                <Button size="sm" variant="secondary" onClick={() => setDialog('grant')}>
                  Cấp quyền quản trị
                </Button>
              )
            )}
            {!isSelf &&
              (locked ? (
                <Button size="sm" variant="secondary" onClick={doUnlock} loading={unlock.isPending}>
                  Mở khóa
                </Button>
              ) : (
                <Button size="sm" variant="danger" onClick={() => setDialog('lock')}>
                  Khóa tài khoản
                </Button>
              ))}
          </div>
        </ProfileSection>

        <ProfileSection title="Việc học">
          <Progress user={user} />
        </ProfileSection>
      </div>

      <section aria-labelledby="audit-title" className="mt-8">
        <h2 id="audit-title" className="mb-3 text-xl">
          Nhật ký thay đổi
        </h2>
        <AuditList userId={user.id} />
      </section>

      {dialog === 'group' && <MoveGroupModal users={[user]} onClose={close} />}
      {dialog === 'lock' && <LockModal user={user} onClose={close} />}
      {dialog === 'grant' && <GrantAdminModal user={user} onClose={close} />}
      {dialog === 'revoke' && (
        <RevokeAdminModal
          user={user}
          isSelf={isSelf}
          onSelfRevoked={() => void queryClient.invalidateQueries({ queryKey: queryKeys.auth.me })}
          onClose={close}
        />
      )}
    </>
  );
}
