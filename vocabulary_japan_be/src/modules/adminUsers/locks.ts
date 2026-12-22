import type { Prisma } from '../../generated/prisma/client.ts';
import { ApiError } from '../../utils/ApiError.ts';

type Tx = Prisma.TransactionClient;

/**
 * Khóa danh sách nhóm quyền trong transaction. Thao tác làm đổi nhóm lấy khóa riêng; thao tác gán
 * người vào nhóm (đăng ký, chuyển nhóm, gỡ admin) lấy khóa chung. Nhờ vậy nhóm vừa đọc không bị
 * xóa hay mất dấu mặc định trước khi ghi xong.
 */
export async function lockGroups(tx: Tx, mode: 'shared' | 'exclusive') {
  if (mode === 'shared') await tx.$executeRaw`SELECT pg_advisory_xact_lock_shared(hashtext('permission_groups'))`;
  else await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('permission_groups'))`;
}

/** Nhóm mặc định hiện tại; gọi sau lockGroups. */
export const defaultGroup = (tx: Tx) => tx.permissionGroup.findFirstOrThrow({ where: { isDefault: true } });

/**
 * Khóa mọi dòng admin (FOR UPDATE) và trả về id các admin đang hoạt động. Hai admin thao tác lên
 * nhau cùng lúc phải xếp hàng: người thứ hai đọc lại sau khi người thứ nhất ghi xong.
 */
export async function lockActiveAdmins(tx: Tx): Promise<string[]> {
  const rows = await tx.$queryRaw<{ id: string; status: string }[]>`
    SELECT id, status::text AS status FROM users WHERE role = 'admin' ORDER BY id FOR UPDATE`;
  return rows.filter((r) => r.status === 'active').map((r) => r.id);
}

/** Như trên, và người đang thao tác phải còn là admin hoạt động (có thể vừa bị gỡ quyền hoặc khóa). */
export async function lockAdminsAs(tx: Tx, actorId: string) {
  const admins = await lockActiveAdmins(tx);
  if (!admins.includes(actorId)) throw ApiError.forbidden();
  return admins;
}

export const lastAdmin = (action: string) =>
  ApiError.conflict('LAST_ADMIN', `Đây là quản trị viên duy nhất đang hoạt động. Cần có thêm một quản trị viên khác trước khi ${action}.`);
