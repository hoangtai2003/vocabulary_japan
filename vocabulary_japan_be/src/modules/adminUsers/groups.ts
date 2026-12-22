import { prisma } from '../../db/prisma.ts';
import type { PermissionGroup, Prisma } from '../../generated/prisma/client.ts';
import { ApiError } from '../../utils/ApiError.ts';
import { FEATURES, groupFeatures } from '../../utils/features.ts';
import { writeAudit, type Actor } from './audit.ts';
import { defaultGroup, lockAdminsAs, lockGroups } from './locks.ts';
import type { GroupInput } from './schemas.ts';

/** Nhóm quyền (FR-082). Mọi thay đổi lấy khóa riêng trên danh sách nhóm rồi mới đọc và ghi. */
type Tx = Prisma.TransactionClient;
type GroupActor = NonNullable<Actor>;

export const groupNotFound = () => ApiError.notFound('Nhóm này không còn. Tải lại trang để xem danh sách mới.');
const systemGroup = (message: string) => ApiError.conflict('SYSTEM_GROUP', message);

const withCount = { _count: { select: { users: true } } } satisfies Prisma.PermissionGroupInclude;

function toGroupJson(group: PermissionGroup & { _count: { users: number } }) {
  return {
    id: group.id,
    name: group.name,
    description: group.description,
    features: groupFeatures(group),
    is_default: group.isDefault,
    is_system: group.isSystem,
    member_count: group._count.users,
  };
}

const snapshot = (group: Pick<PermissionGroup, 'name' | 'description' | 'features' | 'isSystem'>) => ({
  name: group.name,
  description: group.description,
  features: groupFeatures(group),
});

/** Chạy một thay đổi nhóm: người thao tác phải còn là admin, các thay đổi nhóm khác phải chờ. */
const changeGroups = <T>(actor: GroupActor, work: (tx: Tx) => Promise<T>) =>
  prisma.$transaction(async (tx) => {
    await lockAdminsAs(tx, actor.id);
    await lockGroups(tx, 'exclusive');
    return work(tx);
  });

async function findGroup(tx: Tx, id: string) {
  const group = await tx.permissionGroup.findUnique({ where: { id }, include: withCount });
  if (!group) throw groupNotFound();
  return group;
}

async function assertNameFree(tx: Tx, nameKey: string, exceptId?: string) {
  const same = await tx.permissionGroup.findUnique({ where: { nameKey }, select: { id: true } });
  if (same && same.id !== exceptId) throw ApiError.validation({ name: 'Đã có nhóm tên này' });
}

export async function listGroups() {
  const groups = await prisma.permissionGroup.findMany({
    include: withCount,
    orderBy: [{ isSystem: 'desc' }, { createdAt: 'asc' }, { id: 'asc' }],
  });
  return groups.map(toGroupJson);
}

export async function createGroup(actor: GroupActor, input: GroupInput) {
  return changeGroups(actor, async (tx) => {
    const nameKey = input.name.toLowerCase();
    await assertNameFree(tx, nameKey);
    const group = await tx.permissionGroup.create({ data: { ...input, nameKey }, include: withCount });
    await writeAudit(tx, actor, [{ action: 'group.create', groupName: group.name, after: snapshot(group) }]);
    return toGroupJson(group);
  });
}

export async function updateGroup(actor: GroupActor, id: string, input: GroupInput) {
  return changeGroups(actor, async (tx) => {
    const before = await findGroup(tx, id);
    if (before.isSystem && input.features.length < FEATURES.length) {
      throw systemGroup('Nhóm hệ thống luôn có đủ mọi tính năng, không tắt bớt được.');
    }
    const nameKey = input.name.toLowerCase();
    await assertNameFree(tx, nameKey, id);
    const after = await tx.permissionGroup.update({ where: { id }, data: { ...input, nameKey }, include: withCount });
    const [from, to] = [snapshot(before), snapshot(after)];
    if (JSON.stringify(from) !== JSON.stringify(to)) {
      await writeAudit(tx, actor, [{ action: 'group.update', groupName: after.name, before: from, after: to }]);
    }
    return toGroupJson(after);
  });
}

export async function setDefaultGroup(actor: GroupActor, id: string) {
  return changeGroups(actor, async (tx) => {
    const group = await findGroup(tx, id);
    if (group.isDefault) return toGroupJson(group);
    const old = await defaultGroup(tx);
    // Bỏ dấu ở nhóm cũ trước: unique index chỉ cho một nhóm mặc định tại mọi thời điểm.
    await tx.permissionGroup.update({ where: { id: old.id }, data: { isDefault: false } });
    const after = await tx.permissionGroup.update({ where: { id }, data: { isDefault: true }, include: withCount });
    await writeAudit(tx, actor, [
      { action: 'group.default', groupName: after.name, before: { group: old.name }, after: { group: after.name } },
    ]);
    return toGroupJson(after);
  });
}

/** Xóa nhóm; còn thành viên thì chuyển hết sang nhóm khác trong cùng transaction. */
export async function deleteGroup(actor: GroupActor, id: string, moveToId: string | null) {
  await changeGroups(actor, async (tx) => {
    const group = await findGroup(tx, id);
    if (group.isSystem) throw systemGroup('Không xóa được nhóm hệ thống.');
    if (group.isDefault) {
      throw ApiError.conflict('DEFAULT_GROUP', 'Đây là nhóm mặc định. Đặt nhóm khác làm mặc định rồi mới xóa được.');
    }
    const members = await tx.user.findMany({ where: { groupId: id }, select: { id: true } });
    let movedTo: string | null = null;
    if (members.length > 0) {
      if (!moveToId) throw ApiError.validation({ move_to_group_id: 'Chọn nhóm nhận các thành viên' });
      if (moveToId === id) throw ApiError.validation({ move_to_group_id: 'Chọn một nhóm khác nhóm đang xóa' });
      const target = await tx.permissionGroup.findUnique({ where: { id: moveToId } });
      if (!target) throw ApiError.validation({ move_to_group_id: 'Nhóm nhận thành viên không còn' });
      movedTo = target.name;
      await tx.user.updateMany({ where: { groupId: id }, data: { groupId: target.id } });
      await writeAudit(
        tx,
        actor,
        members.map((m) => ({
          action: 'user.group' as const,
          targetUserId: m.id,
          before: { group: group.name },
          after: { group: target.name },
        })),
      );
    }
    await tx.permissionGroup.delete({ where: { id } });
    await writeAudit(tx, actor, [
      {
        action: 'group.delete',
        groupName: group.name,
        before: snapshot(group),
        after: { moved_to: movedTo, member_count: members.length },
      },
    ]);
  });
}
