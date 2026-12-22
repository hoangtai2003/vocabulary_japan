import { prisma } from '../../db/prisma.ts';
import { normalizeText } from '../../domain/normalize.ts';
import { scoreSummary } from '../../domain/exam.ts';
import type { Prisma } from '../../generated/prisma/client.ts';
import { ApiError } from '../../utils/ApiError.ts';
import { featuresOf, type UserWithGroup } from '../../utils/features.ts';
import { escapeLike } from '../../utils/like.ts';
import { paginated, skipTake } from '../../utils/pagination.ts';
import { getOverview } from '../stats/service.ts';
import { writeAudit, type Actor } from './audit.ts';
import { groupNotFound } from './groups.ts';
import { defaultGroup, lastAdmin, lockAdminsAs, lockGroups } from './locks.ts';
import type { UserListQuery } from './schemas.ts';

/**
 * Quản lý người dùng (FR-080, 081, 083, 085, 086). Chỉ trả thông tin tài khoản và con số tiến độ:
 * không trả ghi chú, mục yêu thích, mật khẩu hay phiên đăng nhập (BR-211, BR-212).
 */
type Tx = Prisma.TransactionClient;
type UserActor = NonNullable<Actor>;

const userNotFound = () => ApiError.notFound('Tài khoản này không còn nữa');

function toAdminUser(user: UserWithGroup) {
  return {
    id: user.id,
    email: user.email,
    display_name: user.displayName,
    role: user.role,
    status: user.status,
    group: user.group ? { id: user.group.id, name: user.group.name } : null,
    created_at: user.createdAt.toISOString(),
    last_studied_at: user.lastStudiedAt?.toISOString() ?? null,
  };
}

export async function listUsers(query: UserListQuery) {
  const q = query.q ? escapeLike(normalizeText(query.q)) : '';
  const where: Prisma.UserWhereInput = {
    role: query.role,
    status: query.status,
    groupId: query.group_id,
    ...(q ? { searchText: { contains: q } } : {}),
  };
  const [total, users] = await prisma.$transaction([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      include: { group: true },
      orderBy: [
        query.sort === 'last_studied_at'
          ? { lastStudiedAt: { sort: query.order, nulls: 'last' } }
          : { createdAt: query.order },
        { id: 'asc' },
      ],
      ...skipTake(query),
    }),
  ]);
  return paginated(users.map(toAdminUser), query, total);
}

/** Các con số dùng chung hàm với trang Tiến độ của học viên nên luôn khớp. */
export async function getUserDetail(id: string) {
  const user = await prisma.user.findUnique({ where: { id }, include: { group: true } });
  if (!user) throw userNotFound();
  const [overview, kanjiWritten, examAttempts, lastMock] = await Promise.all([
    getOverview(user),
    prisma.userKanji.count({ where: { userId: id, firstLearnedAt: { not: null } } }),
    prisma.attempt.count({ where: { userId: id, status: 'submitted' } }),
    prisma.attempt.findFirst({
      where: { userId: id, status: 'submitted', mode: 'exam', scopeType: 'exam' },
      orderBy: { submittedAt: 'desc' },
      include: { exam: { select: { title: true } } },
    }),
  ]);
  return {
    ...toAdminUser(user),
    features: featuresOf(user),
    lock_reason: user.lockReason,
    progress: {
      streak_days: overview.streak_days,
      longest_streak: overview.longest_streak,
      total_learned: overview.total_learned,
      mastered: overview.mastered,
      kanji_written: kanjiWritten,
      exam_attempts: examAttempts,
      last_mock_exam: lastMock
        ? {
            exam_title: lastMock.exam?.title ?? '',
            correct: lastMock.correctCount ?? 0,
            total: lastMock.totalCount,
            estimated_score:
              scoreSummary(lastMock.level, lastMock.correctCount ?? 0, lastMock.totalCount)?.estimated_score ?? null,
            submitted_at: lastMock.submittedAt!.toISOString(),
          }
        : null,
    },
  };
}

export async function assertUserExists(id: string) {
  if (!(await prisma.user.findUnique({ where: { id }, select: { id: true } }))) throw userNotFound();
}

