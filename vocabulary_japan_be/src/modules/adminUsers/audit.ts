import { prisma } from '../../db/prisma.ts';
import type { Prisma } from '../../generated/prisma/client.ts';
import { paginated, skipTake, type Pagination } from '../../utils/pagination.ts';

/** Nhật ký quản trị (BR-233, API_CONTRACT.md phụ lục L). */
export type AuditAction =
  | 'user.group'
  | 'user.lock'
  | 'user.unlock'
  | 'user.role'
  | 'group.create'
  | 'group.update'
  | 'group.delete'
  | 'group.default';

/** Người thực hiện; null là script chạy trên máy chủ. */
export type Actor = { id: string; displayName: string } | null;

interface AuditInput {
  action: AuditAction;
  targetUserId?: string;
  groupName?: string;
  before?: Prisma.InputJsonObject;
  after?: Prisma.InputJsonObject;
}

export async function writeAudit(tx: Prisma.TransactionClient, actor: Actor, entries: AuditInput[]) {
  await tx.auditLog.createMany({
    data: entries.map((entry) => ({
      ...entry,
      actorId: actor?.id ?? null,
      actorName: actor?.displayName ?? 'Hệ thống (script)',
      bySystem: actor === null,
    })),
  });
}

async function listAudit(where: Prisma.AuditLogWhereInput, page: Pagination) {
  const [total, rows] = await prisma.$transaction([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], ...skipTake(page) }),
  ]);
  const items = rows.map((r) => ({
    id: r.id,
    created_at: r.createdAt.toISOString(),
    actor: { name: r.actorName, deleted: r.actorId === null && !r.bySystem },
    action: r.action,
    group_name: r.groupName,
    before: r.before,
    after: r.after,
  }));
  return paginated(items, page, total);
}

export const listUserAudit = (userId: string, page: Pagination) => listAudit({ targetUserId: userId }, page);

/** Nhật ký chung của các nhóm, gồm cả nhóm đã xóa. */
export const listGroupAudit = (page: Pagination) => listAudit({ action: { startsWith: 'group.' } }, page);
