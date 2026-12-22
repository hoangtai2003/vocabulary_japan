import { prisma } from '../../db/prisma.ts';
import { Prisma } from '../../generated/prisma/client.ts';
import { normalizeText } from '../../domain/normalize.ts';
import { ApiError } from '../../utils/ApiError.ts';
import { hashPassword, verifyPassword } from '../../utils/password.ts';
import { defaultGroup, lockGroups } from '../adminUsers/locks.ts';
import type { LoginInput, RegisterInput } from './schemas.ts';

const emailTaken = () =>
  new ApiError(409, 'EMAIL_TAKEN', 'Email này đã được đăng ký', { email: 'Email này đã được đăng ký' });

/** Cột search_text của người dùng, để quản trị tìm theo tên hoặc email không cần dấu. */
export const userSearchText = (displayName: string, email: string) =>
  `${normalizeText(displayName)} | ${normalizeText(email)}`;

/** Đăng ký tài khoản mới (role user, nhóm mặc định, cài đặt mặc định). Email đã có → 409 EMAIL_TAKEN. */
export async function registerUser(input: RegisterInput) {
  if (await prisma.user.findUnique({ where: { email: input.email }, select: { id: true } })) {
    throw emailTaken();
  }
  const passwordHash = await hashPassword(input.password);
  try {
    return await prisma.$transaction(async (tx) => {
      await lockGroups(tx, 'shared');
      const group = await defaultGroup(tx);
      return tx.user.create({
        data: {
          email: input.email,
          passwordHash,
          displayName: input.display_name,
          searchText: userSearchText(input.display_name, input.email),
          groupId: group.id,
        },
        include: { group: true },
      });
    });
  } catch (error) {
    // Hai request đăng ký cùng email chạy song song: ràng buộc unique của DB chặn request thứ hai.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw emailTaken();
    throw error;
  }
}

/**
 * Bản băm giả để so khi email không tồn tại: vẫn tốn đúng một lần argon2, nên thời gian phản hồi
 * không cho biết email có được đăng ký hay không (prompt mục 6.2).
 */
let dummyHash: Promise<string> | null = null;
const getDummyHash = () => (dummyHash ??= hashPassword('mat-khau-gia-khong-dung-den'));

/**
 * Đăng nhập. Sai email hay sai mật khẩu đều trả cùng một lỗi INVALID_CREDENTIALS. Chỉ khi đúng mật
 * khẩu mới báo tài khoản bị khóa, để người ngoài không dò được tài khoản nào tồn tại (BR-222).
 */
export async function authenticate(input: LoginInput) {
  const user = await prisma.user.findUnique({ where: { email: input.email }, include: { group: true } });
  const ok = await verifyPassword(user?.passwordHash ?? (await getDummyHash()), input.password);
  if (!user || !ok) throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email hoặc mật khẩu không đúng');
  if (user.status === 'locked') {
    throw new ApiError(403, 'ACCOUNT_LOCKED', 'Tài khoản này đang bị khóa. Liên hệ quản trị viên để mở lại.');
  }
  return user;
}