/** Khóa dòng người dùng rồi đọc lại, để hai thao tác lên cùng một người không ghi đè nhau. */
async function lockUser(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT 1 FROM users WHERE id = ${id} FOR UPDATE`;
  const user = await tx.user.findUnique({ where: { id }, include: { group: true } });
  if (!user) throw userNotFound();
  return user;
}

/** PUT /admin/users/group: chuyển nhóm cho 1–100 người. Admin và người đã ở nhóm đó được bỏ qua. */
export async function moveUsers(actor: UserActor, userIds: string[], groupId: string) {
  return prisma.$transaction(async (tx) => {
    await lockAdminsAs(tx, actor.id);
    await lockGroups(tx, 'shared');
    const group = await tx.permissionGroup.findUnique({ where: { id: groupId } });
    if (!group) throw groupNotFound();
    // Khóa theo thứ tự id để hai lần chuyển hàng loạt không chờ vòng nhau.
    await tx.$queryRaw`SELECT 1 FROM users WHERE id = ANY(${userIds}) ORDER BY id FOR UPDATE`;
    const users = await tx.user.findMany({ where: { id: { in: userIds } }, include: { group: true } });
    if (users.length === 0) throw userNotFound();

    const person = (u: UserWithGroup) => ({ id: u.id, display_name: u.displayName });
    const moving = users.filter((u) => u.role !== 'admin' && u.groupId !== groupId);
    await tx.user.updateMany({ where: { id: { in: moving.map((u) => u.id) } }, data: { groupId } });
    await writeAudit(
      tx,
      actor,
      moving.map((u) => ({
        action: 'user.group' as const,
        targetUserId: u.id,
        before: { group: u.group?.name ?? null },
        after: { group: group.name },
      })),
    );
    return {
      changed: moving.map(person),
      skipped: users
        .filter((u) => !moving.includes(u))
        .map((u) => ({ ...person(u), reason: u.role === 'admin' ? ('admin' as const) : ('same_group' as const) })),
    };
  });
}

/** PUT /admin/users/:id/status: khóa (kết thúc mọi phiên) hoặc mở khóa. Dữ liệu học giữ nguyên. */
export async function setUserStatus(actor: UserActor, id: string, status: 'active' | 'locked', reason: string) {
  await prisma.$transaction(async (tx) => {
    const admins = await lockAdminsAs(tx, actor.id);
    const user = await lockUser(tx, id);
    if (status === 'locked' && user.role === 'admin' && user.status === 'active' && admins.length === 1) {
      throw lastAdmin('khóa tài khoản này');
    }
    if (status === 'locked' && id === actor.id) {
      throw ApiError.validation({ status: 'Không tự khóa tài khoản của mình được' }, 'Không tự khóa tài khoản của mình được');
    }
    if (user.status === status) return;
    if (status === 'locked') {
      await tx.user.update({ where: { id }, data: { status, lockReason: reason } });
      await tx.session.deleteMany({ where: { userId: id } });
      await writeAudit(tx, actor, [
        { action: 'user.lock', targetUserId: id, before: { status: 'active' }, after: { status, reason } },
      ]);
    } else {
      await tx.user.update({ where: { id }, data: { status, lockReason: '' } });
      await writeAudit(tx, actor, [
        {
          action: 'user.unlock',
          targetUserId: id,
          before: { status: 'locked', reason: user.lockReason },
          after: { status },
        },
      ]);
    }
  });
  return getUserDetail(id);
}

/** PUT /admin/users/:id/role: cấp hoặc gỡ quyền quản trị. */
export async function setUserRole(actor: UserActor, id: string, role: 'user' | 'admin', confirmEmail: string) {
  await prisma.$transaction(async (tx) => {
    const admins = await lockAdminsAs(tx, actor.id);
    await lockGroups(tx, 'shared');
    const user = await lockUser(tx, id);
    if (user.role === role) return;
    if (role === 'admin') {
      if (user.status === 'locked') {
        const message = 'Tài khoản đang bị khóa. Mở khóa trước rồi mới cấp quyền quản trị.';
        throw ApiError.validation({ role: message }, message);
      }
      if (confirmEmail !== user.email) throw ApiError.validation({ confirm_email: 'Email chưa khớp với tài khoản này' });
      await tx.user.update({ where: { id }, data: { role, groupId: null } });
      await writeAudit(tx, actor, [
        {
          action: 'user.role',
          targetUserId: id,
          before: { role: 'user', group: user.group?.name ?? null },
          after: { role, group: null },
        },
      ]);
      return;
    }
    if (user.status === 'active' && admins.length === 1) throw lastAdmin('gỡ quyền quản trị');
    const group = await defaultGroup(tx);
    await tx.user.update({ where: { id }, data: { role, groupId: group.id } });
    await writeAudit(tx, actor, [
      {
        action: 'user.role',
        targetUserId: id,
        before: { role: 'admin', group: null },
        after: { role, group: group.name },
      },
    ]);
  });
}
