import { z } from 'zod';
import { JLPT_LEVELS, type JlptLevel } from '../domain/types.ts';
import type { JlptLevel as DbJlptLevel } from '../generated/prisma/enums.ts';

/** Cấp độ JLPT trong body/query. Mọi schema nhận cấp độ dùng chung schema này. */
export const jlptLevelSchema = z.enum(JLPT_LEVELS, { error: 'Cấp độ không hợp lệ' });

/**
 * Cấp độ trong query lọc: bỏ trống (hoặc chuỗi rỗng) = không lọc. Lỗi đặt ở union, vì nếu không
 * zod trả câu mặc định tiếng Anh "Invalid input" thay cho thông báo của jlptLevelSchema.
 */
export const optionalJlptLevelSchema = z
  .union([jlptLevelSchema, z.literal('').transform(() => undefined)], { error: 'Cấp độ không hợp lệ' })
  .optional();

/**
 * Chặn lúc typecheck: JLPT_LEVELS phải đúng bằng enum JlptLevel của prisma/schema.prisma. Thêm cấp
 * ở một bên mà quên bên kia thì dòng này báo lỗi.
 */
type SameUnion<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
export const LEVELS_MATCH_DATABASE: SameUnion<JlptLevel, DbJlptLevel> = true;
